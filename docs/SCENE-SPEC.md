# Mesa virtual · especificação do protótipo

## Perspectiva

Primeira pessoa, como se o usuário estivesse sentado diante da mesa. Um SVG de fundo define apenas a parede e a mesa; janela, estante, quadros, planta e relógio são ilustrações SVG independentes renderizadas como objetos HTML. Assim, mover/ocultar um elemento também move/oculta sua arte, sem deixar uma cópia fixa no fundo.

## Objetos presentes

- Quatro cadernos de exemplo: Meu diário, Hábitos, Finanças e Leituras.
- Janela vetorial independente com paisagem (painel de clima demonstrativo).
- Estante vetorial independente com lombadas de livros (biblioteca demonstrativa).
- Quadros/fotos vetoriais independentes na parede (memórias demonstrativas).
- Planta vetorial independente (seletor de atmosfera).
- Relógio vetorial independente (calendário demonstrativo).
- Ação para criar um novo caderno.

## Interação híbrida

**Modo normal:** cadernos abrem páginas; hotspots abrem painéis contextuais.

**Modo decorar:** pointer drag altera posição X/Y relativa à cena. Barra de seleção oferece escala, rotação e ocultação. A posição é persistida localmente. `Esc` encerra edição ou fecha painel/modal.

## Modelo de objeto

```json
{
  "id": "window",
  "type": "hotspot",
  "x": 79,
  "y": 29,
  "scale": 1,
  "rotation": 0,
  "visible": true
}
```

Cadernos têm `notebookId`; objetos decorativos personalizados também guardam `label` e `emoji`.

## Limites atuais

- A cena é 2D ilustrada com profundidade visual, não 3D real.
- O modo de decoração atual move os objetos e oferece escala/rotação discreta; não há seleção múltipla, z-index visual completo, snapping ou undo/redo ainda.
- Os hotspots estão posicionados sobre a arte atual e precisam ser revistos em diferentes proporções de tela.
- O motor usa DOM/CSS e Pointer Events nesta primeira prova. Konva é uma decisão em avaliação para a fase seguinte, não uma dependência já integrada.
