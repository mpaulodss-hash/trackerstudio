# Cadernos coordenados com o ambiente

As cinco inspirações (Rosé, Clean, Medieval, Magia e Clássico ilustrado) produzem capas em materiais, fontes, camadas e encadernações já existentes, e páginas tracker com papéis, título, legenda e decoração editáveis. Nenhum conteúdo é criado automaticamente. A escolha do ambiente é somente uma sugestão inicial para um caderno novo.

- `createNotebookKitDefaults(kit)`: proposta nova, com `styleKit`, capa, material, símbolo, camadas e acabamento.
- `createJournalKitDefaults(kit)`: layout independente e editável de página tracker; não gera registros.
- `normalizeNotebookKit(raw,null)`: id conhecido ou null. Uma escolha antiga ausente não deve reclassificar um caderno existente.
- `renderNotebookKitPicker(book.styleKit)`: controle no ateliê, com seletor `notebookKitChoice` e campo oculto `styleKit`.
- `applyNotebookKitToForm(form,kit)`: altera materiais, cores e encadernação no rascunho atual, preservando camadas. O botão explícito `data-cover-command="apply-kit"` chama essa função e repinta a prévia, sem persistir antes de salvar. A opção `replaceLayers:true` existe para criação de novo rascunho ou decisão explícita específica, nunca como padrão de edição.
- `applyNotebookKitToDraft(book,kit)`: equivalente puro, preservando páginas e camadas.

## Integração sem alterar dados anteriores
1. Em novo caderno, forneça `{title:'Novo caderno',...createNotebookKitDefaults(activeScene(state).kit)}` à prévia; mantenha a proposta editável. Acrescente o seletor do kit ao ateliê e salve somente se o usuário confirmar o formulário.
2. Preserve `styleKit` quando for uma escolha válida no cleanNotebook. Não aplique o kit implicitamente na normalização, importação, atualização do ambiente ou renderização de um caderno existente.
3. Na criação de página tracker, use `createJournalKitDefaults(input.styleKit||current.styleKit||activeScene(state).kit)`; nas páginas existentes mantenha o journal original. Outros tipos de folha ainda usam sua interface própria.
4. O padrão do ambiente pode mudar; a pessoa pode escolher qualquer kit, cor, fonte, material, camada e encadernação independentemente. O botão de aplicação não apaga títulos, fotografias, adesivos ou outros elementos existentes.
5. Todos os dados editáveis gerados são suportados pelos normalizadores atuais. O módulo não envia informação, não cria imagens externas e não escreve no store.
