# Workflow de desenvolvimento do Tracker

## Objetivo

Separar design, implementação, revisão e release. O APK não deve ser reconstruído para cada ajuste de interface.

## Ferramentas

- **Figma:** exploração visual, telas, componentes e protótipos de interação.
- **GitHub:** repositório, issues, branches, Pull Requests e histórico.
- **GitHub Codespaces:** ambiente de desenvolvimento remoto no navegador.
- **Copilot:** assistência de código dentro do repositório.
- **Vite:** servidor de desenvolvimento com HMR e build web.
- **GitHub Actions:** testes e build automático em push/PR.
- **Android + Capacitor:** teste nativo e APK somente após aprovar uma versão.

## Ciclo por funcionalidade

1. **Brief:** registrar o problema, usuário, fluxo e critérios de aceite em uma Issue.
2. **Design:** criar/atualizar frame no Figma e revisar o fluxo em protótipo.
3. **Branch:** criar `feature/<nome-curto>` a partir de `main`.
4. **Implementação:** Copilot implementa a menor unidade funcional possível.
5. **Preview:** executar `npm run dev` e revisar desktop + mobile na porta 5173.
6. **Testes:** executar `npm test`, `npm run build` e os testes manuais do fluxo.
7. **PR:** anexar screenshots/gravação, resumo, testes e limitações.
8. **Review:** revisar UX, código, armazenamento e acessibilidade.
9. **Merge:** integrar após CI verde.
10. **Release:** agrupar mudanças aprovadas e só então atualizar o wrapper Android e gerar APK.

## Branches

- `main`: versão de protótipo considerada estável.
- `redesign/virtual-desk`: branch inicial da nova experiência.
- `feature/*`: recursos discretos.
- `fix/*`: correções isoladas.

Evite trabalhar diretamente na `main`. Não misture correção do APK Android v0.4 com a reestruturação da mesa.

## Como usar Codespaces

1. Abra o repositório no GitHub.
2. Use **Code → Codespaces → Create codespace on main**.
3. Aguarde o `postCreateCommand` (`npm install`).
4. Execute `npm run dev` no terminal.
5. Abra a aba **Ports** e acesse a porta 5173. O `.devcontainer` já indica encaminhamento automático.
6. Ao editar e salvar `src/`, o Vite atualiza a prévia por HMR.
7. Abra o endereço encaminhado no celular para validar a composição responsiva. Para testes com recursos nativos, use um aparelho conectado e a configuração de Live Reload do Capacitor, não o preview web comum.

## O que deve ser validado no preview

- Hierarquia visual e legibilidade.
- Toques/gestos e alvos de toque.
- Navegação mesa → caderno → página → voltar.
- Modo normal versus modo decoração.
- Arrastar e ajustar objetos.
- Criação/edição de cadernos e páginas.
- Salvamento após atualizar a página.
- Backup e restauração.
- Layout em 390 px, 768 px e desktop.

## Quando gerar APK

Gerar APK somente quando:
- um conjunto de funcionalidades estiver aprovado no preview;
- CI estiver verde;
- os fluxos relevantes forem testados em aparelho Android;
- houver mudanças que precisam ser empacotadas no app, ou existir uma versão candidata a release.

Alterações web podem ser iteradas no preview sem reconstruir o APK a cada ajuste. Para testar mudanças web diretamente no WebView de desenvolvimento, será usada a configuração de Live Reload do Capacitor numa rede de desenvolvimento confiável.
