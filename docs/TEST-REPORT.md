# Tracker Studio · relatório de validação v0.1

## Resultado

**14 testes Node passaram, 0 falharam.**

## Verificações executadas

| Verificação | Resultado |
|---|---|
| `node --check` nos módulos JavaScript | Aprovado |
| `npm test` | 14/14 aprovados |
| Inicialização e renderização inicial com DOM stub | Aprovado |
| Estado inicial e quatro cadernos | Aprovado |
| Renderização dos cinco hotspots | Aprovado |
| Escapamento de texto de usuário no HTML da cena | Aprovado |
| Criação/persistência de caderno e objeto associado | Aprovado |
| Criação de páginas por caderno | Aprovado |
| Limites de posição/escala/rotação | Aprovado |
| Importação/exportação de backup e rejeição de backup inválido | Aprovado |
| Conversão de deltas de pointer para coordenadas percentuais | Aprovado |
| Limites da movimentação e bounds de tamanho zero | Aprovado |
| Parsing do CSS com tinycss2 | 0 erros sintáticos |
| Parsing de index.html | Sem erros do parser padrão |
| YAML de GitHub Actions e issue template | Válido |
| JSON de package.json e devcontainer.json | Válido |
| Assets SVG/PNG locais | Arquivos válidos |
| Servidor de preview estático | HTTP 200 para index, módulos, CSS, SVG de fundo e ícones |

## Testes não concluídos neste ambiente

1. **Vite production build:** não executado porque Vite não está instalado no contêiner e o acesso ao registry npm falhou/expirou. O projeto configura Vite `8.4.6`; Codespaces e GitHub Actions executarão `npm install` antes do build.
2. **Navegação real em Chromium/Playwright:** o navegador do ambiente bloqueou navegação local com `ERR_BLOCKED_BY_ADMINISTRATOR`. O primeiro render foi testado via DOM stub, mas isso não substitui E2E com navegador.
3. **Toques em aparelho Android físico:** não executado. Deve ser feito depois de abrir a prévia em Codespaces e novamente dentro do WebView/Capacitor quando a integração nativa começar.
4. **Desempenho/FPS e memória:** não medidos; não declarar metas de FPS como atingidas.

## Como completar a validação

- No Codespaces: `npm install`, `npm test`, `npm run build` e `npm run dev`.
- Seguir `docs/MANUAL-QA.md` em desktop e celular.
- Rodar Android Live Reload em aparelho físico para validar toque, rolagem e safe areas.
- Registrar screenshots e bugs em Issues/PR antes do merge.
