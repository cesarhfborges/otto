# Documentação do Otto

Documentação técnica do projeto. O [README da raiz](../README.md) cobre o uso e os primeiros passos; aqui fica o que é preciso para manter e evoluir o software.

## Onde está cada coisa

| Arquivo | Conteúdo |
| ------- | -------- |
| [PROGRESS.md](PROGRESS.md) | **Fonte da verdade do estado atual**: o que está pronto por área, entregas recentes e pendências. |
| **Arquitetura** | |
| [arquitetura/visao-geral.md](arquitetura/visao-geral.md) | Premissas, stack, processos (main/preload/renderer), pastas e padrões de código. |
| [arquitetura/persistencia.md](arquitetura/persistencia.md) | SQLite (migrações, preferências) e formato em disco (workspace, coleção, pasta, requisição). |
| [arquitetura/decisoes.md](arquitetura/decisoes.md) | Decisões técnicas e o motivo de cada uma. |
| **Funcionalidades** (como funciona hoje) | |
| [funcionalidades/requisicoes-http.md](funcionalidades/requisicoes-http.md) | Motor HTTP, proxy, certificados, autenticação, resposta, cookies, histórico, código/cURL e mock server. |
| [funcionalidades/colecoes-e-workspaces.md](funcionalidades/colecoes-e-workspaces.md) | Workspaces, coleções, herança de pastas, ambientes e segredos, importação/exportação e sincronização OpenAPI. |
| [funcionalidades/templates-e-variaveis.md](funcionalidades/templates-e-variaveis.md) | Sintaxe `{{ }}`, escopos de variáveis, objeto `otto`, encadeamento de requisições e editores com chips. |
| [funcionalidades/scripts-e-seguranca.md](funcionalidades/scripts-e-seguranca.md) | Scripts pre-request/post-response, sandbox QuickJS e política de segurança por coleção. |
| [funcionalidades/atalhos.md](funcionalidades/atalhos.md) | Catálogo de comandos, resolução de teclas, persistência e tela de atalhos. |
| [funcionalidades/interface-e-acessibilidade.md](funcionalidades/interface-e-acessibilidade.md) | Layout, abas, Preferences, temas e os contornos de acessibilidade do PrimeNG. |
| **Operação** | |
| [operacao/desenvolvimento.md](operacao/desenvolvimento.md) | Comandos, roteiro de verificação de cada entrega e cuidados do ambiente. |
| [operacao/build-e-release.md](operacao/build-e-release.md) | Empacotamento, versionamento, fluxo de branches, release automática e atualização automática. |
| **Backlog** | |
| [backlog/correcoes.md](backlog/correcoes.md) | Defeitos conhecidos e o plano de correção em fases. |
| [backlog/funcionalidades.md](backlog/funcionalidades.md) | Funcionalidades ainda não implementadas. |
| [backlog/levantamento-2026-12-13.md](backlog/levantamento-2026-12-13.md) | Testes exploratórios no app real: problemas por gravidade (grave, médio, baixo). |
| [backlog/plano-selecao-de-texto.md](backlog/plano-selecao-de-texto.md) | Plano: bloquear a seleção de texto na interface e liberar só no conteúdo (locais levantados e estratégia). |
| **Referências externas** | |
| [referencias/primeng/](referencias/primeng/) | `llms.txt`, `llms-full.txt` e `button.md` do PrimeNG 21 (contexto para agentes de IA). |

## Como manter

- **Uma informação, um lugar.** Os demais arquivos apontam para ele com link, sem repetir.
- **Funcionalidades descrevem o que existe.** O que ainda não foi feito vai para o `backlog/`, nunca misturado com o comportamento atual.
- **Ao concluir uma entrega:**
  1. registrar em [PROGRESS.md](PROGRESS.md) (estado da área e uma linha em "Entregas");
  2. atualizar o documento de funcionalidade correspondente;
  3. se houver nova decisão de arquitetura, acrescentá-la em [decisoes.md](arquitetura/decisoes.md);
  4. mover os itens resolvidos do backlog para a tabela "Resolvidos" de [correcoes.md](backlog/correcoes.md) (ou removê-los de [funcionalidades.md](backlog/funcionalidades.md)).
- **Planos novos** (trabalho grande ainda não iniciado) entram em `backlog/` como `plano-<assunto>.md`. Quando implementados, o conteúdo que continua válido migra para `funcionalidades/` e o plano é apagado; o histórico fica no Git.
- Referencie código pelo **nome do símbolo e do arquivo**, não pelo número da linha (ele muda a cada edição).
