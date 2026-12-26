# Mural magnético & pequenos rituais

## Decisões de experiência

- Mural Rosé como entrada funcional da mesa: quadro magnético editável; cartões independentes de vision board, fotos favoritas e bilhetes. Moldura, cor, posição, largura e inclinação são ajustáveis; fotos são selecionadas, redimensionadas e compactadas no aparelho. Nada é enviado para um serviço externo.
- O checklist e o bolo de aniversário são portas para suas áreas dedicadas, além dos atalhos no menu. Não são botões simulados. O post-it de aniversários mostra o total e os primeiros nomes do dia, caso existam. Na área de lembretes, data é opcional, conclusão é reversível e o filtro separa hoje, datas anteriores, próximas, sem data e concluídas; não há "streak" nem linguagem acusatória.
- Cadastro de aniversários com dia e mês, ano opcional para idade, grau de vínculo livre e cor personalizada. Próximos eventos calculados pelo calendário local, inclusive a passagem de dezembro a janeiro. Para 29/02 adotamos 28/02 em ano comum, com explicação no app. Não há contatos ou aniversários fictícios.
- Avisos são exibidos na interface enquanto o app está aberto. Não há envio de push nem agendamento de sistema no protótipo. Isso evita prometer lembretes com o app fechado.
- Exclusão dos cartões, lembretes e aniversários tem desfazer na interface. Guardar muda somente a seção board. O modelo é normalizado para aceitar backups antigos sem criação automática de dados.

## Pesquisa aplicada

1. [Apple Human Interface Guidelines — Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles): acesso direto às funções e feedback reversível; aplicar ao mural físico em vez de navegação exclusivamente por menus.
2. [Apple Human Interface Guidelines — Entering data](https://developer.apple.com/design/human-interface-guidelines/entering-data): campos de formulário claros, dados opcionais só quando necessários. Ano de nascimento não é exigido.
3. [Microsoft To Do — due dates and reminders](https://support.microsoft.com/en-us/todo/add-due-dates-and-reminders-in-microsoft-to-do): organizar lembretes por data, reduzir o caminho para itens planejados e diferenciar concluídos. O Tracker adapta esses princípios sem inventar notificações.
4. [Apple Human Interface Guidelines — Widgets](https://developer.apple.com/design/human-interface-guidelines/widgets): visão de relance e acesso ao detalhe; aniversário como aviso discreto próximo ao mural, sem alertas interruptivos.
5. [MDN — HTMLCanvasElement.toDataURL](https://developer.mozilla.org/pt-BR/docs/Web/API/HTMLCanvasElement/toDataURL): recodificação local de fotos PNG/JPG/WebP em tamanho limitado, removendo metadados originais no processo; sem chamadas de rede.

## Integração e limites

- Seção life.board no estado local; o normalizador não exige migração manual. boardImageChars deve entrar no orçamento de imagens compartilhado do armazenamento.
- Até 16 elementos de mural, 240 lembretes, 240 aniversários; máximo 175 mil caracteres por imagem e 1,1 milhão de caracteres para imagens no mural. Formatos URI permitidos: PNG/JPEG/WebP. Imagens maiores são compactadas; exceeding budget é tratado com aviso para retirar uma imagem, sem upload nem perda silenciosa de dados através da interface.
- No cenário, renderWallBoard(section) retorna contêiner sem posicionamento absoluto; o renderizador de cena coloca esse objeto no local da parede. Seus três botões usam os atalhos open-life/board, reminders, birthdays. Não envolver o contêiner do mural em um botão, porque os elementos já são interativos.
- A interface do mural detalhado permite arrastar cartões no quadro (mouse/toque), controles numéricos, acabamento da moldura e atalhos com listas completas. Importação de imagem é testável em navegador com arquivo neutro criado para teste; testes de unidade não substituem validação visual.
