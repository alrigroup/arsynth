<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://cdn.alrigroup.com/ALRIDEV-SF-W.png">
    <source media="(prefers-color-scheme: light)" srcset="https://cdn.alrigroup.com/ALRIDEV-SF-B.png">
    <img alt="ALRI Development Logo" src="https://cdn.alrigroup.com/ALRIDEV-SF-W.png" width="280">
  </picture>
</p>

<h1 align="center">ARSYNTH (Synth)</h1>
<p align="center"><em>Sovereign Modular Bot Orchestration, Gatekeeper &amp; Web Dashboard Engine for Discord</em></p>
<p align="center">
  <a href="https://github.com/alrigroup/alrios"><img alt="ALRIOS" src="https://img.shields.io/badge/Powered%20by-ALRIOS-blue?style=flat-square" /></a>
  <img alt="Node.js" src="https://img.shields.io/badge/node-%3E%3D18.0.0-339933?style=flat-square" />
  <img alt="discord.js" src="https://img.shields.io/badge/discord.js-v14-5865F2?style=flat-square" />
  <a href="./LICENSE"><img alt="License" src="https://img.shields.io/badge/license-ARGLP-green?style=flat-square" /></a>
</p>

---

> **Company:** ALRI Group | **Division:** ALRI Development | **Team:** Core Infrastructure | **Lead:** @alexsanderalri | **License:** ARGLP

## Documentação & Guias

| Documento | Conteúdo |
|---|---|
| **[`DOCS.md`](./DOCS.md)** | Manual Técnico de Referência completo (Arquitetura, Core API, `PluginAPI` v2, Dashboard Isomórfico, Segurança) |
| **[`AGENTS.md`](./AGENTS.md)** | Regras de engenharia, padrões de código e fronteiras arquiteturais do repositório |
| **[`plugins/verification/README.md`](./plugins/verification/README.md)** | Portaria Gatekeeper Anti-Alt & VPN (OAuth2, fingerprint, voz, bloqueio e bulk sync) |
| **[`plugins/ticket/README.md`](./plugins/ticket/README.md)** | Sistema de Tickets interativo por botões e permissões isoladas |
| **[`plugins/welcome/README.md`](./plugins/welcome/README.md)** | Motor de Boas-vindas, despedida e Auto-Role |
| **[`plugins/github-relay/README.md`](./plugins/github-relay/README.md)** | Relé de Webhooks do GitHub com canais dinâmicos por repositório/branch |
| **[`LICENSE`](./LICENSE)** | Termos completos da licença **ARGLP (ALRI Group License Permissive)** |

---

## Visão Geral (Overview)

O **ARSYNTH** (identidade pública: **Synth**) é a plataforma modular de orquestração de bots, portaria de segurança e painel web soberano desenvolvida pela **ALRI Development** para o ecossistema **ALRIOS**.

Projetado para operar em modelo **BYOB (Bring Your Own Bot) self-hosted**, cada operador executa sua própria instância privada com controle total de credenciais, banco de dados e servidores:

- **Microkernel Desacoplado**: Núcleo enxuto em **Node.js (>= 18)** e **discord.js v14** que gerencia ciclo de vida, configuração, telemetria e loaders dinâmicos (`commands`, `events`, `plugins`).
- **Persistência SQLite em WASM (`sql.js`)**: Banco relacional embarcado sem dependências nativas C++, portátil entre Linux e Windows.
- **Sovereign Web Dashboard (`/dashboard`)**: Painel administrativo web com plugins isomórficos (Bot + Web), servido via **ARWE** (`apps/arsynth-web`) e integrado ao bot pelo **CoreBridge** (`src/core/bridge.js`, loopback `127.0.0.1:3051`) e BFF OAuth2 (`services/verify-api`, porta `3052`).
- **Portaria Gatekeeper Anti-Alt & VPN**: Verificação por OAuth2 do Discord, análise de VPN/Proxy, bloqueio de mensagens/voz para não-verificados e sincronização em massa.

---

## Principais Recursos

