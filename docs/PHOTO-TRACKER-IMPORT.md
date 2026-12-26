# Importar foto de tracker anual

## Experiência

A página de caderno tem a ação "Importar foto". É possível escolher JPG, PNG ou WebP de até 20 MB. A imagem é decodificada e preparada em uma folha de proporção 7:10 no próprio aparelho. O arquivo comprimido usado como referência tem um limite menor que o limite já existente de fundos do journal; metadados originais da câmera não são copiados pelo canvas.

A técnica de detecção é **assistida**, não uma digitalização semântica/OCR. A projeção de pixels escuros procura picos regulares nos dois eixos, testa 12/13 colunas e 31/32 linhas e verifica se os traços se cruzam no mesmo retângulo. Quando a foto sugere uma grade 12x31 (somente células de dados), o editor reserva espaço adicional para os cabeçalhos de meses/dias; quando é 13x32, usa a grade completa. A detecção só propõe uma caixa; o usuário pode alterar o tamanho e a posição da grade, título e legenda por arrastar/redimensionar ou editar as coordenadas. Fotos inclinadas, quadriculados decorativos, sombras, páginas curvas, linhas pontilhadas e grids coloridos podem não funcionar. Nesse caso o ajuste manual continua disponível. Mesmo se houver uma sugestão, deve ser conferida.

O usuário informa o título, o ano e as legendas manualmente, inclusive cor, símbolo e forma de marcação. A nova página continua tendo todos os controles de edição do journal, e não contém registros de dias. O fundo pode ficar como referência removível e com opacidade escolhida, ou a foto pode ser descartada ao criar a página. A referência não aciona marcações; dias antigos precisam ser anotados conscientemente.

## Privacidade e arquitetura

Sem envio de imagens, armazenamento de terceiros, API ou OCR. O rascunho existe apenas enquanto o modal está aberto e é descartado no fechamento; só a confirmação chama a criação atômica de uma nova página, sem alterar nenhum tracker anterior. O limite global de imagens e o tratamento de falhas da persistência devem ser aplicados no store. O payload contém `title`, `layout` e `tracker`, nunca entradas inferidas.

## Limitações e testes

Os testes unitários usam imagens sintéticas e exercitam grade 13x32, grade 12x31 sem cabeçalhos, papel vazio/pautado, limites do editor e validação do payload. A detecção não é uma promessa de reconhecimento de todas as folhas. A qualidade visual e fotos reais devem ser avaliadas manualmente em desktop/celular.
