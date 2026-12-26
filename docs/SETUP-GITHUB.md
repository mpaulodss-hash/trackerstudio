# Publicar o protótipo no GitHub sem misturar com o APK atual

## Recomendação

Crie um repositório separado chamado `tracker-studio`. Mantenha o repositório `tracker-android` como base do wrapper Android v0.4 e das correções de build que o Copilot está concluindo. A integração entre os dois projetos acontece depois que a interface web for aprovada.

## Com GitHub Desktop (recomendado no Windows)

1. Baixe e extraia `Tracker-Studio-Prototype-v0.1.zip`.
2. Instale/abra GitHub Desktop: <https://desktop.github.com/>.
3. No GitHub.com, crie um repositório `tracker-studio`, **Private**, sem README, .gitignore ou licença inicial.
4. No GitHub Desktop, escolha **File → Clone repository**, selecione `tracker-studio` e clone para uma pasta local.
5. Copie todo o conteúdo da pasta extraída do protótipo para dentro da pasta clonada. Inclua `.github/` e `.devcontainer/`.
6. Volte ao GitHub Desktop. Confira se aparecem `src/`, `public/`, `tests/`, `.github/` e `.devcontainer/` entre as alterações.
7. Escreva o resumo `Add Tracker Studio prototype v0.1` e clique em **Commit to main**.
8. Clique em **Push origin**.

## Abrir Codespaces

1. No repositório `tracker-studio`, clique em **Code → Codespaces → Create codespace on main**.
2. A configuração `.devcontainer` usa Node 22 e executa `npm install` ao criar o ambiente.
3. No terminal do Codespaces, rode `npm test`.
4. Rode `npm run dev`.
5. Abra a aba **Ports**, localize 5173 e clique em Open in Browser.
6. Faça alterações em uma branch, por exemplo `redesign/virtual-desk`, e veja a prévia atualizar com HMR.
7. Depois de aprovar a alteração, abra um Pull Request para `main`.

## Criar a primeira branch de trabalho

No Codespaces, depois do clone:

```bash
git switch -c redesign/virtual-desk
```

## Se o Codespaces não instalar as dependências automaticamente

```bash
npm install
npm test
npm run dev
```

Depois do primeiro `npm install`, será criado `package-lock.json`. Faça commit desse arquivo para fixar a árvore de dependências usada nos builds futuros.
