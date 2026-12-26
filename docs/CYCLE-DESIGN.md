# Meu ciclo — desenho de produto e segurança

## Escopo
- Recurso opcional, local e inicialmente desativado. Ativar não vincula nenhuma página nem autoriza a exibição na mesa. As estimativas e o resumo íntimo têm consentimentos separados.
- A usuária escolhe explicitamente cada caderno, página de tracker e legenda de início/fluxo. É possível vincular páginas de anos diferentes. Legendas de dor, humor, anotação, TPM e similares não são interpretadas automaticamente.
- Datas de início podem ser lançadas ou corrigidas manualmente. Marcas explícitas de início adjacentes e grupos de fluxo com intervalo de até um dia sem registro são agrupados. A primeira marca de fluxo é um **início inferido**, não um início confirmado. Marcas manuais/explicitamente selecionadas próximas substituem a sugestão de início pelo fluxo. Datas podem ser ignoradas ou restauradas, sem alterar o tracker.
- Não há conta, envio de informação pessoal, telemetria ou chamadas de rede. O módulo persiste em `state.life.cycle`, incluído por decisão de integração no armazenamento e no backup geral. Não é criptografia adicional; compartilhar o backup/tela também pode compartilhar informação íntima. Desativar oculta os dados, apagar zera somente este módulo, nunca o caderno original.

## Calendário e limitações
O primeiro dia de sangramento menstrual é o dia 1. A estimativa usa somente datas válidas observadas/inferidas até hoje. São necessários pelo menos quatro inícios (três intervalos completos), usando no máximo os seis intervalos mais recentes. Calcula-se a mediana, sem remover divergências silenciosamente; se algum intervalo está fora da faixa conservadora de 21 a 35 dias, ou o intervalo máximo menos mínimo excede sete dias, não há estimativa. Esta regra do produto **não diagnostica irregularidade** nem é uma classificação clínica.

A próxima janela orientativa estende o menor/maior intervalo em dois dias; esta margem é heurística, não intervalo de confiança calibrado. Se a janela passa sem novo registro, não se inventa um ciclo. Com base na variabilidade descrita pelo Office on Women's Health (cerca de 7–19 dias entre ovulação e próximo período), a faixa de possível ovulação vai de 19 dias antes da data mínima a sete dias antes da data máxima. A faixa onde a fertilidade pode ocorrer inclui até sete dias anteriores e um posterior, limitada ao ciclo observado corrente. Ela não é um método contraceptivo nem garante que a fertilidade esteja restrita a esse intervalo. Uma janela pré-menstrual meramente contextual começa duas semanas antes do possível início; TPM é definida por sintomas, não pelo calendário.

O título distingue diretamente registrado de estimado, destaca inícios inferidos, nunca confirma ovulação, gravidez ou TPM e não declara dias seguros. A fase lútea ou folicular é somente possível; nos primeiros sete dias sem registro de fluxo, o app não adivinha se o fluxo continua. O recurso não é recomendado como previsão em caso de gestação, pós-parto, amamentação, contracepção hormonal ou perimenopausa, quando é melhor desativar as estimativas. O app não orienta iniciar, interromper ou usar medicamentos, nem substituir a avaliação clínica.

## Referências médicas primárias/autoridades
- [NHS — Periods and fertility in the menstrual cycle](https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/): início como dia 1, variabilidade e impossibilidade de fixar ovulação exclusivamente pelo calendário.
- [Office on Women's Health — Your menstrual cycle](https://womenshealth.gov/menstrual-cycle/your-menstrual-cycle): variabilidade da duração entre ovulação e menstruação e acompanhamento de datas.
- [CDC — Standard Days Method](https://www.cdc.gov/contraception/hcp/usspr/standard-days-method.html): a janela fértil varia mesmo em ciclos regulares; esta ferramenta não implementa o SDM.
- [CDC — Appendix F: Fertility Awareness-Based Methods](https://www.cdc.gov/contraception/hcp/usmec/fertility-awareness-based-methods.html): cautelas em situações reprodutivas e hormonais.
- [NHS — PMS (premenstrual syndrome)](https://www.nhs.uk/conditions/pre-menstrual-syndrome/): sintomas variam entre pessoas e meses; calendário não diagnostica TPM.

## Integração
- `normalizeCycle(raw)`, `renderCycle(section,{state,now})`, `renderCycleDesk(section,state)`, `attachCycle(app,{getState,updateLife,render,showToast})`.
- `renderCycleDesk` devolve uma string vazia sem ambos os consentimentos. Com eles, o botão usa `data-action="open-life" data-life-tab="cycle"`.
- Importar `src/life-cycle.css` no ponto de entrada. Não exibir o valor fictício do ciclo que existia em `sampleData.trackers`. 
- Os testes cobrem limites, deduplicação, data bissexta, ano novo, isolamento de páginas, histórico arquivado, opt-in e eventos delegados. Nenhum dado real é criado.
