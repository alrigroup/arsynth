<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://cdn.alrigroup.com/ALRIDEV-SF-W.png">
    <source media="(prefers-color-scheme: light)" srcset="https://cdn.alrigroup.com/ALRIDEV-SF-B.png">
    <img alt="ALRI Development Logo" src="https://cdn.alrigroup.com/ALRIDEV-SF-W.png" width="280">
  </picture>
</p>

<h1 align="center">ARSYNTH (Synth)</h1>

<p align="center">
  <em>The Sovereign Modular Bot Orchestration, Gatekeeper & Integration Engine for Discord</em>
</p>

---

## Overview

**ARSYNTH** (identidade pública: **Synth**) foi arquitetado pela **ALRI Development** para unificar orquestração de bots, segurança de entrada (portaria anti-alt) e integrações do ecossistema **ALRIOS**. Construído sobre **Node.js (>= 18.x)** e **discord.js v14**, opera sob arquitetura de microkernel desacoplado:
- **Minimal Core**: Gerencia configuração, persistência, logging e loaders dinâmicos (`commands`, `events`, `plugins`).
- **Portaria Anti-Alt & VPN (Double Counter Style)**: Plugin `verification` integrado a portal web em contêiner **ARWE** (`apps/arsynth-web`) e backend OAuth2 (`services/verify-api`).
- **Isolated Plugins**: Lógica de suporte (`ticket`), boas-vindas (`welcome`), relés do GitHub (`github-relay`) e portaria (`verification`) com ciclo de vida estrito (`onLoad`, `onUnload`).
- **Sovereign Persistence**: Utiliza SQLite compilado em WebAssembly (`sql.js`), garantindo portabilidade sem compiladores nativos C++.
- **Web Portal ARWE**: Landing page pública e tela de verificação servidas diretamente da memória física.

---

## Features

- ⚡ **Modular Plugin Engine**: Dynamically load, unload, enable, disable, and reload plugins at runtime without restarting the bot process or dropping gateway sessions.
- 🛡️ **Zero-Trust Security & RBAC**: Strict Discord permission enforcement (`cmd.permissions`), command cooldowns, and audit logging to prevent command injection, flood spamming, and privilege escalation.
- 💾 **Embedded WASM Database (`sql.js`)**: Serverless persistence that executes zero-configuration relational tables with persistent disk synchronizations (`guild_config`, `plugin_data`).
- 📡 **GitHub Webhook Relay**: Listens to raw GitHub webhook embeds, normalizes commit data, automatically provisions dedicated category channels per repository/branch (e.g., `📁・github-alrigroup-repo-main`), formats rich changelog embeds, and purges raw incoming payloads.
- 🎫 **Interactive Ticket System**: Component-based support ticket flow utilizing Discord buttons (`ButtonBuilder`, `ActionRowBuilder`), dynamic guild channel creation with strict permission overwrites, concurrency caps per user, and audit logs.
- 👋 **Automated Welcome & Auto-Role**: Onboarding engine with parameterized templating (`{user}`, `{username}`, `{server}`, `{count}`), dynamic role assignment, and departure monitoring.
- 📝 **Telemetry & Discord Sink**: Batched log queueing (1500ms debounce / 8-message chunking / 1900-char splitting) to prevent Discord API rate limits while maintaining real-time auditability.

---

## Requirements

- **Runtime**: Node.js `18.0.0` or higher (LTS recommended).
- **Package Manager**: `npm` (v9+) or ALRIOS `arpm`.
- **System Memory**: 128 MB RAM minimum; 256 MB recommended.
- **Storage**: Persistent writable filesystem access for `./data/ardcbot.db` and `./logs/`.
- **Discord Developer Application**: Bot Token with Gateway Intents enabled:
  - `SERVER MEMBERS INTENT` (`GuildMembers`)
  - `MESSAGE CONTENT INTENT` (`MessageContent`)

---

## Installation & Configuration

### 1. Clone and Install Dependencies

```bash
cd ardcbot
npm install --production --ignore-scripts
```

### 2. Environment Variables (`.env`)

ARDCBOT adheres to strict secret management protocols. Bot tokens and credentials must **never** be hardcoded into configuration files or version control. Copy `.env.template` to `.env` and grant read permissions exclusively to the service user:

