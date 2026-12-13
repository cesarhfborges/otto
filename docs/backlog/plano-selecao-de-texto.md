# Plano: seleção de texto só onde faz sentido

Hoje quase todo texto da interface pode ser selecionado com o mouse, como numa página web: abas, títulos, rótulos, textos de ajuda, cabeçalhos de tabela, nome da coleção. Num app desktop isso passa a impressão de "site", atrapalha arrastar abas e itens e polui a tela com destaques azuis. A meta é **bloquear a seleção na interface (chrome)** e **liberar só no conteúdo** que o usuário quer copiar: campos editáveis, request, resposta, caminhos, mensagens de erro.

> **Status (2026-12-13): implementado.** Regra global em `src/assets/styles.scss` (`body { user-select: none }` e a lista de liberação), classe `.otto-selectable` aplicada nas áreas da lista abaixo e bloqueios redundantes removidos. Conferido no app: Ctrl+A fora de campo não seleciona nada; títulos, rótulos, abas, ajuda e cabeçalhos de tabela bloqueados; valores da resposta, corpo (sem os números de linha), headers, console, caminhos e About selecionáveis. Pendente: o script `scripts/selection-audit.mjs` da seção Verificação.

Levantamento feito em 2026-12-13 no app real (`0.1.1-beta.1`), com clique triplo em cada local, Ctrl+A, arraste com o mouse e uma varredura automática (estilo computado `user-select` de cada texto visível). Ver também [levantamento-2026-12-13.md](levantamento-2026-12-13.md) (item M7).

## Situação atual

Regras existentes (`src/assets/styles.scss` e templates):

| Onde | Regra |
| ---- | ----- |
| Barra de título (`.app-drag`) | `user-select: none` |
| Avatar da coleção | `user-select: none` |
| Números de linha (`.hljs-ln-numbers`, `.otto-code-gutter`) | `user-select: none` |
| Preferences (`settings.page.html`, menu e conteúdo) | `select-none` (Tailwind) |
| Diff (`diff-view.ts`, colunas de número e sinal) | `select-none` |
| Estado vazio do `tab-host` | `select-none` |
| Componentes do PrimeNG com seleção própria bloqueada | `p-tab`, `p-togglebutton`, botões, itens de árvore, `p-select`, menu de contexto |

Todo o resto herda o padrão do navegador, ou seja, **selecionável**.

### Testes que mostram o problema

- **Ctrl+A** com o foco fora de um campo seleciona 936 caracteres da interface: nome da coleção na barra lateral e no cabeçalho, todas as abas, títulos, rótulos, textos de ajuda, versão na barra de status.
- **Arrastar o mouse** de um texto da área de conteúdo até a barra lateral "pinta" cabeçalho, faixa de abas e títulos junto.

### Locais selecionáveis que não deveriam ser (clique triplo)

| Área | Elemento | Exemplo selecionado |
| ---- | -------- | ------------------- |
| Barra lateral | Título "Collections" / nome da coleção (`app-collections-sidebar h2`) | "Minha API Ção" |
| Cabeçalho de contexto | Nome do workspace/coleção (`app-context-header h1`) | "My Workspace" |
| Faixa de abas | Texto das abas (`app-tab-strip [role=tab]`) — via Ctrl+A e arraste | "Overview", "PATCH Dup X" |
| Editor de request | Cabeçalho da tabela Params/Headers (`app-key-value-editor th`) | "Name · Value · Description" |
| Editor de request | Textos de ajuda das abas (Params, Pre-request, History) | "Enabled params are shown in gray…" |
| Editor de request | Rótulos de campo da aba Auth | "Type" |
| Editor de scripts | Números de linha do CodeMirror (`.cm-gutterElement`) | "1" |
| Painel de resposta | Rótulos "Time", "Size" (`dt`) | "Time" |
| Resposta vazia | Lista de atalhos ("Send request" + `kbd`) | "Send request", "Ctrl + Enter" |
| Resposta: Headers/Cookies | Cabeçalho da tabela (`th`) | "Name" |
| Página da coleção | Títulos de seção, contadores e legendas, rótulos (NAME, CREATED…) | "3", "Requests" |
| Variables, Security, Mock Server | Títulos, rótulos, textos explicativos | "Script mode", "Local mock server", "Port" |
| Workspace | Títulos de seção | "QUICK ACTIONS" |
| Environments | Título da lista, rótulo "Name", textos de ajuda | "Environment", "Use variables in URLs…" |
| Diálogos (New Request, New Collection, confirmações) | Título, rótulos, textos | "New Request", "Name", "In Minha API Ção" |
| Paleta de comandos | Itens, títulos de grupo, atalhos (`kbd`), rodapé | "Dup X", "Commands", "Ctrl + B" |
| Diálogo de atalhos | Lista inteira | "Open Preferences", "Ctrl + ," |
| Barra de status | Versão e selo BETA (via Ctrl+A/arraste) | "v0.1.1-beta.1" |

