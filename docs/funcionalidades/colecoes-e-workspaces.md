# Coleções e workspaces

O formato dos arquivos está em [persistencia.md](../arquitetura/persistencia.md#formato-em-disco).

## Workspaces

- Um workspace é uma pasta com `workspace.yaml` dentro da **pasta base** (Preferences → General → *Workspaces folder*, `workspaces.baseDirectory`; vazio = `Documentos/otto`). Ao mudar a pasta base, o app oferece mover os workspaces (rename, ou cópia + remoção entre discos); os que já existem no destino ficam e são informados.
- **Seletor na barra de título:** lista (ativo marcado; nomes repetidos mostram a pasta), *New Workspace*, *Import Workspace* e *Manage Workspaces* (trocar, renomear, exportar, mostrar na pasta, remover da lista). O ativo é o aberto por último.
- **New Workspace** pede só o nome; nome cujo slug já existe como pasta é recusado.
- **Overview do workspace** (aba fixa, primeira da faixa): contadores, ações rápidas e **cards das coleções** (abrir, duplicar com os ambientes, exportar, remover). Em janelas baixas o topo fica compacto.
- Trocar, criar ou importar workspace, remover o ativo ou remover uma coleção com requests não salvas pergunta **Save All** / **Discard and …** / **Cancel** (`UnsavedChangesState`, o mesmo aviso de sair do app). Depois, os rascunhos que saíram de cena são esquecidos.
- Trocar de workspace grava antes as abas pendentes (`TabsState.flush`), para nunca salvar abas no workspace errado.
- O "My Workspace" antigo (sem pasta) ganha `<base>/my-workspace` ao carregar; coleções que já tinha continuam onde estavam.

## Coleções

- **Create Collection** pede só o nome e cria em `<workspace>/collections/<slug>`.
- A barra lateral mostra a **coleção aberta** em árvore (`p-tree` com filtro, métodos coloridos, ícone de pasta aberta/fechada, menu de contexto, arrastar para mover). A árvore revela a requisição ativa.
- Operações: criar/renomear/duplicar (pedindo o nome da cópia)/excluir (lixeira) requisições e pastas; duplicar coleção (com ambientes); **Remove from Workspace** tira a coleção do workspace sem apagar a pasta.
- **Avatar** da coleção: cor e ícone personalizáveis (`avatar` no `otto.yaml`); sem escolha, cor derivada do nome e iniciais.
- O watcher (`fs.watch` recursivo) atualiza árvore e editor quando arquivos mudam fora do app (Git, editor).

### Página da coleção

Abas: **Overview** (local com copiar, contagens, requisições por método, arquivos inválidos, versão, datas, status OpenAPI, documentação editável), **Auth**, **Headers** (enviados em todas as requisições; o header da requisição com o mesmo nome prevalece), **Variables**, **Scripts**, **Security** ([scripts-e-seguranca.md](scripts-e-seguranca.md)), **Cookies**, **OpenAPI** e **Mock Server**.

### Herança de pastas

A aba **Folder Settings** (menu da pasta ou paleta) edita `auth`, `variables` e `scripts` do `_folder.yaml`.

- **Auth:** `inherit` usa a pasta mais próxima com auth, senão a coleção.
- **Variáveis:** ambiente → pastas (da mais próxima à raiz) → coleção.
- **Scripts:** coleção → pastas (de fora para dentro) → requisição, no pre-request e no post-response; erro interrompe a cadeia.

## Ambientes e segredos

- Aba **Environments**: lista (criar, duplicar com nome, excluir com confirmação) e editor (nome; variáveis com habilitar, nome, valor e *secret*; salvar/descartar com aviso de alterações). Serve para os **globais do workspace** (gravados no `workspace.yaml`, sem segredos) e para os **de cada coleção**.
- O seletor de ambiente no cabeçalho da coleção lista os ambientes da coleção e os globais.
- Valores *secret* são cifrados com `safeStorage` e podem ser revelados no editor. O estado do cofre (`os`/`basic`/`unavailable`) aparece na tela.

## Importar e exportar

- **Import Workspace** (.zip) e **Import Collection** (.zip exportado ou pasta com `otto.yaml`) **copiam** para a pasta base; a origem não é alterada. Duplicata é recusada. `Ctrl+O` = Import Collection.
- O .zip é autocontido (`workspace.yaml` + `collections/<pasta>/…`, inclusive coleções de fora da pasta; ignora ocultos). A importação recusa caminhos perigosos (absolutos, `..`, `\` — zip-slip), limita 500 MB / 20 mil arquivos, aceita uma pasta raiz única e exige destino vazio.
- **Export Collection:** backup (.zip, ambientes sem valores secretos) ou **OpenAPI** (`openapi-exporter.ts`).
- Coleções importadas nascem com scripts em modo *Ask*.

## Sincronização OpenAPI

- **Connection Settings:** origem por URL ou arquivo (relativo à coleção ou absoluto), verificação automática (5/15/30/60 min, para todas as coleções do workspace ativo), agrupamento por tag ou caminho, **Preserve values** e *Disconnect sync*. O spec por URL é baixado pelo motor HTTP (proxy/SSL), sem ir para o histórico.
- **Conversor** (`infra/openapi/openapi-converter.ts`): OpenAPI 3.x e Swagger 2.0, JSON/YAML, `$ref` locais, exemplos a partir do schema (`allOf`/`oneOf`), params de query/header com descrição, corpos JSON/form/multipart/XML/texto/binário, auth a partir de `security` (Bearer/Basic/API Key/OAuth2→Bearer), pastas por tag/caminho, URL `{{$.baseUrl}}…`. Na primeira sincronização, cria o ambiente "Default" com `baseUrl` se a coleção não tiver ambientes.
- **Três versões** comparadas pelo `OpenApiService`: spec atual × `openapi-snapshot.json` (último sincronizado) × coleção, ligadas pelo campo `operation` de cada requisição.
- Aba **OpenAPI:** *Overview* (alerta, resumo, último spec), **Collection Changes** (edições locais × último sincronizado, diff lado a lado, Reset/Revert All) e **Spec Updates** (novos/alterados/removidos com diff; Skip/Add/Update/Remove por endpoint, Accept/Skip All, Sync Collection). Itens pulados continuam pendentes.
- **Preserve values** (padrão ligado): a atualização mescla campo a campo (`services/openapi/request-merge.ts`) — nome/método/URL/docs editados ficam; params, headers e campos de formulário mantêm valor/estado/descrição pelo nome; auth e corpo do mesmo tipo mantêm o conteúdo. Desligado, o resto vem do spec. Id, ordem, scripts e exemplos nunca se perdem.
- Atualizações do spec que mudam **destino, auth ou headers** exigem revisão explícita.
- O botão de sync no cabeçalho da coleção mostra um ponto quando há atualizações.
