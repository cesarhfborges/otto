# Atalhos de teclado

Todos os atalhos passam por um registro único de comandos, configurável em **Preferences → Keyboard Shortcuts**. `Mod` = `Ctrl` no Windows/Linux e `Cmd` no macOS.

## Peças

| Peça | Arquivo | Papel |
| ---- | ------- | ----- |
| Catálogo | `electron/shared/models/keybindings.ts` | 54 comandos (`COMMANDS`): id, rótulo, categoria, escopo, atalhos padrão (e do macOS), `fixed`; `RESERVED_SHORTCUTS`. Compartilhado main ↔ renderer. |
| Normalização | `electron/shared/keyboard/chord.ts` | `eventToChord`, `parseChord`, `normalizeChord`, `formatChord`, `toElectronAccelerator`. Letras e dígitos pela tecla física (`event.code`), pontuação por `event.key`; AltGr (`Ctrl+Alt` com `AltGraph`) é ignorado. |
| `KeybindingService` | `src/app/core/keyboard/keybinding.service.ts` | Um listener `keydown` em captura; resolve chord → comandos; `suspend()`/`resume()` durante a gravação. |
| `CommandRegistry` | `src/app/core/keyboard/command-registry.ts` | Telas registram handlers (`when` + `run`) enquanto existem; `execute(id)`. |
| Comandos globais | `src/app/core/keyboard/app-commands.ts` | Registrados pelo `Shell` (`registerAppCommands()`). |
| Persistência | `IKeybindingStore` → `sqlite-keybinding.store.ts`; validação em `core/validation/keybindings.ts` | Só as diferenças do padrão, na chave `keybindings` da tabela `settings`. IDs desconhecidos são descartados. |
| IPC | `keybindings:get/set/reset` + evento `keybindings:changed` | Reconstrói o menu nativo a cada mudança. |

## Resolução de uma tecla

1. Ignora composição (IME), teclas só de modificador e o modo de gravação.
2. Converte o evento em chord (`Mod+Shift+T`) e busca os comandos ligados a ele, por prioridade de escopo: **foco** (árvore, formulário, editor) → **aba** (`request.*`) → **global**.
3. Executa **só o primeiro** comando habilitado (`when`). Nenhum habilitado → não chama `preventDefault` e a tecla segue normalmente (ex.: `Ctrl+F4` sem aba não faz nada).
4. Comandos globais e de aba não agem com um diálogo modal aberto. Atalhos sem modificador (`F2`, `Delete`) só valem em escopo de foco (WCAG 2.1.4).

O menu nativo mostra os atalhos configurados com `registerAccelerator: false` e, no clique (ou pela bandeja), envia `menu:action` `{ type: 'command', id }` ao renderer.

## Atalhos padrão

| Categoria | Comandos |
| --------- | -------- |
| App | Paleta de comandos `Mod+K`/`Mod+P` · Mostrar/ocultar barra lateral `Mod+B` · Layout da requisição `Mod+Alt+L` · Ciclar tema e Customize shortcuts: sem atalho |
| Abas | Fechar `Mod+W`/`Ctrl+F4` · Fechar todas `Mod+Shift+W` · Reabrir fechada `Mod+Shift+T` · Próxima/anterior `Ctrl+Tab`/`Ctrl+Shift+Tab`, `Mod+PageDown`/`Mod+PageUp` · Ir para a aba N `Mod+1…8`, última `Mod+9` · Mover `Mod+Shift+PageUp/PageDown` · Fechar as outras: sem atalho |
| Requisição | Enviar `Mod+Enter` · Salvar `Mod+S` · Salvar todas `Mod+Alt+S` · Focar URL `Mod+L` · Seções Params/Body/Headers/Auth/Docs `Alt+1…5` (macOS `Ctrl+1…5`) · Formatar corpo `Mod+Alt+Shift+L` |
| Editores | Formatar script `Mod+Alt+Shift+L` · Comentar linha `Mod+/` · Comentar bloco `Alt+Shift+A` · Duplicar linha `Mod+D` |
| Formulários | Enviar o formulário em foco `Mod+Enter` (também em `<textarea>`) |
| Coleções | Nova requisição `Mod+N` · Nova pasta `Mod+Alt+N` · Nova coleção `Mod+Shift+N` · Importar coleção `Mod+O` · Focar a árvore `Mod+Shift+E` · Filtrar `Mod+Shift+F` · Renomear `F2` · Duplicar `Mod+D` · Excluir `Delete` · Escolher ambiente `Mod+E` · Overview, Security, Gerenciar ambientes/workspaces: sem atalho |

**Fixos** (`fixed: true`, fora da tabela editável): *Open Preferences* `Mod+,`, *Show keyboard shortcuts* `Mod+Shift+/` e *Cancel running request* `Escape`.

**Reservados pelo sistema** (recusados na gravação e listados na tela): copiar/recortar/colar, desfazer/refazer, selecionar tudo, zoom, recarregar, tela cheia, sair (`Mod+Q`, tratado pelo menu nativo), mover o foco (`Tab`) e sugestões de variáveis (`Ctrl+Space`). Navegação interna de widgets (setas/Home/End/Delete na faixa de abas e na árvore, `Enter` em formulários com `appEnterSubmit`, `Escape` em diálogos) não passa pelo registro.

## Preferences → Keyboard Shortcuts

`features/settings/keyboard-shortcuts.ts` + `shortcut-recorder.ts`:

- Uma tabela por categoria (`<caption>`, cabeçalhos de linha/coluna); busca por texto ou **por tecla**; filtros *All / Modified / Unassigned / Conflicts*.
- Gravar, substituir, adicionar (até 4 por comando) e remover atalhos; *Reset* por linha e *Reset All* (com confirmação). Salva na hora, com atualização otimista.
- Na gravação o serviço fica suspenso (`Mod+W` é gravado, não fecha a aba); `Escape` cancela sem fechar Preferences; `Tab` sai. Tecla reservada é recusada; tecla sem modificador só em comandos de foco; conflito no mesmo escopo oferece **Replace**.
- Diálogo de ajuda (`Mod+Shift+/`, `shortcuts-dialog.ts`) com busca e *Customize…*.