### Já bloqueados (corretos)

Barra de título, botões, toggles (Pretty/Raw), sub-abas (`p-tab`), itens da árvore, seletor de método, menu de contexto, card da coleção no workspace, avatar, Preferences.

## Onde a seleção deve continuar liberada

| # | Local | Por quê |
| - | ----- | ------- |
| 1 | **Campos editáveis**: `input`, `textarea`, editores CodeMirror (URL, key-value, body, scripts, campos com chips), campos de nome e de ambiente | Edição; o navegador já libera em campos de formulário e em `contenteditable` |
| 2 | **Corpo da resposta** (Pretty, Raw, JSONPath/JMESPath, prévia de texto) | Copiar trechos do retorno |
| 3 | **Headers e cookies da resposta**: nomes e valores (não o `th`) | Copiar token, cookie, header |
| 4 | **Console da resposta** (timeline) | Copiar request/response crus |
| 5 | **Linha de status da resposta**: valores de status, tempo e tamanho (não os rótulos) | Relatar/comparar |
| 6 | **Timings**: valores | Idem |
| 7 | **Mensagens de erro**: `p-message` de erro ("Could not save…", "Could not read…", erros na prévia como "Undefined variables…") e o detalhe dos toasts de erro | Copiar o erro para pesquisar ou reportar |
| 8 | **Histórico**: comparação/diff (só o conteúdo; números e sinais continuam bloqueados) | Copiar diferenças |
| 9 | **Exemplos**: corpo e headers do exemplo | Idem resposta |
| 10 | **Generate code**: código gerado | Copiar o código |
| 11 | **Caminhos de pasta**: Location da coleção, pasta do workspace | Abrir no terminal/explorador |
| 12 | **Valores da página da coleção**: datas, origem OpenAPI (URL) | Copiar a URL da spec |
| 13 | **Mock Server**: URL do servidor em execução e os trechos de exemplo (`{{$params.id}}`, `X-Otto-Example: …`) | Feitos para copiar |
| 14 | **Security**: caminhos do inventário de scripts e o diff de *Script Changes* | Conferir/copiar o que mudou |
| 15 | **OpenAPI**: URL/arquivo da spec, rotas e relatório de sincronização | Idem |
| 16 | **Preferences → About**: versão, build, Electron/Node | Relatar bug |
| 17 | **Docs** da request/coleção (texto renderizado, se houver prévia) | Conteúdo escrito pelo usuário |
| 18 | **Prévia HTML** (iframe) | Documento à parte; segue o próprio CSS |

Todo o resto fica bloqueado: títulos, rótulos, textos de ajuda, abas, cabeçalhos de tabela, contadores e legendas, estados vazios, paleta, menus, diálogos (exceto mensagens de erro), barra de status e barra lateral.

## Estratégia

### As opções

1. **Bloquear tudo e liberar onde faz sentido** (`user-select: none` no app e `user-select: text` numa lista curta de áreas).
2. **Liberar tudo e bloquear onde não deve** (marcar cada título, rótulo, aba e cabeçalho com `select-none`).

### Recomendação: opção 1, bloquear no app e liberar por lista

