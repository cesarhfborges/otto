# Correções pendentes

Defeitos conhecidos e o plano para corrigi-los. Revisado contra o código em **2026-11-09**; em **2026-12-13** saíram #1, #2, #7, #9a, #13, #14, #21 e #22 (ver [Resolvidos](#resolvidos)). A numeração (#N) é a da análise original de 2026-10-20 e continua valendo em commits e conversas.

Fica fora daqui o que é funcionalidade nova: ver [funcionalidades.md](funcionalidades.md).

## Resumo

| # | Problema | Prioridade | Fase |
| - | -------- | ---------- | ---- |
| 4 | Importação que falha deixa pasta pela metade e coleção órfã no banco | 🔴 alta | 2 |
| 5 | Zips criados no macOS (`__MACOSX/`) não importam | 🔴 alta | 2 |
| 16 | Listagem truncada em silêncio (10 mil entradas / 32 níveis) | 🟡 baixa | 2 |
| 17 | Pastas com nomes reservados (`node_modules`, `_folder.yaml`…) somem da árvore | 🟡 baixa | 2 |
| 18 | Renomear request não é atômico | 🟡 baixa | 2 |
| 8 | Watcher para de vez após um erro | 🟠 média | 3 |
| 9b | Toda gravação do app gera recargas em dobro (árvore e request) | 🟠 média | 3 |
| 10 | Variáveis do body bloqueiam GET/HEAD mesmo sem body | 🟠 média | 3 |
| 12 | Spec OpenAPI baixado pode chegar truncado ou em base64 | 🟠 média | 3 |
| — | `workspace.yaml` não é observado (mudanças externas só ao trocar de workspace) | 🟠 média | 3 |
| 19 | Zip síncrono no main (trava a UI; tamanho declarado no zip não é verificado) | 🟡 baixa | 4 |
| — | IPC aceita caminhos arbitrários nos handlers de importação/exportação/arquivos | 🟡 baixa | 4 |
| — | `bodyFile`/multipart fora da coleção são lidos sem confirmação | 🟡 baixa | 4 |

