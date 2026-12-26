# Tracker Studio · protótipo v0.1

Um protótipo navegável da nova experiência do Tracker: uma mesa minimalista em primeira pessoa, cadernos independentes, painéis contextuais e modo de decoração híbrido.

> **Status:** protótipo de produto/UX. Não substitui o APK Android v0.4 nem é ainda o aplicativo final. O objetivo desta base é validar a experiência e organizar o desenvolvimento antes de levar as mudanças para o app Android.

## O que já funciona neste protótipo

- Mesa virtual com arte original de ambiente minimalista.
- Quatro cadernos demonstrativos independentes.
- Criar e personalizar cadernos, incluindo capa/cor/categoria/símbolo.
- Abrir um caderno e criar páginas por tipo: tracker, diário, finanças, leitura, metas, galeria e notas.
- Abrir a janela, estante, parede, decoração e calendário por hotspots.
- Modo de decoração: mover cadernos e hotspots, selecionar objeto, aumentar/diminuir, girar e ocultar.
- Adicionar pequenos objetos decorativos e restaurar posições iniciais.
- Preferências de atmosfera, parede e madeira.
- Demonstrações de trackers, diário com salvamento local, finanças, leitura e metas.
- Backup JSON e restauração com validação.
- Layout responsivo para desktop e celular.
- Persistência local em `localStorage` para este protótipo.

## O que ainda não está implementado

- Não é um APK e não integra ainda com o wrapper Android/Capacitor.
- Não usa ainda SQLite, sincronização ou criptografia de dados.
- O motor de cena atual usa elementos DOM/CSS e eventos Pointer para validar a experiência. A migração para Konva deve ser feita depois do aceite visual e dos testes de interação.
- Os dados de clima, agenda e indicadores são exemplos demonstrativos.
- Finanças, leitura, diário e trackers têm telas iniciais demonstrativas; não são ainda módulos de produção.
- Não há ainda câmera, OCR, remoção de fundo, editor de desenho completo ou biblioteca de stickers.

## Requisitos

- Node.js 22.12 ou superior (a configuração recomendada de Codespaces usa Node 22).
- npm.

## Rodar localmente no Windows

1. Instale Node.js 22 LTS: <https://nodejs.org/en/download>.
2. Extraia o projeto.
3. Abra o terminal na pasta do projeto.
4. Execute:

```bash
npm install
npm run dev
```

5. Abra o endereço mostrado no terminal (normalmente `http://localhost:5173`).

## Publicar o projeto no GitHub

O protótipo deve ficar em um repositório separado (`tracker-studio`) enquanto o build e o wrapper Android v0.4 são corrigidos. Siga `docs/SETUP-GITHUB.md`; ele usa GitHub Desktop no Windows para preservar as pastas ocultas `.github/` e `.devcontainer/`.

## Rodar no GitHub Codespaces

1. Crie um repositório GitHub novo chamado `tracker-studio`.
2. Envie o conteúdo desta pasta para a raiz do repositório (inclusive `.devcontainer` e `.github`).
3. No GitHub, clique em **Code → Codespaces → Create codespace on main**.
4. O Codespaces executará `npm install` automaticamente.
5. Abra o Terminal e execute `npm run dev`.
6. Na aba **Ports**, abra a porta `5173` (Tracker live preview). A URL encaminhada pode ser aberta no computador ou celular.

## Comandos

```bash
npm run dev           # servidor de desenvolvimento com HMR (requer npm install)
npm test              # testes unitários Node, sem dependências extras
npm run build         # compilação de produção (requer npm install)
npm run preview       # servir a compilação local
npm run preview:static # prévia estática sem instalar Vite (requer só Node)
```

Para abrir a prévia simples sem instalar dependências, execute `npm run preview:static` e acesse `http://localhost:4175`. Essa alternativa não tem HMR; para desenvolvimento interativo use o Vite.

## Fluxo Git recomendado

- `main`: base estável do protótipo.
- `redesign/virtual-desk`: reformulação da experiência da mesa.
- `feature/<nome>`: uma funcionalidade por branch.
- Toda tarefa visual/interativa passa por preview e teste antes de merge.
- APK só será gerado em uma etapa de release aprovada, não a cada mudança visual.

## Estrutura

```text
src/
  core/       armazenamento, modelo de dados e datas
  scene/      renderização e interações da mesa
  features/   fluxos específicos (a expandir)
  ui/         ícones e componentes compartilhados
public/
  assets/     ícone e arte local da mesa
  reference/  materiais de referência (se houver)
tests/        testes unitários
 docs/        decisões técnicas, roadmap e workflow
.github/      CI, instruções do Copilot e template de PR
.devcontainer/ configuração do Codespaces
```

## Dados e privacidade

O protótipo salva dados no armazenamento local do navegador. Use **Exportar backup** para gerar um JSON. Não utilize dados reais sensíveis nesta versão de demonstração. Na integração final com Android, planejamos migrar o armazenamento para SQLite local e definir estratégia de backup/criptografia antes de armazenar diários ou finanças reais.

## Créditos dos assets

- `src/assets/room-backdrop.svg`: fundo vetorial original da mesa. Janela, estante, quadros, planta e relógio são ilustrações SVG independentes e móveis na cena.
- `public/assets/tracker-icon-original.png` e `icon-192.png`: ícone anteriormente fornecido para o Tracker.
- `reference/tracker-android-v0.4-source.zip`: cópia de referência do projeto Android anterior, preservada sem alterações.
