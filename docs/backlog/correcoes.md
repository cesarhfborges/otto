# Correções pendentes

Defeitos conhecidos e o plano para corrigi-los. Revisado contra o código em **2026-11-09**: os 18 itens abaixo continuam abertos. A numeração (#N) é a da análise original de 2026-10-20 e continua valendo em commits e conversas.

Fica fora daqui o que é funcionalidade nova: ver [funcionalidades.md](funcionalidades.md).

## Resumo

| # | Problema | Prioridade | Fase |
| - | -------- | ---------- | ---- |
| 1 | Trocar de workspace ou remover coleção descarta rascunhos sem aviso (sair do app já pergunta) | 🔴 alta | 1 |
| 2 | Salvar sobrescreve sem aviso mudanças externas (git pull, editor) | 🔴 alta | 1 |
| 13 | Remover coleção fecha as abas antes de confirmar o sucesso | 🟠 média | 1 |
| 14 | Excluir request com rascunho sujo pode deixar aba "fantasma" | 🟠 média | 1 |
| 21 | Duplo clique em fechar abre duas confirmações | 🟡 baixa | 1 |
| 9a | Gravações concorrentes da mesma request (`Ctrl+S` repetido, Save All durante Save) | 🟠 média | 1 |
| 4 | Importação que falha deixa pasta pela metade e coleção órfã no banco | 🔴 alta | 2 |
| 5 | Zips criados no macOS (`__MACOSX/`) não importam | 🔴 alta | 2 |
| 16 | Listagem truncada em silêncio (10 mil entradas / 32 níveis) | 🟡 baixa | 2 |
| 17 | Pastas com nomes reservados (`node_modules`, `_folder.yaml`…) somem da árvore | 🟡 baixa | 2 |
| 18 | Renomear request não é atômico | 🟡 baixa | 2 |
| 7 | Resposta some ao renomear/mover e fica presa após excluir | 🟠 média | 3 |
| 8 | Watcher para de vez após um erro | 🟠 média | 3 |
| 9b | Toda gravação do app gera recargas em dobro (árvore e request) | 🟠 média | 3 |
| 10 | Variáveis do body bloqueiam GET/HEAD mesmo sem body | 🟠 média | 3 |
| 12 | Spec OpenAPI baixado pode chegar truncado ou em base64 | 🟠 média | 3 |
| — | `workspace.yaml` não é observado (mudanças externas só ao trocar de workspace) | 🟠 média | 3 |
| 19 | Zip síncrono no main (trava a UI; tamanho declarado no zip não é verificado) | 🟡 baixa | 4 |
| — | IPC aceita caminhos arbitrários nos handlers de importação/exportação/arquivos | 🟡 baixa | 4 |
| — | `bodyFile`/multipart fora da coleção são lidos sem confirmação | 🟡 baixa | 4 |
| 22 | Preferences → General: `aria-labelledby="group-language"` aponta para id inexistente (o título é `group-languages`) | 🟡 baixa | avulso |

**Verificação de cada fase:** roteiro de [desenvolvimento.md](../operacao/desenvolvimento.md#verificação-de-cada-entrega) + os cenários da fase. Ao concluir: mover os itens para [Resolvidos](#resolvidos) e atualizar o [PROGRESS.md](../PROGRESS.md).

---

## Fase 1: perda de dados no renderer

### Problemas

- **#1** — `WorkspacesState.activate()`/`remove()` só chamam `tabs.flush()` e recarregam, sem olhar `drafts.dirtyKeys()`; `RemoveCollectionDialog.run` chama `tabs.closeCollection(id)`, que remove as abas sem o aviso. `RequestDraftsState` não esquece rascunhos de coleções/workspaces que saíram de cena (vazamento em memória). *Já resolvido:* sair do app passa pelo `before-quit` do main, que pergunta ao renderer (`QuitGuardState`).
- **#2** — `RequestDraftsState.loaded()`: com rascunho sujo, a versão do disco vai para `saved` e a edição local fica; `save()` grava por cima sem checar o disco. Grave num app de "coleções versionadas".
- **#13** — `RemoveCollectionDialog` fecha as abas antes de `collections.trash/close`; se a remoção falha, abas e rascunhos já se perderam.
- **#14** — `CollectionsSidebar.delete()` apaga o arquivo e depois chama `tabs.close()`, que passa pelo aviso; se o usuário mantém, a aba aponta para arquivo inexistente e salvar o recria.
- **#21** — `TabsState.close()` (e os fechamentos em lote) não marca a aba como "fechando" enquanto o aviso está aberto.
- **#9a** — `RequestDraftsState.save` não protege contra gravações concorrentes da mesma chave (`saved` só muda depois do IPC).

### Solução

**Infraestrutura em `RequestDraftsState` e `TabsState`:**
- `dirtyIn(collectionId?)`: chaves sujas, todas ou de uma coleção.
- `confirmDiscard(scope)`: extraído do `QuitGuardState` (que passa a usá-lo); mensagem com os títulos das abas e `ConfirmState.choose` com **Save All** (falha → mostra o erro e cancela), **Discard** e **Cancel**. Retorna `true` quando a ação pode seguir.
- `forget(collectionId, prefix?)`: remove rascunhos da coleção ou de um caminho.
- Gravação única por chave: `Map<string, Promise<void>>`; a segunda chamada espera a primeira e só grava se ainda houver diferença.
- `TabsState.close` com `Set` de IDs fechando; `TabsState.discard(predicate)` remove abas sem o guard (para fluxos já confirmados).

**Fluxos:**

| Fluxo | Mudança |
| ----- | ------- |
| Trocar de workspace | `confirmDiscard('all')` antes do `flush`; cancelado → não troca; depois, `forget` dos rascunhos do anterior. |
| Remover workspace ativo | Igual. |
| Remover coleção (#1, #13) | `confirmDiscard({ collectionId })` depois da escolha; **só após o sucesso**: `tabs.discard`, `drafts.forget`, `responses.forget` (fase 3). Falhou → nada muda. |
| Excluir request/pasta (#14) | Uma única confirmação ("…and discard unsaved changes in 2 requests"); depois `tabs.discard`, `drafts.forget`, `responses.forget`, sem o guard. |

**Conflito com o disco (#2):** `DraftEntry.external: RequestDefinition | null` preenchido em `loaded()` quando o disco muda com rascunho sujo (mantendo `saved`). Aviso na `RequestView` (`p-message` warn, `role="alert"`): "This request changed on disk." com **Reload from Disk** e **Keep My Version**. `save()` com conflito pendente pede "Overwrite the version on disk?". O ponto da aba vira ícone de aviso (texto acessível "(changed on disk)").

### Cenários

- Trocar de workspace com 2 requests sujas: Cancel mantém; Save All grava e troca; Discard troca sem gravar.
- Remover coleção em pasta somente leitura ("Remove and Delete Files"): erro aparece e as abas continuam.
- Excluir request suja: uma confirmação, sem aba fantasma.
- Duplo clique no "×" de aba suja: um diálogo.
- Editar, alterar o arquivo por fora e voltar: aviso; Reload adota o disco; Keep + Save grava a minha; Save direto pede confirmação.
- `Ctrl+S` repetido rápido grava uma vez.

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

- **#7** — `ResponsesState` usa a chave `collectionId:path`; rename e drag & drop (`CollectionsSidebar` → `relocate`) atualizam abas, rascunhos e pastas expandidas, mas não as respostas. Durante um envio, o resultado é descartado e o Cancel deixa de funcionar; o encadeamento perde a resposta em cache.
- **#8** — `FsCollectionWatcher` fecha o watcher no `error` e `CollectionService.startWatching` mantém a entrada no `Map`, então nunca recria; o timer do debounce não é limpo. Após desmontar/remontar a pasta ou `EMFILE`, mudanças externas param de aparecer até reiniciar.
- **#9b** — cada operação do `CollectionService` chama `emitChanged` e o watcher dispara outro `changed`; `CollectionsState.refresh` relê árvore e manifesto; a `RequestView` relê o arquivo a cada nova árvore (objeto novo a cada refresh). E/S e IPC desnecessários, request "piscando".
- **#10** — `interpolateRequest` (`electron/shared/http/interpolate.ts`) interpola o body sempre; `buildHttpRequest` só o descarta depois. Uma request trocada de POST para GET com `{{id}}` no JSON não envia.
- **#12** — `OpenApiService.load()` devolve `response.body` sem checar `truncated` nem `bodyEncoding`; specs com `Content-Type` não textual chegam em base64.
- **`workspace.yaml`** — não há watcher; mudanças externas só entram ao trocar de workspace ou reiniciar.

### Solução

- **#7:** `ResponsesState.relocate(collectionId, from, to)` (mesma regra de prefixo do rascunho, preservando execução em andamento) e `ResponsesState.forget(collectionId, prefix?)`, chamados junto com `drafts.relocate` e nos fluxos da fase 1. Conferir se o `RequestHistoryState` também é indexado por caminho.
- **#8:** `ICollectionWatcher.watch(root, onChange, onError)`; no erro limpa o timer, fecha e avisa. O serviço remove a entrada e tenta de novo com backoff (1 s, 5 s, 30 s, depois a cada 60 s) enquanto a coleção estiver aberta; `refresh` recria o watcher se não houver.
- **#9b:** no main, `emitChanged` abre uma janela de supressão (ex.: 500 ms, maior que o debounce) para o watcher daquela coleção; no renderer, a `RequestView` compara uma assinatura do próprio nó (`method`, nome, `mtime` se o main passar a enviar) e ignora leituras cujo `collectionId`/`path` já mudou.
- **#10:** só interpolar o body quando `hasBody(method)`.
- **#12:** `bodyEncoding === 'base64'` → `Buffer.from(body, 'base64').toString('utf8')`; `truncated` → erro "The spec is larger than 50 MB".
- **`workspace.yaml`:** `fs.watch` não recursivo no arquivo do workspace ativo, com debounce e a mesma janela de supressão; em mudança externa, `WorkspacesState` recarrega coleções e ambientes.

### Cenários

Renomear request com resposta (a resposta fica; durante o envio, o Cancel funciona); remover e recriar a pasta da coleção (mudanças externas voltam sozinhas); salvar uma request gera um único reload; GET com `{{x}}` no body envia; spec servido como `application/octet-stream` importa; editar o `workspace.yaml` por fora atualiza a interface.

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
| 3 | "Duplicate" copiava o vínculo OpenAPI (`operation`) e, na pasta, também os `id` | `CollectionService.duplicate()` grava a cópia com `asCopy()` (sem `operation` nem `id`; o serializador gera `id` novo). Demais arquivos e requests inválidas são copiados byte a byte. `OpenApiService.localRequests()` avisa no log quando encontra `operation` repetido em cópias antigas. |
| 6 | Request-view reaproveitada entre abas mostrava estado de outra request | O `TabHost` cria uma view por aba visitada e a mantém viva. A corrida restante (renomear/mover durante uma leitura) entra no #9b. |
| 9 (parte) | `Ctrl+S` disparava duas vezes (atalho + acelerador do menu) | Aceleradores do menu com `registerAccelerator: false`; só o renderer trata a tecla. |
| 11 | Auth "Inherit from Collection" não enviava nada | `auth: inherit` resolvido no envio (`TemplateContextService.prepare`). |
| 15 | Segredos gravados e exportados em texto puro | `EncryptedEnvironmentRepository` com `safeStorage`; exportações levam a variável sem valor. |
| 20 | Código de debug e imports não usados na request-view | Removidos (`teste(event: any)`, `<p-editor>`, `EditorModule`/`FormsModule`, `quill`). |
