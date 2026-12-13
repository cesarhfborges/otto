<p align="center">
  <img src="build/icon.png" alt="Otto" width="96" />
</p>

<h1 align="center">Otto</h1>

[![Release](https://github.com/cesarhfborges/otto/actions/workflows/release.yml/badge.svg?branch=master)](https://github.com/cesarhfborges/otto/actions/workflows/release.yml)


<p align="center">
  Cliente de API <strong>open-source</strong>, <strong>offline-first</strong> e <strong>Git-friendly</strong> para desktop.<br/>
  Inspirado no <a href="https://www.usebruno.com/">Bruno</a>, com a experiência de uso do Postman e do Insomnia.
</p>

---

## Sobre

O **Otto** é um aplicativo desktop para criar, organizar e executar requisições HTTP, voltado para testar e explorar APIs.

A filosofia é a mesma do Bruno:

- **Sem conta e sem nuvem.** Tudo roda localmente, e seus dados ficam na sua máquina.
- **Coleções são pastas no disco.** Cada requisição é um arquivo de texto legível (YAML) que você versiona com Git, revisa em PRs e compartilha com o time pelo próprio repositório.
- **Environments e variáveis.** Use `{{baseUrl}}`, `{{token}}` etc. e troque entre `dev`, `staging` e `prod` com um clique.
- **Requisições executadas fora do navegador.** O Otto faz as chamadas pelo processo nativo (Node.js), sem limitações de CORS.

### Comparativo

|                                   | Otto | Bruno | Postman | Insomnia |
| --------------------------------- | :--: | :---: | :-----: | :------: |
| Open-source                       |  ✅  |  ✅   |   ❌    |    ✅    |
| Funciona 100% offline, sem login  |  ✅  |  ✅   |   ❌    |    ⚠️    |
| Coleções como arquivos no disco   |  ✅  |  ✅   |   ❌    |    ⚠️    |
| Versionamento nativo com Git      |  ✅  |  ✅   |   ⚠️    |    ⚠️    |

## Stack

| Camada     | Tecnologia                                                |
| ---------- | --------------------------------------------------------- |
| Desktop    | [Electron](https://www.electronjs.org/) + TypeScript      |
| Interface  | [Angular 21](https://angular.dev/) (standalone, zoneless) |
| Componentes| [PrimeNG 21](https://primeng.org/) (preset Aura) + Tailwind CSS 4 |
| Empacotamento | [electron-builder](https://www.electron.build/)        |

## Pré-requisitos

- Node.js **22+** (veja `.nvmrc`)
- npm **10+**

## Primeiros passos

```bash
git clone https://github.com/cesarhfborges/otto.git
cd otto
npm install
npm start
```

O `npm start` sobe o `ng serve` (porta 4200), compila o processo main em modo watch e abre o Electron apontando para o servidor de desenvolvimento, com hot reload do Angular.

> Alterações em `electron/` são recompiladas automaticamente, mas exigem reiniciar o Electron (feche o app e rode `npm start` de novo).

## Scripts

| Script                     | Descrição                                                           |
| -------------------------- | ------------------------------------------------------------------- |
| `npm start`                | Alias para `electron:dev`                                           |
| `npm run electron:dev`     | Angular dev server + Electron em modo desenvolvimento               |
| `npm run electron:start`   | Build de produção e abre o Electron com os arquivos estáticos       |
| `npm run electron:compile` | Compila apenas o processo main/preload (`electron/` → `dist/electron`) |
| `npm run electron:watch`   | Compila o processo main/preload em modo watch                       |
| `npm run web:serve`        | Roda só o Angular no navegador (sem APIs do Electron)               |
| `npm run web:build`        | Build só do Angular                                                 |
| `npm run build`            | Limpa `dist/`, faz o build do Angular e compila o Electron          |
| `npm run dist`             | Gera instaladores para a plataforma atual em `release/`             |
| `npm run dist:linux`       | Gera `AppImage` e `.deb`                                            |
| `npm run dist:win`         | Gera instalador `NSIS` (`.exe`); no Linux exige Wine                |
| `npm run dist:win:docker`  | Gera o `.exe` no Linux via Docker (`electronuserland/builder:wine`) |
| `npm run dist:release`     | Gera Linux + Windows (usado pela release automática)               |
| `npm run dist:mac`         | Gera `.dmg`                                                         |
| `npm run typecheck`        | Checagem de tipos do main/preload e do Angular                      |
| `npm test`                 | Testes unitários do Angular (Karma/Jasmine)                         |
| `npm run test:electron`    | Testes unitários do processo main (`node --test`)                   |
| `npm run lint`             | ESLint (TypeScript, Angular e acessibilidade dos templates)         |
| `npm run audit:a11y`       | Auditoria axe-core no app real (temas claro/escuro) e violações de CSP; rode depois do `npm run build` (sem tela: `xvfb-run -a npm run audit:a11y`) |
| `npm run format`           | Formata o código com Prettier                                       |

> **Dependências:** o Angular já é empacotado em `dist/otto`, então todos os pacotes ficam em `devDependencies` e não entram no instalador. Use `dependencies` apenas para módulos que o processo main (`electron/`) precisa em tempo de execução.

## Releases

Releases são automáticas (GitHub Actions + semantic-release); veja [docs/operacao/build-e-release.md](docs/operacao/build-e-release.md).

- Crie a branch a partir da `master` e abra o PR para a **`beta`**. O merge publica `X.Y.Z-beta.N` como *Pre-release* ("Otto Beta", instalável ao lado da versão final).
- O PR `beta` → `master` publica a versão final `X.Y.Z`.
- O título do PR (Squash and merge) define a versão: `fix:` → correção, `feat:` → recurso, `feat!:` → quebra. `chore:`/`docs:` não geram release.

### Quem define a versão

O campo `version` do `package.json` **não** define a versão publicada; ele só vale para builds locais. Quem define é o [semantic-release](https://semantic-release.gitbook.io/), a cada push na `master` ou na `beta` (`.github/workflows/release.yml`):

1. Encontra a última tag `vX.Y.Z` (ex.: `v0.1.0`).
2. Lê os commits feitos depois dela ([Conventional Commits](https://www.conventionalcommits.org/pt-br/)) e escolhe o salto:

   | Commit | Exemplo | A partir de `v0.1.0` |
   | --- | --- | --- |
   | `fix:` | `fix: corrige ícone de minimizar no build` | `v0.1.1` |
   | `feat:` | `feat: adiciona importação de coleções` | `v0.2.0` |
   | `feat!:` ou rodapé `BREAKING CHANGE:` | `feat!: novo formato de coleção` | `v1.0.0` |
   | `chore:`, `docs:`, `ci:`, `refactor:`, `style:`, `test:` | `docs: atualiza README` | nenhuma release |

   Vale o maior salto entre os commits. Ex.: 3 `fix:` + 1 `feat:` → minor.
3. O workflow roda em etapas: `version` calcula a versão (semantic-release em dry-run), `linux-windows` (`.AppImage`, `.deb`, `.exe`) e `mac` (`.dmg` e `.zip`, Intel e Apple Silicon) empacotam em paralelo e `publish` cria a tag e a GitHub Release com todos os arquivos. Se qualquer etapa falhar, nada é publicado.

Na `beta`, a versão sai como pre-release (`0.2.0-beta.1`, `0.2.0-beta.2`, ...) e é empacotada como "Otto Beta".

### Exemplo 1: fazer ajustes sem gerar versão

Todo push na `master`/`beta` dispara o workflow, mas ele só publica release se houver `fix:`/`feat:`. Duas formas de evitar uma release:

**a) Trabalhar em uma branch própria** (recomendado). Push em outras branches nunca gera release:

```bash
git checkout -b ajustes/titlebar
git add .
git commit -m "fix: corrige ícone de minimizar no build"
git commit -m "refactor: simplifica estilos da title bar"
git push -u origin ajustes/titlebar
```

Continue commitando e dando push à vontade. A release só sai quando a branch for integrada na `master`/`beta` (Exemplo 2).

**b) Commitar direto na `master`** usando apenas tipos que não geram release:

```bash
git add README.md
git commit -m "docs: explica fluxo de release"
git push origin master   # o workflow roda, mas termina sem publicar
```

> Atenção: se algum commit pendente desde a última tag for `fix:`/`feat:`, **qualquer** push seguinte na `master` publicará a release, mesmo que o último commit seja `docs:`.

### Exemplo 2: empacotar as alterações e publicar uma release

Com os ajustes prontos na sua branch:

```bash
# 1. Atualize a branch com a master
git checkout ajustes/titlebar
git fetch origin
git rebase origin/master
git push --force-with-lease
```

2. Abra o PR para a **`beta`** (opcional, para testar a pre-release) ou direto para a **`master`**.
3. Use **Squash and merge** com título no padrão, que vira o commit analisado:
   - `fix: corrige ícones da barra de título no build` → `v0.1.1`
   - `feat: adiciona importação de coleções` → `v0.2.0`
4. Após o merge, acompanhe a aba **Actions**. Ao terminar, a versão aparece em **Releases** com os instaladores.

Sem PR, o equivalente é fazer merge local e dar push:

```bash
git checkout master
git pull
git merge --squash ajustes/titlebar
git commit -m "feat: adiciona importação de coleções"
git push origin master   # publica v0.2.0
```

### Testar o pacote localmente

```bash
npm run dist:linux   # gera release/*.AppImage e *.deb com a versão do package.json
```

## Estrutura do projeto

```
otto/
├── electron/
│   ├── main/                 # Processo main do Electron (Node.js)
│   │   ├── main.ts           # Ciclo de vida do app, instância única
│   │   ├── container.ts      # Composition root: liga contratos às implementações
│   │   ├── core/contracts/   # Interfaces (executor HTTP, repositórios, stores, importadores, IPC)
│   │   ├── services/         # Regras de negócio (HTTP, importação)
│   │   ├── infra/            # SQLite (conexão, migrações, repositórios)
│   │   ├── ipc/              # Um módulo IPC por responsabilidade + validação de entrada
│   │   └── ui/               # Janela, menu, tray e diálogos nativos
│   ├── preload/preload.ts    # Expõe a API segura `window.otto` ao Angular
│   └── shared/               # Tipos compartilhados: contrato IPC, API e modelos
├── src/                      # Aplicação Angular (renderer)
│   ├── app/core/             # Ports (gateways), adapters Electron, estado (signals) e tema
│   ├── app/shell/            # Layout: barra de título, cabeçalho, abas, status bar
│   ├── app/features/         # Coleções (sidebar e diálogos), workspace, requisição, preferências
│   ├── app/shared/           # Componentes e diretivas reutilizáveis
│   └── types/otto.d.ts       # Tipagem de window.otto
├── docs/                     # Documentação técnica (índice em docs/README.md) e PROGRESS.md
├── assets/icons/             # Ícones usados em tempo de execução (janela e tray)
├── build/                    # Recursos do electron-builder (icon.png, icon.ico)
└── scripts/run-electron.mjs  # Launcher do Electron usado pelos scripts npm
```

### Arquitetura

```
┌──────────────────────────┐   IPC (contextBridge)   ┌──────────────────────────┐
│  Renderer (Angular)      │ ──── window.otto ─────▶ │  Main (Node.js)          │
│  UI, coleções, editor    │ ◀─── menu:action ────── │  HTTP, arquivos, tray    │
└──────────────────────────┘                         └──────────────────────────┘
```

- O renderer roda com `contextIsolation`, `sandbox` e sem `nodeIntegration`.
- Toda comunicação passa pelo contrato tipado em [`electron/shared/ipc.ts`](electron/shared/ipc.ts).
- O main só aceita IPC vindo do próprio app (dev server ou `file://`).

### Layout

Inspirado no Bruno: janela sem moldura nativa, com barra de título própria (menu da aplicação, home, workspace e minimizar, maximizar e fechar). As coleções ficam na barra lateral, em árvore. À direita ficam o cabeçalho do contexto (workspace ou coleção, com seletor de ambiente e indicador OpenAPI) e as abas, que são agrupadas por contexto e restauradas ao reabrir o app. No rodapé fica a barra de status. No macOS os botões nativos da janela são mantidos.

### Tray e menu

- **Tray** (opcional, em Preferences → General): mostrar/ocultar janela, verificar atualizações e sair; opção “minimizar para a bandeja ao fechar”.
- **Menu:** `File` (Nova requisição `Ctrl+N`, Nova coleção `Ctrl+Shift+N`, Importar coleção `Ctrl+O`, Salvar `Ctrl+S`), `Edit`, `View` (zoom, tela cheia, paleta de comandos, alternar tema), `Window` e `Help` (verificar atualizações, documentação, reportar problema). Todos os atalhos são configuráveis em Preferences → Keyboard Shortcuts.

Detalhes de arquitetura, funcionalidades e o estado atual do projeto estão em [docs/](docs/README.md).

## Formato das coleções

Uma coleção é uma pasta com um `otto.yaml` na raiz. Cada requisição é um arquivo `.yaml`, e as subpastas servem para agrupar. Arquivos e pastas ocultos (`.git`, `.env`) e `node_modules` são ignorados.

```
minha-api/
├── otto.yaml                 # Manifesto da coleção
├── health-check.yaml
└── users/
    ├── list-users.yaml
    └── create-user.yaml
```

```yaml
# otto.yaml
version: 1
name: Minha API
description: Opcional, em Markdown
```

```yaml
# users/create-user.yaml
name: Create user
method: POST
url: "{{$.baseUrl}}/users"
seq: 2                        # opcional: ordem dentro da pasta
params:
  - key: dryRun
    value: "true"
    enabled: false            # só aparece quando o item está desativado
headers:
  - key: Content-Type
    value: application/json
auth:
  type: bearer                # none | inherit | bearer | basic | apikey | digest | ntlm | oauth2 | … (14 tipos)
  token: "{{$.token}}"
body:
  type: json                  # none | json | text | xml | form-urlencoded | multipart-form | binary
  content: |
    { "name": "Otto", "email": "otto@example.com" }
docs: |
  Documentação da requisição em Markdown.
```

Campos com valor padrão (lista vazia, `auth: none`, `body: none`, sem docs) são omitidos, então os diffs no Git ficam pequenos. Arquivos editados à mão podem omiti-los também. Abas, preferências e valores secretos ficam no banco local do app (SQLite), fora da pasta versionada.

O formato completo (`workspace.yaml`, `otto.yaml`, `_folder.yaml`, scripts, exemplos do mock server) está em [docs/arquitetura/persistencia.md](docs/arquitetura/persistencia.md#formato-em-disco).

## Segurança dos scripts

Os scripts pre-request e post-response rodam no **QuickJS compilado para WebAssembly**, num realm separado do app: não existem `window`, a ponte do Electron, o DOM, `fetch` nem timers — só `otto` e `console`. Cada execução tem limite de memória (64 MB), de tempo contínuo (3 s) e total de CPU (10 s); um `while (true) {}` é interrompido sem travar a interface. Para esperar, use `await otto.sleep(ms)`.

Cada coleção tem um **modo de segurança** na aba **Security**: *Trusted* (roda sem perguntar), *Ask before running* (pergunta uma vez por sessão) ou *Scripts disabled* (envia as requisições sem rodar scripts). Coleções que o app não criou (importadas ou vindas do Git) começam em *Ask*. A confiança fica presa ao conteúdo: se um script mudar depois (um `git pull`, outro editor), o Otto volta a perguntar e mostra o diff. Permissões por coleção limitam o que os scripts fazem (alterar a requisição, gravar variáveis, cookies, enviar outras requisições, ler segredos). Tudo isso fica no banco local do app, nunca no `otto.yaml`. A barra de status mostra o estado dos scripts da coleção em uso.

O renderer tem Content-Security-Policy sem scripts inline nem `eval` (só `'wasm-unsafe-eval'`, para o sandbox).

## Roadmap

- [x] Estrutura Electron + Angular em TypeScript
- [x] Tray icon e menu da aplicação
- [x] Execução de requisições HTTP no processo main (sem CORS, com cancelamento e timeout)
- [x] Banco local (SQLite), configurações (tema Light/Dark/Auto, timeout, redirects) e coleções em disco (YAML)
- [x] Proxy HTTP/HTTPS com exceções, verificação SSL e CA personalizada (além das CAs do sistema), métricas da resposta e histórico com retenção configurável
- [x] **MVP:** editor de requisição (método, URL, params, headers, body), visualização da resposta (status, tempo, tamanho, headers, JSON formatado), environments e variáveis
- [x] Autenticação (Basic, Bearer, API Key, Digest, NTLM, OAuth2…), multipart/upload de arquivos, histórico, múltiplas abas, editor com syntax highlight
- [x] Importar OpenAPI e cURL; gerar código (cURL, fetch, axios, Python, Go, PowerShell)
- [ ] Importar coleções do Postman e do Insomnia
- [x] Scripts pre-request/post-response num sandbox isolado (QuickJS), com confirmação para coleções importadas
- [ ] Testes/asserções nos scripts
- [ ] GraphQL, WebSocket e CLI runner (`otto run`)

Lista completa do que falta: [docs/backlog/](docs/backlog/funcionalidades.md).

## Contribuindo

1. Faça um fork do projeto
2. Crie uma branch: `git checkout -b feat/minha-feature`
3. Faça commit das alterações: `git commit -m "feat: minha feature"`
4. Envie: `git push origin feat/minha-feature`
5. Abra um Pull Request

## Atalho de menu no linux para AppImage

O próprio app cria o atalho em **Preferences → General**. Para fazer à mão:

```bash
nano ~/.local/share/applications/otto.desktop
```
ou
```bash
vim ~/.local/share/applications/otto.desktop
```

```
[Desktop Entry]
Type=Application
Name=Otto
Comment=API Client open-source, offline-first and Git-friendly for desktop.
Exec="{LOCATION}/Otto.AppImage"
Icon={LOCATION}/icon.png
Terminal=false
Categories=Utility;Development;
```

## Licença

Distribuído sob a licença MIT. Veja [LICENSE.md](LICENSE.md).

Inicialmente baseado no template [Sakai-NG](https://github.com/primefaces/sakai-ng) da PrimeTek.
