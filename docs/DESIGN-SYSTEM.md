# Tracker Studio · design system inicial

## Direção

Minimalista, editorial e acolhedor. O ambiente deve parecer um espaço pessoal bem cuidado, não um painel SaaS genérico. A mesa e os cadernos são os protagonistas; a interface funciona como uma moldura discreta.

## Paleta inicial

| Token | Cor | Uso |
|---|---|---|
| Ink | `#343B36` | Texto principal |
| Muted | `#838981` | Texto auxiliar |
| Paper | `#FBFAF6` | Fundo de superfícies |
| Sage | `#7D907D` | Ações e destaques |
| Sage dark | `#596C59` | Texto/ação ativa |
| Sand | `#E8DFD1` | Bordas e materiais |
| Line | `#E8E7DF` | Divisores |

## Tipografia

- Títulos editoriais: Georgia/serif do sistema.
- Interface: system-ui / sans-serif.
- Não carregar fontes remotas no protótipo; o app deve manter a aparência sem internet.
- Evitar muitos pesos e tamanhos diferentes.

## Forma e espaçamento

- Cantos principais: 14–20 px.
- Botões e alvos de toque: mínimo de 36 px no desktop e preferência por 44 px em mobile.
- Espaçamento amplo; não comprimir informações para caber em cards.
- Bordas suaves e sombras discretas, sem excesso de glassmorphism.

## Regras para não parecer UI gerada automaticamente

1. Não usar gradiente decorativo como solução padrão.
2. Não colocar cada informação dentro de um card; reservar superfícies para grupos com significado.
3. Não usar emojis como ícones de navegação quando um ícone vetorial consistente estiver disponível.
4. Priorizar alinhamento, ritmo e hierarquia tipográfica antes de decoração.
5. Utilizar ilustrações e texturas com linguagem coerente; evitar misturar fotografias, ícones 3D e stickers sem intenção.
6. Cada objeto do cenário precisa de função clara ou pertencer à personalização escolhida pelo usuário.
7. Permitir reduzir movimento e manter contraste legível sobre imagem.

## Estados dos objetos

- Normal: objeto é acionável.
- Hover/foco: identificação e affordance discretas.
- Modo decorar: borda/contorno, rótulo e handles de seleção.
- Selecionado: barra compacta de ajustes.
- Oculto: sai da cena, continua disponível nas preferências de ambiente.

## Responsividade

- Desktop: navegação lateral e cena ampla.
- Tablet: navegação compacta, cards refluem.
- Celular: barra inferior, cena mais compacta, botões grandes e área segura do sistema respeitada.
- Não depender de hover para descobrir uma ação essencial.
