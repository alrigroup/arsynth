# AGENTS.md — Autonomous AI Agent Operating Protocol & Technical Invariants

> **Target Audience**: Autonomous AI Agents (Antigravity, Claude Code, Cursor, Copilot) & Bot Service Engineers.  
> **Repository**: `arsynth` (ARSYNTH / Synth — Sovereign Discord Bot Orchestration & Verification Runtime)  
> **Visibility**: Proprietary / Private (Internal ALRI Holding Architecture)  
> **Asset Owner**: ALRI Group | **Engineering**: ALRI Development  
> **License**: ARGLR (ALRI Group License Reserved — Version 2)  
> **Primary Technical Reference**: Consult [`DOCS.md`](DOCS.md) for full module specifications, schemas, and plugin API contracts.

---

## 1. Project Mission & Identity

**ARSYNTH** (identidade pública: **Synth**) is the sovereign Discord bot orchestration, community moderation, anti-alt gatekeeping, and webhook integration platform for ALRIOS and ALRI GROUP. Built with Node.js and discord.js v14, it utilizes a decoupled microkernel architecture where all operational logic executes as hot-reloadable plugins, paired with an **ARWE Web Engine** portal (`apps/arsynth-web`) and an OAuth2 Anti-Alt verification backend (`services/verify-api`).

### Core Architectural Specifications
- **Persistence Layer**: Embedded zero-native SQLite compiled to WebAssembly (`sql.js`). Eliminates native C++ compilation failures across target operating systems.
- **Sandboxed Plugin Architecture**: Decoupled plugins (`ticket`, `welcome`, `github-relay`, `verification`) implementing the formal `PluginAPI` contract with lifecycle hooks (`onLoad`, `onUnload`).
- **Telemetry Debouncing**: Terminal log output coupled with an asynchronous rate-limited Discord sink batching up to 8 messages per payload with a 1500ms debounce and circuit breaker.
- **Dynamic Loaders**: Decoupled loaders for slash commands (`src/commands/loader.js`), gateway events (`src/events/loader.js`), and plugins (`src/plugins/loader.js`).
- **Sovereign Web Portal (ARWE)**: Official landing page and member verification interface hosted via ARWE memory containers (`arsynth.alrigroup.com`).

---

## 2. Directory Structure & Key Subsystems

```
arsynth/
├── package.json             # Runtime dependencies (discord.js, sql.js, dotenv)
├── arsynth.arappmake        # ALRIOS native packaging manifest
├── DOCS.md                  # Complete technical reference manual
├── README.md                # Full operational guide
├── AGENTS.md                # This autonomous agent operating protocol
├── config/
│   ├── config.json          # Master configuration (bot, permissions, database, logging)
│   └── plugins.json         # Plugin toggle manifest
├── apps/
│   └── arsynth-web/         # Official ARWE Web Portal (Landing + /verify interface)
│       ├── config.arwe      # ARWE container configuration (RAM resident)
│       └── web/             # Static web assets and client-side hardware fingerprinting
├── services/
│   └── verify-api/          # Decoupled OAuth2 & VPN detection backend service
│       ├── package.json
│       └── src/server.js    # Discord OAuth2 callback, ProxyCheck.io & HMAC IP hashing
├── src/
│   ├── index.js             # Process entrypoint & SIGINT/SIGTERM lifecycle handlers
│   ├── core/
│   │   ├── bot.js           # Central microkernel coordinator (start, stop, loaders)
│   │   ├── database.js      # Relational storage abstraction via sql.js (WASM SQLite)
│   │   └── logger.js        # ANSI console logging & debounced Discord sink
│   ├── commands/            # Slash command definitions
│   ├── events/              # Discord gateway event handlers
│   └── plugins/             # Isolated plugin packages
│       ├── loader.js        # Plugin lifecycle manager & PluginAPI bridge
│       ├── ticket/          # Interactive private support channel system
│       ├── welcome/         # Member onboarding, auto-role & variable interpolation
│       ├── github-relay/    # Automated webhook parser & channel provisioner
│       └── verification/    # Gatekeeper anti-alt & VPN verification plugin
```

---

## 3. Essential Commands & Toolchain Invariants

### 3.1 Production Setup & Start
```bash
npm install --production --ignore-scripts
node src/index.js
```

### 3.2 Development Mode (Watch Mode)
```bash
npm run dev                  # Starts Node with --watch for instant hot reload
```

---

## 4. Architectural Rules & The "NEVER" List

Autonomous AI Agents operating within this codebase must strictly observe these inviolable rules:

### 4.1 Strict Prohibitions
- ❌ **NEVER commit real Discord bot tokens or `.env` files**: Tokens must always be loaded via `process.env.DISCORD_TOKEN`.
- ❌ **NEVER add native C++ npm dependencies (e.g., `better-sqlite3`, `canvas`)**: Always use pure JavaScript or WebAssembly (`sql.js`) to maintain cross-platform portability across Windows and Linux without build tools.
- ❌ **NEVER bypass the Discord log debounce queue**: Unthrottled webhook calls will trigger Discord API rate limits (`HTTP 429`) and cause socket termination.
- ❌ **NEVER register event listeners without cleanup in `onUnload()`**: All Discord client listeners, intervals, and timeouts registered by a plugin must be cleared in its `onUnload()` hook to prevent memory leaks during hot reload.
- ❌ **NEVER perform raw SQL string concatenation**: Always execute database operations via prepared statements (`db.prepare()` with parameter arrays).

---

## 5. Code Style & Engineering Standards

### 5.1 Correct vs. Incorrect Implementations

#### Sandboxed Plugin Lifecycle Hook
```javascript
/* CORRECT (ARDCBOT Standard): Explicit cleanup in onUnload */
module.exports = {
    name: 'custom-notifier',
    onLoad(api) {
        this.interval = setInterval(() => api.log('Heartbeat'), 60000);
    },
    onUnload(api) {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
        }
    }
};
```

### 5.2 Mandatory Copyright Header
Every new JavaScript file created must begin with:
```javascript
/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */
```

---

## 6. Pre-Commit & Pull Request Verification Checklist

Before submitting changes, the agent must verify:
1. `npm install --production --ignore-scripts` succeeds cleanly.
2. The bot boots up and connects to the gateway without unhandled promise rejections.
3. Every new plugin implements both `onLoad(api)` and `onUnload(api)` cleanly.
4. No `.env` files or SQLite database dumps (`*.sqlite`, `*.db`) are staged in Git.
5. Git commits adhere to Conventional Commits with the mandatory trailer:
   `Signed-off-by: ALRI Development <dev@alrigroup.com>`.
