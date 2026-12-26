# Tracker — um cantinho para ser você

## Norte do produto
Marcos quer que a experiência se inspire no topo da pirâmide de Maslow: autorrealização, criatividade, autonomia e expressão pessoal. Isso é uma direção de design, não uma alegação de efeito terapêutico. O objetivo não é cobrar produtividade nem fazer o usuário preencher tudo. É oferecer um lugar íntimo, confortável e próprio, em que registrar, criar e se conhecer seja uma escolha.

Critérios de experiência para cada mudança:
- **Acolhimento:** mesa virtual em primeira pessoa, luz, papelaria, plantas e cores suaves; permitir outros estilos e personalização, sem impor uma estética. Textos gentis, sem julgamento nem punição por dias em branco.
- **Autonomia e identidade:** tudo o que for decorativo deve ser personalizável e reversível. Cadernos e páginas pertencem ao usuário; sem padrões rígidos além do necessário para a funcionalidade.
- **Criatividade:** tratar trackers como objetos de um caderno, não como um painel de métricas genérico. O editor deve tornar possível criar uma página visualmente própria, inclusive com desenhos autorais.
- **Confiança e privacidade:** funcionamento local, histórico preservado, backups e recuperação; não apagar registros ao trocar opções ou estilos. Nenhum envio de imagens ou informações pessoais para fora do aparelho sem escolha expressa.
- **Acessibilidade e conforto:** navegação simples, modo de edição separado de registro, contraste adequado, zoom, controles por toque e teclado, símbolos e nomes além de cor. Tempo e dados sensíveis do usuário são respeitados.
- **Sem pressão:** nada de gamificação compulsória, notificações de culpa ou comparações sociais. A pessoa pode usar o espaço apenas para criar ou descansar.

## Roadmap e estado desta etapa
Esta é a versão web de desenvolvimento, a partir do motor real de trackers validado no PR #1; não é ainda um APK validado. O PR #2 é a primeira edição de páginas do tracker.

| Requisito do projeto | Estado |
|---|---|
| Cadernos independentes, capas, cores, símbolos e mesa interativa | Protótipo funcional; capas e decoração mais livres ainda serão ampliadas |
| Grade anual, dias válidos, registros múltiplos, observações, valor e persistência | Motor funcional; preserva registros antigos |
| Tipos de legenda independentes: cor total, emoji/símbolo sobreposto, ou ambos | Nesta etapa; cores/emojis configuráveis e combináveis no mesmo dia |
| Múltiplas cores no mesmo quadrado (dividido, listrado, degradê) | Nesta etapa |
| Folha estilo bullet journal: papel pontilhado/liso/pautado/grade, cor, título e lettering offline | Nesta etapa |
| Reposicionar título, tabela, legendas em bloco ou separadas; ícones selecionáveis | Nesta etapa |
| Textos, adesivos, imagens locais, posicionamento, redimensionamento, rotação, camadas, desfazer/refazer | Primeira versão no editor de trackers |
| Importar fotos de desenhos, remover fundo, recortar, reutilizar como stickers, desenhar à mão | Importação da galeria nesta etapa; remoção de fundo, câmera/digitalização e biblioteca reutilizável ainda pendentes |
| Importar foto de tracker físico como tabela editável (OCR e geometria) | Pendente |
| Páginas reais de finanças, leitura, metas e demais módulos | Protótipos de interface; implementar mecanismos próprios. Diário tem texto local |
| Janela com clima registrado e estante que reflita livros reais | Elementos demonstrativos da cena; integração pendente |
| Exportação PNG/PDF do layout e backup persistente e robusto de imagens | Backup JSON existente; exportação visual e armazenamento nativo pendentes |
| Aplicativo Android offline instalável, teste de câmera, sensores, toque e desempenho em aparelhos reais | Pendente para esta nova arquitetura, após aprovação da experiência visual |

