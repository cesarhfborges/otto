# Visão geral da arquitetura

## Premissas

- **Offline e local-first:** sem telemetria, sem conta, sem servidores próprios. O renderer não carrega nenhum recurso externo (fontes, CDNs).
- **Coleções em disco, legíveis e versionáveis** com Git (YAML). Estado do app (preferências, abas, metadados, confiança nos scripts) fica no SQLite local, fora da pasta versionada.
- **HTTP pelo processo Node** (main), livre de CORS e com proxy/certificados próprios.
- **SOLID em todas as camadas:** contratos (interfaces) no main, ports/adapters no Angular, composição num único lugar.
- **Acessibilidade:** AXE sem violações e WCAG AA nos temas claro e escuro (ver [interface-e-acessibilidade.md](../funcionalidades/interface-e-acessibilidade.md)).

## Stack

| Item | Versão | Observação |
| ---- | ------ | ---------- |
| Node.js (tooling) | 22 (`.nvmrc`), `engines >= 22.12` | Build, testes do main e scripts. |
| Electron | 44.9 | Embute Node 24 / Chromium 152 em runtime. |
| Angular | 21.0 (standalone, zoneless, signals) | `@Service` (v22) ainda não disponível: serviços usam `@Injectable({ providedIn: 'root' })`. |
| UI | PrimeNG 21 (preset `OttoPreset`) + Tailwind 4 + `tailwindcss-primeui` | Presets Aura/Lara/Nora com ajustes de contraste AA. |
| Editores | CodeMirror 6 + lezer | Campos com template, editor de scripts, corpo. `highlight.js` para realce de leitura. |
| TypeScript | 5.9 | `strict` em todos os projetos. |
| SQLite | `node:sqlite` | Sem módulo nativo. |
| Dependências de runtime do main | `undici` 7.30 (fixa), `yaml` 2.9, `fflate` 0.8 (fixa), `electron-updater` 6.8 | Todas JS puro. |
| Renderer (empacotado pelo Angular) | `quickjs-emscripten-core` + `@jitl/quickjs-singlefile-browser-release-sync` 0.32 (fixas), `jmespath` 0.16, `@faker-js/faker` 10 | O WASM do QuickJS vem embutido no JS. |

> No `package.json`, tudo que o Angular empacota pode ficar em `devDependencies`; `dependencies` é só para o que o processo main precisa em runtime (vai para o instalador).

## Processos

```
┌──────────────────────────────┐  IPC (contextBridge)   ┌──────────────────────────────┐
│ Renderer (Angular)           │ ── window.otto ──────▶ │ Main (Node)                  │
│ UI, estado, templates,       │ ◀── eventos ────────── │ HTTP, disco, SQLite, menu,   │
│ scripts (Web Worker+QuickJS) │                        │ tray, mock server, updates   │
└──────────────────────────────┘                        └──────────────────────────────┘
                 ▲  preload (sandbox: true) só expõe a API tipada
```

- Janelas com `contextIsolation: true`, `nodeIntegration: false` e `sandbox: true`. O preload só importa `electron` em runtime; imports locais são `import type`.
- **Contrato IPC tipado por canal** em `electron/shared/ipc.ts` (`IpcInvokeContract`, `IpcEventContract`): `invoke` no preload e `handle` no main são checados pelo compilador. Os argumentos chegam ao main como `unknown` e passam por `electron/main/core/validation`.
- `ElectronIpcRegistrar` (`ipc/handle.ts`) recusa chamadas de origem não confiável (só o dev server ou `file://` do app).
- Eventos main → renderer via `IRendererNotifier` (`settings:changed`, `theme:changed`, `collections:changed`, `mock:changed`, `updates:state-changed`…). Durante o carregamento da página os eventos são descartados; o Angular busca o estado ao iniciar.
- **CSP** no `index.html`: `script-src 'self' 'wasm-unsafe-eval'` (sem `unsafe-inline`/`unsafe-eval`), `connect-src 'self'`. `inlineCritical` está desligado no build (gerava `onload` inline).

