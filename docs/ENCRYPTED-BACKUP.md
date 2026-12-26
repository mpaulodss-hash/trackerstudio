# Backup protegido por senha — Tracker Studio

## Objetivo e limites

O backup protegido é uma **opção de exportação/importação**, especialmente útil para dados financeiros, registros do ciclo, diário e informações pessoais. O arquivo exportado contém parâmetros criptográficos públicos e conteúdo cifrado autenticado; não contém o JSON original nem a senha.

- Não é criptografia do banco de dados, de localStorage nem da memória do navegador. Dados no aparelho permanecem sujeitos às proteções do sistema operacional e às permissões do navegador. Backups anteriores em texto simples não são protegidos retroativamente.
- Não protege contra alguém que tenha acesso ao app desbloqueado, código malicioso executando no navegador, captura da senha, dispositivo comprometido ou senha adivinhável.
- Não há conta remota, serviço de senha, “senha mestre” universal ou mecanismo de recuperar uma senha perdida. Recomenda-se uma frase longa, única e não previsível, guardada em local apropriado.
- O formato não oculta o tamanho aproximado do backup. Metadados da criação do arquivo, como nome e data do sistema de arquivos, também podem ficar visíveis.
- Funciona com Web Crypto local, sem rede; exige um contexto que ofereça crypto.subtle (normalmente HTTPS ou localhost no navegador, além dos ambientes que o suportam).

## Pesquisa técnica

- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) orienta o custo de PBKDF2-HMAC-SHA256 em 600.000 iterações. A OWASP prefere Argon2id para armazenamento de senhas e também apresenta alternativas; aqui adotamos PBKDF2 pela disponibilidade nativa do Web Crypto, sem dependência adicional de WASM ou pacote terceiro. O trabalho de derivação dificulta tentativas de adivinhação, mas não garante segurança de senha fraca.
- [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html) orienta criptografia autenticada, uso de AES e aleatoriedade adequada.
- [MDN — Pbkdf2Params](https://developer.mozilla.org/en-US/docs/Web/API/Pbkdf2Params), [MDN — SubtleCrypto.deriveKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey) e [MDN — AesDerivedKeyParams](https://developer.mozilla.org/en-US/docs/Web/API/AesDerivedKeyParams): derivação de chave a partir da senha, salt e parâmetros.
- [MDN — AesGcmParams](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams), [MDN — crypto.getRandomValues](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues), [MDN — SubtleCrypto.decrypt](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/decrypt): IV exclusivo, autenticação de dados adicionais, tag e API assíncrona.
- [NIST SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final): especificação de GCM, recomendação de IV de 96 bits e autenticação.

Referências consultadas em 26/12/2026. Esta implementação não é uma certificação de conformidade ou uma auditoria criptográfica independente.

## Formato v1

O envelope retornado por encryptBackup(text, password) é um objeto JSON:

    {
      "format": "tracker-studio-encrypted-backup",
      "version": 1,
      "kdf": {
        "name": "PBKDF2",
        "hash": "SHA-256",
        "iterations": 600000,
        "salt": "<Base64 de 16 bytes aleatórios>"
      },
      "cipher": {
        "name": "AES-GCM",
        "iv": "<Base64 de 12 bytes aleatórios>",
        "tagLength": 128
      },
      "ciphertext": "<Base64 de texto cifrado seguido da tag GCM de 16 bytes>"
    }

A senha é codificada em UTF-8 sem normalizar, truncar ou retirar espaços. São exigidos 12 ou mais caracteres na exportação e no máximo 1.024 bytes. Senhas inválidas em Unicode são rejeitadas. Um novo salt e um novo IV aleatórios, gerados de maneira independente com crypto.getRandomValues, são usados em cada exportação. PBKDF2-HMAC-SHA256 gera uma CryptoKey AES de 256 bits, não extraível, do Web Crypto. A senha, os bytes derivados da senha e a chave não são persistidos, transmitidos ou registrados. Cópias transitórias de senha e plaintext em arrays de bytes são sobrescritas no finally; strings JavaScript imutáveis, cópias internas do navegador e memória do sistema não podem ser apagadas de maneira garantida.

AES-GCM autentica o texto original e os seguintes metadados (bytes UTF-8 de JSON.stringify deste array, em ordem fixa):

    [
      format, version,
      kdf.name, kdf.hash, kdf.iterations, kdf.salt,
      cipher.name, cipher.iv, cipher.tagLength
    ]

A versão 1 exporta com 600.000 iterações. A leitura aceita 600.000 a 1.200.000; números fora da faixa, algoritmos divergentes, Base64 inválido/não canônico, salt/IV de tamanho errado, campos extras, versões não suportadas ou arquivo acima do limite são rejeitados **antes** de derivar a chave. São permitidos até 16 MiB de bytes originais; o envelope (Base64 mais pequena folga de formatação JSON) tem um limite de cerca de 22 MiB. O formato é versionado para eventual evolução explícita, sem reduzir silenciosamente o nível de proteção.

Alterar o texto cifrado ou metadados autenticados impede a abertura. A mensagem ao falhar autenticação é a mesma para senha incorreta e corrupção do arquivo, pois não há uma distinção confiável e não se deve sugerir restauração parcial.

## Contrato de integração

- canUseEncryptedBackup() indica se a API necessária está disponível.
- validateBackupPassword(password) verifica requisitos da senha para uma nova exportação e lança erro em português quando inválida.
- encryptBackup(text, password) retorna Promise de objeto envelope. O chamador deve serializar com JSON.stringify e oferecer download explícito, sem cache do texto original ou senha no app.
- isEncryptedBackup(value) aceita objeto JSON ou texto JSON de tamanho limitado e identifica **somente o marcador**. Um envelope quebrado ou de versão futura continua sendo reconhecido como protegido pelo marcador, para que não passe pelo importador legado.
- validateEncryptedBackup(value) valida a estrutura, tamanhos, versão e parâmetros, devolvendo uma cópia canônica do envelope. Não verifica a senha; somente decryptBackup autentica.
- decryptBackup(envelopeOrSerializedJSON, password) devolve Promise da string original, byte a byte em UTF-8 válido. Em falha, lança BackupCryptoError com code e message. Não altera estado.
- MAX_ENCRYPTED_BACKUP_BYTES pode ser usado para recusar arquivo protegido muito grande antes de File.text(). O texto de backup não é interpretado como um estado de app pelo módulo; o importador deve validar estruturalmente o JSON descriptografado e o JSON legado antes de normalização/commits.

Fluxo de exportação recomendado: opção “Backup protegido por senha”; campos password e confirmação; aviso de senha perdida e proteção somente do arquivo. Não exportar texto simples como fallback automático se a operação protegida falhar. Usar nome inequívoco (por exemplo, tracker-backup-protegido.json), Blob e download local. Limpar campos imediatamente ao concluir/cancelar; não salvar em view persistente nem em logs.

Fluxo de importação recomendado: limite de arquivo antes de ler; JSON.parse com tratamento de erro; reconhecer marcador protegido; validar envelope; solicitar senha apenas para importação protegida; decrypt; JSON.parse da string autenticada; validar esquema do estado; somente então acionar a restauração confirmada e persistência. JSON legado continua compatível por caminho próprio. Não substituir dados existentes se a senha, o envelope ou o estado descriptografado falhar. Um envelope com marcador adulterado também deve falhar na validação da forma do estado legado, não normalizar para um perfil vazio.

## Testes

tests/encrypted-backup.test.mjs executa Web Crypto real no Node suportado pelo projeto, incluindo interoperabilidade independente com node:crypto (PBKDF2 e AES-GCM, tag completa e AAD). Verifica recuperação do JSON com Unicode, salt/IV aleatórios, senha errada, corrupção, alterações de metadados, validações antes da derivação, limites, reconhecimento do JSON antigo e preservação de espaços e BOM. Não usa crypto falso, arquivos pessoais nem serviços de terceiros.

Ainda é necessário conferir o diálogo completo de download/importação no navegador alvo e o desempenho no Android de entrada após a integração, sem diminuir silenciosamente as iterações.
