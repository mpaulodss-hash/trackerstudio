# Preparação opcional do projeto Android — Tracker Studio Preview

**Não é uma APK, não instala nada e não publica nada.** Este passo fica disponível somente para a fase posterior à aprovação do protótipo. Não executar build Android automaticamente. A fonte de referência histórica permanece intacta em `reference/tracker-android-v0.4-source.zip`.

## Preparar, sem compilar Android

Requer Node.js 22.12+ (o mesmo usado pelo protótipo web), dependências web e uma compilação completa, incluindo os arquivos `public/`. Execute a partir da raiz do repositório **quando a revisão do protótipo for solicitada**:

```sh
npm test
npm run build
node tools/prepare-android.mjs --check
```

O modo `--check` só lê e valida; não cria diretórios. Verifica o ZIP, arquivos Java e ícones nativos, referências locais de `index.html`, manifesto, ícones, URLs de CSS e caminhos literais de assets do JS. Não dispara Gradle nem acessa rede. Se faltar um asset (por exemplo `assets/icon-192.png`), corrija a build web, não baixe uma substituição aleatória. Caminhos dinâmicos e todos os fluxos de UI ainda exigem testes no WebView.

Para materializar **somente o projeto-fonte de revisão**, depois da aprovação:

```sh
node tools/prepare-android.mjs
```

O script gera `android-preview/`, mantendo o ZIP, `dist/`, `src/` e repositório inalterados. Se esse nome já existir, ele aborta sem sobrescrever. Renomeie manualmente a versão existente caso queira preparar uma nova. Não incluir `android-preview/` em commits; é derivado de fontes e pode conter assets desnecessários à distribuição. O script não usa Gradle, adb, Java, SDK, rede ou bibliotecas extras.

O ZIP é interpretado e validado com Node: rejeita caminhos absolutos/traversal, separadores perigosos, nomes reservados e conflitos, links, entradas especiais, compressão não suportada, CRC ou tamanhos incorretos e ZIPs acima dos limites; apenas arquivos nativos esperados vão para a pasta temporária exclusiva. Os assets históricos não são mesclados: só a build `dist/` validada entra em `app/src/main/assets/`. São preservados Java, recursos nativos do ícone, manifest e configuração Gradle necessária; o rótulo e ID do derivado são alterados explicitamente. O workflow antigo de geração automática de APK, testes antigos de conteúdo e scripts de build históricos **não** são copiados.

O arquivo `ANDROID-PREVIEW.json` registra hashes SHA-256 da referência e da árvore dos assets web, identificadores e assets verificados, e `apkGenerated: false`. Não inclui dados pessoais ou credenciais.

## Contrato de revisão Android

