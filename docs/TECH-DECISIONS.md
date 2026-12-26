# Decisões técnicas (ADRs resumidos)

## ADR-001 · Preview web antes do APK
**Decisão:** desenvolver a UI em ambiente web com Vite e usar Capacitor para a camada Android posteriormente.

**Motivo:** permitir HMR e validação responsiva sem compilar o APK em cada alteração.

**Limite:** preview web não valida recursos nativos como câmera, armazenamento Android ou file picker. Eles serão testados em aparelho em etapa própria.

## ADR-002 · Vite como servidor de desenvolvimento
**Decisão:** usar Vite com template JavaScript sem framework inicialmente.

**Motivo:** HMR, build simples, poucos conceitos e facilidade para Codespaces.

**Compatibilidade:** a documentação atual requer Node.js 20.19+ ou 22.12+; o projeto recomenda Node 22. <https://vite.dev/guide/>

## ADR-003 · DOM/CSS na primeira cena; motor de cena depois de validar UX
**Decisão:** o primeiro protótipo usa objetos DOM com Pointer Events e posições relativas.

**Motivo:** reduzir dependências e validar a interação híbrida antes de investir em um motor de canvas.

**Próximo passo:** avaliar Konva para camadas, transformações, zoom/pan, seleção múltipla e objetos densos; medir em Android intermediário antes de adotar.

## ADR-004 · Persistência local durante o protótipo
**Decisão:** localStorage e backup JSON para prototipagem.

**Motivo:** rápido e suficiente para dados demonstrativos pequenos.

**Limite:** não serve como solução final para fotos grandes, diários e finanças. A produção deve migrar para SQLite + armazenamento de arquivos e definir criptografia/backup.

## ADR-005 · Caderno como entidade independente
**Decisão:** um caderno tem sua identidade, capa, coleção de páginas e categoria; cada página tem tipo e dados próprios.

**Motivo:** permite páginas heterogêneas e cadernos flexíveis sem prender uma funcionalidade a uma categoria fixa.