## Referências de design
- Imagem de tracker físico enviada por Marcos: título manuscrito, grade de 12 meses e 31 dias à esquerda, legendas e decoração à direita, papel pontilhado.
- [Year in Pixels — Silk + Sonder](https://www.silkandsonder.com/blogs/news/how-to-create-use-a-year-in-pixels-page): espaços e cores de uma página anual.
- [My Year in Pixels — Little Cozy Moments](https://littlecozymoments.com/free-my-year-in-pixels-bullet-journal-printable/): aparência de folha A5 para diário criativo.
As referências orientam a composição, sem reutilizar imagens ou copiar um layout comercial literalmente.


## Próxima evolução visual: o caderno é um objeto, não um cartão
A referência principal da cena clean em semi-3D é o ambiente com mesa de madeira clara, luz natural, molduras botânicas, plantas, estante e janela. A referência pastel dos cadernos complementa a direção com capas de tecido, estampas, lombadas, páginas com espessura e elásticos. Evitar copiar o excesso de cartões de uma interface de dashboard. Usar profundidade discreta, sombras naturais, materiais e cores quentes, sem sacrificar legibilidade.

- **Primeiro passe:** capas e páginas com volumes, textura, papel marfim, sombras suaves, tipografia e alvos maiores, consistentes na mesa, biblioteca e caderno aberto. O conteúdo continua acessível e editável.
- **Editor de capas (próxima etapa):** reutilizar a lógica do editor da folha em uma superfície de capa, com título, fontes, padrões, cor, imagem, adesivos e desenho; espessura/lombada/tipo de encadernação como escolhas separadas. O usuário define a combinação; a mesma capa aparece em todos os contextos.
- **Caderno aberto:** transição delicada ao abrir e fechar, índice/páginas com marcadores, possibilidade de arrumar, renomear e reordenar páginas. Um clique/toque abre cada página; modo de edição permanece claramente separado.
- **Mesa semi-3D:** manter a perspectiva em primeira pessoa, materiais naturais e uma iluminação coerente com a referência. Cadernos realmente pousados na mesa, decoração escolhida pelo usuário; nenhum efeito obrigatório que atrapalhe a acessibilidade ou o desempenho em Android. Priorizar recursos offline.
- **Grade acessível:** escala da folha a 100% e visão ajustada coexistem com modo de marcação ampliado (área de toque de pelo menos 44px), sem alterar o desenho salvo. Cada coluna, linha e espaço é ajustável separadamente. Cabeçalhos de meses por inicial, nomes completos nos rótulos acessíveis.


## Correção de proporção e experiência de virar folhas
A moldura posicionável da tabela e a grade interna agora usam classes distintas. O objeto inteiro é ocupado pela grade de 13 por 32 posições, sem que a tabela fique reduzida a uma única célula da própria moldura. O tamanho padrão da folha e da grade é maior. A migração amplia exclusivamente layouts antigos que ainda tinham as dimensões padrão; os layouts personalizados, marcações e legendas permanecem intactos.

A primeira implementação de virada de folha inclui:
- Abrir o caderno pela capa; navegar para a próxima/anterior pelo índice e pelas abas.
- Navegar com setas do teclado e deslizar no contador de folhas, sem interferir com gestos da grade ou o modo de personalização.
- Efeito leve de folha virando com perspectiva e sombra, com respeito à preferência de movimento reduzido. Não é uma animação 3D de malha completa; a futura cena pode elevar o realismo depois do estilo aprovado.
- Manter cada folha, dados e estilo próprios; impedir viradas acidentais enquanto a página está em edição.

Direções de arte em avaliação: Ateliê Botânico (linho, sálvia, marfim, materiais naturais e bordados discretos) e Papelaria Rosé (tons rosados suaves, costuras e fitas, papelaria e adesivos). Ambas mantêm a mesa clean semi-3D como base. Selecionar ou combinar as opções antes da próxima etapa de produção dos elementos gráficos e editor livre de capas.

**Direção escolhida pelo usuário: Papelaria Rosé.** A mesa permanece clean, em madeira clara e luz natural, com capas costuradas e fitas, papel marfim, detalhes de scrapbook e elementos gráficos removíveis. Paletas, materiais e ícones devem continuar sendo escolhas do usuário, não bloqueados pelo tema. Não transformar o app em imagem estática: os elementos interativos devem ser independentes.

### Primeira implementação da Papelaria Rosé
A mesa clean da referência foi incorporada como arte local otimizada; o tema ilustrado anterior continua disponível nas configurações. O cenário fotográfico é uma base fixa, com atalhos para estante, janela, parede, calendário e decoração. Os cadernos e os adornos criados pelo usuário continuam sendo objetos separados, movíveis e com dados próprios; mover a arquitetura/segmentar todos os objetos do fundo será uma etapa posterior.

Os cadernos agora usam um elemento de capa costurada e encadernação com relevo, ilustrado especialmente para o tema e renderizado com cor, textura visual, título, fonte, cor tipográfica, símbolo e adesivo independentes. O editor de capa permite controlar cor livre, tamanho e posição do título e do adorno, com prévia antes de salvar. A mesma capa aparece na mesa, biblioteca e caderno aberto. Laço costurado e flores bordadas são ativos locais que podem ser inseridos separadamente em páginas e no cenário. Nenhuma imagem contém dados pessoais, títulos do usuário ou marcações de calendário gravadas.

Cada folha também aceita um plano de fundo importado do aparelho, à parte das imagens/adesivos arrastáveis. Preencher, conter, esticar ou repetir como textura, opacidade ajustável e desfazer/remover fundo sem alterar registros. O arquivo é processado no próprio dispositivo e integra o backup local, com limites de tamanho para proteger o armazenamento. O modo de marcação ampliado permanece limpo e acessível.

**Decisão do usuário sobre a estrutura:** o caderno é a unidade principal. Cada folha é um tracker/página independente, com o tema e a decoração que o usuário escolher (por exemplo: clima, menstruação, emoções). Não criar esses trackers específicos automaticamente por enquanto. A prioridade é a experiência de passar as folhas e explorar o caderno como um objeto real, com estética acolhedora e animações suaves. O conteúdo e seus registros continuam separados da aparência.

## Ateliê Rosé — personalização por camadas

Referências de pesquisa técnica e de experiência (consultadas em dezembro de 2026):

- [Canva: organização e alinhamento de camadas](https://www.canva.com/help/layer-group-align/): seleção direta, camadas e ordem visual, controles próximos do objeto.
- [Goodnotes: capas personalizadas](https://support.goodnotes.com/hc/en-us/articles/7353696186511-Change-a-notebook-cover-in-Goodnotes): identidade individual por caderno.
- [Konva: selecionar e transformar](https://konvajs.org/docs/select_and_transform/Basic_demo.html) e [histórico](https://konvajs.org/docs/react/Undo-Redo.html); [Fabric.js](https://www.fabricjs.com/docs/core-concepts/): objetos transformáveis e serializáveis.
- [MDN: Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events), [pixel manipulation](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/getImageData) e [CSS perspective](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/perspective).
- [StPageFlip](https://nodlik.github.io/StPageFlip/): virada de folhas HTML, gestos, sombras e cantos; inspira nossa transição sem substituir a página editável.
- [MDN: redução de movimento](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion): alternativa instantânea para quem prefere movimento reduzido.

Decisão arquitetural: preservar o editor HTML e o armazenamento local do protótipo em vez de instalar um segundo motor de canvas agora. Cada capa guarda uma coleção ordenada de camadas independentes em coordenadas proporcionais; uma única renderização do material e das camadas é reaproveitada na mesa, biblioteca e capa ampliada Rosé. O ateliê possui seleção, arraste, redimensionamento, rotação, opacidade, fontes, cor, empilhamento, duplicação, ocultação e histórico da composição. Imagens são processadas e comprimidas no aparelho. A remoção de fundo baseada em cor nas bordas é indicada para desenhos e fundos uniformes; não é um recorte semântico por IA. A edição continua temporária até Salvar. Backups contêm as camadas. A mesa mantém o cenário Rosé, com controles de atmosfera, parede, madeira, ordenação voluntária, objetos e cadernos posicionáveis. Arquitetura fixa da ilustração não é objeto independente; a mesa ilustrada clássica tem componentes separados. A virada usa a folha antiga visual e inerte sobre a nova, com frente/verso e perspectiva, sombras e gesto nos cantos ou contador, sem transformar toques nos registros em viradas.

Próximo passo visual: criar variantes da arquitetura Rosé como elementos transparentes separados (janela, prateleira, quadros, itens de mesa) com superfícies coerentes, evitando misturar clip-art plano e fotografia; ampliar a biblioteca de adesivos e materiais, oferecer recorte semântico opcional offline, e experimentar a curvatura de papel com malha segmentada.
