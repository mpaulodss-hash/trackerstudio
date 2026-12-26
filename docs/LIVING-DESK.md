# Mesa Viva — evolução experimental do Tracker Studio

## Marco preservado

- `snapshot/rose-atelier-v1` e `feature/journal-page-editor` preservam o commit `4e86ea4c9168ad3328e264bb400aa3a38252c02e`.
- Toda esta evolução está isolada em `feature/living-desk`. Não foi feito merge em main.
- A chave local da versão experimental é distinta de v1. Na primeira abertura, se houver dados da versão estável, o app cria uma cópia. Mudanças nas duas versões não se sincronizam. Exportações JSON da Mesa Viva devem ser restauradas nesta versão, e contêm dados pessoais em texto legível: guarde o arquivo com privacidade.

## Experiência

A mesa original de Papelaria Rosé continua disponível. **Experimentar cenário** abre a alternativa panorâmica com ilustração original em camadas. Janela, estante, mural, plantas, relógio, livros e adornos têm posições independentes. A câmera (zoom, foco na estante/mesa/janela/mural, arraste de fundo) não muda as posições dos objetos. A decoração pode ser escolhida, ocultada, girada, movida ou redimensionada. Aplique uma planta ou flor ao elemento junto à janela, ou coloque itens livres na cena. Em modo decoração, os elementos de conteúdo deixam de disputar o gesto com o arraste.

Os atalhos físicos e o menu Meu espaço chegam às mesmas áreas e aos mesmos registros:
- Mural magnético: vision board, fotos favoritas, bilhetes com posição e inclinação, cor e moldura.
- Checklist: criação, edição, conclusão, reabertura, filtros, datas opcionais e avisos dentro do app.
- Aniversários: cadastro de dia/mês/ano opcional, vínculos com cores e aviso de quem faz aniversário no dia; não há push quando o app está fechado.
- Caderno de finanças: contas mensais e pontuais, registros por competência, pagamentos parciais, saldo por método, métodos personalizáveis, planejamento; não conecta banco nem paga contas.
- Biblioteca: leituras, status, páginas, avaliações, notas, cor da lombada, seleção voluntária de volumes para a estante.
- Intenções: metas flexíveis e arquiváveis, unidade e progresso no ritmo do usuário.
- Janela viva: escolha entre cidade, campo, praia e magia; iluminação por hora local e, quando houver previsão, horários solares da cidade escolhida. A API é opcional: busca apenas por cidade solicitada, sem GPS. A previsão é guardada com data da consulta e não aparece como atual quando desatualizada. Consulte os termos não comerciais da Open-Meteo antes de distribuição.
- Ciclo: recurso opcional, desligado por padrão, início manual ou vinculação explícita de tracker/legendas; estimativas somente quando há histórico suficiente e consentimento. Resumo na mesa também é opt-in. Não confirma ovulação, diagnostica, nem serve como contracepção.
- Importação assistida de foto: abre a partir do caderno, sugere geometria de grade anual regular, permite ajuste manual de título, grade e legendas e foto de referência removível. Nenhum dado diário é inferido.

## Orientação da pesquisa