- Namespace Java histórico: `com.tracker.app`. ID separado do projeto preview: `com.tracker.app.preview` (o `FileProvider` já usa o placeholder `${applicationId}`). Isso evita atualizar/substituir o aplicativo antigo e separa o armazenamento do WebView. Não migra os registros automaticamente; depois de autorização, use exportação/importação exercitada em dados de teste.
- VersionCode histórico 4 preservado; VersionName dev `0.4.0-studio-preview`. Rótulo “Tracker Studio Preview”.
- A variante release é desabilitada no projeto derivado; a futura variante debug usará apenas a assinatura de depuração padrão da máquina. Nenhuma chave criada, copiada ou solicitada.
- A referência declara Android Gradle Plugin 9.5.0, compileSdk 37, targetSdk 36, minSdk 24 e Java 17. São requisitos da **referência**, não confirmação de compatibilidade ou disponibilidade. Antes de gerar qualquer APK ou sincronizar Gradle, confirmar versões suportadas de AGP/Gradle/JDK/SDK nas [notas oficiais do Android Gradle Plugin](https://developer.android.com/build/releases/gradle-plugin) e instalar somente versões oficiais compatíveis. Não executar o PowerShell histórico de download/versões automaticamente.
- No futuro abrir a pasta gerada no Android Studio, revisar Gradle e código Java antes de qualquer build, e validar o fluxo debug em emulador de teste. Nenhuma promessa de compilação Java, Android SDK, assinatura, instalação ou distribuição nesta etapa.

## WebView, backup e calendário: revisão antes de APK

O Java histórico usa [WebViewAssetLoader](https://developer.android.com/reference/androidx/webkit/WebViewAssetLoader) para servir os assets locais de `https://appassets.androidplatform.net/index.html`, mantém o WebView com acesso direto a `file://` desativado e abre destinos externos em aplicativos apropriados. A build atual deve conservar URLs relativas (`base: './'`), sem carregar scripts ou frames externos; a consulta meteorológica é opcional e deve ocorrer sem enviar registros/páginas. [Segurança de bridges WebView](https://developer.android.com/privacy-and-security/risks/insecure-webview-native-bridges): antes de uso pessoal, auditar allowlist de navegação/frames HTTPS, CSP e APIs Java, não aceitar conteúdo HTML/JS arbitrário que pudesse chamar a bridge, não ampliar permissões de arquivo.

**Backups JSON:** o wrapper anterior já possui `TrackerNative.saveBackup(filename, base64)`, que abre o seletor do Android e atualmente força extensão `.json`. O protótipo atual passou a ter o helper web `nativeFileExport`, que detecta `TrackerNative.saveBackup` para JSON e mantém o fallback web. A integração real ainda precisa de teste no WebView; validar codificação UTF-8/base64, JSON normal/protegido e seleção/cancelamento do destino. Validar limites tanto em JS como Java, não solicitar armazenamento global, sanitizar nome/extensão, tratar cancelamento e erro claramente. O histórico aceita até 100.000.000 caracteres base64; antes da APK, adotar limite de produto mais baixo e alinhado ao tamanho máximo do backup. Para novos métodos, preferir [ponte com restrição de origem](https://developer.android.com/develop/ui/views/layout/webapps/native-api-access-jsbridge) em dispositivos compatíveis. Não compartilhar a bridge com sites não confiáveis.

**Calendário ICS:** não reutilizar `saveBackup` sem alteração, porque muda MIME/extensão para JSON. O helper web aceita uma futura bridge `saveFile(filename, mime, base64)` opcional. Proposta Android: implementar essa API estreita para exportar apenas `.ics` (`text/calendar`) e `.json` (`application/json`), usando [ACTION_CREATE_DOCUMENT](https://developer.android.com/training/data-storage/shared/documents-files). O usuário escolhe o arquivo e o destino; depois importa o ICS no calendário de preferência. Não pedir acesso total ao calendário, nem agendar aviso sem consentimento. Manter escolha de exportar aniversários/avisos e mensagens neutras na tela bloqueada.

**Lembretes nativos (etapa futura):** não adicionados a esta preparação. Após aceite explícito do usuário, desenhar configuração por tipo de lembrete, canal de notificação, horário e botão desativar. Em Android 13+ a permissão [POST_NOTIFICATIONS](https://developer.android.com/develop/ui/compose/notifications/notification-permission) é solicitada apenas ao ativar avisos. Distinguir lembretes aproximados (tarefas persistentes compatíveis com políticas de bateria) de horários exatos que exigem análise e permissões adicionais. Respeitar recusa/revogação e não divulgar conteúdo íntimo nas notificações. Nenhum agendamento ou permissão é acrescentado agora. A equipe web também preparou o retorno `TrackerUIBack()`; adaptar o tratamento do botão Voltar da Activity após avaliar o contrato, dando prioridade a fechar modais/edição e confirmando antes de fechar a Activity quando necessário.

## Checklist antes de uma APK real

1. Validar cena/câmera, capa e virada de folhas com toque/rotação, legenda cor + emoji, editor de fotos, teclado e áreas seguras em tamanhos Android.
2. Testar abertura sem rede, assets locais, armazenamento persistente entre reinícios; clima offline deve sinalizar indisponibilidade/último dado.
3. Testar picker da galeria/câmera e cancelamento, exportar/importar em JSON e JSON protegido, validar ICS com calendário escolhido. Não usar dados reais em emulador.
4. Validar segurança do WebView e bridge; não permitir execução de HTML/JS importado. Confirmar que debug/prod estão separados e nunca sobrescrever instalação antiga.
5. Só após a aprovação visual/funcional e confirmação de versões SDK/Gradle, compilar uma variante debug para devida revisão. Uma versão assinada/release exige consentimento e planejamento separado.

Referências oficiais adicionais: [conteúdo local no WebView](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content), [variantes e assinatura](https://developer.android.com/build/build-variants), [API de variantes AGP](https://developer.android.com/build/extend-agp).
