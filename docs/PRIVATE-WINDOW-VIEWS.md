# Janela viva — coleções e vista pessoal

O usuário pode escolher sete paisagens ilustradas: Cidade, Campo, Praia, Mundo
de magia, Refúgio na floresta, Vila nas montanhas e Jardim florido. Cada uma
tem arte original local de dia e de noite. A luz acompanha o relógio local
(e os horários de nascer/pôr do sol, quando a previsão está disponível).
O clima usa sempre dados Open-Meteo opcionais; o movimento decorativo não é
filmagem nem previsão. Animações suaves são específicas à paisagem —
pássaros, nuvens, água, pétalas, flocos e vaga-lumes — e não alteram os livros,
a posição da janela ou os elementos de interface. Preferências de movimento
reduzido do app e do sistema operacional desativam essas animações.

## Foto pessoal

Na janela > Escolha sua paisagem > Crie sua própria vista, pode-se importar
PNG, JPG ou WebP. A imagem é decodificada e compactada no navegador; o app
guarda uma cópia local de até 280.000 caracteres por imagem codificada.
Nunca é enviada ao serviço de previsão, não se salva o caminho ou o nome do
arquivo, e a recodificação por canvas não conserva metadados do original. É
possível adicionar uma foto noturna separada ou manter somente a principal.
O enquadramento pode preencher a janela ou mostrar a foto inteira, alinhando
ao centro, topo, base, esquerda ou direita. A opção de acompanhar luz/clima
é independente e pode ser desligada. A vista pessoal volta ao selecionar
"Minha vista", mesmo após escolher uma paisagem da coleção ou trocar de
estilo. Excluir a foto noturna não exclui a principal.

As imagens entram no mesmo limite global de armazenamento local e nos
backups do Tracker. Restauração e gravação validam formatos, tamanho e quota.
Um arquivo inválido ou acima do limite não substitui registros existentes.
Não há armazenamento em nuvem nem sincronização de fotos entre aparelhos.

## Imagens originais desta revisão

Geradas com o recurso integrado de geração de imagens, usando prompts
independentes de paisagens realistas e aconchegantes, e edições de noite da
mesma composição. Otimizadas para WebP 1000 × 667 nos seis caminhos locais:

- public/assets/room-view-forest.webp, room-view-forest-night.webp
- public/assets/room-view-winter.webp, room-view-winter-night.webp
- public/assets/room-view-garden.webp, room-view-garden-night.webp

Todas foram abertas e decodificadas para comparação visual. O service worker
inclui os arquivos locais no pacote de navegação offline.