- **A lista de liberação é curta e estável.** São cerca de 18 áreas de conteúdo; a de bloqueio inclui cada título, rótulo, texto de ajuda, aba, `th`, contador, estado vazio e diálogo, e cresce com toda tela nova.
- **O padrão correto vem de graça.** Componente novo nasce "de app desktop"; esquecer a marcação só deixa um conteúdo sem copiar (fácil de notar e corrigir), em vez de deixar a interface selecionável (que é o que aconteceu até aqui).
- **Os campos editáveis não precisam de nada.** No Chromium, `user-select: none` num ancestral não impede selecionar em `input`/`textarea`, e em `contenteditable` o valor `auto` vira seleção normal. Só o CodeMirror somente leitura (`contenteditable="false"`) precisa de liberação explícita.
- **Ctrl+A deixa de selecionar a interface**: fora de um campo, seleciona só as áreas liberadas.
- **É como fazem VS Code, Postman e Bruno.**
- **Acessibilidade:** `user-select` não afeta leitores de tela, zoom nem navegação por teclado; o AXE e o WCAG não têm critério sobre isso. O cuidado é não bloquear conteúdo que o usuário precisa copiar (por isso as mensagens de erro entram na lista).

### Implementação

1. **Regra base** em `src/assets/styles.scss`:
   ```scss
   /* App desktop: a interface não é selecionável; o conteúdo libera com .otto-selectable. */
   body {
       user-select: none;
   }

   input,
   textarea,
   [contenteditable='true'],
   .cm-editor,
   pre,
   code,
   .otto-selectable {
       user-select: text;
   }
   ```
   `pre`/`code` entram na regra geral porque quase sempre são conteúdo (corpo, código gerado, trechos do Mock Server); se aparecer um `code` decorativo, ele recebe `select-none`.
2. **Marcar as áreas da tabela acima** com a classe `otto-selectable`, no elemento que envolve só o conteúdo (por exemplo `td` de valores, não a tabela com o `th`). Arquivos previstos: `response-panel.ts` (status/tempo/tamanho), `response-body.ts`, `response-console.ts`, as tabelas de headers e cookies da resposta, `request-history.ts`, `code-dialog.ts`, `collection-overview.ts`, `workspace-overview.ts`, `mock-server-panel.ts`, `collection-security.ts`/`diff-view.ts`, `openapi-panel.ts`, About em `settings.page.html`.
3. **Mensagens de erro:** liberar o texto dentro de `p-message[severity=error]` e o detalhe do `p-toast` de severidade `error`. Pode ser uma regra global, por exemplo `.p-message-error .p-message-text`, ou `otto-selectable` no `span role="alert"`.
4. **Manter os bloqueios internos** que existem dentro de áreas liberadas: números de linha (`.otto-code-gutter`, `.hljs-ln-numbers`, gutter do CodeMirror) e os sinais do diff.
5. **Limpar o que fica redundante:** `select-none` em `settings.page.html` e `tab-host.ts`, e o `user-select: none` do avatar. O da barra de título (`.app-drag`) pode ficar, por segurança.
6. **Ctrl+A (opcional):** fora de um campo, o Chromium seleciona todas as áreas liberadas da tela de uma vez (corpo, headers, console…). Se incomodar, o comando `Mod+A` pode selecionar só a área liberada que tem o foco ou o cursor (`Selection.selectAllChildren`). Avaliar depois da regra base.

### Verificação

- **Script** `scripts/selection-audit.mjs` (no molde do `a11y-audit.mjs`): percorre as mesmas telas, calcula para cada texto visível se é selecionável e falha quando um texto fora de `.otto-selectable`/campos/`pre`/`code` é selecionável, ou quando uma área da lista não é. Rodar no CI junto do `audit:a11y`.
- **Cenários manuais:**
  - Ctrl+A fora de um campo não destaca abas, títulos nem barra lateral.
  - Arrastar do corpo da resposta até a barra lateral não destaca a interface.
  - Clique triplo em título, rótulo, aba e texto de ajuda não seleciona nada.
  - Clique triplo seleciona: URL, campos de key-value, corpo da resposta (Pretty e Raw), valores de headers/cookies, console, mensagem de erro, código gerado, caminho da coleção, URL do Mock Server, versão no About.
  - Arrastar abas e itens da árvore não deixa texto destacado.
- **Rodar `npm run audit:a11y`**: nada deve mudar, mas confirma que nenhum foco ou rótulo foi afetado.
