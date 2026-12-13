# Persistência

O Otto guarda dados em dois lugares:

| Onde | O quê | Versionado no Git |
| ---- | ----- | ----------------- |
| **Pastas no disco** (`<pasta base>/<workspace>/…`) | Workspaces, coleções, pastas, requisições, ambientes globais (sem segredos), variáveis/cookies/auth/scripts da coleção | Sim |
| **SQLite** (`userData/otto.db`) | Preferências, atalhos, abas, ambientes (inclusive valores secretos cifrados), metadados das coleções, política e confiança dos scripts | Não |

Também em `userData`: `update-prompts.json` (versão pulada / "lembrar depois" das atualizações).

## SQLite

- Driver `node:sqlite` no main (`infra/database/sqlite.ts`), API síncrona → contratos de repositório síncronos.
- `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=5000`. Fechado em `will-quit`. Falha ao abrir/migrar mostra `dialog.showErrorBox` e encerra o app.
- `node:sqlite` não aceita `boolean` nem `undefined` como parâmetro: use `toSqlBool`/`toSqlNullable`/`toSqlJson`.

### Migrações

Versionadas em `schema_migrations`, cada uma na sua transação. Banco com versão maior que a conhecida pelo app é recusado (proteção contra downgrade). **Migração publicada nunca é editada**: mudança de schema é sempre uma migração nova em `infra/database/migrations/NNN-*.ts`, registrada em `migrations/index.ts`, e a expectativa do teste de migrações (`npm run test:electron`) é atualizada.

| # | Arquivo | O que faz |
| - | ------- | --------- |
| 001 | `initial-schema` | `settings`, `collections_metadata`, `environments`, `history`, `tabs` (+ índices). |
| 002 | `workspace-state` | `tabs.collection_id` (`ON DELETE CASCADE`) e `collections_metadata.is_open`. |
| 003 | `workspaces` | Tabelas `workspaces` e `workspace_collections`; `workspace_id` em abas e ambientes; remove `is_open`. |
| 004 | `history-detail` | `history.detail` (JSON com requisição/resposta) e índice por requisição. |
| 005 | `drop-history` | Remove a tabela `history`: o histórico passou a ficar só em memória. |
| 006 | `scripts-trust` | `collections_metadata.scripts_trusted` (legado desde a 007). |
| 007 | `script-policy` | `script_mode`, `script_permissions`, `trusted_fingerprint`, `trusted_at` e tabela `trusted_scripts` (snapshot para o diff). |

### Preferências

- Tabela chave/valor, **uma linha por folha** (`theme`, `http.proxy.url`, `appearance.codeTheme`…), valor em JSON. O esquema `SETTING_LEAVES` (`core/validation/settings.ts`) valida os patches do renderer (inválido → `ValidationError`; chave desconhecida → ignorada) e a leitura do banco (inválido → padrão). **Nova preferência não exige migração**: basta o modelo em `shared/models/settings.ts` (`OttoSettings`, `DEFAULT_SETTINGS`) e a folha no esquema.
- Chaves internas na mesma tabela: `window.bounds` (posição/tamanho/maximizado) e `keybindings` (só as diferenças em relação ao padrão; ver [atalhos.md](../funcionalidades/atalhos.md)).
- Senhas de certificados de cliente e valores de variáveis `secret` são cifrados com `safeStorage` (prefixo `otto-enc:v1:`).
- `settings.json` antigo é importado uma única vez (vira `settings.json.migrated`).

### Integridade

- Excluir coleção apaga seus ambientes, abas e scripts confiados (`CASCADE`).
- O caminho da coleção é único e normalizado (absoluto).
- Abas e ambientes globais pertencem a um workspace (`workspace_id`).

## Formato em disco

Escrita sempre atômica (temporário `wx` + `rename`); exclusões vão para a **lixeira do sistema** (`shell.trashItem`). A serialização usa ordem fixa de chaves, omite valores padrão e grava textos multilinha em bloco (`|`), para diffs pequenos no Git. O parser tolera campos omitidos e método em minúsculas, mas rejeita YAML inválido, chaves duplicadas e excesso de aliases ("billion laughs"). Arquivos de versão mais nova que a suportada são recusados.

### Estrutura

```
<pasta base>/                          # Preferences → General (padrão: Documentos/otto)
└── <workspace>/
    ├── workspace.yaml                 # Manifesto do workspace
    └── collections/
        └── <coleção>/
            ├── otto.yaml              # Manifesto da coleção
            ├── openapi-snapshot.json  # Último spec sincronizado (só com OpenAPI)
            ├── health-check.yaml      # Uma requisição por arquivo
            └── users/
                ├── _folder.yaml       # Configurações da pasta (opcional)
                └── create-user.yaml
```

Arquivos e pastas ocultos (`.git`, `.env`) e `node_modules` são ignorados. Arquivos de requisição inválidos aparecem na árvore com o erro, para o usuário corrigir.

### `workspace.yaml`

`version`, `name`, `collections: [{ path }]` (relativo com `/` quando a coleção está dentro do workspace, absoluto fora) e `environments` (ambientes globais **sem os valores secretos**). É a fonte da verdade: a tabela `workspace_collections` e os ambientes globais do banco são refeitos ao carregar o workspace, mantendo ids e segredos locais. Entradas de coleções que não existem neste computador são preservadas (são de colegas) e aparecem como aviso.

### `otto.yaml` (coleção)

`version`, `name`, `description` (Markdown), `headers`, `variables`, `cookies`, `auth` (nunca `inherit`), `scripts` (`preRequest`/`postResponse`), `openapi` (origem, auto-check, agrupamento, `preserveValues`) e `avatar` (cor/ícone). A política de scripts **não** fica aqui (ver [scripts-e-seguranca.md](../funcionalidades/scripts-e-seguranca.md)).

### `_folder.yaml` (pasta)

`auth` (padrão `inherit`), `variables`, `scripts` e `seq` (ordem).

### Requisição (`*.yaml`)

```yaml
id: rq_8f3a2c1d9e          # estável; usado por otto.request('rq_…')
name: Create user
method: POST                # GET POST PUT PATCH DELETE OPTIONS HEAD TRACE CONNECT
url: "{{$.baseUrl}}/users"
seq: 2                      # ordem dentro da pasta
params:
  - { key: dryRun, value: "true", enabled: false, description: Não enviada }
headers:
  - { key: Content-Type, value: application/json }
auth:
  type: inherit             # none | inherit | basic | bearer | apikey | wsse | digest | ntlm |
                            # oauth1 | oauth2 | awsv4 | hawk | asap | netrc
body:
  type: json                # none | json | text | xml | form-urlencoded | multipart-form | binary
  content: |
    { "name": "Otto" }
scripts:
  preRequest: |
    otto.request.setHeader('X-Trace', otto.uuid())
operation: POST /users      # vínculo com o OpenAPI (só em requisições sincronizadas)
examples:                   # respostas do mock server
  - { name: Created, status: 201, headers: [], body: '{"id": 1}', delayMs: 0 }
docs: |
  Documentação em Markdown.
```

Requisições novas nascem com `auth: inherit`; arquivos antigos sem `auth` continuam `none`. Arquivos sem `id` ganham um na próxima gravação.

## Confinamento de caminhos

Toda E/S de coleção passa por `safe-path.ts`: caminhos relativos com `/`; rejeita absolutos, `..`, `\`, NUL e entradas ocultas; verifica com `realpath` que symlinks não saem da raiz; a listagem ignora symlinks. Limites: profundidade 32 e 10 mil entradas. O manifesto `otto.yaml` não pode ser movido nem removido pelo app.