- [Canva, organização por camadas](https://www.canva.com/help/layer-group-align/) e [Goodnotes, capas](https://support.goodnotes.com/hc/en-us/articles/7353696186511-Change-a-notebook-cover-in-Goodnotes).
- [MDN, SVG viewBox](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/viewBox), [transform](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/transform), [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events), [touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action): ilustrações e câmera escaláveis sem motor externo.
- Pesquisas específicas de UX, orçamento, saúde, meteorologia, geometria das fotos e respectivas fontes: BOARD-DESIGN.md, FINANCE-DESIGN.md, CYCLE-DESIGN.md, WEATHER-DESIGN.md, PHOTO-TRACKER-IMPORT.md.
- [MDN, Service Worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API): cache do aplicativo compilado, sem guardar requisições externas nem expor registros. A versão de desenvolvimento segue o servidor Vite; o cache offline só é instalado no build de produção servido por origem segura.

Princípios: conforto, criação livre, nenhuma meta compulsória, ausência de valores demonstrativos fingindo ser dados reais, preservação e exportação de registros, consentimento para dados íntimos e para consultas externas.

## Verificação e limites

Use `npm test` e `npm run build`. A suíte browser em CI, com Chrome já instalado no runner e Playwright fixado, usa apenas dados sintéticos, valida navegação e armazenamento, e simula a resposta meteorológica (sem acessar a localização do usuário). O teste de navegador pode ser iniciado localmente com `npm run test:browser` caso o Chrome esteja instalado. O build de produção, não a aba dev, registra o service worker.

A previsão real depende da conexão e da disponibilidade do provedor. O recorte de fotos permanece assistido; não é OCR nem reconhecimento semântico de legendas e registros. O cenário original é uma imagem composta, e a nova ilustração vetorial panorâmica tem elementos separados. A experiência ainda é protótipo web/PWA, não um APK Android nativo finalizado. Próximos passos: biblioteca reutilizável de stickers, novas encadernações, acessibilidade e testes em Android real, refinamento da arte/curl de papel, backup seguro e eventual empacotamento APK.

## Segunda evolução: ateliê e organização dos cadernos

- Biblioteca pessoal de elementos: fotos e desenhos comprimidos, tags, filtro, criação de adesivo por recorte de fundo uniforme, reutilização na capa e nas folhas. A imagem pode ser guardada na biblioteca diretamente pelo editor. Cada inserção é uma cópia independente: excluir o original não remove as cópias existentes. A biblioteca compartilha o limite de imagens do dispositivo com mural/capas/páginas.
- Encadernação: espiral, costura, lombada de capa dura, fichário, metais, marcadores e acabamento. Os efeitos visuais acompanham as folhas; o desenho original continua disponível. As ferragens são ilustrações, não simulação mecânica.
- Modelos: duplicar caderno ou folha copia o desenho e legendas, nunca as marcações diárias ou textos de entrada. Organize a ordem das folhas, arquive e restaure cadernos preservando registros e posições. As áreas Financeiro, Biblioteca e Metas são coleções globais, acessíveis por suas folhas específicas; duplicar uma folha não duplica essas informações.
- Preferência local de reduzir animações; mantém a intenção de conforto e controle.
- App shell offline do build compilado com manifesto de instalação. Não substitui um APK nativo; a distribuição Android será uma etapa própria.

Referências adicionais: [MDN CSS gradients](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Images/Using_gradients), [clip-path](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/clip-path), [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events), [Playwright CI](https://playwright.dev/docs/ci). Veja também LIFE-ASSETS.md.

## Terceira evolução: criação livre e privacidade

- Ateliê de desenho transparente: pincel, borracha que remove tinta preservando transparência, paleta, cor e espessura livres, entrada por mouse/toque/caneta e teclado; prévia, desfazer/refazer, limpar com confirmação. O desenho é guardado na biblioteca quando você confirma; rascunhos da sessão não são enviados à internet. Veja DRAWING-DESIGN.md.
- Backup protegido opcional: AES-256-GCM autenticado, PBKDF2-SHA256 (600 mil iterações, salt aleatório), senha escolhida pelo usuário e nunca guardada. Protege o arquivo exportado, não criptografa o armazenamento local da aplicação. Sem a senha, o arquivo não pode ser recuperado. Backups JSON comuns continuam disponíveis. Veja ENCRYPTED-BACKUP.md e as fontes MDN/OWASP nele.
- Agenda opcional .ics: aniversários anuais (incluindo o último dia de fevereiro para 29/02) e lembretes pendentes com data futura, às 9h locais e com aviso solicitado. Exportação contém nomes/títulos, não notas nem detalhes. A importação é voluntária no app de calendário escolhido e depende das permissões e da interpretação de avisos desse app; não há acesso automático ao calendário do usuário. Formato [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545.html).

## Preparação Android e continuidade dos registros

A versão de revisão mantém a origem web e o snapshot estável. Um backup do Tracker v0.4 pode ser importado por confirmação explícita em um **caderno novo**, com relatório de ajustes, sem sobrescrever os cadernos existentes. Onde o armazenamento antigo estiver realmente disponível na mesma origem/aplicação, a busca local e voluntária verifica o IndexedDB antigo ou seu fallback histórico. O pacote Android preview usa outro application ID, então não tem acesso aos dados do APK antigo: use o arquivo JSON exportado pelo antigo para migrar. O backup original fica intacto.

Os scripts `npm run check:android` (validação sem gerar diretório) e `npm run prepare:android` (projeto de revisão isolado, sem build APK) reaproveitam o wrapper Java histórico e os ícones nativos, com verificação da integridade do ZIP e dos assets web. Nenhum APK é assinado/publicado nessa fase. A ponte web detecta a exportação JSON nativa antiga e tem interface preparada para exportações adicionais quando a bridge Java for adaptada. O caminho para notificações locais, armazenamento nativo e testes reais está em ANDROID-DELIVERY-PLAN.md e ANDROID-PREPARATION.md; as regras de migração estão em LEGACY-IMPORT.md.


## Fluidez da câmera e acesso pelo toque

Os comandos de câmera atualizam apenas as variáveis CSS do cenário e os controles, em vez de substituir a árvore da sala. Assim, a transição entre estante, mural, mesa e janela pode acontecer continuamente e o foco do teclado não é perdido. Setas de exploração permitem mover a visão sem depender de arrastar (inclusive para cima/baixo após aproximar), com indicação do enquadramento ativo, zoom e limites. As áreas de toque das setas e do zoom no celular têm pelo menos 44 × 44 px. O enquadramento não altera a configuração dos objetos e permanece salvo no aparelho. A intenção de reduzir movimento continua respeitada.


## Revisão visual com dados sintéticos

O CI pode guardar capturas da mesa original e da Mesa Viva, estante, finanças, folha e ateliê de capa, além de vistas móveis, em um artefato de revisão separado do bundle de produção. São imagens do navegador de testes isolado, não registram dados reais, e expiram após sete dias. Para obter as mesmas capturas em uma máquina com Chrome instalado: `TRACKER_VISUAL_REVIEW=1 npm run test:browser`. As capturas são uma ajuda de inspeção; aprovação da suíte não equivale à aprovação estética pelo usuário.


### Ajustes identificados nas capturas reais do CI

- Mural magnético preenche a moldura disponível, sem obrigar um segundo aspecto fixo que cortava os post-its. A versão compacta do mural conserva os contadores de lembretes e aniversários e os nomes acessíveis dos atalhos.
- Removido o texto flutuante da estante vazia na cena; a área de leitura continua mostrando a mensagem de boas-vindas.
- Ao importar foto de tracker, a folha final fica limpa por padrão; o fundo da foto é opt-in para evitar grade duplicada. A legenda sugerida procura margens com espaço livre, sem mover a grade detectada ou uma legenda posicionada manualmente. Caso não caibam todas as categorias, o editor informa a sobreposição ou altura insuficiente e oferece Organizar folha (layout separado, sem fundo da foto). A confirmação continua explícita e os registros diários continuam vazios.


### Materiais, iluminação e folha inteira

A sala em camadas mantém seus objetos editáveis e recebe veios de madeira determinísticos, textura sutil, sombras de contato, fundo da estante com volume e iluminação suave. A luz externa diminui no anoitecer e uma tonalidade quente discreta substitui os raios de sol noturnos. A fase segue a janela (hora da cidade escolhida ou do aparelho); o relógio de parede mostra a hora do próprio aparelho e atualiza os ponteiros sem remontar a cena. A opção Papelaria Rosé original continua inalterada. A animação respeita a preferência de reduzir movimento.

O botão Ver folha inteira passa a adaptar a folha à altura realmente livre da janela, mantendo a geometria e registros intactos. A edição e o modo de marcar dias conservam seus tamanhos maiores. As capturas visuais de CI usam horários diurno e noturno fixos e dados fictícios para avaliar a estética.


### Prévia local baixável e verificação meteorológica real

`npm run prepare:web-preview` compila e cria a pasta `web-preview` com os arquivos de produção, instruções e lançadores locais para Windows (Node ou Python já existente). Nenhum pacote é instalado automaticamente. O servidor usa somente `127.0.0.1:43861` e os arquivos do build com hashes verificados; nunca serve o código-fonte ou dados externos à pasta, nem aceita gravações. A prévia é separada do Codespaces e do APK antigo; preserve seus dados exportando um backup e continuando no mesmo endereço/perfil. O CI guarda um artefato `tracker-studio-web-preview` pronto para extração. Não é instalador nem APK.

Em 26/12/2026 foi feita uma consulta pública pontual à API Open-Meteo para Brasília (cidade de teste, sem GPS ou dados do usuário). A normalização real retornou 72 horas, três dias, horários solares e leitura atual válida. A CI continua usando fixtures para garantir que os testes não dependam da rede. A integração de navegador com respostas sintéticas já foi validada; o teste pontual confirma o endpoint e formato dos dados, não a disponibilidade futura ou o acesso em um dispositivo Android.

## Estúdio pictórico: direção de arte, automação opcional e kits

A base original de Papelaria Rosé foi usada como referência visual, não achatada em uma imagem única. O novo conjunto tem quatro placas de fundo (Rosé/Carvalho, Clean, Medieval, Magia), seis peças em WebP com transparência que substituem a arte vetorial mantendo a mesma geometria, e seis adornos de atlas individualizados, além de oito vistas exteriores independentes (quatro paisagens, cada uma diurna e noturna). As imagens são originais, geradas especificamente para este projeto e otimizadas para uso local; os objetos continuam separados, arrastáveis, redimensionáveis e reversíveis. A versão original e Clássico em camadas seguem disponíveis. Os kits recolorem os móveis compartilhados, não bloqueiam as escolhas individuais e não mexem nos registros. Não é motor 3D físico.

O catálogo permite importar fotos/adesivos próprios, aplicar moldura e controlar posição/escala/rotação com valores locais. As novas capas e folhas podem começar coordenadas ao kit escolhido, mas usam as camadas editáveis existentes, nunca alteram o acervo anterior automaticamente. Movimento de baixa intensidade, luz ambiente, estrelas/chuva/nuvens e vistas diurna/noturna acompanham a fase do tempo; não é um vídeo contínuo nem precisa de um GIF pesado. As animações respeitam preferência de reduzir movimento e pausa em aba oculta. A localização aproximada é opcional, solicitada por clique explícito, com arredondamento antes da transmissão e persistência, e previsão horária automática enquanto a janela/app permanece visível; a busca manual continua disponível. Calendário e relógio são independentes de GPS.

Referências de experiência: [Unpacking](https://www.unpackinggame.com/) (decoração como expressão pessoal), [Spirit City](https://store.steampowered.com/app/2113850/Spirit_City_Lofi_Sessions/) (ambiente aconchegante integrado à rotina), [Apple HIG Layout](https://developer.apple.com/design/human-interface-guidelines/layout) e [Motion](https://developer.apple.com/design/human-interface-guidelines/motion) (layout responsivo, animação leve), [MDN formatos de imagem](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types) (WebP e alternativas eficientes), [MDN movimento reduzido](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion). Não copiamos os ativos desses jogos. A base pictórica e cada objeto foram gerados com arte original e inspiração na Rosé que o usuário aprovou. A edição, o cache offline e a UI continuam uma base comum entre desktop/web e futuro APK Android, com diferenças de viewport e toque previstas.
