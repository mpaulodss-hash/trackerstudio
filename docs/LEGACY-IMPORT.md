# Importação segura de backups do Tracker Android v0.4

## Como usar
No aplicativo Tracker Android antigo, use **Exportar backup** e guarde o arquivo `.json` escolhido no Android. Não desinstale o aplicativo antigo nem descarte o arquivo. A função de importação do Mesa Viva reconhece esse JSON, oferece uma revisão e converte os trackers em um novo caderno **Trackers importados**. A integração deve solicitar confirmação antes de acrescentá-lo e manter os demais cadernos intactos.

O conversor é puro: não lê nenhum armazenamento, não abre o APK antigo, não consulta IndexedDB/localStorage, não altera o arquivo de origem, não importa automaticamente dados de ciclo e não acessa URLs externas. A arquitetura real anterior foi conferida no código de referência versionado em `reference/tracker-android-v0.4-source.zip`, em `app/src/main/assets/core.js` e `app.js`. O formato original de exportação é:
```json
{"app":"tracker","version":1,"exportedAt":"...","trackers":[{"id":"...","title":"...","year":2026,"tags":[{"id":"...","label":"...","color":"#d58fa1","symbol":"♡"}],"entries":{"2026-01-01":{"tags":["..."],"value":"7,5","note":"..."}}}],"activeId":"..."}
```
Também é reconhecido o objeto de estado antigo `{trackers,activeId}` e o array de trackers que o importador do próprio APK aceitava. Nenhum dado real foi usado nos testes.

## Preservação e adaptações
- Cada tracker reconhecido se torna uma página editável do novo caderno, com IDs sem colisão em relação aos IDs já existentes. O ano de visualização permanece quando suportado (1900–2100); caso contrário, escolhemos o ano válido mais recente que contém registros ou o ano atual. A mesma página guarda registros válidos de todos os anos, sem transferir uma data para outro dia/ano.
- Até oito legendas ficam ativas. As restantes ficam arquivadas, e suas marcações históricas são mantidas. IDs duplicados antigos passam a apontar para todas as legendas correspondentes, reproduzindo a interpretação do aplicativo antigo. IDs órfãos recebem legendas arquivadas explicitamente descritas como antigas, sem adivinhar seu significado. Sem definição de legenda, uma opção neutra editável aparece, sem inventar marcações.
- Datas impossíveis/fora do intervalo ou itens incompatíveis com a grade não são falsificados. Registros reconhecíveis que não entraram na grade, notas completas que ultrapassam o limite e adaptações ficam na página editável **Revisão da importação**. O relatório inclui contagens de avisos e itens não transferidos.
- Números simples com ponto ou vírgula decimal, incluindo zero, são importados para o campo numérico. Valores textuais, unidades, horas ou valores fora do intervalo numérico permanecem nas observações, com o rótulo do campo antigo. Textos antigos longos são limitados pelos campos atuais e indicados integralmente na página de revisão até o orçamento de texto da revisão.
- Cores, tipo de preenchimento, fonte e papel são usados conforme os equivalentes do editor atual. Texturas sem equivalente são aproximadas; a cor e intensidade originais são anotadas. Símbolos fora do catálogo atual se tornam objetos de texto editáveis. Os adesivos continuam independentes e têm sua posição, dimensão, rotação, opacidade e ordenação adaptadas à folha diferente.
- Apenas imagens PNG, JPEG ou WebP em data URL com assinatura e dimensões reconhecíveis, dentro dos limites, são incluídas. A imagem do cabeçalho vira elemento de imagem; a foto original de referência vira imagem editável ou, se couber apenas no limite de plano de fundo, fundo translúcido. Imagens remotas, formatos não suportados (por exemplo SVG/GIF), dados inválidos ou arquivos grandes são relatados, não baixados. A imagem original não é modificada. Não há conversão/compressão silenciosa.
- Os limites atuais são preservados: até 499 trackers por importação (reservando a última página para revisão), 5.000 registros válidos por tracker, 8 legendas ativas e limites de 32 objetos por página, 160.000 caracteres por imagem, 260.000 para fundo e 1,6 milhão de caracteres de imagens no orçamento global. Limites de defesa também restringem os IDs/tags de backups anômalos e a página de revisão a cerca de 320 mil caracteres. O relatório distingue limites e lembretes de verificação. Em caso de omissões, mantenha o JSON original como referência completa; relatar não é o mesmo que transferir o conteúdo.

## Contrato técnico
`isLegacyTrackerBackup(raw)` diferencia o formato antigo do formato Mesa Viva. Se reconhecido, chamar:
```js
const {notebook, report}=convertLegacyTrackerBackup(parsed,{
  now: new Date(),
  existingIds: new Set([...bookIds,...allPageIds]),
  imageBudget: remainingGlobalImageChars
});
```
O conversor não escreve em store. A integração deve computar o espaço disponível considerando as imagens existentes, apresentar a prévia `report` e acrescentar o caderno **atomicamente** somente após confirmação. Em erro de capacidade, não modifique o estado. Não reutilize o fluxo de restauração que substitui todo o banco de dados.

`report` fornece `sourceTrackers`, `importedTrackers`, `skippedTrackers`, `pages`, `sourceEntries`, `importedEntries`, `skippedEntries`, `emptyEntries`, `sourceImages`, `importedImages`, `skippedImages`, `imageChars`, `archivedLegends`, `orphanLegends`, `warnings` (textos para a prévia), `warningDetails` (código e contagem), `recoveryPageId` e `activePageId` sugerida. 
