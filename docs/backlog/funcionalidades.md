# Funcionalidades pendentes

O que ainda não existe no Otto. Defeitos ficam em [correcoes.md](correcoes.md). Ao implementar um item, remova-o daqui e documente em [`funcionalidades/`](../funcionalidades/).

## Coleções e importação

- **Importar do Postman e do Insomnia.** O `ImporterRegistry` (`services/import/importer-registry.ts`, contrato `ICollectionImporter`) existe e está no container, mas não tem nenhum importador registrado.
- **Página da coleção estilo Bruno — abas que faltam:** *Tests*, *Presets*, *Proxy* e *Client Certificates* por coleção, *Protobuf*. (Overview, Auth, Headers, Variables, Scripts, Security, Cookies, OpenAPI e Mock Server já existem.)
- **Exportar/importar atalhos** de teclado (os overrides já são JSON).

## Templates e scripts

Itens do plano de variáveis que não entraram na implementação:

- `otto.process.env(nome)` — variável de ambiente do SO, lida no main, com lista de permissões.
- `otto.file.text/base64/json(caminho)` — arquivo local (relativo à coleção; fora dela, com confirmação).
- `otto.prompt(label, { secret, default, remember })` — pergunta ao usuário no envio.
- **Escopo de globais sempre ativo** (hoje um ambiente global é *selecionado* no lugar do ambiente da coleção).
- **Respostas persistidas** para o encadeamento (`last_responses` no SQLite): hoje ficam só em memória (até 20) e reiniciar exige reenviar a requisição referenciada.
- **Escrita de variáveis de pasta** pelos scripts (`otto.folderVariables.set`); hoje os scripts só leem as da pasta (via `otto.variables`).
- **Testes/asserções** nos scripts (`otto.test`, `otto.expect`) e um runner de coleção.
- `otto.sendRequest({ … })` para requisições avulsas nos scripts.
- **Popover editor de chips** para comandos utilitários (formulário a partir dos parâmetros do catálogo) — hoje o construtor visual cobre só a referência a outra requisição.
- Limites do sandbox configuráveis (hoje só exibidos na aba Security).

## HTTP e protocolos

- **Métricas separadas de DNS/TCP/TLS** (os eventos do `diagnostics_channel` já chegam à timeline do console, mas não às métricas).
- GraphQL, WebSocket, gRPC/Protobuf.
- CLI runner (`otto run`).

## Plataforma e distribuição

- Assinatura de código no Windows (SmartScreen) e no macOS (Gatekeeper/notarização), o que também permitiria auto-update no macOS.
- Internacionalização: o seletor de idioma em Preferences existe, mas está desabilitado (só inglês).
- Restringir `reload`/`forceReload` (`Ctrl+R`, descarta rascunhos em memória) ao modo de desenvolvimento.

## Qualidade

- Aplicar o Prettier no repositório inteiro (`npm run format` num commit separado) e então exigir no CI.
- Verificar o instalador empacotado com a sandbox de scripts em Worker (o QuickJS vem embutido no JS, sem `.wasm` separado).