```bash
cp .env.template .env
chmod 600 .env
```

| Variable | Type | Required | Description |
|---|---|---|---|
| `DISCORD_TOKEN` | `string` | **Yes** | The official Discord Bot Token generated in the Discord Developer Portal under the Bot tab. Must possess required Gateway Intents. |

### 3. Application Configuration (`config/config.json`)

The central configuration file controls gateway intents, default database locations, prefix behavior, logging channels, and administrative permissions.

```json
{
  "bot": {
    "token": "",
    "prefix": ".",
    "status": "online",
    "status_text": "ALRIOS | .help",
    "intents": ["Guilds", "GuildMessages", "GuildMembers", "MessageContent"]
  },
  "database": {
    "type": "sqlite",
    "path": "./data/ardcbot.db"
  },
  "permissions": {
    "owner_ids": [],
    "admin_role": null
  },
  "plugins": {
    "dir": "./plugins",
    "auto_load": true
  },
  "logging": {
    "discord_channel_id": "1544573268831244308",
    "discord_min_level": "info",
    "batch_ms": 1500
  }
}
```

#### Field Specifications:

- `bot.token` (*string*, optional): Fallback token path if `DISCORD_TOKEN` is not set in `.env` (Strongly discouraged in production environments).
- `bot.prefix` (*string*): Command trigger symbol (default: `.`).
- `bot.status` (*string*): Initial presence status (`online`, `idle`, `dnd`, `invisible`).
- `bot.status_text` (*string*): Activity message displayed under the bot's username.
- `bot.intents` (*array<string>*): Discord Gateway Intents to subscribe to. Valid keys: `Guilds`, `GuildMessages`, `GuildMembers`, `MessageContent`, `GuildBans`, `GuildInvites`, `DirectMessages`.
- `database.type` (*string*): Persistence driver (`sqlite`).
- `database.path` (*string*): Relative or absolute path to the SQLite binary database file.
- `permissions.owner_ids` (*array<string>*): Discord User IDs granted supreme administrative override privileges.
- `permissions.admin_role` (*string | null*): Default Discord Role ID allowed to manage bot settings.
- `plugins.dir` (*string*): Directory path containing plugin subfolders.
- `plugins.auto_load` (*boolean*): If `true`, loads enabled plugins during core initialization.
- `logging.discord_channel_id` (*string | null*): Channel ID where bot audit logs are forwarded. Set to `null` to disable.
- `logging.discord_min_level` (*string*): Minimum severity level pushed to Discord (`debug`, `info`, `warn`, `error`).
- `logging.batch_ms` (*number*): Debounce timer in milliseconds for batched Discord log dispatching.

### 4. Plugin Activation Matrix (`config/plugins.json`)

Controls which plugins are initialized during startup:

```json
{
  "enabled": [
    "ticket",
    "welcome",
    "github-relay"
  ],
  "disabled": []
}
```

---

## Commands Reference

| Command | Provider | Description | Usage Syntax | Required Permissions | Cooldown |
|---|---|---|---|---|---|
| `help` | **Core** | Lists all loaded commands or displays detailed manual for a specific command. | `.help [command]` | None | None |
| `ping` | **Core** | Tests round-trip message latency and Discord WebSocket heartbeat ping. | `.ping` | None | None |
| `ticket` | **Plugin: ticket** | Spawns a private support channel for the invoking member with custom reason. | `.ticket [motivo]` | None | None |
| `close` | **Plugin: ticket** | Closes and archives the current ticket channel after a 5-second grace countdown. | `.close [motivo]` | `MANAGE_CHANNELS` | None |
| `ticketsetup` | **Plugin: ticket** | Deploys an interactive embed with an "Open Ticket" button to a designated channel. | `.ticketsetup #canal` | `MANAGE_GUILD` | None |
| `welcome` | **Plugin: welcome** | Generates a preview embed testing current welcome message formatting. | `.welcome` | `MANAGE_GUILD` | None |
| `setwelcome` | **Plugin: welcome** | Designates the target channel for new member welcome dispatches. | `.setwelcome #canal` | `MANAGE_GUILD` | None |
| `setrole` | **Plugin: welcome** | Configures the role ID automatically assigned to newly joined guild members. | `.setrole @cargo` | `MANAGE_GUILD` | None |
| `ghset` | **Plugin: github-relay** | Configures webhook ingest channel, target category, or repository organization. | `.ghset <channel\|category\|org> <valor>` | `MANAGE_GUILD` | None |

