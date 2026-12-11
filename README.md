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

## Documentation & Guides

| Document | Contents |
|---|---|
| **[`DOCS.md`](./DOCS.md)** | Complete Technical Reference Manual (Architecture, Core API, `PluginAPI` v2, Isomorphic Dashboard, Security) |
| **[`AGENTS.md`](./AGENTS.md)** | Engineering rules, code standards and architectural boundaries of the repository |
| **[`plugins/verification/README.md`](./plugins/verification/README.md)** | Anti-Alt & VPN Gatekeeper (OAuth2, fingerprint, voice, blocking and bulk sync) |
| **[`plugins/ticket/README.md`](./plugins/ticket/README.md)** | Interactive ticket system with buttons and isolated permissions |
| **[`plugins/welcome/README.md`](./plugins/welcome/README.md)** | Welcome, farewell and Auto-Role engine |
| **[`plugins/github-relay/README.md`](./plugins/github-relay/README.md)** | GitHub Webhook Relay with dynamic channels per repository/branch |
| **[`LICENSE`](./LICENSE)** | Full terms of the **ARGLP (ALRI Group License Permissive)** license |

---

## Overview

**ARSYNTH** (public identity: **Synth**) is the modular bot orchestration platform, security gatekeeper and sovereign web dashboard developed by **ALRI Development** for the **ALRIOS** ecosystem.

Designed to operate in a **BYOB (Bring Your Own Bot) self-hosted** model, each operator runs their own private instance with full control of credentials, database and servers:

- **Decoupled Microkernel**: Lean core in **Node.js (>= 18)** and **discord.js v14** that manages lifecycle, configuration, telemetry and dynamic loaders (`commands`, `events`, `plugins`).
- **SQLite Persistence in WASM (`sql.js`)**: Embedded relational database with no native C++ dependencies, portable between Linux and Windows.
- **Sovereign Web Dashboard (`/dashboard`)**: Web administrative panel with isomorphic plugins (Bot + Web), served via **ARWE** (`apps/arsynth-web`) and integrated with the bot through the **CoreBridge** (`src/core/bridge.js`, loopback `127.0.0.1:3051`) and the OAuth2 BFF (`services/verify-api`, port `3052`).
- **Anti-Alt & VPN Gatekeeper**: Discord OAuth2 verification, VPN/Proxy analysis, message/voice blocking for unverified members and bulk synchronization.

---

## Key Features

- ⚡ **Modular Plugin Engine (`PluginAPI` v2)**: Loading, unloading and hot-reload at runtime without bringing down the Gateway session, with guild-scoped web routes and real-time SSE events.
- 🖥️ **Isomorphic Web Dashboard**: Plugins can expose declarative UI via `plugin.json` (`settingsSchema`) or native ES modules (`web/client.js` + `web/style.css`) with role hierarchy validation.
- 🛡️ **Anti-Alt & VPN Gatekeeper (`plugins/verification`)**:
  - OAuth2 flow (`identify`) with HMAC-SHA256 protection and VPN/Proxy detection (Cloudflare WAF + ProxyCheck.io).
  - Support for multiple roles (verified / unverified), automatic kick from voice channels and removal of messages from unauthenticated users.
  - Bulk synchronization (`bulk sync`) to apply pending roles on existing servers.
- 🎫 **Ticket System (`plugins/ticket`)**: Flow with interactive buttons, dynamic channel creation with strict overwrites, limit of simultaneous tickets per user and audit logs.
- 👋 **Welcome & Auto-Role (`plugins/welcome`)**: Parameterized templates (`{user}`, `{username}`, `{server}`, `{count}`), automatic role assignment on join and logging of departures.
- 📡 **GitHub Webhook Relay (`plugins/github-relay`)**: Normalizes GitHub webhook embeds and organizes changelogs into dedicated channels per repository and branch (`📁・github-<org>-<repo>-<branch>`).
- ⌨️ **Hybrid Commands (`.` + `/`)**: Simultaneous support for prefix (default `.`) and Slash Commands syncable via `/syncslash` / `.syncslash`.
- 📝 **Telemetry & Discord Sink**: Log queue with debounce (`1500ms`), grouping and automatic slicing (`1900` characters) to avoid Discord API rate limits.

---

## Architecture & Structure

```text
arsynth/
├── src/
│   ├── index.js                 # Bootstrap and signal handling
│   ├── core/
│   │   ├── bot.js               # Bot core, loaders and lifecycle
│   │   ├── bridge.js            # CoreBridge HTTP loopback (127.0.0.1:3051)
│   │   ├── config.js            # Loading and persistence of config.json / plugins.json
│   │   ├── database.js          # SQLite WASM engine (sql.js)
│   │   └── logger.js            # stdout logger + file + Discord Sink
│   ├── commands/                # Built-in commands (.ping, .help, .syncslash) and loader
│   ├── events/                  # Gateway handlers (ready, messageCreate, interactionCreate)
│   ├── plugins/                 # PluginLoader & PluginAPI v2
│   └── utils/                   # Utilities and resolvers
├── plugins/
│   ├── verification/            # Anti-Alt & VPN Gatekeeper + Web UI
│   ├── ticket/                  # Ticket System + Web UI
│   ├── welcome/                 # Welcome & Auto-Role + Web UI
│   └── github-relay/            # GitHub Webhook Relay
├── apps/
│   └── arsynth-web/             # Web portal, /verify and /dashboard (ARWE + Vite/React)
├── services/
│   └── verify-api/              # OAuth2 BFF, ProxyCheck and authenticated proxy for the CoreBridge
├── config/
│   ├── config.json              # Main bot configuration
│   └── plugins.json             # Plugin state and overrides
└── arsynth.arappmake            # ALRIOS packaging manifest (.arapp)
```

