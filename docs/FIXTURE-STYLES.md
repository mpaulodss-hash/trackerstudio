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

## Ateliê de molduras e relógios
Os modelos digitais Rosé, Coração e Laço de pérola usam três novos corpos de relógio originais, de esmalte, cerâmica e pérola. Cada mostrador recebe a hora e a data diretamente do relógio local (texto HTML atualizado em tempo real), preservando o acabamento da arte. As três molduras Rococó Pérola, Veludo lilás e Rosinhas em relevo também foram criadas como sprites transparentes de textura realista, com proporções naturais.

Selecione o mural em modo de decoração. No painel do ateliê, escolha material, cantos, espessura (4–16%) e cor; alterar material/cantos/espessura ativa Minha moldura. As fotos, lembretes e atalhos não são redesenhados, movidos ou excluídos. O modelo pode ser trocado depois, preservando o desenho personalizado.

Para uma moldura autoral, escolha PNG/WebP local com uma abertura central transparente, de proporção quadrada ou horizontal (0,85 a 3:1). O app compacta a arte localmente, identifica a região transparente conectada ao centro, rejeita aberturas conectadas à borda externa e encontra o maior retângulo seguro dentro dela. A imagem mantém sua proporção e o mural ocupa o vão detectado. Arquivos sem abertura central suficiente são recusados com indicação para selecionar outra arte. Não há upload a servidor; a cópia participa dos limites compartilhados de armazenamento e do backup. Trocar o modelo não apaga a arte autoral; sua retirada é uma ação explícita e separada. Migrações e importações validam os dados e nunca substituem silenciosamente uma moldura antiga por uma arte inválida.

As seis novas artes `room-fixture-clock-{rose,heart,bow}.webp` e `room-fixture-wall-{pearl,velvet,floral}.webp` compõem uma segunda prancha pictórica transparente original, recortada e comprimida em WebP. Relógios preservam aberturas de visores e molduras mantêm o painel de linho separado da decoração funcional.

## Mural funcional: prévia e arranjo
O mural no cenário usa as coordenadas percentuais registradas em `life.board.wallLayout` (fotos, checklist e aniversários). A edição está disponível no ateliê do mural e na página Mural, com a mesma moldura, abertura, textura de parede, imagens e atalhos visuais que aparecem no cenário. Cada painel pode ser movido por arraste, redimensionado pelo canto inferior direito ou ajustado por posição/largura/altura numéricas. O editor impede sobreposições que tornariam funções inacessíveis. Os arranjos rápidos Fotos acima, Fotos à esquerda, Fotos à direita e Post-its maiores também permitem trocar a composição sem excluir nada. As fotos e cartões preservam suas posições e larguras registradas em uma miniatura dentro do módulo de inspirações. A aparência/posição dos painéis é guardada localmente e incluída nos backups, sem modificar fotos, lembretes ou aniversários.

O painel de prévia utiliza o próprio sprite da moldura (inclusive autoral), a abertura calculada, o mesmo renderizador da parede e as coordenadas percentuais da composição. Na mesa virtual, o modo decorar mantém os atalhos inertes; no uso normal os botões abrem suas funções reais. Controles de teclado: selecionar painel com Tab/Enter, setas para deslocar, Shift+setas para ajustar dimensões; campos de tamanho e posição também disponíveis.

Quatro novos relógios originais: Porcelana florida e Celestial (analógicos com ponteiros calculados pelo relógio local), Flip vintage de nogueira (visores separados de hora/minuto e divisória mecânica decorativa) e Digital Retrô Menta. Os quatro corpos WebP foram gerados como uma prancha transparente e recortados preservando alfa, com mostradores em branco que recebem hora real. Os mostradores digitais mantêm a data atual pelo mesmo atualizador já usado no ambiente. Não há reprodução de números pintados ou relógios fictícios.
