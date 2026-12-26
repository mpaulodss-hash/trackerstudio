# Ambiente vivo — movimento e luz

O efeito de janela animada usa SVG e CSS local, sem GIF/video, API extra, Canvas com repintura contínua ou novo timer JS. Elementos vetoriais só se movem onde a arte tem grupos independentes (nuvens, gotas, estrelas, neve, ondas, folhagem); o vaso, móveis e objetos posicionáveis não recebem transform extra. Sem relâmpagos ou flashes. A sombra/iluminação ambiente é uma sobreposição translúcida e leve; não é iluminação 3D física nem observação meteorológica real. O estado climático só vem da leitura válida já disponível, nunca se inventa vento/chuva; cache desatualizado é desconhecido. Sem localização, usa apenas a fase visual existente.

Ações e hit areas não são cobertas: as camadas de luz são aria-hidden e pointer-events:none. A luz acompanha posição do objeto janela no plano da sala (não o viewport que se move com a câmera); janela ocultada desativa reflexos. A CSS anima principalmente transform/opacity de grupos pequenos e limita movimento, cores, duração e contraste. O modo de decoração e arraste de câmera pausam animações; a visibilidade da página pausa o ambiente sem loop de polling. A preferência do sistema prefers-reduced-motion e a classe app-reduced-motion do aplicativo removem animações, mantendo arte estática. Não há movimento de vaso inteiro se a textura raster não possui folhagem isolada.

## Integração
- Importe src/scene-ambient.css **depois de life-weather.css e scene-motion.css**.
- Em renderScene, reusar a leitura at=weatherAt(state.life?.weather, now), interpolar ambientRoomAttributes(at, preferênciaReduzida) no #scene-stage e renderAmbientRoomLight(at,{windowObject:objects.window,disabled:preferênciaReduzida}) dentro da .scene-world depois dos objetos, apenas tema rose-layered. Manter data-room-phase original.
- Chamar attachAmbientMotion(app) após inicialização do app (singleton). Ao descartar app, chamar retorno.
- No refresh já existente da janela, chamar syncAmbientRoom(stage,at) se stage for tema rose-layered, após atualização da previsão/relógio; não criar outro interval. Se render inteiro atualiza a sala, essa chamada é dispensável.
- Classes SVG aceitas: ambient-clouds, ambient-stars, ambient-rain, ambient-snow, ambient-wave, ambient-foliage, ambient-flame. A última só se arte já tiver chama (não acende vela automaticamente). Não aplicar classe em grupo com transform de posicionamento preexistente, use um grupo externo/filho sem transform.

## Referências (consultadas 26/12/2026)
- [Google Chrome/web.dev: animações CSS de alto desempenho](https://web.dev/articles/animations-guide?hl=pt_br) — animar transform e opacity, evitar propriedades que disparam layout e usar will-change com moderação.
- [MDN: prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion) — remover movimento não essencial conforme preferência do dispositivo.
- [MDN: animation-play-state](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation-play-state) — pausa da animação sem destruir o objeto.
- [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) — suspender trabalho visual quando aba fica oculta.