> For detailed data-flow diagrams, `PluginAPI` contracts and the threat model, see [`DOCS.md`](./DOCS.md).

---

## Requirements

- **Runtime**: Node.js `18.0.0` or higher (LTS recommended).
- **Package Manager**: `npm` (v9+) or ALRIOS `arpm`.
- **Memory / Disk**: Minimum 128 MB RAM (256 MB recommended) and write access to `./data/` and `./logs/`.
- **Discord Developer Application**:
  - Gateway Intents enabled: `SERVER MEMBERS INTENT` (`GuildMembers`) and `MESSAGE CONTENT INTENT` (`MessageContent`).
  - OAuth2 Redirect URI configured pointing to `<SYNTH_WEB_URL>/api/auth/callback` (when using the web portal/dashboard).

---

## Installation & Configuration

### 1. Install dependencies

```bash
# Bot core
npm install --production --ignore-scripts

# (Optional) OAuth2 BFF / Dashboard API
cd services/verify-api && npm install --production --ignore-scripts
```

### 2. Environment Variables (`.env`)

Never store tokens or secrets in versioned files. Copy the [`.env.template`](./.env.template) template and restrict permissions:

```bash
cp .env.template .env
chmod 600 .env
```

| Variable | Required | Description |
|---|---|---|
| `DISCORD_TOKEN` | **Yes** | Official Bot token in the Discord Developer Portal. |
| `DISCORD_CLIENT_ID` | For Web/OAuth2 | Client ID of the Discord application. |
| `DISCORD_CLIENT_SECRET` | For Web/OAuth2 | OAuth2 Client Secret of the Discord application. |
| `SYNTH_WEB_URL` | For Web/OAuth2 | Public URL of the web portal (e.g.: `https://your-domain.com`). |
| `SYNTH_API_URL` | For Web/OAuth2 | Public URL of the API (e.g.: `https://your-domain.com/api`). |
| `VERIFY_API_PORT` | Optional | HTTP port of `verify-api` (default: `3052`). |
| `VERIFY_INTERNAL_PORT` | Optional | Loopback port of the `CoreBridge` (default: `3051`). |
| `BOT_INTERNAL_WEBHOOK_URL` | Optional | Internal callback URL for the `CoreBridge` (`http://127.0.0.1:3051/api/verify/complete`). |
| `VERIFY_SECRET_PEPPER` | For Gatekeeper | Random hexadecimal key (32 bytes) for HMAC hashing of IPs. |
| `VERIFY_INTERNAL_SECRET` | For Bridge | Shared HMAC secret between `verify-api` and `CoreBridge`. |
| `PROXYCHECK_API_KEY` | Optional | ProxyCheck.io API key for VPN/Proxy detection. |

### 3. Bot Configuration ([`config/config.json`](./config/config.json))

Controls prefix, status, intents, SQLite database path, `permissions.owner_ids` (instance administrators in the Dashboard and in the bot) and the Discord log channel.

### 4. Run

```bash
# Production mode
npm start

# Development mode (watch)
npm run dev
```

If you are using the web portal with **ARWE** (`apps/arsynth-web/config.arwe`), make sure to also start `services/verify-api` and serve `apps/arsynth-web` through the ARWS/ARWE gateway.

---

## Build & Deploy (ALRIOS `arpm` & Systemd)

Native packaging for the **ALRIOS** ecosystem is defined in [`arsynth.arappmake`](./arsynth.arappmake):

```bash
arpm build arsynth.arappmake --release
```

For continuous execution on Linux servers via `systemd`:

```ini
[Unit]
Description=ARSYNTH - ALRI Discord Orchestration & Gatekeeper Engine
After=network.target

[Service]
Type=simple
User=alrios
WorkingDirectory=/path/to/arsynth
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=5
EnvironmentFile=/path/to/arsynth/.env

[Install]
WantedBy=multi-user.target
```

---

## Part of ALRIOS

ARSYNTH is part of the **[ALRIOS Operating System](https://github.com/alrigroup/alrios)** ecosystem, using **ARWE** for packaging/delivery of the web portal and **arpm** (`arsynth.arappmake`) for service distribution.

---

## License

This project is distributed under the **ARGLP (ALRI Group License Permissive)** license — see the [`LICENSE`](./LICENSE) file for the full terms.

*Commercial and corporate use is permitted. See Section 3 of the [`LICENSE`](./LICENSE) for attribution rules and derivative works.*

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
