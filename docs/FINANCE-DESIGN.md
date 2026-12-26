# Caderno de finanças — decisões de produto e pesquisa

Implementação independente, sem integração bancária e sem dados fictícios inseridos no perfil.

## Objetivo
Abrir o caderno financeiro da mesa e entender, com calma, quais contas vencem no mês, quais já foram pagas e quanto ainda precisa ser registrado por forma de pagamento. O valor em atraso, quando houver, é somente informação; não há julgamento, pontuação, recompensa por gastar menos ou recomendação automatizada de produto financeiro.

## Pesquisa e aplicação

- [Banco Central do Brasil — Caderno de Educação Financeira, módulo de orçamento pessoal/familiar](https://www.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/cuidando_do_seu_dinheiro_gestao_de_Financas_Pessoais/caderno_cidadania_financeira.pdf): o orçamento pode ser organizado em planejamento, registro, agrupamento e avaliação. A implementação separa esses momentos em contas, métodos e planejamento opcional, com competência mensal e totais calculados.
- [CAIXA — Fazendo seu orçamento na prática](https://www.caixa.gov.br/educacao-financeira/voce/orcamento-pratica/Paginas/default.aspx): diferencia despesas que se repetem, despesas variáveis e eventuais. O cadastro permite recorrência mensal ou pontual; a ocorrência mensal pode ter seu valor real ajustado sem reescrever os demais meses.
- [CFPB — Bill Calendar](https://www.consumerfinance.gov/archive/blog/budget-help-manage-your-monthly-expenses-bill-calendar/): listar a finalidade, o valor e o vencimento de cada conta ajuda a organizar o calendário de pagamentos. A lista é ordenada por vencimento real.
- [CFPB — Creating a cash flow budget](https://files.consumerfinance.gov/f/documents/cfpb_your-money-your-goals_cash_flow_budget_tool_2018-11_ADA.pdf): considera a distribuição de receitas, despesas e recursos ao longo do tempo, além de reservas. A inspiração é refletida na competência e no planejamento; esta versão não oferece projeção de saldo diário de conta bancária.
- [FDIC — Money Smart for Adults, Module 4](https://catalog.fdic.gov/catalog/sfc/servlet.shepherd/version/download/068t000000aaT8zAAE): o método de envelopes reserva recursos por categoria. A reserva e as demais despesas previstas podem ser usadas como envelopes simples; não é um sistema rígido de teto de gastos, nem exige percentual.
- [SUSEP — Orçamento](https://www.gov.br/susep/pt-br/assuntos/meu-futuro-seguro/educacao-financeira/orcamento-1): recomenda considerar a periodicidade da receita e incluir economia/objetivos no planejamento. A página Planejamento oferece previsão opcional de receita, reserva e outras despesas, além do saldo planejado (não saldo real). Inspirada também em orçar por finalidade/atribuir destino a cada real, sem forçar um orçamento base-zero nem percentuais.

Consultadas em 26/12/2026. As implementações são escolhas de produto; as fontes não endossam este aplicativo. O módulo é voltado a organização pessoal, não aconselhamento de investimentos.

## Fluxo implementado

1. Criar conta com nome, valor previsto (BRL), dia de vencimento, método personalizável, categoria livre, periodicidade e competência inicial.
2. Selecionar um mês. Cobranças mensais são projetadas automaticamente; uma conta pontual aparece somente no mês inicial. Um vencimento no dia 31 se ajusta ao último dia de um mês menor, inclusive em fevereiro bissexto.
3. Dar baixa diretamente no valor previsto, ou abrir Registrar para informar o valor real da conta, método, valor acumulado já pago, data e observações da ocorrência. Uma baixa é exclusivamente um registro local; não envia dinheiro. A baixa pode ser reaberta.
4. Consultar o total previsto, total efetivamente registrado e saldo em aberto, além do agrupamento por meio de pagamento. Valores excedentes pagos não deixam o saldo pendente negativo. Pagamentos parciais permanecem em aberto.
5. Usar filtros de situação e método; a lista de métodos mostra quanto falta pagar e é clicável. O atraso é derivado de data local; o sistema não calcula automaticamente juros e multas.
6. Editar uma recorrência com efeito a partir da competência selecionada. Ocorrências previamente registradas guardam um snapshot da cobrança e preservam seu valor/método; alterações apenas na cobrança mensal devem ser feitas em Registrar. A recorrência pode ser encerrada após o mês selecionado sem apagar o histórico; cancelamento de uma ocorrência sem pagamento pode ser revertido.
7. Criar, editar e arquivar métodos, sem apagar históricos. O agrupamento utiliza o identificador e nome atual do método; renomear uma forma de pagamento atualiza seu rótulo em todas as competências.
8. Planejar opcionalmente receitas, reservas/metas e demais despesas previstas. A estimativa é receita − contas cadastradas − reserva − outras despesas. Preencher outros gastos não é obrigatório, mas o resultado não deve ser interpretado como saldo bancário real. Evitar cadastrar simultaneamente a fatura completa e cada compra do cartão, pois isso contabilizaria o gasto duas vezes.

## Persistência, segurança e teste

- O estado normalizado tem versão, métodos, contas com versões por competência, ocorrências mensais e planejamentos. Não existem contas, valores de receita ou pagamentos pré-preenchidos. A integração deve persistir o objeto `state.life.finance` no mesmo mecanismo local/backup do aplicativo, usando `updateLife('finance', next)`.
- Armazenar valores inteiros em centavos evita erros de somas em ponto flutuante. Campos livres são limitados; conteúdo de usuário é escapado na interface. Métodos têm IDs e cores validados. Dados bancários completos, senhas e chaves de autenticação não são solicitados.
- A página reutiliza o design de caderno aberto, botões acessíveis, contraste de texto, foco visível, layout responsivo e preferência de redução de movimento.
- A suíte `tests/life-finance.test.mjs` cobre arredondamento/BRL, meses curtos/bissextos, recorrência, pagamentos, agrupamento, alterações e preservação do passado, métodos, snapshot, serialização, validação e eventos delegados de interface.
- Não depende de bibliotecas, serviços de rede ou APIs de pagamento. Um backup exportado pode conter dados sensíveis; tratar como documento pessoal.
