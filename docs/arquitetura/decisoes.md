# Decisões técnicas

Decisões que explicam por que o código é como é. Cada uma diz o que foi escolhido e o motivo; o detalhe de funcionamento fica nos documentos de [funcionalidades](../funcionalidades/). Decisões substituídas são marcadas, não apagadas, quando ainda explicam algo do código.

## Plataforma e processos

1. **SQLite via `node:sqlite`**, não `better-sqlite3`: vem no runtime do Electron 44 (Node 24), sem módulo nativo nem `electron-rebuild`; empacotamento trivial e instalador Windows gerado no Linux.
2. **Contrato IPC tipado por canal** (`IpcInvokeContract`) e validação de toda entrada no main (`core/validation`). Erros saem como `ValidationError` com o campo (`Invalid "tabs[0].kind": …`). A validação fica em `core/` para ser usada também pela infra, sem dependência `infra → ipc`.
3. **Composition root manual** (`container.ts`), sem biblioteca de DI; **ports/adapters** no Angular (classes abstratas como tokens), o que permite fakes e um adapter "web" futuro.
4. **Preload em sandbox** (`sandbox: true`): só `electron` em runtime; imports locais são `import type` (verificado no JS compilado).
5. **Sem recursos externos no renderer** (fontes de CDN e `preconnect` removidos) para manter a premissa offline/sem telemetria; usa a pilha de fontes do sistema.
6. **Sem router:** navegação por abas; cada tipo de aba é um chunk `@defer`. Orçamento de bundle inicial com aviso em 1,5 MB (app desktop, carregado do disco).

## Disco e coleções