---

## Plugin System

ARDCBOT incorporates an extensible, isolated plugin framework that enables third-party developers and internal squads to construct functionality without modifying the core runtime.

### How to Create a Plugin

1. Create a directory inside `./plugins/` (e.g., `./plugins/moderation`).
2. Define a `plugin.json` manifest file:
   ```json
   {
     "name": "moderation",
     "version": "1.0.0",
     "description": "Auto-moderation and anti-spam filters",
     "author": "ALRI Development",
     "runtime": "js",
     "entry": "index.js",
     "permissions": ["KICK_MEMBERS", "BAN_MEMBERS", "MANAGE_MESSAGES"],
     "commands": ["kick", "ban", "purge"],
     "config": {
       "max_mentions": 5
     }
   }
   ```
3. Implement the entry point (`index.js`):
   ```javascript
   let api;

   module.exports = {
     async onLoad(pluginApi) {
       api = pluginApi;
       api.log('info', 'Moderation plugin online');

       api.registerCommand('kick', async (message, args, bot) => {
         const target = message.mentions.members.first();
         if (!target) return message.reply('Specify a member to kick.');
         await target.kick(args.slice(1).join(' '));
         message.reply(`Kicked ${target.user.tag}`);
       }, {
         description: 'Kicks a member from the guild',
         usage: '.kick @user [reason]',
         permissions: ['KICK_MEMBERS'],
         cooldown: 5
       });

       api.registerEvent('messageCreate', async (message) => {
         if (message.mentions.users.size > 5) {
           await message.delete();
           api.log('warn', `Deleted mass mention message from ${message.author.tag}`);
         }
       });
     },

     async onUnload() {
       api.log('info', 'Moderation plugin unloaded clean');
     }
   };
   ```
4. Register the plugin name in `config/plugins.json` under `"enabled"`.

### PluginAPI Specification

When a plugin loads, its `onLoad(pluginApi)` function receives an instance of `PluginAPI`:

- `api.registerCommand(name, handler, options)`: Registers a guild command. Options include `description`, `usage`, `permissions`, `cooldown`.
- `api.registerEvent(name, handler, options)`: Binds a Discord.js event handler managed by the plugin lifecycle. Automatically unregistered on plugin unload.
- `api.unregisterEvents()`: Unbinds all active event listeners associated with this plugin instance.
- `api.getPluginData(key)`: Retrieves globally-scoped persistent data for this plugin from SQLite.
- `api.setPluginData(key, value)`: Stores globally-scoped persistent data for this plugin in SQLite.
- `api.getGuildData(guildId, key)`: Retrieves guild-scoped persistent data for this plugin.
- `api.setGuildData(guildId, key, value)`: Stores guild-scoped persistent data for this plugin.
- `api.log(level, message, extra)`: Logs formatted messages tagged with the plugin's name.

### Included Default Plugins

#### 1. Ticket System (`plugins/ticket`)
- Provides on-demand private support ticket channels.
- Employs Discord interactive UI buttons (`ticket_create`, `ticket_close`).
- Configures strict channel permission overwrites: hides channel from `@everyone`, grants view/send permissions exclusively to the ticket author and designated staff role.
- Enforces user concurrency limits (default: max 5 active tickets per member) to prevent denial-of-service channel flooding.
- Handles automated deletion timers (5s grace period) and archival logging.

#### 2. Welcome System (`plugins/welcome`)
- Intercepts `guildMemberAdd` and `guildMemberRemove` gateway events.
- Performs automatic role attribution (`auto_role`) upon guild entry.
- Formats dynamic welcome embeds with member avatar thumbnails and placeholder variables.
- Offers administrative commands to preview and configure welcome channels and roles.

#### 3. GitHub Relay (`plugins/github-relay`)
- Intercepts raw GitHub Webhook messages arriving in a designated webhook intake channel.
- Parses embed titles containing pattern `[repo:branch]` and commit summaries.
- Dynamically locates or creates dedicated repo channels following the standard naming convention: `📁・github-<org>-<repo>-<branch>`.
- Generates clean, GitHub-branded markdown changelog embeds displaying author, commit hash, commit message, and repository hyperlink.
- Purges raw incoming webhook messages to maintain channel hygiene.

