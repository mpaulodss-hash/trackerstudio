# Primeira tarefa para Copilot: preparar a cena sem quebrar o protótipo

## Contexto
Leia `README.md`, `docs/TECH-DECISIONS.md`, `docs/ROADMAP.md` e `.github/copilot-instructions.md`.

## Objetivo
Auditar o protótipo v0.1 e preparar a cena para uma próxima fase, sem implementar ainda grandes mudanças visuais.

## Tarefas
1. Mapear os pontos atuais de renderização e interação da mesa.
2. Identificar qualquer regra de estado que ainda esteja dentro de `src/main.js` e propor separação em módulos pequenos.
3. Propor uma interface abstrata para objetos da cena (`id`, `type`, `x`, `y`, `scale`, `rotation`, `visible`, `zIndex`).
4. Escrever testes para validação de limites e persistência dessa interface, sem adicionar biblioteca de canvas ainda.
5. Corrigir bugs encontrados no protótipo sem alterar a direção visual aprovada.
6. Atualizar `docs/TECH-DECISIONS.md` com recomendações e limitações.

## Não fazer
- Não migrar para React/Vue.
- Não adicionar Konva/Fabric/Pixi nesta tarefa.
- Não alterar a estrutura Android atual.
- Não integrar backend, autenticação ou cloud storage.
- Não gerar APK.

## Critérios de aceite
- `npm test` passa.
- `npm run build` passa.
- Criação de caderno/página funciona.
- Modo decoração move e salva objetos.
- Backup e importação continuam funcionando.
- Layout desktop e mobile permanece funcional.
- PR contém resumo, screenshots e limitações.
