# Build, release e atualização automática

O passo a passo para quem publica (exemplos de commits e PRs) está no [README da raiz](../../README.md#releases); aqui fica como o processo funciona.

## Pacotes

| Plataforma | Formato | Arquivo |
| ---------- | ------- | ------- |
| Linux | AppImage, deb | `Otto-X.Y.Z-x86_64.AppImage`, `otto_X.Y.Z_amd64.deb` |
| Windows | NSIS (não one-click; escolhe pasta; atalhos de desktop e menu Iniciar) | `Otto-Setup-X.Y.Z.exe` |
| macOS | dmg + zip, Intel e Apple Silicon | `Otto-X.Y.Z-mac-<arch>.dmg` |

- `scripts/dist-release.mjs` empacota com a versão do `package.json`. Pré-releases (`-beta.N`) saem como **Otto Beta**: outro `appId` (`dev.otto.app.beta`), nome e pacote, para conviver com a versão final, e publicam no canal de update `beta`.
- O app não tem módulos nativos, então o instalador Windows pode ser gerado no Linux (`npm run dist:win:docker`, imagem `electronuserland/builder:wine`). Testar o `.exe` exige uma VM Windows; o `.dmg` só é gerado no macOS.
- Não há assinatura de código: no Windows o SmartScreen mostra "Editor desconhecido"; no macOS o Gatekeeper exige liberar o app.
- **Atalho no menu de aplicativos do Linux:** Preferences → General cria/remove o `.desktop` e o ícone (`DesktopEntryService`, em `$XDG_DATA_HOME`), para o AppImage aparecer no menu. O `.deb` já instala o seu.

## Versionamento

- **SemVer** com pré-release: final `X.Y.Z`, beta `X.Y.Z-beta.N`. Enquanto não estável, `0.x.y`.
- A versão é calculada pelo **semantic-release** a partir dos **Conventional Commits** (`.releaserc.json`, preset `conventionalcommits`): `fix:` → correção, `feat:` → recurso, `feat!:`/`BREAKING CHANGE:` → quebra; `chore:`, `docs:`, `ci:`, `refactor:`, `style:`, `test:` não geram release. Ninguém edita a versão à mão; ela é escrita no `package.json` só no runner.
- Use **Squash and merge**: o título do PR vira o commit.
- Na interface: selo **BETA** quando a versão contém `-beta`.

## Fluxo de branches

```
feature/x ──PR──▶ beta ──PR──▶ master
                   │              │
          v0.4.0-beta.1      v0.4.0
          (pre-release)      (release "Latest")
```

Hotfix: branch a partir da `master`, PR direto para ela; depois levar a `master` para a `beta`. `master` e `beta` devem exigir PR e o check do CI.

## Workflows

- **`ci.yml`** (todo PR): typecheck, lint, build, `test:electron` e `audit:a11y`.
- **`release.yml`** (push em `master` ou `beta`):
  1. `version`: `scripts/next-version.mjs` roda o semantic-release em dry-run e devolve a próxima versão (vazia = nada a publicar).
  2. `linux`, `windows` e `mac` em paralelo: `npm version` + empacotamento; artefatos anexados ao job.
  3. `publish` (só se os três passarem): `npx semantic-release` confere que a versão é a esperada (`EXPECTED_VERSION`), cria a tag `vX.Y.Z[-beta.N]` e a release (pre-release na `beta`) com instaladores, `latest*.yml`/`beta*.yml` e `*.blockmap`.

Usa só o `GITHUB_TOKEN` (`contents: write`).

## Atualização automática

`electron-updater` com o provider `github` (`build.publish`), repositório público (sem token).

| Formato | Comportamento |
| ------- | ------------- |
| AppImage | Baixa e substitui o arquivo ao reiniciar. |
| NSIS | Baixa (diferencial via `.blockmap`) e instala ao sair. |
| deb, dmg | Só notifica: o botão vira **Open release page**. |
| Desenvolvimento (`!app.isPackaged`) | Desligado. |

- **Canais isolados:** instalação beta só aceita versões `-beta` e a final só aceita finais (`UpdateService.onAvailable` descarta o resto, além do filtro do updater). O build beta publica `beta*.yml`; o final, `latest*.yml`.
- **Main:** `services/updates/update.service.ts` mantém `UpdateState` (`idle`, `checking`, `available`, `not-available`, `downloading`, `downloaded`, `error`) e emite `updates:state-changed`. Verificação ~10 s após abrir e a cada 6 h se `updates.autoCheck`; erros de rede silenciosos na verificação automática. Instalar passa pelo aviso de rascunhos não salvos.
- **Preferências:** `updates.autoCheck` e `updates.autoDownload`. *Skip this version* e *Remind me later* (24 h) ficam em `userData/update-prompts.json`.
- **Interface:** indicador na barra de status ("Update available" / "Downloading 42%" / "Restart to update", com `aria-live`), janela de atualização com notas da versão sanitizadas e progresso, seção **Preferences → Updates** (versão, canal, última verificação, *Check now*, versão pulada) e **Check for Updates…** no menu Help e na bandeja.
