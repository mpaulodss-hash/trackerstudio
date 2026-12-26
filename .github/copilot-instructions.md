# Tracker Studio · instruções para Copilot

## Produto
Tracker é um ambiente pessoal de cadernos digitais. A primeira experiência é uma mesa minimalista em perspectiva de quem está sentado diante dela, com interação híbrida: no uso normal os objetos abrem funcionalidades; no modo decoração podem ser movidos e ajustados.

## Regras obrigatórias
- Preserve o funcionamento offline-first e o armazenamento local.
- Não adicione autenticação, backend, telemetria ou dependências externas sem uma issue aprovada.
- Não substitua bibliotecas, arquitetura ou estilos globais sem explicar o motivo e o impacto.
- Não edite arquivos de referência em `reference/`.
- Não gere APK em cada alteração. O build Android é uma etapa de release aprovada.
- Use `src/core/store.js` como única fonte de persistência do protótipo. Toda alteração de schema deve incrementar `SCHEMA_VERSION` e incluir migração/teste.
- Textos de interface em português brasileiro; nomes de código em inglês.
- Componentes visuais devem ser responsivos, acessíveis e operáveis por toque e teclado.
- Evite dependência de fontes ou imagens remotas. Assets essenciais ficam em `public/assets/`.
- Não use dados pessoais reais em exemplos. Os dados atuais são demonstrativos.

## Estrutura
- `src/core/`: domínio, persistência e datas.
- `src/scene/`: cena da mesa e interações de objetos.
- `src/features/`: fluxos específicos como cadernos e páginas.
- `src/ui/`: componentes e ícones comuns.
- `tests/`: testes Node nativos sem dependências adicionais.
- `docs/`: decisões, workflow e roadmap.

## Processo para cada tarefa
1. Ler a issue e identificar critérios de aceite.
2. Criar branch `feature/<nome-curto>` ou `redesign/<nome-curto>`.
3. Implementar a menor mudança funcional possível.
4. Adicionar/ajustar testes.
5. Executar `npm test` e `npm run build`.
6. Verificar preview em desktop e viewport móvel.
7. Resumir arquivos alterados, testes, limitações e screenshots no PR.

## Critérios visuais
- Linguagem minimalista, acolhedora e editorial; evitar estética genérica de dashboard/IA.
- Fundo marfim, madeira clara, verde sálvia e tipografia discreta.
- Espaçamento generoso e hierarquia consistente.
- Não adicionar gradientes decorativos, cartões redundantes ou emojis indiscriminadamente.
- A mesa é um espaço interativo; cada objeto clicável precisa ter ação clara e estado de edição separado.