- ⚡ **Motor de Plugins Modular (`PluginAPI` v2)**: Carregamento, descarregamento e hot-reload em runtime sem derrubar a sessão do Gateway, com rotas web escopadas por guilda e eventos SSE em tempo real.
- 🖥️ **Dashboard Web Isomórfico**: Plugins podem expor UI declarativa via `plugin.json` (`settingsSchema`) ou módulos ES nativos (`web/client.js` + `web/style.css`) com validação de hierarquia de cargos.
- 🛡️ **Portaria Anti-Alt & VPN (`plugins/verification`)**:
  - Fluxo OAuth2 (`identify`) com proteção HMAC-SHA256 e detecção de VPN/Proxy (Cloudflare WAF + ProxyCheck.io).
  - Suporte a múltiplos cargos (verificado / não-verificado), expulsão automática de canais de voz e remoção de mensagens de usuários não autenticados.
  - Sincronização em massa (`bulk sync`) para aplicar cargos pendentes em servidores existentes.
- 🎫 **Sistema de Tickets (`plugins/ticket`)**: Fluxo com botões interativos, criação dinâmica de canais com overwrites estritos, limite de tickets simultâneos por usuário e logs de auditoria.
- 👋 **Boas-vindas & Auto-Role (`plugins/welcome`)**: Templates parametrizados (`{user}`, `{username}`, `{server}`, `{count}`), atribuição automática de cargo na entrada e registro de saídas.
- 📡 **GitHub Webhook Relay (`plugins/github-relay`)**: Normaliza embeds de webhooks do GitHub e organiza changelogs em canais dedicados por repositório e branch (`📁・github-<org>-<repo>-<branch>`).
- ⌨️ **Comandos Híbridos (`.` + `/`)**: Suporte simultâneo a prefixo (padrão `.`) e Slash Commands sincronizáveis via `/syncslash` / `.syncslash`.
- 📝 **Telemetria & Discord Sink**: Fila de logs com debounce (`1500ms`), agrupamento e fatiamento automático (`1900` caracteres) para evitar rate-limits da API do Discord.

---

## Arquitetura & Estrutura

```text
arsynth/
├── src/
│   ├── index.js                 # Bootstrap e tratamento de sinais
│   ├── core/
│   │   ├── bot.js               # Núcleo do bot, loaders e lifecycle
│   │   ├── bridge.js            # CoreBridge HTTP loopback (127.0.0.1:3051)
│   │   ├── config.js            # Carregamento e persistência de config.json / plugins.json
│   │   ├── database.js          # Motor SQLite WASM (sql.js)
│   │   └── logger.js            # Logger stdout + arquivo + Discord Sink
│   ├── commands/                # Comandos built-in (.ping, .help, .syncslash) e loader
│   ├── events/                  # Handlers de Gateway (ready, messageCreate, interactionCreate)
│   ├── plugins/                 # PluginLoader & PluginAPI v2
│   └── utils/                   # Utilitários e resolvedores
├── plugins/
│   ├── verification/            # Portaria Gatekeeper Anti-Alt & VPN + UI Web
│   ├── ticket/                  # Sistema de Tickets + UI Web
│   ├── welcome/                 # Boas-vindas & Auto-Role + UI Web
│   └── github-relay/            # Relé de Webhooks do GitHub
├── apps/
│   └── arsynth-web/             # Portal web, /verify e /dashboard (ARWE + Vite/React)
├── services/
│   └── verify-api/              # BFF OAuth2, ProxyCheck e proxy autenticado para o CoreBridge
├── config/
│   ├── config.json              # Configuração principal do bot
│   └── plugins.json             # Estado e overrides dos plugins
└── arsynth.arappmake            # Manifesto de empacotamento ALRIOS (.arapp)
```

> Para diagramas detalhados de fluxo de dados, contratos do `PluginAPI` e modelo de ameaças, consulte [`DOCS.md`](./DOCS.md).

---

## Requisitos

- **Runtime**: Node.js `18.0.0` ou superior (LTS recomendado).
- **Gerenciador de Pacotes**: `npm` (v9+) ou ALRIOS `arpm`.
- **Memória / Disco**: Mínimo 128 MB RAM (256 MB recomendado) e acesso de escrita em `./data/` e `./logs/`.
- **Aplicação Discord Developer**:
  - Gateway Intents habilitadas: `SERVER MEMBERS INTENT` (`GuildMembers`) e `MESSAGE CONTENT INTENT` (`MessageContent`).
  - OAuth2 Redirect URI configurada apontando para `<SYNTH_WEB_URL>/api/auth/callback` (quando usar o portal web/dashboard).

---

## Instalação & Configuração

### 1. Instalar dependências

```bash
# Núcleo do bot
npm install --production --ignore-scripts

# (Opcional) BFF OAuth2 / Dashboard API
cd services/verify-api && npm install --production --ignore-scripts
```

