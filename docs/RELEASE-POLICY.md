# Política de APK / release

## Não gerar APK a cada ajuste

Alterações de conteúdo web, CSS, composição e interação devem ser trabalhadas no preview de Vite. O APK só é atualizado quando um marco funcional for aprovado ou quando uma alteração nativa exigir recompilação.

## Marcos previstos

- Protótipo mesa: validar visual e interação via web preview.
- Cadernos: validar fluxos web e armazenamento.
- Editor: validar canvas/gestos no browser e Android.
- Integração nativa: compilar APK de teste em marcos de integração.
- Release candidata: executar teste manual completo, backup/restore e matriz de dispositivos.

## Assinatura e dados

- APK debug é apenas para desenvolvimento.
- Antes de distribuição, criar chave de assinatura de release e armazenar credenciais em secrets apropriados, nunca no repositório.
- Definir migração de banco e backup antes de substituir a versão atual.
- Não compartilhar APK com dados de teste pessoais embutidos.