7. **Formato YAML próprio** (`otto.yaml` + uma requisição por arquivo), pensado em diffs de Git. `ICollectionFormat` isola o formato: outro (ex.: `.bru`) seria outra implementação.
8. **Separação de responsabilidades:** `ICollectionStore` (E/S confinada), `ICollectionFormat` (serialização), `ICollectionWatcher` (`fs.watch` recursivo com debounce, ignorando `.git` e temporários) e `CollectionService` (orquestra e mapeia para `collections_metadata` pelo caminho).
9. **Confinamento de caminhos e escrita atômica** (`safe-path.ts`, temporário + `rename`); exclusão pela lixeira do sistema (recuperável). Ver [persistencia.md](persistencia.md#confinamento-de-caminhos).
10. **Workspaces são pastas** (estilo Bruno) e o `workspace.yaml` é a fonte da verdade da lista de coleções e dos ambientes globais; o banco é só uma cópia para a interface, refeita ao carregar (pega mudanças do Git) e preservando entradas de outros computadores.
11. **Sem "abrir" pasta arbitrária:** workspaces e coleções de fora entram só por **importação**, que copia para a pasta base. Assim tudo que o app gerencia fica sob a pasta base, e a coleção importada nasce sem confiança nos scripts.
12. **Arquivos inválidos aparecem na árvore** com o erro, em vez de sumirem.
13. **`id` estável por requisição** (`rq_…`): referências entre requisições (`otto.request('rq_…')`) sobrevivem a renomear/mover. Duplicar gera `id` novo e remove o vínculo OpenAPI (`operation`).

## HTTP

14. **`undici` explícito**, não o `fetch` global: é a única forma de passar um `dispatcher` próprio. `DispatcherProvider` mantém um pool enquanto proxy/SSL não mudam (a chave inclui o `mtime` do arquivo de CA); ao mudar, o anterior fecha depois que suas requisições terminam.
15. **Proxy só pelas preferências:** `httpProxy`/`httpsProxy`/`noProxy` passados explicitamente; nunca lê `HTTP_PROXY`/`NO_PROXY` do ambiente.
16. **CAs do sistema somadas às do Node** (`tls.getCACertificates('system')`) e à CA personalizada, para funcionar atrás de proxies corporativos sem configuração (a opção `ca` do Node substitui a lista; por isso a soma).
17. **TRACE e CONNECT** não passam pelo `fetch` (a especificação proíbe): TRACE usa `request` do undici e CONNECT usa `node:http(s)`.
18. **Montagem da requisição em código puro** (`electron/shared/http/build-request.ts`), usada pelo renderer e testada com `node --test`. Autenticações que dependem do envio (WSSE, Digest, NTLM, OAuth, AWS, Hawk, ASAP, netrc) são resolvidas no main a cada envio.
19. **Histórico só em memória** (por aba, até 50 execuções, em `RequestHistoryState`). *Substitui* o histórico no SQLite das etapas 2 e 5 (decorator `HistoryRecordingExecutor` e preferência `history.maxEntries`); a migração 005 removeu a tabela.

## Templates e scripts

20. **Templates sem `eval`:** `{{ … }}` é interpretado por parser/avaliador próprio (`electron/shared/templating`), sem operadores nem atribuição. Lógica de verdade fica nos scripts.
21. **Um catálogo declarativo do objeto `otto`** (`catalog.ts`) alimenta validação, autocomplete, documentação dos chips e a API dos scripts: o mesmo nome significa o mesmo nos templates e nos scripts.
22. **Editores com CodeMirror 6**: única forma de ter chips com rótulo diferente do texto, exclusão atômica e autocomplete acessível; o mesmo motor serve ao editor de scripts.
23. **Scripts em QuickJS (WASM) dentro de Web Workers:** realm separado, sem `window`, DOM, `fetch` nem timers; o host só troca JSON com o script (RPC com allowlist). O worker pode ser encerrado à força (`terminate`) se o QuickJS não devolver o controle. *Substitui* a primeira versão, que rodava o QuickJS na thread do renderer.
24. **Política de scripts no banco do app, nunca no `otto.yaml`:** um repositório não pode se autoconfiar. A confiança é presa ao conteúdo (SHA-256 de cada script e impressão digital do conjunto), calculada pelo main; o renderer nunca informa o fingerprint.

## Segredos

25. **Segredos cifrados com `safeStorage`** (chaveiro do SO) por um *decorator* do repositório de ambientes; exportações, backups e o `workspace.yaml` levam a variável sem o valor. O histórico e o console mascaram valores secretos e os headers `Authorization`/`Proxy-Authorization`/`Cookie`.

## Interface

26. **Janela sem moldura** (`frame: false`; no macOS `titleBarStyle: 'hiddenInset'`) com barra de título própria; o botão de menu abre o **menu nativo** como popup, reaproveitando itens e atalhos.
27. **Tema:** a preferência (`light`/`dark`/`auto`) é aplicada pelo main em `nativeTheme.themeSource` (menus/diálogos nativos e `prefers-color-scheme`); no renderer o `ThemeService` é a fonte única (classe `.app-dark`). A janela nasce com `backgroundColor` do tema e o preload aplica `.app-dark` no `DOMContentLoaded` para evitar flash branco.
28. **Abas por contexto** (workspace ou coleção), persistidas com debounce de 300 ms; cada contexto lembra a última aba ativa. O Overview do workspace é fixo como primeira aba.
29. **Formulários de preferências com auto-save** (toggles na hora, textos ao sair do campo); o main é a fonte da verdade e o valor salvo (validado) volta ao formulário.
30. **O renderer é a fonte da verdade dos atalhos;** o menu nativo só os exibe (`registerAccelerator: false`) e executa o mesmo comando pelo clique — acabou o disparo duplo do `Ctrl+S`.
31. **Contornos de acessibilidade do PrimeNG 21** viram componentes/diretivas próprios em vez de patches (ver [interface-e-acessibilidade.md](../funcionalidades/interface-e-acessibilidade.md#contornos-do-primeng-21)).

## Processo de desenvolvimento

32. **Sem novos testes unitários** (pedido do usuário): verificação por typecheck, lint, build, testes existentes do main, auditoria de acessibilidade automatizada e cenários no app real. Ver [desenvolvimento.md](../operacao/desenvolvimento.md).
33. **Testes do main com `node --test`** sobre o JS compilado; código testado não importa `electron`; `*.test.js` fica fora do instalador.
