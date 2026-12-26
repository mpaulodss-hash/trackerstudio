# Biblioteca pessoal de elementos

## Uso

O menu Elementos guarda imagens e adesivos para reutilizar em capas e páginas. É possível importar PNG/JPG/WebP de até 15 MB, atribuir um nome e tags, pesquisar, filtrar, editar o nome e as tags, e excluir itens. A imagem é comprimida localmente e não enviada a um servidor.

Para uma foto/desenho com fundo uniforme, escolha o tipo adesivo ou use "Criar adesivo" em uma imagem já guardada. O recorte usa a rotina existente de remoção de fundo conectado às bordas, baseada nas cores dos cantos. É possível ajustar a sensibilidade e conferir a prévia transparente; nada é salvo até clicar em Guardar elemento. Não é uma segmentação por IA e não garante bons resultados em fundos complexos. A imagem original da biblioteca fica intacta ao criar um adesivo derivado. Uma imagem já recortada pode ser reutilizada, mas pixels removidos não podem ser recuperados sem a original.

## Consistência

Cada elemento é armazenado em life.assets.items, com id, name, tags, kind, src, ratio, createdAt, updatedAt. O limite local de 145 mil caracteres por imagem é propositalmente menor que o limite de 160 mil da imagem em uma página do journal. A biblioteca comporta até 60 elementos e 850 mil caracteres no total, além do orçamento global compartilhado no store. A imagem de uma camada pode ser enviada para a biblioteca com prepareAssetImage, e as capas/páginas podem copiar um elemento por renderAssetPicker.

O usuário opta por cada cópia; o editor recebe os bytes da imagem e a proporção, sem vínculo de remoção. Excluir o item na biblioteca não retira elementos que já decoram os cadernos. A escolha prioriza não perder decoração existente; cópias ocupam espaço também. Mudanças nas tags e no nome não alteram as cópias.

## Validação

Testes da coleção incluem normalização segura, pesquisa sem acentos, CRUD, limites estritos de imagem, filtro por tipo, textos escapados e atributos de integração do seletor. Não há solicitação de rede, telemetria ou envio de fotos. A verificação visual da importação e do recorte depende de rodar a versão integrada em um navegador.
