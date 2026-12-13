# Scripts e segurança

Scripts **pre-request** e **post-response** existem na coleção (`otto.yaml`), nas pastas (`_folder.yaml`) e na requisição. Ordem: coleção → pastas (de fora para dentro) → requisição; erro interrompe a cadeia. A API disponível é o objeto `otto` descrito em [templates-e-variaveis.md](templates-e-variaveis.md#objeto-otto) (nós marcados com **Pre**/**Post**) mais `console`.

## Sandbox

```
ScriptRunner (renderer) ──▶ ScriptSecurityState.allowed()  — modo, confiança, permissões
        │
        └─▶ ScriptWorkerPool (até 4 workers) ── postMessage ──▶ script.worker.ts
                 ▲      RPC com allowlist (otto.request, cookies…)        └─ QuickJS (WASM): um runtime/contexto por execução
                 └────── resultado: mutações, logs, erro (JSON) ◀─────────────┘
```

- **QuickJS compilado para WASM** (`quickjs-emscripten-core` + variante *singlefile*, WASM embutido no JS, carregado sob demanda) rodando em **Web Workers** (`script-worker-pool.ts`, `script.worker.ts`). O script só enxerga `otto` e `console`: não existem `window`, a ponte `window.otto`, DOM, `fetch` nem timers.
- Valores do host entram como cópias; funções do host recebem só cópias JSON dos argumentos; só membros próprios e métodos de classe são expostos (nunca `constructor`/`__proto__`). Promises do host viram promises do QuickJS.
- **Limites** (`DEFAULT_SANDBOX_LIMITS` em `script-sandbox.ts`): 64 MB de memória, 1 MB de pilha, 3 s contínuos, 10 s de CPU no total (o tempo gasto no host não conta) e 120 s de relógio. Passou do relógio, o worker é encerrado (`terminate`) e recriado no próximo uso.
- `otto.sleep(ms)` (até 60 s) substitui `setTimeout`; console limitado a 500 linhas de 10 mil caracteres.
- Motivo da parada em `ScriptError.reason`: `timeout`, `memory`, `never-settles` ou `error`.

## Política por coleção

Fica **só no banco do app** (`collections_metadata` + `trusted_scripts`, migração 007), nunca no `otto.yaml`, para um repositório não conseguir se autoconfiar.

### Modos

| Modo | Rótulo | Comportamento | Padrão para |
| ---- | ------ | ------------- | ----------- |
| `trusted` | Trusted | Roda sem perguntar. Edições feitas no próprio Otto continuam confiáveis; mudanças de fora (Git, outro editor) fazem perguntar de novo. | Coleções criadas no app |
| `ask` | Ask before running | Antes de enviar pergunta: **Allow Once**, **Allow This Session** (até reiniciar ou os scripts mudarem) ou **Cancel** (não envia). | Coleções importadas ou vindas do Git |
| `disabled` | Blocked | Nenhum script roda; a requisição é enviada sem eles e o console registra "script skipped". | Escolha do usuário |

### Confiança presa ao conteúdo

`ScriptPolicyService` (main) monta o **inventário** de todos os scripts (local, fase, SHA-256) e a **impressão digital** do conjunto. Ao confiar, guarda impressão + snapshot. Script alterado/criado/removido por fora → estado `changed`, o app pergunta de novo e mostra o diff (*Script Changes Since Trusted*). O renderer nunca informa o fingerprint. Atualizações do OpenAPI que mudam destino, auth ou headers também exigem revisão.

IPC: `collections:script-inventory`, `collections:set-script-policy`, `collections:script-sources`.

### Permissões

Aplicadas no `ScriptRunner`; uma API desligada lança erro apontando para a aba Security.

| Permissão | Efeito | Padrão `trusted` / outros |
| --------- | ------ | ------------------------- |
| `modifyRequest` | `otto.request.set*` no pre-request | on / on |
| `writeVariables` | `otto.environment`/`collectionVariables` `set`/`unset` | on / on |
| `writeCookies` | `otto.cookies.set/remove/clear` | on / on |
| `sendRequests` | `otto.request('…')` com envio (ler resposta guardada continua permitido) | on / **off** |
| `readSecrets` | Valores de variáveis secretas (sem ela, leem `••••` e não podem ser usados em valores definidos pelo script) | on / **off** |

### Estado efetivo (`ScriptSecurityState`)

`none` (sem scripts), `trusted`, `changed`, `ask`, `session` (permitido até reiniciar) e `blocked`. O inventário é relido em `collections:changed` e antes de rodar (pega um `git pull` recente). A atividade das últimas 50 execuções fica em memória.

## Interface

- **Indicador na barra de status** (`shell/script-security-indicator.ts`): aparece quando a coleção em uso tem scripts; ícone/cor por estado (AA), "Scripts changed (n)", spinner durante a execução, ponto vermelho quando o sandbox ou a política parou um script (motivo no tooltip e no `aria-label`). Clique abre a aba Security; botão direito, `Shift+F10` ou a tecla Menu abrem ações rápidas (`p-tiered-menu` dentro da barra). Comando `collection.security`.
- **Aba Security** da coleção (`features/collection/collection-security.ts`): modo, estado com *Review Changes* / *Trust Current Scripts* / *Forget Decision*, permissões, inventário (local, fase, o que usa — análise estática com o parser lezer —, situação, *Open*), limites do sandbox e atividade recente.
- **Editor de scripts** (`shared/script-editor/`, CodeMirror): autocomplete do catálogo restrito ao que existe no sandbox (inclusive cookies, métodos de valores e snippets), formatar, comentar linha/bloco, duplicar linha e aviso de nomes indefinidos/globais inexistentes.

## Endurecimento do renderer

CSP sem `unsafe-inline`/`unsafe-eval` (só `'wasm-unsafe-eval'`); `ELECTRON_DISABLE_SECURITY_WARNINGS` removido; prévia de HTML em `iframe sandbox=""`. A defesa em profundidade no IPC (caminhos aceitos só de diálogos ou dentro da pasta base) ainda está no [backlog](../backlog/correcoes.md#fase-4-desempenho-e-segurança).
