# Levantamento de problemas — 2026-12-13

Testes exploratórios no app real (versão `0.1.1-beta.1`, commit `f1cea1a`), com perfil isolado (`HOME` temporário), servidor HTTP local e a tela controlada pelo DevTools Protocol, junto com revisão do código nos pontos onde algo falhou. Os itens que já existiam em [correcoes.md](correcoes.md) mantêm a numeração de lá (#N); os novos estão marcados como **novo**.

Quando um item for corrigido ou levado para [correcoes.md](correcoes.md), risque-o aqui ou apague este arquivo (o histórico fica no Git).

## Verificações automáticas

| Etapa | Resultado |
| ----- | --------- |
| `npm run typecheck` | ✅ passa |
| `npm run lint` | ❌ 1 erro: `padding-line-between-statements` em `electron/main/infra/collections/yaml-collection-format.ts` |
| `npm run build` | ✅ passa (depois de resolver o M6), com aviso de orçamento: bundle inicial de 1,77 MB para limite de 1,5 MB |
| `npm run test:electron` | ✅ 84/84 |
| `npm run audit:a11y` | ✅ 52 telas (claro e escuro), nenhuma violação; 54 depois do cenário novo do G3 |

## Cenários exercitados

Criar coleção e request; GET e POST com corpo JSON; ambiente com variável comum e secreta; resposta de 7,5 MB; request lenta com cancelamento; prévia de resposta HTML com `<script>`; script pre-request tentando sair do sandbox e com loop infinito; importar cURL colado na URL; renomear e excluir request; trocar de workspace com rascunho; paleta de comandos; Preferences; nomes de request que geram o mesmo nome de arquivo.

---

## 🔴 Grave — ✅ resolvidos em 2026-12-13

Detalhes da solução na tabela Resolvidos de [correcoes.md](correcoes.md#resolvidos) (#21, #14, #2 e #9a).

### ~~G1 — Confirmações param de abrir e o app não fecha mais~~ ✅

**Reprodução:** duplo clique no × de uma aba de request com alterações não salvas.

**O que acontecia:** o diálogo sumia e, daí em diante, nenhuma confirmação do `ConfirmState` voltava a abrir. Todas valiam como "Cancel" sem aviso: a aba não fechava, o botão de fechar a janela não fazia nada e o processo ignorava SIGTERM. Só `kill -9` encerrava, perdendo os rascunhos.

**O diálogo sumir, por si só, não é o defeito.** Fechar pelo fundo da modal (`dismissableMask`) é esperado. Na nova versão, o duplo clique abre um único diálogo que fica na tela, o que mostra que, no teste original, o segundo clique chegou ao × antes de a máscara existir e disparou uma segunda confirmação.

**Causa:** o `DynamicDialog` do PrimeNG só sai do `dialogComponentRefMap` do `DialogService` no `onHide` do `p-dialog`, que não é emitido quando o diálogo fecha antes de terminar de abrir. Isso vale para uma segunda confirmação e também para um clique no fundo durante a animação. A instância órfã fazia `DialogService.open()` devolver `null` para todo `ConfirmDialog` seguinte, e o `ConfirmState` tratava isso como "Cancel".

**Solução:** `ConfirmState` abre com `duplicate: true`, força `ref.destroy()` 1 s depois do fechamento e registra no console se `open()` falhar; `TabsState` ignora novos pedidos de fechar uma aba enquanto a pergunta dela está aberta.

**Verificado no app:** duplo clique no × abre um único diálogo; clique no fundo durante a abertura fecha o diálogo, ele sai do DOM e o próximo × abre a confirmação de novo; fechar a janela continua perguntando.

### ~~G2 — Excluir request suja pula o aviso e deixa aba fantasma (#14)~~ ✅

**O que acontecia:** o arquivo ia para a lixeira, mas o aviso de alterações não salvas não aparecia (mesma causa do G1: o diálogo "Delete request" ainda estava saindo) e a aba ficava aberta com `ENOENT`; salvar recriava o arquivo.

**Solução e verificação:** a confirmação de exclusão já diz "Its unsaved changes will be discarded." (na pasta, quantas requests); depois de excluir, as abas saem sem perguntar de novo e os rascunhos são esquecidos. No app: um diálogo, nenhuma aba fantasma, arquivo na lixeira.

### ~~G3 — Salvar sobrescreve mudanças externas sem aviso (#2)~~ ✅

**O que acontecia:** com edição local pendente e o YAML alterado por fora, o Ctrl+S gravava por cima sem aviso.

**Solução e verificação no app:**
- alterar o arquivo por fora com edição pendente mostra "This request changed on disk while you were editing it." com **Reload from Disk** e **Keep My Version**;
- Ctrl+S com o conflito pendente pergunta "Overwrite the version on disk?"; Cancel mantém o arquivo como estava;
- Reload adota o disco e a aba fica limpa; Keep + Ctrl+S grava a versão local sem perguntar de novo;
- salvar e continuar digitando logo em seguida não gera alerta falso (o eco do watcher durante a gravação é ignorado);
- `audit:a11y` ganhou o cenário `Request changed on disk` (claro e escuro), sem violações.

---

## 🟠 Médio

### M1 — A resposta some ao renomear a request (#7) ✅ resolvido

Depois de renomear pela barra lateral, o painel de resposta volta ao estado vazio.

Resolvido em 2026-12-13: as respostas acompanham rename e drag & drop, inclusive durante o envio (o resultado chega, o Cancel funciona e o histórico registra). Ver #7 em [correcoes.md](correcoes.md#resolvidos).

### M2 — Trocar de workspace com rascunho não avisa (#1) ✅ resolvido

Trocar para outro workspace com uma request suja não pergunta nada. Na mesma sessão, ao voltar, o rascunho ainda estava em memória, então a perda de dados é menor do que o backlog descreve; continuam a falta de aviso e o acúmulo de rascunhos em memória.

Resolvido em 2026-12-13: trocar, criar, importar ou remover o workspace ativo e remover coleção perguntam **Save All** / **Discard** / **Cancel**; os rascunhos que saem de cena são esquecidos. Ver #1 e #13 em [correcoes.md](correcoes.md#resolvidos).

### M3 — Segredo aparece em texto puro no Console da resposta ✅ resolvido

Com a variável secreta `token` na URL, o Console mostra `* Preparing request to …&t=segredo123` e `> POST /echo?…&t=segredo123`. A tela de ambientes diz que segredos ficam mascarados (no histórico). Risco ao compartilhar tela ou copiar o log com o botão de copiar.

Resolvido em 2026-12-13: o Console, a mensagem de erro e o lado da requisição no histórico mostram `{{$.nome}}` no lugar dos valores secretos em escopo (também na forma codificada para URL). Logs de scripts ficam como estão (só um script com "Read secret variables" vê o valor). O corpo da resposta não é alterado: é o que o servidor devolveu.

### M4 — Importar cURL descarta header de autorização ✅ resolvido

Com `-H 'Authorization: Bearer abc'` e `-u user:pass` no mesmo comando, só o `Basic` é enviado e o Bearer some sem aviso. O curl real dá prioridade ao `-H` explícito. Ver `parseCurl` em `electron/shared/http/curl-import.ts`.

Resolvido em 2026-12-13: um `Authorization` explícito prevalece sobre o `-u`, como no curl. Bearer vira a auth da request; outros esquemas ficam como header e o `-u` é ignorado.

### M5 — Barra de abas da request transborda na largura padrão ✅ resolvido

Em 1280 px, as abas Params/Body/Headers/Auth/Docs/Pre-request/Post-response/Examples/History não cabem: a aba ativa fica fora da área visível ("…ly" no lugar de "Body") e, depois de rolar, a aba que aparece destacada pode não corresponder ao conteúdo mostrado.

Resolvido em 2026-12-13: a diretiva `ActiveTabInView` (`src/app/shared/active-tab-in-view.directive.ts`), nas abas da request e da resposta, rola até a aba ativa a cada troca e quando a barra muda de tamanho (inclusive ao voltar para a aba do editor, que zerava a rolagem). Causa do destaque errado: no build de produção o `data-pc-name` do PrimeNG sai minificado e o indicador dele nunca é posicionado; valia só a classe `p-tab-active`, fora da área visível.

### ~~M6 — Build quebra por causa de `~/.pnp.cjs` (ambiente)~~ ✅ resolvido em 2026-12-13

Era um projeto Yarn 4 vazio criado sem querer no home (`package.json` só com `packageManager`, `yarn.lock` sem dependências). `.pnp.cjs`, `package.json` e `yarn.lock` foram movidos para `~/.yarn-home-backup-20261213/`; o `npm run build` voltou a passar no projeto. Descrição original:

Havia um `/home/cesar/.pnp.cjs` e um `/home/cesar/package.json` (criados em 2026-12-09). O esbuild do Angular sobe diretórios, encontra o manifesto do Yarn PnP e recusa `primeicons` e `@jitl/quickjs-singlefile-browser-release-sync`. Não é defeito do código; remover os arquivos se forem restos de algum teste. Contorno: compilar uma cópia fora do home.

### M7 — Texto da interface pode ser selecionado ✅ resolvido

Títulos, rótulos, abas, textos de ajuda, cabeçalhos de tabela, paleta e diálogos podem ser selecionados com o mouse, e o Ctrl+A fora de um campo destaca a interface inteira (936 caracteres na tela do Mock Server). Locais afetados, áreas onde a seleção deve continuar liberada e estratégia de correção (bloquear no app e liberar por lista) em [plano-selecao-de-texto.md](plano-selecao-de-texto.md).

---

## 🟡 Baixo

Todos resolvidos em 2026-12-13.

| # | Problema | Como foi resolvido |
| - | -------- | ------------------ |
| B1 | `aria-labelledby="group-language"` aponta para id inexistente (#22) | Id corrigido em Preferences → General; nenhum outro `aria-labelledby` quebrado no app. |
| B2 | Nome inválido (`../x`) deixava o campo vermelho sem mensagem e o Enter não fazia nada; nome vazio bloqueado em silêncio | `shared/name-validation.ts`: em New Collection, New Folder, New Request e Rename, o botão fica habilitado; tentar criar com erro mostra a mensagem abaixo do campo (`p-message` simples, ligado por `aria-describedby`/`aria-invalid`) e devolve o foco. Nome só com espaços também é recusado. |
| B3 | Query digitada na URL não aparecia na aba Params | URL e Params sincronizados nos dois sentidos (ver [requisicoes-http.md](../funcionalidades/requisicoes-http.md)). |
| B4 | `--data-raw` sem Content-Type virava `text/plain` | Corpo que não é `chave=valor` fica como texto com `Content-Type: application/x-www-form-urlencoded`, como o curl envia. |
| B5 | Toda request levava `sec-fetch-mode: cors` e `accept-language: *` | Interceptor no dispatcher do undici remove os dois antes do envio, salvo se a request os definir. |
| B6 | Resposta grande truncada em 1.000.000 de caracteres numa linha só, mesmo com "Pretty" | JSON de até 20 milhões de caracteres é interpretado inteiro (formatação e filtro); a exibição é cortada depois de formatar, num fim de linha, com aviso. |
| B7 | Pre-request interrompido por timeout mostrava "Time 0 ms" | Falhas antes do envio registram o tempo gasto desde o início (ex.: 3,04 s). |
| B8 | "Add Variable" não levava o foco ao campo novo | Foco aplicado com `afterNextRender` (o `queueMicrotask` rodava antes de a linha existir). |
| B9 | Toast cobria o seletor de ambiente | Toasts no canto inferior direito, acima da barra de status. (O Ctrl+A já tinha sido resolvido no M7.) |
| B10 | Erro de lint e orçamento de bundle estourado | Linha em branco no `yaml-collection-format.ts`; o comando "duplicar linha" deixou de importar o CodeMirror no carregamento inicial (1,80 MB → 1,50 MB, dentro do orçamento). |

-------- | ---- |
| B1 | `aria-labelledby="group-language"` aponta para id inexistente (#22, confirmado; o axe não pega) | Preferences → General |
| B2 | Nome inválido (`../x`) deixa o campo vermelho sem mensagem; o Enter não faz nada. Nome vazio em New Request também é bloqueado em silêncio | `NewCollectionDialog`, diálogo New Request |
| B3 | Query digitada na URL não aparece na aba Params (diferente do Postman; pode ser intencional) | Editor de request |
| B4 | `--data-raw` sem Content-Type vira `text/plain`; o curl envia `application/x-www-form-urlencoded` | `parseCurl` |
| B5 | Toda request leva `sec-fetch-mode: cors` e `accept-language: *`, herdados do `fetch` do undici | `fetch-http-executor.ts` |
| B6 | Resposta grande é truncada em 1.000.000 de caracteres e mostrada numa linha só, mesmo com "Pretty" | `ResponseBody` |
| B7 | Pre-request interrompido por timeout (3 s) mostra "Time 0 ms" | Painel de resposta |
| B8 | "Add Variable" não move o foco para o campo novo | `EnvironmentsPage` |
| B9 | Toast "Imported from cURL" cobre o seletor de ambiente; Ctrl+A fora de um campo seleciona o texto da interface inteira | Shell |
| B10 | Erro de lint e orçamento de bundle estourado (ver [Verificações automáticas](#verificações-automáticas)) | — |

---

## Funcionando bem

- **Sandbox de scripts:** `window`, `fetch`, `require` e `process` são `undefined`; `Function.constructor` não escapa; o loop infinito é interrompido em 3 s com mensagem clara.
- **Prévia HTML** em `iframe sandbox=""`: o `<script>` da resposta não roda.
- **Nomes de coleção** com `../` ou `/` são recusados pelo main.
- **Colisão de nomes:** "Dup X", "dup-x" e "DUP  X!" viram `dup-x.yaml`, `dup-x-2.yaml` e `dup-x-3.yaml`.
- **Segredos** não aparecem em texto puro no disco (`otto.db`).
- **Cancelamento** de request lenta e resposta de 7,5 MB sem travar a interface.
- **Mock server** escuta só em `127.0.0.1`; janela com `contextIsolation`, `sandbox` e `nodeIntegration: false`; navegação externa bloqueada.
