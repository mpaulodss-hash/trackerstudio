# Tracker no Android: plano de evolução sem reconstruir o protótipo

Pesquisa técnica de 26/12/2026. A experiência Mesa Viva é web/PWA por enquanto. Não geramos novos APKs a cada alteração visual.

## Podemos reaproveitar a origem já existente

O arquivo de referência `reference/tracker-android-v0.4-source.zip` do repositório contém:
- um projeto Android Java com `MainActivity`, `WebViewAssetLoader`, seletor de fotos/câmera/documentos e os ícones originais inclusive PNG 512×512;
- assets web empacotados no APK e carregados pela origem HTTPS local `https://appassets.androidplatform.net/index.html`;
- JavaScript, DOM Storage, acesso a arquivos direto desativado, mixed content bloqueado e links externos abertos fora da WebView;
- ponte `TrackerNative.saveBackup(filename, base64)` que usa o seletor de documentos do Android, limitado hoje a JSON;
- manifest com `allowBackup=false`, acesso à internet apenas para recursos opcionais; minSdk 24 e toolchain referenciada, que deve ser validada em CI antes de escolher o alvo definitivo.

Caminho preferencial: primeiro validar uma evolução do wrapper já existente copiando o build Vite `dist/` para os assets nativos. O build web continua a fonte principal. Gerar projeto Android independente e reproduzível, sem modificar o ZIP original, e somente depois da revisão visual gerar um APK para teste. A alternativa é Capacitor, que também empacota o build web e oferece plugins; não vale migrar só por causa da aparência.

Fontes: [Android WebViewAssetLoader](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content), [Capacitor Android](https://capacitorjs.com/docs/android), [Capacitor sync/copy](https://capacitorjs.com/docs/v8/cli/commands/copy).

## O que adaptar antes do APK final

1. Detectar a ponte nativa e salvar JSON comum/protegido via Storage Access Framework. Ampliar a ponte para exportação de `.ics` e imagens com MIME/nomes em whitelist, limites de bytes e feedback de sucesso/cancelamento. Nenhuma escrita em diretório arbitrário. Na web continua Blob/download.
2. Desabilitar o service worker no wrapper: os assets já estão no APK, sem depender de cache ou servidor externo. A origem local HTTPS precisa continuar disponível para Web Crypto; testar no Android real.
3. Tratar botão Voltar e navegação, teclado/área segura, orientação e recuperação do rascunho sem sair inesperadamente do app.
4. Migrar os dados internos de LocalStorage para armazenamento local transacional (Room/SQLite nativo ou armazenamento estruturado com arquivos privados), desduplicar imagens pelo conteúdo e guardar referências em vez de múltiplas cópias grandes. Manter leitura de backups JSON v1/v2, protegidos ou comuns. O arquivo criptografado não criptografa o banco interno; proteção real de dados em repouso exige projeto e testes próprios. Sem conta obrigatória nem nuvem.
5. Preservar o ícone escolhido e a paleta Rosé. Empacotar todas as artes e fontes necessárias localmente; a previsão é a única consulta online opcional e só usa cidade escolhida.

Fonte: [Android offline-first](https://developer.android.com/topic/architecture/data-layer/offline-first), [Room/SQLite](https://developer.android.com/training/data-storage/room).

## Lembretes de aniversários e tarefas enquanto o app estiver fechado

A versão web informa datas dentro do próprio app e exporta agenda ICS opcional. Não simula notificações nativas. Para Android, implementar agendamento **local** e opt-in, sem servidor externo:
- permissão de notificação solicitada quando o usuário habilitar lembretes (Android 13+);
- aniversários em horário local escolhido pelo usuário (ex. 9h); data anual com regra definida para 29/02; lembretes pendentes e datados;
- IDs determinísticos para reconciliar agendamentos quando editar, concluir, excluir ou alterar data/horário; cancelamento e reagendamento de lembretes desativados; atualização após reinício/dispositivo voltar, mudanças de fuso e permissões;
- alarmes inexatos primeiro para aniversários, onde precisão de minuto não é essencial; evitar solicitar permissões especiais de alarmes exatos sem necessidade. Se sistema negar ou adiar, comunicar a limitação e continuar com aviso dentro do app;
- título genérico na tela bloqueada por padrão (opção privacidade), sem conteúdo de ciclo/finanças; sem enviar dados a terceiros.

A implementação pode usar Android AlarmManager/WorkManager conforme o caso ou [Capacitor Local Notifications](https://capacitorjs.com/docs/v8/apis/local-notifications) caso seja escolhida essa pilha. Fonte: [Android agendamento](https://developer.android.com/develop/background-work/services/alarms).

## Critérios de entrega antes de distribuir o APK

- Compilar com SDK/Gradle verificados; manter APK de debug para teste separado do estável; não expor assinatura/chaves.
- Testar ao menos uma versão Android recente e outra de suporte mínimo com WebView atualizado, em aparelho/emulador e com rotação/teclado.
- Abrir offline após instalar, registrar e restaurar dados, imagens e desenhos; testar fechamento inesperado, atualizações e armazenamento cheio sem perder estado.
- Confirmar notificações locais em aberto/fechado, após reinício e horário alterado, com permissões aceitas/negadas e economia de bateria.
- Confirmar fotografia e leitura de arquivos, salvar backup comum/protegido e restauração correta/errada sem sobrescrever antes da confirmação.
- Validar tabela 12×31, emoji sobre cor, virar folha, caderno panorama, desenho, assets, leitores de tela e uso por toque.
- A publicação do APK final é uma etapa de validação posterior, não automática a cada alteração gráfica.
