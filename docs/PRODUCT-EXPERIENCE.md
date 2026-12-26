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