### 2. Variáveis de Ambiente (`.env`)

Nunca armazene tokens ou segredos em arquivos versionados. Copie o template [`.env.template`](./.env.template) e restrinja as permissões:

```bash
cp .env.template .env
chmod 600 .env
```

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DISCORD_TOKEN` | **Sim** | Token oficial do Bot no Discord Developer Portal. |
| `DISCORD_CLIENT_ID` | Para Web/OAuth2 | Client ID da aplicação Discord. |
| `DISCORD_CLIENT_SECRET` | Para Web/OAuth2 | Client Secret OAuth2 da aplicação Discord. |
| `SYNTH_WEB_URL` | Para Web/OAuth2 | URL pública do portal web (ex.: `https://seu-dominio.com`). |
| `SYNTH_API_URL` | Para Web/OAuth2 | URL pública da API (ex.: `https://seu-dominio.com/api`). |
| `VERIFY_API_PORT` | Opcional | Porta HTTP do `verify-api` (padrão: `3052`). |
| `VERIFY_INTERNAL_PORT` | Opcional | Porta loopback do `CoreBridge` (padrão: `3051`). |
| `BOT_INTERNAL_WEBHOOK_URL` | Opcional | URL interna de callback para o `CoreBridge` (`http://127.0.0.1:3051/api/verify/complete`). |
| `VERIFY_SECRET_PEPPER` | Para Gatekeeper | Chave hexadecimal aleatória (32 bytes) para hash HMAC de IPs. |
| `VERIFY_INTERNAL_SECRET` | Para Bridge | Segredo HMAC compartilhado entre `verify-api` e `CoreBridge`. |
| `PROXYCHECK_API_KEY` | Opcional | Chave da API ProxyCheck.io para detecção de VPN/Proxy. |

### 3. Configuração do Bot ([`config/config.json`](./config/config.json))

Controla prefixo, status, intents, caminho do banco SQLite, `permissions.owner_ids` (administradores da instância no Dashboard e no bot) e canal de logs do Discord.

### 4. Executar

```bash
# Modo produção
npm start

# Modo desenvolvimento (watch)
npm run dev
```

Se estiver usando o portal web com **ARWE** (`apps/arsynth-web/config.arwe`), certifique-se também de iniciar `services/verify-api` e servir `apps/arsynth-web` pelo gateway ARWS/ARWE.

---

## Build & Deploy (ALRIOS `arpm` & Systemd)

O empacotamento nativo para o ecossistema **ALRIOS** é definido em [`arsynth.arappmake`](./arsynth.arappmake):

```bash
arpm build arsynth.arappmake --release
```

Para execução contínua em servidores Linux via `systemd`:

```ini
[Unit]
Description=ARSYNTH - ALRI Discord Orchestration & Gatekeeper Engine
After=network.target

[Service]
Type=simple
User=alrios
WorkingDirectory=/caminho/para/arsynth
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=5
EnvironmentFile=/caminho/para/arsynth/.env

[Install]
WantedBy=multi-user.target
```

---

## Part of ALRIOS

ARSYNTH integra o ecossistema do **[ALRIOS Operating System](https://github.com/alrigroup/alrios)**, utilizando **ARWE** para empacotamento/entrega do portal web e **arpm** (`arsynth.arappmake`) para distribuição de serviços.

---

## License

Este projeto é distribuído sob a licença **ARGLP (ALRI Group License Permissive)** — consulte o arquivo [`LICENSE`](./LICENSE) para os termos completos.

*Uso comercial e corporativo é permitido. Consulte a Seção 3 do [`LICENSE`](./LICENSE) para regras de atribuição e works derivados.*

---

## 🏢 Credits & Governance

- **Engineering & Architecture**: **[ALRI Development](https://alrigroup.com)** *(Software & Systems Division)*
- **Holding & Asset Management**: **[ALRI Group](https://alrigroup.com)** *(Holding Company)*
- **Licensing**: Governed by **ARGLP** owned by ALRI Group.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://cdn.alrigroup.com/ARD-SF-W.png">
    <source media="(prefers-color-scheme: light)" srcset="https://cdn.alrigroup.com/ARD-SF-B.png">
    <img alt="ARD Seal" src="https://cdn.alrigroup.com/ARD-SF-W.png" width="80">
  </picture><br>
  <sub>© 2026 ALRI Group and its affiliates. Engineered by ALRI Development.</sub>
</p>
