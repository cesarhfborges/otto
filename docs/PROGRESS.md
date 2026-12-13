# Otto — Progresso

> Fonte da verdade sobre o estado atual do software. Atualize a cada entrega (ver [Como manter](README.md#como-manter)).
> Detalhes de funcionamento ficam nos documentos linkados; aqui só o estado.

**Última atualização:** 2026-11-09 — documentação reorganizada e revisada contra o código (versão `0.1.1-beta.1`).

## Estado por área

| Área | Estado | Detalhes |
| ---- | ------ | -------- |
| Base Electron + Angular, IPC tipado, composition root, ports/adapters | ✅ Pronto | [visao-geral.md](arquitetura/visao-geral.md) |
| SQLite (migrações 001–007), preferências chave/valor | ✅ Pronto | [persistencia.md](arquitetura/persistencia.md) |
| Workspaces em pastas, pasta base, importar/exportar .zip | ✅ Pronto · 🐞 #1, #4, #5, #19 | [colecoes-e-workspaces.md](funcionalidades/colecoes-e-workspaces.md) |
| Coleções em disco (YAML), árvore, watcher, herança de pastas, avatar | ✅ Pronto · 🐞 #8, #9b, #16–#18 | [colecoes-e-workspaces.md](funcionalidades/colecoes-e-workspaces.md) |
| Ambientes (coleção e globais), segredos cifrados | ✅ Pronto | [colecoes-e-workspaces.md](funcionalidades/colecoes-e-workspaces.md#ambientes-e-segredos) |
| Editor de requisição (método, URL, params, body, headers, auth, docs, scripts, exemplos) | ✅ Pronto | [requisicoes-http.md](funcionalidades/requisicoes-http.md) |
| Motor HTTP (undici, proxy HTTP/SOCKS5, CAs, mTLS, TRACE/CONNECT) | ✅ Pronto | [requisicoes-http.md](funcionalidades/requisicoes-http.md#motor-http-main) |
| Autenticação (14 tipos, inclusive Digest, NTLM, OAuth 1/2, AWS v4, Hawk, ASAP) | ✅ Pronto | [requisicoes-http.md](funcionalidades/requisicoes-http.md#autenticação) |
| Resposta (Pretty/Raw/Preview, JSONPath/JMESPath, headers, cookies, timings, console) | ✅ Pronto · 🐞 #7 | [requisicoes-http.md](funcionalidades/requisicoes-http.md#resposta) |
| Cookie jar por coleção | ✅ Pronto | [requisicoes-http.md](funcionalidades/requisicoes-http.md#cookies) |
| Histórico por aba (memória) com comparação | ✅ Pronto | [requisicoes-http.md](funcionalidades/requisicoes-http.md#histórico) |
| Gerar código (16 alvos) e importar cURL | ✅ Pronto | [requisicoes-http.md](funcionalidades/requisicoes-http.md#gerar-código-e-importar-curl) |
| Mock server local | ✅ Pronto | [requisicoes-http.md](funcionalidades/requisicoes-http.md#mock-server) |
| Templates `{{ }}`, escopos, catálogo `otto`, encadeamento, editores com chips | ✅ Pronto · 🐞 #10 · 🟡 itens do plano não feitos | [templates-e-variaveis.md](funcionalidades/templates-e-variaveis.md) |
| Scripts pre/post em sandbox QuickJS (Web Worker) + política por coleção | ✅ Pronto | [scripts-e-seguranca.md](funcionalidades/scripts-e-seguranca.md) |
| Sincronização OpenAPI (diff, mesclagem, revisão) e exportação OpenAPI | ✅ Pronto · 🐞 #12 | [colecoes-e-workspaces.md](funcionalidades/colecoes-e-workspaces.md#sincronização-openapi) |
| Importar Postman/Insomnia | ⬜ Não iniciado | [backlog](backlog/funcionalidades.md) |
| Atalhos configuráveis e paleta de comandos | ✅ Pronto | [atalhos.md](funcionalidades/atalhos.md) |
| Layout, Preferences, temas, acessibilidade (axe automatizado) | ✅ Pronto · 🐞 #22 | [interface-e-acessibilidade.md](funcionalidades/interface-e-acessibilidade.md) |
| Build Linux/Windows/macOS, release automática, canal beta | ✅ Pronto | [build-e-release.md](operacao/build-e-release.md) |
| Atualização automática (AppImage/NSIS; demais só avisam) | ✅ Pronto | [build-e-release.md](operacao/build-e-release.md#atualização-automática) |
| Atalho no menu de aplicativos do Linux | ✅ Pronto | [build-e-release.md](operacao/build-e-release.md#pacotes) |

🐞 = defeitos conhecidos, numerados em [backlog/correcoes.md](backlog/correcoes.md) (18 abertos, em 4 fases). Funcionalidades que faltam: [backlog/funcionalidades.md](backlog/funcionalidades.md).

### Roteiro original

O plano inicial tinha 8 etapas; todas foram entregues, com estas ressalvas:

| Etapa | Situação |
| ----- | -------- |
| 1–6 (boilerplate, SQLite, preferências/temas, disco, HTTP, interface) | ✅ Concluídas. O histórico no SQLite da etapa 5 foi depois substituído por histórico em memória ([decisão 19](arquitetura/decisoes.md#http)). |
| 7 (editor, resposta, interpolação) | ✅ Concluída. |
| 8 (coleção estilo Bruno, importação, sync OpenAPI) | 🟡 Falta importar Postman/Insomnia e algumas abas da coleção (Tests, Presets, Proxy, Client Certificates, Protobuf). |

## Entregas

Mais recente primeiro. Uma linha por entrega; o detalhe está nos documentos de funcionalidade e no Git.

| Data | Entrega |
| ---- | ------- |
| 2026-12-13 | Itens baixos do levantamento (B1–B10): query da URL sincronizada com Params, mensagens de validação nos diálogos de nome, cURL e headers como no curl, JSON grande formatado, tempo do pre-request, foco em Add Variable, toasts embaixo, lint e orçamento do bundle. |
| 2026-12-13 | Itens médios do levantamento: #1/#13 (Save All / Discard / Cancel ao trocar ou remover workspace e remover coleção), #7 (resposta acompanha rename/move, inclusive durante o envio), segredos mascarados no Console e no histórico, cURL com `-H Authorization` prevalecendo sobre `-u`, aba ativa sempre visível nas abas da request e da resposta, seleção de texto só no conteúdo e card do About no tema claro. |
| 2026-12-13 | Correções #2 (conflito com mudança externa ao salvar), #14 (excluir request suja), #21 (duplo clique no × travava as confirmações e o fechamento do app) e #9a (gravações concorrentes); levantamento em `docs/backlog/levantamento-2026-12-13.md`. |
| 2026-11-09 | Documentação reorganizada (`docs/` por assunto, análise + plano de correções unificados, planos implementados incorporados às funcionalidades). |
| 2026-11-09 | Atalho no menu de aplicativos do Linux (Preferences → General). |
| 2026-11-09 | Editor de scripts: autocomplete restrito ao sandbox (cookies, métodos de valor, snippets), duplicar linha, aviso de nomes indefinidos; formatar corpo/script em `Mod+Alt+Shift+L`. |
| 2026-11-09 | Segurança dos scripts revisada: sandbox em **Web Worker** (pool de 4, `terminate` no estouro), modo *Blocked*, perguntas *Allow Once / Allow This Session / Cancel*, edições do próprio app mantêm a confiança, revisão obrigatória de atualizações OpenAPI que mudam destino/auth/headers; ícones de segurança. |
| 2026-11-09 | Avatar da coleção (cor e ícone); contador de envio; ícones na paleta; revelar variáveis secretas; headers e cookies enviados na aba da resposta. |
| 2026-11-09 | Barra lateral mostra só a coleção aberta e o Overview do workspace ganha cards das coleções (duplicar com ambientes, nomear cópias); Overview fixo como primeira aba; ajustes de rolagem e ícones da árvore. |
| 2026-11-02 | Gerar código em PHP, Java, C#, Kotlin, Ruby, Rust, Swift e Dart; realce do código gerado. Duplicar request remove o vínculo OpenAPI (#3). Janela restaura o estado maximizado. |
| 2026-11-01 | Política de segurança dos scripts por coleção: modos, permissões, confiança presa ao conteúdo, indicador na barra de status e aba Security (migração 007). |
| 2026-11-01 | Sandbox QuickJS para scripts, confiança por coleção (migração 006), CSP, ESLint em flat config, auditoria de acessibilidade automatizada e CI completo. |
| 2026-10-24 | Herança coleção/pastas (auth, variáveis, scripts), prévia da resposta (HTML/imagem/PDF), JSONPath/JMESPath, paleta de comandos, construtor visual de encadeamento; suporte a macOS. |
| 2026-10-23 | Atualização automática via GitHub Releases com canais beta/final isolados. |
| 2026-10-20 | Atalhos configuráveis (Preferences → Keyboard Shortcuts, menu nativo sincronizado). |
| sem data | Query dos params na URL, "Preserve values" no sync OpenAPI, ambientes globais no `workspace.yaml`. |
| sem data | Motor de templates (`{{$.x}}`, `otto.*`), editores com chips (CodeMirror), mock server, cofre de segredos, gerar código/importar cURL, histórico comparável (depois movido para a memória — migração 005). |
| sem data | Página da coleção e sincronização OpenAPI; editor de requisição completo com interpolação. |
| sem data | Etapas 1–6: estrutura, SQLite, preferências/temas, coleções em disco, layout estilo Bruno, motor HTTP; depois workspaces, pasta base, ambientes, autenticações adicionais, proxy SOCKS5 e mTLS. |

> "sem data": entregas anteriores ao commit inicial do Git (2026-10-24) cuja data não foi registrada no PROGRESS antigo; a ordem é a de entrega.
