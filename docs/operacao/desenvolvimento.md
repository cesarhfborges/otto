# Desenvolvimento

Os scripts npm estão descritos no [README da raiz](../../README.md#scripts). Aqui ficam o roteiro de verificação e os cuidados do ambiente.

## Rodar

- `npm start` sobe o `ng serve` (porta 4200), compila o main em watch e abre o Electron com hot reload do Angular.
- **Alterações em `electron/` exigem reiniciar o Electron** manualmente.
- `npm run web:serve` roda só o Angular no navegador (sem `window.otto`; o que depende do main fica indisponível).

## Verificação de cada entrega

Não se escrevem novos testes unitários (pedido do usuário); os existentes precisam continuar passando. Ordem:

1. `npm run typecheck`
2. `npm run lint`
3. `npm run build`
4. `npm run test:electron` — ajustar expectativas quando o comportamento mudou de propósito (ex.: lista de migrações, YAML gerado).
5. `npm run audit:a11y` (depois do build; sem tela: `xvfb-run -a npm run audit:a11y`) quando houver tela nova ou alterada — e acrescentar o cenário ao script.
6. Cenários manuais no app real, com **perfil isolado** (ex.: `HOME` temporário) e servidor HTTP local quando envolver envio.

O CI (`.github/workflows/ci.yml`) roda typecheck, lint, build, `test:electron` e `audit:a11y` em todo PR.

## Testes do main

`node --test` sobre o JS compilado (`dist/electron/**/*.test.js`). Código testado não pode importar `electron`; fixtures em `electron/main/testing/` (relógio falso, ids sequenciais, banco em memória migrado, certificado TLS de teste). Os `*.test.js` ficam fora do instalador.

## Cuidados

- `node:sqlite` é experimental no Node 22 (tooling): os testes usam `--disable-warning=ExperimentalWarning`. No Electron 44 (Node 24) é estável.
- `@types/node` está em ^26, à frente do Node do runtime (24) e do tooling (22): cuidado com APIs novas.
- Dependência nova do processo main vai em `dependencies` e precisa ser JS puro (sem módulo nativo); conferir que entra no `app.asar` com `electron-builder --dir`.
- O Prettier não está aplicado no repositório inteiro; rodar `npm run format` num commit separado antes de exigir no CI.
- Convenções de código: `CLAUDE.md`/`AGENTS.md` na raiz e as referências do PrimeNG em [`docs/referencias/primeng/`](../referencias/primeng/).
