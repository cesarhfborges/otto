# Interface e acessibilidade

## Layout

Inspirado no Bruno:

- **Barra de título própria** (janela sem moldura; no macOS os botões nativos são mantidos): menu da aplicação (abre o menu nativo como popup), Home, seletor de workspace, título, alternar barra lateral e minimizar/maximizar/fechar. O estado da janela (posição, tamanho e maximizado) é restaurado ao reabrir.
- **Barra lateral:** a coleção aberta em árvore (ver [colecoes-e-workspaces.md](colecoes-e-workspaces.md#coleções)). A rolagem fica restrita à barra.
- **Cabeçalho de contexto:** workspace ou coleção (avatar, indicador OpenAPI, seletor de ambiente).
- **Faixa de abas** (`TabStrip`) por contexto: o Overview do workspace é fixo como primeira aba; sem abas, o "+" mostra rótulo. Padrão WAI-ARIA *tabs* com foco itinerante (setas/Home/End), `Delete` fecha, clique do meio fecha; o "×" é atalho de mouse fora da ordem de tabulação.
- **TabHost:** cria uma view por aba visitada e a mantém viva (só o DOM da ativa fica no documento); tipos de aba carregados com `@defer`.
- **Barra de status:** Preferences, tema, mock server, [indicador de segurança dos scripts](scripts-e-seguranca.md#interface), atualização disponível e versão (selo BETA nas versões beta).
- **Paleta de comandos** (`Mod+K`/`Mod+P`, `features/palette/`): requisições e pastas das coleções abertas, comandos habilitados (com atalho e ícone) e ambientes; prefixos `>` comandos, `@` ambientes, `/` pastas. Combobox + listbox acessíveis.
- **Layout da requisição** lado a lado ou empilhado (`appearance.requestLayout`, `Mod+Alt+L`), com divisores em grid CSS.

## Menu nativo e bandeja

- **Menu:** `File` (nova requisição/pasta/coleção, importar coleção, salvar, sair), `Edit`, `View` (zoom, tela cheia, tema, paleta), `Window` e `Help` (Check for Updates…, Documentation, Report an Issue). Os atalhos exibidos vêm da configuração do usuário ([atalhos.md](atalhos.md)).
- **Bandeja** (opcional: *Show tray icon*; *Minimize to tray* ao fechar): mostrar/ocultar, Check for Updates…, sair. Ambientes Linux sem área de notificação seguem sem bandeja.

## Preferences

Aba com navegação vertical (`features/settings/`), auto-save:

| Seção | Conteúdo |
| ----- | -------- |
| General | Pasta dos workspaces, bandeja, aceleração por hardware, atalho no menu de aplicativos do Linux (`DesktopEntryService`), idioma (só inglês por enquanto, desabilitado) |
| Themes | Light/Dark/Auto, preset (Aura, Lara, Nora), cor primária (17), cor de superfície |
| Appearance | Layout da requisição, query na URL, headers/cookies enviados na resposta, tema e tamanho da fonte do código (13 temas) |
| Keyboard Shortcuts | Ver [atalhos.md](atalhos.md) |
| Proxy | Ligar, URL (HTTP/HTTPS/SOCKS5), exceções |
| Certificates | Verificação SSL, CA personalizada, certificados de cliente por host |
| Updates | Ver [build-e-release.md](../operacao/build-e-release.md#atualização-automática) |
| About | Versão e runtime |

## Temas e contraste

- `ThemeService` aplica a classe `.app-dark`; `OttoPreset` (`core/theme/otto-preset.ts`) parte do preset escolhido e corrige contraste AA:
  - cor primária em `primary.700` no texto do tema claro (emerald-500 dá 2,53:1);
  - opções não selecionadas do `SelectButton` (Aura dá 4,34:1);
  - texto das mensagens (`p-message`) em tons 700/800 no claro;
  - botões de texto/contorno *danger* em `red.700` no claro (Aura dá 3,8:1).
- Paleta clara do tema de código Seneca ajustada para AA.
- Cores de método HTTP e dos chips de template em variáveis CSS (`--otto-method-*`, `--otto-template-*`) em `src/assets/styles.scss`, com versões para claro e escuro.

## Contornos do PrimeNG 21

Todos validados com axe:

| Problema | Contorno |
| -------- | -------- |
| `ConfirmDialog` deixa `role="alertdialog"` sem nome no DOM mesmo fechado | `ConfirmState` + `ConfirmHost` sobre `p-dialog` |
| `Splitter` gera `role=separator` sem `aria-valuenow` | Divisores em grid CSS |
| `Tree` não aplica `togglerAriaLabel` e o `pt` só vale no 1º nível | Diretiva `TreeToggleLabel` (MutationObserver) |
| `p-button` não repassa o atributo `form` (submit no rodapé do `p-dialog` não fazia nada) | Botões chamam `submit()` direto; diretiva `EnterSubmit` envia com Enter |
| Botão de fechar do `p-dialog` sem nome acessível | `closeAriaLabel="Close"` em todos os diálogos |
| `p-menu` em `body` viola `region` e abria fora da janela | `p-tiered-menu` anexado ao próprio componente |

## Auditoria automatizada

`npm run audit:a11y` (`scripts/a11y-audit.mjs`, `axe-core` 4.11): abre o app compilado com perfil temporário via DevTools Protocol, cria uma coleção de teste com servidor HTTP local e audita as telas principais nos temas claro e escuro (Overview, Preferences, paleta, editor, resposta, console, histórico, exemplos, código, página da coleção e suas abas, Security e diff, mock server, OpenAPI, ambientes). Falha com violações WCAG 2.0/2.1/2.2 A/AA + best-practice, violações de CSP ou exceções no console. Roda no CI com `xvfb-run`. **Tela nova = cenário novo no script.**
