# Mobiliário personalizável

No cenário editável, entre em **Decorar mesa** e toque em uma peça. O seletor mostra o modelo atual, navegação anterior/próximo e uma cor nativa. Tocar novamente na peça selecionada troca o modelo; arrastar a peça continua a mover sua posição. A cor não destrói a imagem original: é aplicada por uma camada de composição que usa a transparência e a luminosidade do próprio material. A opção **Original** remove a cor personalizada.

## Modelos
- Estante: madeira clássica, arco de nogueira, provençal.
- Janela: madeira clássica, arco, bronze, quatro painéis (paisagem e previsão interativas em todos).
- Moldura do mural: madeira, dourada com ornamentos, blush rosado (fotos/atalhos continuam interativos).
- Calendário: relógio analógico, digital com hora e data reais, calendário de folhas com dia/mês reais.

Os identificadores e cores são validados durante a migração/backups, independentes das coordenadas, escala e rotação. Uma troca de kit simples preserva a personalização. Só a restauração de cenário escolhe os modelos iniciais de acordo com o kit, sem alterar cadernos/registros.

## Origem e renderização
Os seis sprites WebP em `public/assets/room-fixture-*.webp` foram obtidos por geração de uma prancha transparente personalizada, recortada célula por célula preservando alfa. As molduras de janela têm vãos transparentes para integrar a paisagem atual. O banco de variantes aponta apenas para arquivos locais conhecidos. Na falha de carregamento, a representação vetorial continua disponível. O relógio digital e o calendário são HTML/CSS para manter o texto vivo, não imagens estáticas de uma hora ou data. Os ponteiros do relógio analógico e as alternativas digitais são atualizados pelo mesmo relógio local já usado pelo app.
