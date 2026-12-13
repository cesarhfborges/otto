# Requisições HTTP

Do editor ao envio e à resposta. A sintaxe de variáveis e o encadeamento estão em [templates-e-variaveis.md](templates-e-variaveis.md); scripts em [scripts-e-seguranca.md](scripts-e-seguranca.md).

## Fluxo de envio

```
RequestView (rascunho) ──▶ ResponsesState.send
   1. herança: auth inherit → pasta mais próxima com auth → coleção (TemplateContextService.prepare)
   2. scripts pre-request: coleção → pastas (de fora para dentro) → requisição
   3. interpolação {{ }} (URL, params, headers, auth, corpo, caminhos de arquivo)
   4. headers da coleção + cookies da coleção + buildHttpRequest (electron/shared/http)
   5. IPC http:send ──▶ main: FetchHttpExecutor (undici) + auth de envio + proxy/SSL
   6. resposta ──▶ cookies Set-Cookie no jar da coleção ──▶ scripts post-response ──▶ histórico (memória)
```

- `Ctrl+Enter` / botão Send envia; durante o envio o botão vira **Cancel** (`Escape`) e mostra um contador de tempo.
- Variável não resolvida bloqueia o envio com mensagem dizendo qual e onde criar.
- Respostas ficam em `ResponsesState` (por arquivo, as 20 mais recentes), sobrevivem à troca de abas e ignoram resultados de execuções substituídas.

## Editor de requisição

- **Rascunho** (`RequestDraftsState`) sobrevive à troca de abas; **Save** / `Ctrl+S` grava o YAML; ponto na aba indica alterações; fechar pede confirmação. Mudança externa no arquivo atualiza o editor quando não há alterações locais; com alterações, aparece o aviso "This request changed on disk" com **Reload from Disk** (adota o disco) e **Keep My Version** (o próximo save grava por cima). Salvar relê o arquivo antes e, se ele mudou por fora, pergunta antes de sobrescrever. Gravações da mesma request são serializadas. Excluir uma request suja pede uma única confirmação, que já menciona o descarte.
- **Método** num `p-select` na barra de URL (GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD, TRACE, CONNECT).
- **URL** num `app-otto-input` com chips de variáveis. A query da URL e a aba **Params** ficam sincronizadas nos dois sentidos (`url-query.ts`: `urlWithQuery`, `mergeQueryParams`): digitar `?a=1&b=2` cria/atualiza os params habilitados (desabilitados e descrições ficam), e editar a tabela reescreve a query. No arquivo, a URL continua sem a query e os params numa lista. Enquanto se digita, o texto fica como foi digitado. Com *Show query params in the URL* desligado, o campo mostra só o endereço (uma query digitada nele entra nos params). Colar um `curl …` na URL importa a requisição.
- Seções: **Params**, **Body** (oculta em GET/HEAD/TRACE/CONNECT), **Headers**, **Auth**, **Docs**, **Pre-request**, **Post-response**, **Examples** e **History**.
- **Params/Headers** (`KeyValueEditor`): nome, valor, descrição (gravada no YAML, não enviada) e habilitar.
- **Body:** Multipart Form (texto ou arquivo), Form URL Encoded, JSON, Text, XML, File/Binary e No Body. JSON/XML com validação ao digitar e **Pretty** (`Mod+Alt+Shift+L`; o JSON tolera `{{variáveis}}` fora de aspas). Trocar de tipo aproveita o conteúdo.

## Autenticação

| Tipo | Onde é resolvido |
| ---- | ---------------- |
| No Auth, Basic (UTF-8), Bearer (prefixo configurável), API Key (header ou query) | `build-request.ts` (renderer) |
| WSSE (UsernameToken, digest SHA-1), Digest, NTLM, OAuth 1.0 (HMAC/RSA/PLAINTEXT), OAuth 2.0 (authorization code com PKCE, implicit, client credentials, password; janela própria de login), AWS Signature v4, Hawk, ASAP (JWT), netrc | No main, a cada envio (`services/http/auth/`) |
| Inherit | Resolvido antes da interpolação: pasta mais próxima com auth, senão a coleção. A aba Auth mostra a origem ("Uses Bearer Token from folder \"api\""). |

## Motor HTTP (main)