---

## Events Reference

| Event Name | Source | Handler | Functional Description |
|---|---|---|---|
| `clientReady` | Discord Gateway | `src/events/ready.js` | Emitted once upon successful authentication. Sets bot presence and logs identity. |
| `messageCreate` | Discord Gateway | `src/events/messageCreate.js` | Central command router. Validates prefix, checks permissions, enforces cooldowns, executes handler. |
| `interactionCreate` | Discord Gateway | `plugins/ticket/index.js` | Listens for button clicks (`ticket_create`, `ticket_close`) to manage support tickets. |
| `guildMemberAdd` | Discord Gateway | `plugins/welcome/index.js` | Triggers auto-role granting and emits rich welcome embeds to designated channels. |
| `guildMemberRemove` | Discord Gateway | `plugins/welcome/index.js` | Emits goodbye notification embeds when a member departs the guild. |
| `messageCreate` | Discord Gateway | `plugins/github-relay/index.js` | Captures incoming webhook messages, parses commit data, and forwards to branch channels. |

---

## Architecture

```
                                +---------------------------+
                                |      Node.js Runtime      |
                                |       (src/index.js)      |
                                +-------------+-------------+
                                              │
                                +-------------v-------------+
                                |      Core Bot Engine      |
                                |     (src/core/bot.js)     |
                                +------+------+------+------+
                                       │      │      │
          +----------------------------+      │      +----------------------------+
          │                                   │                                   │
+---------v---------+               +---------v---------+               +---------v---------+
|    Config Core    |               |   Database Engine |               |    Logger Core    |
| (config/config.js)|               | (core/database.js)|               | (core/logger.js)  |
| - config.json     |               | - sql.js (WASM)   |               | - stdout (ANSI)   |
| - plugins.json    |               | - ardcbot.db      |               | - logs/YYYY-MM-DD |
+-------------------+               +-------------------+               | - Discord Sink    |
                                                                        +-------------------+
          │                                   │                                   │
+---------v---------+               +---------v---------+               +---------v---------+
|  Command Loader   |               |   Event Loader    |               |   Plugin Loader   |
| (commands/loader) |               |  (events/loader)  |               |  (plugins/loader) |
| - .ping           |               | - clientReady     |               | - PluginAPI       |
| - .help           |               | - messageCreate   |               | - Ticket          |
+-------------------+               +-------------------+               | - Welcome         |
                                                                        | - GitHub Relay    |
                                                                        +-------------------+
```

---

## Build & Deploy (ALRIOS arpm)

ARDCBOT is packaged as an official native service application (`.arapp`) under the sovereign **ALRIOS** packaging standard.

### Package Manifest (`ardcbot.arappmake`)

The packaging manifest defines compilation rules, runtime dependencies, target binaries, and cross-platform entry points:

```json
ALRIGROUP@APPMAKE
{
  "name": "ardcbot",
  "bin": "ardcbot.arapp",
  "version": "0.2.02",
  "runtime": "node",
  "entry": "src/index.js",
  "platforms": {
    "windows": { "entry": "src/index.js" },
    "linux": { "entry": "src/index.js" },
    "linux-x64": { "entry": "src/index.js" },
    "linux-arm64": { "entry": "src/index.js" }
  },
  "build": {
    "staging": "$ARCORE/.staging/$APP_NAME",
    "steps": [
      {
        "name": "npm",
        "cmd": "npm install --production --ignore-scripts"
      }
    ]
  }
}
```

### Packaging with ALRIOS ARCORE

To build and package ARDCBOT into a redistributable `ardcbot.arapp` bundle:

```bash
# Using ALRIOS build pipeline
arpm build ardcbot.arappmake --release
```

### Process Daemon Management (Systemd)

For standalone Linux server deployments, run ARDCBOT under systemd supervision:

```ini
[Unit]
Description=ARDCBOT - ALRI Discord Automation Engine
After=network.target

[Service]
Type=simple
User=alrios
WorkingDirectory=./
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=5
EnvironmentFile=./.env

[Install]
WantedBy=multi-user.target
```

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