**Verificação de cada fase:** roteiro de [desenvolvimento.md](../operacao/desenvolvimento.md#verificação-de-cada-entrega) + os cenários da fase. Ao concluir: mover os itens para [Resolvidos](#resolvidos) e atualizar o [PROGRESS.md](../PROGRESS.md).

---

## Fase 2: integridade do disco e da importação

### Problemas

- **#4** — `WorkspaceService.importCollection()`/`import()` criam a pasta e gravam arquivo a arquivo; erro no meio (arquivo existente, JSON de ambientes inválido, manifesto inválido) não desfaz nada. A pasta parcial bloqueia novas tentativas e a coleção pode ficar no SQLite sem estar no workspace.
- **#5** — `archiveRoot()` exige uma única pasta no topo; `readZip` (`infra/workspaces/zip-archive.ts`) só ignora itens com ".", mas o Finder cria `__MACOSX/`. Resultado: "No otto.yaml found".
- **#16** — `FsCollectionStore.list()` para em `MAX_ENTRIES`/`MAX_DEPTH` sem avisar; exportação (`files()`) e duplicação de pasta ficam incompletas.
- **#17** — `IGNORED_DIRECTORIES = ['node_modules']` na listagem, mas `folderName()` (`collection.service.ts`) aceita esse nome; `_folder.yaml` também passa.
- **#18** — `CollectionService.rename()` grava o novo `name` no arquivo antigo e só depois move; se o move falha, fica a mudança parcial.

### Solução

- **#5:** em `readZip`, ignorar os segmentos `__MACOSX` e os arquivos `Thumbs.db` e `desktop.ini`.
- **#4, importação atômica:** validar tudo antes de gravar (manifesto e ambientes; `restoreEnvironments` separa `parse` de `apply`); extrair para `<destino>.importing-<uuid>` na mesma pasta pai; `rename` para o destino e só então `open`/`register`, ambientes e `addCollection`; em erro, `rm -r` do temporário/destino e `delete` do registro, relançando o erro original. A listagem do workspace e o watcher ignoram `*.importing-*` explicitamente.
- **#18:** serializar com o nome novo e gravar no **caminho novo** com `createOnly`, depois remover o antigo (sem lixeira). Sem mudança de nome de arquivo, gravação simples.
- **#17:** `folderName()` recusa `node_modules`, `_folder.yaml`, `otto.yaml` e `openapi-snapshot.json` (sem diferenciar maiúsculas), com mensagem de nome reservado.
- **#16:** `list()` devolve `{ entries, truncated }`; `files()` e `duplicate()` lançam erro claro no limite; a árvore mostra o que coube e o Overview avisa ("Only the first 10,000 entries are shown").

### Cenários

Importar .zip feito pelo Finder; importar .zip com `otto-environments.json` inválido (nada fica no disco nem no banco; corrigido, funciona); criar pasta `node_modules` (recusada); renomear com o destino bloqueado (original intacto).

---

## Fase 3: sincronização e reatividade

### Problemas

- **#8** — `FsCollectionWatcher` fecha o watcher no `error` e `CollectionService.startWatching` mantém a entrada no `Map`, então nunca recria; o timer do debounce não é limpo. Após desmontar/remontar a pasta ou `EMFILE`, mudanças externas param de aparecer até reiniciar.
- **#9b** — cada operação do `CollectionService` chama `emitChanged` e o watcher dispara outro `changed`; `CollectionsState.refresh` relê árvore e manifesto; a `RequestView` relê o arquivo a cada nova árvore (objeto novo a cada refresh). E/S e IPC desnecessários, request "piscando".
- **#10** — `interpolateRequest` (`electron/shared/http/interpolate.ts`) interpola o body sempre; `buildHttpRequest` só o descarta depois. Uma request trocada de POST para GET com `{{id}}` no JSON não envia.
- **#12** — `OpenApiService.load()` devolve `response.body` sem checar `truncated` nem `bodyEncoding`; specs com `Content-Type` não textual chegam em base64.
- **`workspace.yaml`** — não há watcher; mudanças externas só entram ao trocar de workspace ou reiniciar.

### Solução

- **#8:** `ICollectionWatcher.watch(root, onChange, onError)`; no erro limpa o timer, fecha e avisa. O serviço remove a entrada e tenta de novo com backoff (1 s, 5 s, 30 s, depois a cada 60 s) enquanto a coleção estiver aberta; `refresh` recria o watcher se não houver.
- **#9b:** no main, `emitChanged` abre uma janela de supressão (ex.: 500 ms, maior que o debounce) para o watcher daquela coleção; no renderer, a `RequestView` compara uma assinatura do próprio nó (`method`, nome, `mtime` se o main passar a enviar) e ignora leituras cujo `collectionId`/`path` já mudou.
- **#10:** só interpolar o body quando `hasBody(method)`.
- **#12:** `bodyEncoding === 'base64'` → `Buffer.from(body, 'base64').toString('utf8')`; `truncated` → erro "The spec is larger than 50 MB".
- **`workspace.yaml`:** `fs.watch` não recursivo no arquivo do workspace ativo, com debounce e a mesma janela de supressão; em mudança externa, `WorkspacesState` recarrega coleções e ambientes.

### Cenários

Remover e recriar a pasta da coleção (mudanças externas voltam sozinhas); salvar uma request gera um único reload; GET com `{{x}}` no body envia; spec servido como `application/octet-stream` importa; editar o `workspace.yaml` por fora atualiza a interface.

---

## Fase 4: desempenho e segurança

- **#19:** `readZip`/`createZip` usam `unzipSync`/`zipSync` e o limite anti-zip-bomb confia no `originalSize` do cabeçalho. Trocar por `Unzip` em streaming, contando o tamanho **real** descompactado (aborta acima de 500 MB), e `zip` assíncrono; as funções passam a devolver `Promise`.
- **Caminhos no IPC:** `workspaces:export/import`, `collections:export/import` e `collection-files:*` só aceitam caminhos devolvidos por um diálogo do main nesta sessão (registro `GrantedPaths` com validade curta) ou dentro da pasta base/coleção (o `safe-path` já cobre `collection-files:*`).
- **`bodyFile`/multipart fora da coleção:** pedir confirmação uma vez por caminho e sessão, com aviso no console da execução (mesmo padrão da confiança nos scripts).

**Cenários:** importar/exportar .zip grande com a UI respondendo; .zip com tamanho declarado falso recusado; caminho arbitrário via DevTools recusado; `bodyFile` apontando para `~/.ssh/id_rsa` pede confirmação.

---

## Decisões pendentes

| # | Pergunta | Sugestão |
| - | -------- | -------- |
| D1 | O aviso de rascunhos ao trocar de workspace oferece "Save All" ou só "Discard / Cancel", como ao sair do app? | Oferecer "Save All" e usar o mesmo aviso de três saídas também ao sair. |
| D2 | Conflito com o disco (#2): aviso na request ou diálogo modal? | Aviso não modal, para poder comparar antes de decidir. |
| D3 | Supressão do watcher (#9b): tempo fixo ou comparação de `mtime`/hash? | Tempo fixo; trocar por hash se aparecerem falsos negativos. |
| D4 | `bodyFile` fora da coleção: coleções `trusted` também perguntam? | Não em `trusted`; sim em `ask` e `disabled`. |
| D5 | Fase 4 agora ou depois? | Depois: o risco é baixo num app local, e as fases 1 a 3 têm mais impacto. |

## Resolvidos

| # | Problema | Como foi resolvido |
| - | -------- | ------------------ |
| 22 | `aria-labelledby="group-language"` apontava para id inexistente | Corrigido para `group-languages`; nenhum outro `aria-labelledby` do app aponta para id ausente. (2026-12-13) |
| 1 | Trocar de workspace ou remover coleção descartava rascunhos sem aviso | `UnsavedChangesState.confirmDiscard(scope, { verb })` (extraído do `QuitGuardState`, que passa a usá-lo) pergunta **Save All** / **Discard and …** / **Cancel**, listando as abas; se algum arquivo não puder ser gravado, mostra o motivo e deixa descartar o resto ou desistir. Usado ao sair do app, ao trocar, criar ou importar workspace (`WorkspacesState.activate`), ao remover o workspace ativo e ao remover coleção. Depois da ação, os rascunhos que saíram de cena são esquecidos (`forgetAll` / `forgetCollection`). (2026-12-13) |
| 7 | Resposta sumia ao renomear/mover e ficava presa após excluir | `ResponsesState.relocate` (mesma regra de prefixo dos rascunhos) e `forget`, chamados no `relocate` da barra lateral, na exclusão e na remoção de coleção. A conclusão do envio procura a execução pelo `requestId`, então renomear durante o envio mantém o resultado, o Cancel e o histórico. (2026-12-13) |
| 13 | Remover coleção fechava as abas antes de confirmar o sucesso | `RemoveCollectionDialog` só fecha abas e esquece rascunhos e respostas depois que `close`/`trash` deu certo; se falhar, mostra o erro e nada muda. (2026-12-13) |
| 2 | Salvar sobrescrevia sem aviso mudanças externas | `DraftEntry` guarda `disk` (último conteúdo lido, normalizado) e `external`. `loaded()` com rascunho sujo e disco diferente do conhecido preenche `external`; a `RequestView` mostra o aviso com **Reload from Disk** / **Keep My Version**. `save()` relê o arquivo antes de gravar e pede "Overwrite" se ele mudou por fora (pega também o caso em que o watcher não avisou). Cenário `Request changed on disk` no `audit:a11y`. (2026-12-13) |
| 9a | Gravações concorrentes da mesma request | `RequestDraftsState.save` serializa por chave (`saving`); a segunda chamada espera a primeira e só grava se ainda houver diferença. O eco do watcher durante a gravação é ignorado. (2026-12-13) |
| 14 | Excluir request suja deixava aba "fantasma" | Uma única confirmação, que já cita o descarte das alterações; depois `TabsState.discard` (sem o guard) e `RequestDraftsState.forget`. (2026-12-13) |
| 21 | Duplo clique em fechar abria duas confirmações e travava os diálogos | `TabsState` ignora novos pedidos de fechar uma aba com a pergunta aberta (`closing`). Causa do travamento: o `DynamicDialog` do PrimeNG só sai do `DialogService` no `onHide`, que não vem quando o diálogo fecha antes de terminar de abrir; daí `open()` devolvia `null` e toda confirmação (inclusive a de sair do app) virava "Cancel". `ConfirmState` abre com `duplicate: true` e força `ref.destroy()` 1 s depois do fechamento. (2026-12-13) |
| 3 | "Duplicate" copiava o vínculo OpenAPI (`operation`) e, na pasta, também os `id` | `CollectionService.duplicate()` grava a cópia com `asCopy()` (sem `operation` nem `id`; o serializador gera `id` novo). Demais arquivos e requests inválidas são copiados byte a byte. `OpenApiService.localRequests()` avisa no log quando encontra `operation` repetido em cópias antigas. |
| 6 | Request-view reaproveitada entre abas mostrava estado de outra request | O `TabHost` cria uma view por aba visitada e a mantém viva. A corrida restante (renomear/mover durante uma leitura) entra no #9b. |
| 9 (parte) | `Ctrl+S` disparava duas vezes (atalho + acelerador do menu) | Aceleradores do menu com `registerAccelerator: false`; só o renderer trata a tecla. |
| 11 | Auth "Inherit from Collection" não enviava nada | `auth: inherit` resolvido no envio (`TemplateContextService.prepare`). |
| 15 | Segredos gravados e exportados em texto puro | `EncryptedEnvironmentRepository` com `safeStorage`; exportações levam a variável sem valor. |
| 20 | Código de debug e imports não usados na request-view | Removidos (`teste(event: any)`, `<p-editor>`, `EditorModule`/`FormsModule`, `quill`). |
