# Templates e variáveis

Todo campo de texto da requisição (URL, params, headers, auth, corpo, caminhos de arquivo), dos headers/variáveis da coleção e dos ambientes aceita **templates** `{{ … }}`. O motor fica em `electron/shared/templating/` (código puro, sem `eval`) e o contexto do renderer em `src/app/core/templating/template-context.service.ts`.

## Sintaxe

```
{{$.base_url}}                         variável pela cadeia de escopos
{{$['nome com espaço']}}               nome fora do padrão [A-Za-z_][A-Za-z0-9_-]*
{{$env.token}}  {{$folder.x}}  {{$collection.tenant}}   escopo explícito
{{baseUrl}}                            forma legada, aceita como alias de {{$.baseUrl}}
{{ otto.uuid() }}                      comando do catálogo
{{ otto.request('rq_8f3a2c', { send: 'expired', maxAge: 600 }).response.json('$.token') }}
\{{                                    "{{" literal
```

- Gramática: `{{ expr }}`, onde `expr` é uma referência de variável (`$`, `$env`, `$folder`, `$collection`) ou uma expressão `otto` com membros, índices e chamadas encadeados. Argumentos aceitam strings, números, booleanos, `null`, objetos, arrays, variáveis e outras expressões `otto`. Não há operadores nem atribuição.
- **Resultado vira texto:** strings como estão; números/booleanos com `String()`; objetos/arrays em JSON compacto; `Cookies` no formato do header `Cookie`; `null` vira vazio; valor inexistente bloqueia o envio (exceto dentro de `otto.default`/`otto.optional`/`otto.coalesce`).
- Erro de sintaxe dentro de uma tag bloqueia o envio com mensagem clara.

## Escopos

Do mais específico ao mais geral; o primeiro que tem o nome vence (`VariableScopes`):

| Escopo | Onde vive | Versionado |
| ------ | --------- | ---------- |
| `env` — ambiente selecionado (da coleção ou global do workspace) | SQLite (+ `workspace.yaml` para os globais, sem segredos) | Parcial |
| `folder` — `_folder.yaml`, da pasta mais próxima à raiz | Disco | Sim |
| `collection` — `variables` do `otto.yaml` | Disco | Sim |

Variáveis podem referenciar outras (`base_url = {{$.host}}/v1`) e conter comandos; a resolução é recursiva com detecção de ciclo.

## Objeto `otto`

O **catálogo declarativo** (`catalog.ts`) é a fonte única: alimenta validação, autocomplete, rótulos dos chips e a API dos scripts. Cada nó diz onde vale: **T** (templates), **Pre**, **Post** (scripts).

| Membro | Onde | O que é |
| ------ | ---- | ------- |
| `otto.request` | T Pre Post | Requisição atual (leitura; setters `setUrl`, `setHeader`, `setParam`, `setBody`… só no Pre). |
| `otto.request('rq_…', opts?)` | T Pre Post | Outra requisição da coleção: `.response`, `.request`, `.hasResponse`, `.id`, `.name`, `.path`, `.method`. |
| `otto.response` | Post | Resposta atual. |
| `otto.environment`, `otto.collectionVariables` | Pre Post | `get`/`has`/`all`/`set`/`unset` (gravados ao fim do script). |
| `otto.variables` | Pre Post | Leitura da cadeia de escopos, igual a `{{$.x}}`. |
| `otto.cookies` | T Pre Post | Jar da coleção: `get`, `has`, `all`, `header(url?)`, `set`, `remove`, `clear`. |
| `otto.collection`, `otto.info` | T Pre Post | Nome/id da coleção; ambiente, workspace, versão do app, plataforma. |
| `otto.sleep(ms)` | Pre Post | Espera até 60 s (scripts não têm `setTimeout`). |
| Utilitários | T Pre Post | `uuid`, `nanoid`, `ulid`; `now`, `date.add/format/parse`; `random.*` (int, float, boolean, string, hex, pick, nomes, e-mail, telefone, CPF/CNPJ válidos, data); `base64`, `url.encode/decode/query`, `hex`, `html.escape/unescape`; `hash`, `hmac`; `jwt.decode/claim/expiresIn/sign`; `string.*` (upper, lower, trim, capitalize, slug, replace, substring, pad, split, join, repeat, concat, length); `json.get/stringify/parse/escape`; `default`, `optional`, `coalesce`. |

### Leitura de mensagens

Iguais em `otto.request`, `otto.request(…).request`, `otto.request(…).response` e `otto.response`:

- **Corpo:** `json(path?)` (JSONPath: primeiro resultado), `body.jsonAll(path)`, `body.xml(xpath)`, `body.html(seletor)` (`::text`/`::attr(nome)`), `body.regex(padrão, grupo?)`, `body.text()`, `body.base64()`, `data`/`body.parsed`, `body.type`, `body.size`.
- **Headers:** `header`, `headerAll`, `headers`, `hasHeader`, `contentType`. **Cookies:** `cookie`, `cookies`, `hasCookie`.
- **Metadados:** `url`, `method`, partes da URL, `param`/`params`; na resposta `status`/`code`, `statusText`, `ok`, `time`, `timings`, `receivedAt`, `age`, `redirected`.

## Encadeamento de requisições

`otto.request('rq_…', { send, maxAge, expect })`:

| Opção | Valores |
| ----- | ------- |
| `send` | `never` (só a resposta guardada) · `empty` (padrão: envia se não houver resposta) · `expired` (se mais velha que `maxAge` s) · `always` |
| `expect` | Status esperado (`200`, `'2xx'`); se não bater, a tag falha com a mensagem do status. |

A referência é pelo **`id` estável** da requisição. As respostas reaproveitadas vêm do `ResponsesState` (**só em memória**; reiniciar o app exige reenviar). Ciclos A→B→A são detectados.

**Construtor visual:** *"Value from another request (builder)…"* no autocomplete de qualquer campo (ou duplo clique num chip existente) monta a expressão: requisição, o que ler (JSONPath, header, cookie, status, corpo), quando reenviar, status esperado, valor atual em cache e *Send now* (`shared/templating/response-ref.ts`).

## Editores com chips

`app-otto-input` e `app-otto-textarea` (`src/app/shared/template-editor/`, CodeMirror 6) funcionam como `pInputText`/`pTextarea` (`ngModel`, `formControl`, `[(value)]`, `placeholder`, `disabled`, `invalid`, `ariaLabel`…):

- Tags viram **chips** quando o cursor sai delas: cor primária quando válidas, cor de erro (com ícone, borda tracejada e motivo no tooltip/`aria-label`) quando não resolvem. Tokens `--otto-template-*` em `src/assets/styles.scss`.
- **Autocomplete:** digitar `{{` fecha com `}}` e abre a lista; `Ctrl+Space` (tecla reservada) abre em qualquer ponto. Sugere variáveis (com escopo e valor; segredos mascarados), membros do catálogo, requisições da coleção, caminhos JSON/headers/cookies da última resposta e valores de opções.
- O input single-line emite `enter` e propaga o evento para `form[appEnterSubmit]`.

O que o plano original previa e **não** foi implementado (`otto.process.env`, `otto.file`, `otto.prompt`, escopo de globais sempre ativo, respostas persistidas) está em [backlog/funcionalidades.md](../backlog/funcionalidades.md).