## Pastas

```
electron/
├── main/
│   ├── main.ts                 # Ciclo de vida, instância única, bootstrap
│   ├── container.ts            # Composition root (único lugar com classes concretas)
│   ├── config.ts               # Constantes e caminhos
│   ├── core/contracts/         # Interfaces (executor HTTP, stores, repositórios, coleções, IPC, cifra…)
│   ├── core/validation/        # unknown → tipos do contrato (um arquivo por agregado)
│   ├── services/               # Regras: collections, http (+ auth/), openapi, mock, workspaces,
│   │                           #   settings, keybindings, updates, desktop, import
│   ├── infra/                  # collections (fs, yaml, watcher, safe-path), database (migrações),
│   │                           #   repositories (Sqlite*), openapi (conversor/exportador),
│   │                           #   workspaces (yaml, zip, mover), system (relógio, ids, lixeira, safeStorage)
│   ├── ipc/                    # Um módulo IPC por responsabilidade (*.ipc.ts)
│   ├── ui/                     # Janela, tema nativo, tray, menu, comandos, diálogos, janela OAuth2
│   └── testing/                # Fixtures dos testes do main (fora do instalador)
├── preload/preload.ts          # contextBridge → window.otto
└── shared/                     # Código puro usado pelos dois lados
    ├── ipc.ts, api.ts          # Contrato IPC e OttoApi segregada
    ├── models/                 # Entidades (request, collection, environment, settings, keybindings…)
    ├── http/                   # build-request, interpolate, codegen, curl-import, cookie-jar, url-query…
    ├── templating/             # Motor de templates {{ }} (tokenize, parse, evaluate, catálogo, funções)
    └── keyboard/chord.ts       # Normalização de teclas
src/
├── types/otto.d.ts             # Tipagem de window.otto
└── app/
    ├── core/
    │   ├── bridge/             # OTTO_API (InjectionToken) e erros da ponte
    │   ├── ports/              # Classes abstratas (*Gateway) usadas como tokens de DI
    │   ├── adapters/electron/  # Implementações dos gateways sobre IPC
    │   ├── state/              # Estado em signals (*State): abas, coleções, rascunhos, respostas…
    │   ├── keyboard/           # CommandRegistry, KeybindingService, comandos globais
    │   ├── scripting/          # ScriptRunner, sandbox, worker, política de segurança
    │   ├── templating/         # TemplateContextService (contexto do motor no renderer)
    │   ├── theme/              # ThemeService, OttoPreset, temas de código
    │   └── providers.ts        # provideOttoCore()
    ├── shell/                  # Barra de título, cabeçalho, abas, status bar
    ├── features/               # collection, collections, environments, openapi, palette,
    │                           #   request, settings, updates, workspace
    └── shared/                 # Componentes reutilizáveis (template-editor, script-editor, diff…)
```

Alias TypeScript no Angular: `@shared/*` → `electron/shared/*`.

## Padrões de código

- **Main:** composição manual em `container.ts`, sem biblioteca de DI. Módulos IPC implementam `IIpcModule` e são registrados em lote. Funcionalidade transversal entra como *decorator* sobre o contrato (ex.: `EncryptedEnvironmentRepository` sobre o repositório de ambientes, `SettingsService` sobre o store).
- **Renderer:** componentes dependem de ports (`HttpGateway`, `SettingsGateway`…); `provideOttoCore()` liga às implementações Electron. Estado em serviços `*State` com signals; sem router — a navegação é por abas, e cada tipo de aba é carregado com `@defer`.
- **Código compartilhado** (`electron/shared`) não depende de Angular nem de Electron: roda no renderer, no main e nos testes com `node --test`.
- Convenções de Angular/TypeScript/PrimeNG do projeto estão em `CLAUDE.md`/`AGENTS.md` na raiz.
