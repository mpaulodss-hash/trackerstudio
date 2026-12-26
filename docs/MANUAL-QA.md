# Checklist manual de qualidade

## Viewports

- [ ] Desktop 1440 × 900
- [ ] Notebook 1280 × 800
- [ ] Tablet 768 × 1024
- [ ] Celular 390 × 844
- [ ] Celular compacto 360 × 800

## Mesa

- [ ] Cena e imagem de fundo carregam localmente.
- [ ] Quatro cadernos iniciais aparecem.
- [ ] Clicar em cada caderno abre o caderno correto.
- [ ] Janela, estante, parede, planta e relógio abrem o painel correto.
- [ ] Botão de clima também abre o painel da janela.
- [ ] Modo decorar mostra instrução de arrastar.
- [ ] Arrastar caderno salva a posição após soltar.
- [ ] Arrastar hotspot salva a posição após soltar.
- [ ] Aumentar/diminuir, girar e ocultar atuam no objeto selecionado.
- [ ] Adicionar objeto insere um item novo na cena.
- [ ] Restaurar posição preserva cadernos criados e restaura hotspots base.

## Cadernos e páginas

- [ ] Criar caderno com nome, descrição, categoria, símbolo, textura e cor.
- [ ] Caderno novo aparece na mesa e na biblioteca.
- [ ] Editar caderno persiste as alterações.
- [ ] Excluir caderno remove também seu objeto da mesa.
- [ ] Abrir caderno lista somente suas páginas.
- [ ] Criar página dos sete tipos disponíveis.
- [ ] Tela de tracker abre e permite alternar células demonstrativas.
- [ ] Diário preserva texto depois de recarregar a página.

## Dados

- [ ] Exportar JSON.
- [ ] Importar backup válido.
- [ ] Importar JSON inválido não apaga o estado atual.
- [ ] Recarregar navegador preserva cadernos e posições.

## Acessibilidade e uso

- [ ] Navegação principal com teclado.
- [ ] Botões têm nomes acessíveis.
- [ ] Contraste de texto em cena e painéis é suficiente.
- [ ] Modal não fecha ao interagir com campos internos.
- [ ] `Esc` fecha modal/painel ou sai do modo decoração.
- [ ] Gestos não bloqueiam scroll fora da cena.

## Android futuro

- [ ] Testar primeiro em Chrome Android sem Capacitor.
- [ ] Testar WebView do Capacitor com Live Reload.
- [ ] Testar orientação, safe areas, back button e toque longo.
- [ ] Medir FPS e memória em aparelho intermediário.