- `FetchHttpExecutor` sobre `undici` com `Agent`/`EnvHttpProxyAgent`/`Socks5ProxyAgent` fornecidos pelo `DispatcherProvider` (ver [decisões 14–17](../arquitetura/decisoes.md#http)).
- **Timeout** e **seguir redirecionamentos** pelas preferências (`http.timeoutMs`, 0 = sem timeout; `http.followRedirects`).
- **Proxy** HTTP/HTTPS (HTTP com URI absoluta, HTTPS por túnel `CONNECT`) e SOCKS5 (`socks5://`, `socks://`), com credenciais na URL. Exceções: `host`, `.dominio`, `*.dominio`, `host:porta` (valem também para SOCKS).
- **Certificados:** verificação ligável; CAs do Node + do sistema + CA personalizada (arquivo ausente ou não PEM vira erro claro); **certificados de cliente (mTLS)** por host (`host`, `*.domínio`, `:porta`), em CRT+KEY ou PFX, com senha cifrada no chaveiro — também no túnel de proxy e na conexão NTLM. Erros de certificado trazem a dica de onde ajustar.
- **Resposta:** corpo em streaming, cortado em 50 MB (`MAX_RESPONSE_BYTES`, `truncated: true`); texto decodificado pelo `charset`; binário em base64 (`bodyEncoding`); URL final e `redirected`; `User-Agent: Otto/<versão>` quando a requisição não define um.
- **Métricas:** TTFB (inclui DNS/conexão/TLS/proxy), download, total, tamanho do corpo e dos headers. Os eventos de rede (`diagnostics_channel` do undici, em `request-trace.ts`) alimentam a timeline do console, não as métricas.

## Resposta

Painel com status colorido, tempo, tamanho e redirecionamento, e as abas:

- **Body:** Pretty (JSON formatado, com filtro **JSONPath** do próprio motor ou **JMESPath**), Raw e Preview (HTML em `iframe sandbox=""` com CSP, sem scripts — recursos externos só com o toggle; imagens, inclusive SVG; PDF no visualizador do Chromium). *Save as example* cria um exemplo para o mock server.
- **Headers** e **Cookies** recebidos, com os enviados também (preferências *Show request headers/cookies*).
- **Timings** e **Console** (logs dos scripts, com origem `[pre-request · folder api]`, e a timeline de rede). Valores de variáveis secretas aparecem como `{{$.nome}}` na timeline, nas mensagens de erro e no histórico (logs de scripts e o corpo da resposta ficam como vieram).

## Cookies

Cada coleção tem um **cookie jar** gravado no `otto.yaml` (`cookies`). Os `Set-Cookie` das respostas entram no jar (`applySetCookies`) e o header `Cookie` é montado por domínio/caminho/expiração no envio (`cookieHeaderFor`). A aba **Cookies** da coleção lista, edita (visão amigável ou `Set-Cookie` bruto) e remove; scripts e templates usam `otto.cookies`.

## Histórico

Aba **History** da requisição: até 50 execuções por aba, **só em memória** (`RequestHistoryState`; corpos até 512 KB). Ver uma execução, comparar duas (ou com a anterior) — diff por linhas de corpo (JSON com chaves ordenadas), headers e requisição, além de status/tempo/tamanho. Valores secretos e headers sensíveis são mascarados.

## Gerar código e importar cURL

- **Gerar código** (`electron/shared/http/codegen.ts`, botão `</>` na linha da URL): cURL, HTTPie, JavaScript (fetch, axios), Python (requests), Go, PHP (cURL, Guzzle), Java, C#, Kotlin (OkHttp), Ruby, Rust (reqwest), Swift, Dart e PowerShell; com ou sem resolver variáveis (segredos voltam a `{{$.nome}}`; scripts não rodam e requisições referenciadas não são enviadas).
- **Importar cURL** (`curl-import.ts`): colar um `curl …` (ex.: "Copy as cURL" do DevTools) preenche método, URL, params, headers, Basic/Bearer e corpo JSON/form/texto/multipart (`-d`, `--data-*`, `--json`, `-F`, `-u`, `-b`, `-G`, `-I`).

## Mock server

Por coleção (`services/mock/`), só em `127.0.0.1` (porta escolhida, padrão 4010). Cada requisição com `examples` vira rota `MÉTODO /caminho` (`{{$.id}}`, `:id` e `{id}` viram parâmetros; base URL e host são ignorados). Corpo e headers aceitam `{{$params.x}}`, `{{$query.x}}`, `{{$header.x}}`, `{{$body.a.b}}`, `{{$uuid}}`, `{{$now}}`, `{{$timestamp}}`, `{{$randomInt}}`. Outro exemplo por `X-Otto-Example` ou `?__example=`; CORS liberado com preflight automático; rotas recarregadas quando a coleção muda no disco; 404 lista as rotas. UI: aba **Mock Server** da coleção (iniciar/parar, URL, últimas chamadas), aba **Examples** da requisição e indicador na barra de status.
