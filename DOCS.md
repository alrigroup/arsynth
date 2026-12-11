# ARSYNTH (Synth) — Technical Reference Manual

**Product Version:** `0.3.00`  
**License:** `ARGLR` (ALRI Group License Reserved)  
**Author:** ALRI Development (`alrigroup.com`)  
**Target Platform:** ALRIOS Linux / Node.js 18+  

---

## Table of Contents

- [1. Overview](#1-overview)
- [2. Architecture](#2-architecture)
  - [2.1 High-Level Architecture Diagram](#21-high-level-architecture-diagram)
  - [2.2 Data Flow & Ingestion Lifecycle](#22-data-flow--ingestion-lifecycle)
- [3. Module Reference](#3-module-reference)
  - [3.1 Bot Core (src/core/bot.js)](#31-bot-core-srccorebotjs)
  - [3.2 Database (src/core/database.js)](#32-database-srccoredatabasejs)
  - [3.3 Logger (src/core/logger.js)](#33-logger-srccoreloggerjs)
  - [3.4 Command Loader (src/commands/loader.js)](#34-command-loader-srccommandsloaderjs)
  - [3.5 Event Loader (src/events/loader.js)](#35-event-loader-srceventsloaderjs)
  - [3.6 Plugin Loader (src/plugins/loader.js)](#36-plugin-loader-srcpluginsloaderjs)
- [4. Plugin API Reference](#4-plugin-api-reference)
  - [4.1 PluginAPI Specification](#41-pluginapi-specification)
  - [4.2 Lifecycle Contracts (onLoad, onUnload)](#42-lifecycle-contracts-onload-onunload)
- [5. Commands Reference](#5-commands-reference)
  - [5.1 Command Object Specification](#51-command-object-specification)
  - [5.2 Execution Flow & Middleware Pipeline](#52-execution-flow--middleware-pipeline)
  - [5.3 Built-in Command Implementations](#53-built-in-command-implementations)
- [6. Events Reference](#6-events-reference)
  - [6.1 Event Definition Standard](#61-event-definition-standard)
  - [6.2 Handled Gateway Events](#62-handled-gateway-events)
- [7. Configuration Reference](#7-configuration-reference)
  - [7.1 config.json Formal Schema](#71-configjson-formal-schema)
  - [7.2 plugins.json Formal Schema](#72-pluginsjson-formal-schema)
  - [7.3 Environment Variables (.env)](#73-environment-variables-env)
- [8. Built-in Plugins](#8-built-in-plugins)
  - [8.1 Ticket System (plugins/ticket)](#81-ticket-system-pluginsticket)
  - [8.2 Welcome (plugins/welcome)](#82-welcome-pluginswelcome)
  - [8.3 GitHub Relay (plugins/github-relay)](#83-github-relay-pluginsgithub-relay)
  - [8.4 Gatekeeper Anti-Alt & VPN (plugins/verification)](#84-gatekeeper-anti-alt--vpn-pluginsverification)
- [9. ARWE Web Portal & Verification API](#9-arwe-web-portal--verification-api)
- [10. Security & CyberSec Threat Model](#10-security--cybersec-threat-model)

---

## 1. Overview

**ARSYNTH** (public identity: **Synth**) is the authoritative, microkernel-architected Discord bot orchestration and security gatekeeper engine built specifically for corporate operations within the **ALRI Group** infrastructure and the **ALRIOS** runtime environment. It abstracts complex Discord Gateway event streams into modular, testable, and hot-swappable plugins while enforcing zero-trust access controls, structured persistence, and resilient error recovery.

Key design paradigms:
1. **Separation of Concerns**: The core engine manages process lifecycle, database connectivity, and telemetry sinks. All domain behaviors (moderation, ticketing, integrations) exist solely as loadable modules.
2. **Deterministic State Management**: Persistent configuration and domain entities are backed by SQLite compiled to WebAssembly (`sql.js`), ensuring zero native binary compile requirements on deployment targets while preserving relational data integrity.
3. **Graceful Degradation & Fault Isolation**: Unhandled rejections and plugin runtime failures are captured at the boundary without crashing the central gateway heartbeat.

---

## 2. Architecture

### 2.1 High-Level Architecture Diagram

```
+-----------------------------------------------------------------------------------+
|                                 Node.js Process                                   |
|                              (src/index.js Entry)                                 |
+------------------------------------------+----------------------------------------+
                                           |
                                           v
+-----------------------------------------------------------------------------------+
|                                 Bot Core Engine                                   |
|                                (src/core/bot.js)                                  |
|                                                                                   |
|  - Manages Client Session           - Controls Lifecycle Start/Stop               |
|  - Holds Command Collection         - Coordinates Database & Loggers              |
+--------+--------------------+--------------------+--------------------+-----------+
         |                    |                    |                    |
         v                    v                    v                    v
+------------------+ +------------------+ +------------------+ +--------------------+
|  Config Manager  | | Database Engine  | | Structured Logger| |   Discord Client   |
|  core/config.js  | | core/database.js | |  core/logger.js  | |    (discord.js)    |
|                  | |                  | |                  | |                    |
| - config.json    | | - sql.js (WASM)  | | - stdout (ANSI)  | | - Gateway WS Conn  |
| - plugins.json   | | - Schema Migrate | | - logs/*.log     | | - REST API Manager |
| - Dotenv Parser  | | - Synchronous FS | | - Discord Sink   | | - Cache Collections|
+--------+---------+ +--------+---------+ +--------+---------+ +---------+----------+
         |                    |                    |                     |
         +--------------------+--------------------+---------------------+
                              |
                              v
+-----------------------------------------------------------------------------------+
|                               Subsystem Loaders                                   |
|                                                                                   |
|    +------------------------+  +------------------------+  +------------------+   |
|    |     Command Loader     |  |      Event Loader      |  |  Plugin Loader   |   |
|    | (src/commands/loader)  |  |  (src/events/loader)   |  | (plugins/loader) |   |
|    +-----------+------------+  +-----------+------------+  +--------+---------+   |
+----------------|---------------------------|------------------------|-------------+
                 |                           |                        |
                 v                           v                        v
         +---------------+           +---------------+        +---------------+
         | Core Commands |           | Core Events   |        |   PluginAPI   |
         | - .ping       |           | - ready       |        |   Instance    |
         | - .help       |           | - msgCreate   |        +-------+-------+
         +---------------+           +---------------+                |
                                                                      v
                                                       +------------------------------+
                                                       | Installed Plugins            |
                                                       | - plugins/ticket             |
                                                       | - plugins/welcome            |
                                                       | - plugins/github-relay       |
                                                       +------------------------------+
```

### 2.2 Data Flow & Ingestion Lifecycle

1. **Bootstrap (`src/index.js`)**: Loads environment variables from `.env`, initializes process-level listeners (`SIGINT`, `SIGTERM`, `unhandledRejection`), and instantiates `Bot`.
2. **Core Boot (`Bot.start`)**:
   - `Config.load()` validates and reads JSON configurations.
   - `DB.init()` initializes WASM SQLite engine, loads or creates database binary `./data/ardcbot.db`, and runs schema migrations.
   - Gateway intents are resolved against `INTENT_MAP`.
   - `Client` is constructed with filtered intents.
   - `CommandLoader`, `EventLoader`, and `PluginLoader` discover and mount modules.
   - `Client.login(token)` establishes the WebSocket gateway session.
   - Optional Discord logging channel sink is initialized and hooked to the logger stream.
3. **Dispatch Phase**:
   - Inbound gateway events arrive via Discord WebSocket.
   - `messageCreate` intercepts messages matching `bot.prefix`, validates permissions and cooldown timers, and invokes command execution handlers.
   - Plugins intercept their respective subscribed events (`guildMemberAdd`, `interactionCreate`, etc.) through isolated wrappers.

---

## 3. Module Reference

### 3.1 Bot Core (`src/core/bot.js`)

The `Bot` class coordinates all core services, acts as the central dependency injection registry, and manages application lifecycle.

#### Properties
- `log` (`Logger`): Root logger instance tagged with prefix `CORE`.
- `config` (`Config`): Configuration repository.
- `db` (`DB | null`): Persistence engine instance.
- `client` (`Client | null`): Underlying Discord.js client.
- `commands` (`Collection<string, Object>`): Map of loaded commands indexed by command name.
- `cooldowns` (`Collection<string, number>`): Map tracking timestamp of recent command invocations (`${userId}:${commandName}`).
- `commandLoader` (`CommandLoader`): Core command manager.
- `eventLoader` (`EventLoader`): Gateway event manager.
- `pluginLoader` (`PluginLoader`): Modular plugin supervisor.
- `_running` (`boolean`): Internal state flag indicating operational readiness.

#### Methods

##### `constructor()`
- **Parameters:** None.
- **Return:** `Bot` instance.
- **Description:** Instantiates logger and config sub-instances, initializes collections.

##### `async start(): Promise<void>`
- **Parameters:** None.
- **Return:** `Promise<void>`
- **Description:** Orchestrates the sequential startup procedure:
  1. Calls `this.config.load()`.
  2. Creates and initializes `this.db`.
  3. Maps intent strings from `bot.intents` to Discord `GatewayIntentBits`.
  4. Creates `discord.js.Client`.
  5. Instantiates and invokes `CommandLoader.loadAll()`, `EventLoader.loadAll()`, and `PluginLoader.loadAll()`.
  6. Reads Discord token from configuration or `process.env.DISCORD_TOKEN`. Exits process with code 1 if absent.
  7. Invokes `this.client.login(token)`.
  8. Configures Discord log sink if `logging.discord_channel_id` is defined.

##### `async stop(): Promise<void>`
- **Parameters:** None.
- **Return:** `Promise<void>`
- **Description:** Executes graceful termination:
  1. Sets `this._running = false`.
  2. Invokes `this.pluginLoader.unloadAll()`.
  3. Destroys Discord client session via `this.client.destroy()`.
  4. Flushes and closes database via `this.db.close()`.

##### `isRunning(): boolean`
- **Parameters:** None.
- **Return:** `boolean` — Current execution state.

---

### 3.2 Database (`src/core/database.js`)

Provides synchronous relational persistence backed by `sql.js` (SQLite compiled to WebAssembly) with automatic binary serialization to disk.

#### Schema Definitions

```sql
CREATE TABLE IF NOT EXISTS guild_config (
  guild_id TEXT PRIMARY KEY,
  config TEXT NOT NULL DEFAULT '{}',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS plugin_data (
  plugin TEXT NOT NULL,
  guild_id TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT,
  PRIMARY KEY (plugin, guild_id, key)
);
```

#### Methods

##### `constructor(config: Config, logger: Logger)`
- **Parameters:**
  - `config` (`Config`): Configuration instance.
  - `logger` (`Logger`): Parent logger instance.
- **Description:** Initializes child logger tagged with `database`.

##### `async init(): Promise<DB>`
- **Parameters:** None.
- **Return:** `Promise<DB>`
- **Description:** Resolves database path (default: `./data/ardcbot.db`), ensures directory existence, instantiates WASM SQLite engine, loads existing disk buffer if available, enables foreign keys (`PRAGMA foreign_keys = ON`), and runs `_migrate()`.

##### `_migrate(): void`
- **Parameters:** None.
- **Return:** `void`
- **Description:** Creates `guild_config` and `plugin_data` tables if absent, triggers immediate disk sync.

##### `_save(): void`
- **Parameters:** None.
- **Return:** `void`
- **Description:** Serializes database memory state using `this.db.export()` and writes buffer synchronously to disk path.

##### `_query(sql: string, params?: Array<any>): Array<Object>`
- **Parameters:**
  - `sql` (`string`): Prepared SQL statement with parameter placeholders (`?`).
  - `params` (`Array<any>`, optional): Bind parameters.
- **Return:** `Array<Object>` — Result rows formatted as key-value objects.

##### `_run(sql: string, params?: Array<any>): void`
- **Parameters:**
  - `sql` (`string`): SQL statement to execute.
  - `params` (`Array<any>`, optional): Bind parameters.
- **Return:** `void`
- **Description:** Executes SQL statement and triggers `_save()`.

##### `getGuildConfig(guildId: string): Object`
- **Parameters:**
  - `guildId` (`string`): Target guild snowflake ID.
- **Return:** `Object` — Parsed JSON configuration object or empty object `{}`.

##### `setGuildConfig(guildId: string, config: Object): void`
- **Parameters:**
  - `guildId` (`string`): Target guild snowflake ID.
  - `config` (`Object`): Configuration payload.
- **Return:** `void`
- **Description:** Serializes config to JSON and executes upsert into `guild_config`.

##### `getPluginData(plugin: string, guildId: string, key: string): any`
- **Parameters:**
  - `plugin` (`string`): Namespace of plugin.
  - `guildId` (`string`): Guild snowflake or `'global'`.
  - `key` (`string`): Storage key identifier.
- **Return:** `any` — Parsed JSON value or `null` if not found.

##### `setPluginData(plugin: string, guildId: string, key: string, value: any): void`
- **Parameters:**
  - `plugin` (`string`): Namespace of plugin.
  - `guildId` (`string`): Guild snowflake or `'global'`.
  - `key` (`string`): Storage key identifier.
  - `value` (`any`): Data payload to persist.
- **Return:** `void`
- **Description:** Executes upsert into `plugin_data` table.

##### `deletePluginData(plugin: string, guildId: string, key: string): void`
- **Parameters:**
  - `plugin` (`string`): Namespace of plugin.
  - `guildId` (`string`): Guild snowflake or `'global'`.
  - `key` (`string`): Storage key identifier.
- **Return:** `void`

##### `raw(): Object`
- **Return:** Underlying `sql.js` Database instance.

##### `close(): void`
- **Return:** `void`
- **Description:** Persists final state and frees database memory resources.

---

### 3.3 Logger (`src/core/logger.js`)

Centralized structured telemetry module providing colored stdout logging, daily log file rotation, and batched Discord audit channel mirroring.

#### Log Levels
- `debug`: Level `0`, ANSI gray (`\x1b[90m`).
- `info`: Level `1`, ANSI cyan (`\x1b[36m`).
- `warn`: Level `2`, ANSI yellow (`\x1b[33m`).
- `error`: Level `3`, ANSI red (`\x1b[31m`).

#### Methods

##### `constructor(opts?: Object)`
- **Parameters:**
  - `opts.level` (`string`): Log threshold (`debug`, `info`, `warn`, `error`). Defaults to `info`.
  - `opts.prefix` (`string`): Scope identifier (default: `ARDCBOT`).
  - `opts.logDir` (`string`): Directory for disk logs (default: `./logs`).

##### `setDiscordSink(client: Client, channelId: string, minLevel?: string, batchMs?: number): void`
- **Parameters:**
  - `client` (`Client`): Active Discord client instance.
  - `channelId` (`string`): Destination channel ID.
  - `minLevel` (`string`): Minimum log level to mirror (default: `'info'`).
  - `batchMs` (`number`): Flush debounce delay (default: `1500`).

##### `debug(msg: string, extra?: any): void`
##### `info(msg: string, extra?: any): void`
##### `warn(msg: string, extra?: any): void`
##### `error(msg: string, extra?: any): void`
- **Parameters:**
  - `msg` (`string`): Log message text.
  - `extra` (`any`, optional): Arbitrary metadata object serialized to JSON.

##### `child(prefix: string): Logger`
- **Parameters:**
  - `prefix` (`string`): Sub-namespace.
- **Return:** New `Logger` instance configured with `${this.prefix}:${prefix}`.

##### `_dcPush(lvl: string, line: string): void`
- **Parameters:**
  - `lvl` (`string`): Log level.
  - `line` (`string`): Formatted log line.
- **Description:** Appends log entry formatted with ANSI markdown codeblock to internal queue (`_dcQueue`). If queue reaches 8 items, flushes immediately; otherwise arms a timer for `_dcBatchMs`.

##### `async _dcFlush(): Promise<void>`
- **Description:** Dequeues accumulated logs, splits batches exceeding 1900 characters into safe Discord message chunks, and dispatches them to the configured Discord channel. Handles network failures and automatically halts queueing after 3 consecutive errors to avoid memory leaks.

---

### 3.4 Command Loader (`src/commands/loader.js`)

Discovers, mounts, and registers command definitions into the central `bot.commands` collection.

#### Methods

##### `constructor(bot: Bot)`
- **Parameters:** `bot` (`Bot`) — Core bot instance.

##### `async loadAll(): Promise<void>`
- **Parameters:** None.
- **Return:** `Promise<void>`
- **Description:** Reads directory `src/commands/`, skips `loader.js`, loads every `.js` file, validates `name` and `execute` presence, and mounts the command into `bot.commands`.

##### `async loadFromDir(dir: string): Promise<number>`
- **Parameters:** `dir` (`string`) — Target filesystem directory.
- **Return:** `Promise<number>` — Count of loaded commands.

##### `unload(name: string): boolean`
- **Parameters:** `name` (`string`) — Command identifier.
- **Return:** `boolean` — `true` if command was found and deleted, `false` otherwise.

##### `has(name: string): boolean`
- **Parameters:** `name` (`string`) — Command identifier.
- **Return:** `boolean` — Check existence in `bot.commands`.

---

### 3.5 Event Loader (`src/events/loader.js`)

Registers global Gateway event handlers, wrapping execution with error containment boundaries.

#### Methods

##### `constructor(bot: Bot)`
- **Parameters:** `bot` (`Bot`) — Core bot instance.

##### `async loadAll(): Promise<void>`
- **Parameters:** None.
- **Return:** `Promise<void>`
- **Description:** Inspects `src/events/`, excludes `loader.js`, and registers each exported event module.

##### `_register(event: Object): void`
- **Parameters:**
  - `event.name` (`string`): Target Discord gateway event name.
  - `event.once` (`boolean`, optional): If `true`, binds via `client.once()`.
  - `event.execute` (`Function`): Handler function.
- **Description:** Wraps `event.execute` in a `try...catch` block that logs errors to `bot.log.error` instead of crashing the process, binds to `bot.client`, and records the handler into `_loaded` map.

##### `unload(eventName: string): boolean`
- **Parameters:** `eventName` (`string`) — Event identifier.
- **Return:** `boolean` — Unbinds listener and deletes from tracking map.

##### `unloadAll(): void`
- **Parameters:** None.
- **Return:** `void` — Unbinds all registered event handlers.

---

### 3.6 Plugin Loader (`src/plugins/loader.js`)

Scans plugin directories, enforces activation state via `config/plugins.json`, instantiates scoped `PluginAPI` wrappers, and handles dynamic reloading.

#### Methods

##### `constructor(bot: Bot)`
- **Parameters:** `bot` (`Bot`) — Core bot instance.

##### `async loadAll(): Promise<void>`
- **Parameters:** None.
- **Return:** `Promise<void>`
- **Description:** Iterates directories inside `plugins/`, reads `plugin.json` manifest, checks `bot.config.isPluginEnabled(name)`, and invokes `load()`.

##### `async load(name: string, pluginDir: string, manifest: Object): Promise<boolean>`
- **Parameters:**
  - `name` (`string`): Plugin name.
  - `pluginDir` (`string`): Absolute path to plugin folder.
  - `manifest` (`Object`): Parsed `plugin.json`.
- **Return:** `Promise<boolean>` — `true` on success, `false` on failure.
- **Description:** Instantiates `PluginAPI(bot, name)`, requires plugin entry file, invokes optional `pluginModule.onLoad(api)`, and caches instance in `this.plugins`.

##### `async unload(name: string): Promise<boolean>`
- **Parameters:** `name` (`string`) — Plugin name.
- **Return:** `Promise<boolean>`
- **Description:** Invokes optional `pluginModule.onUnload()`, unregisters plugin events via `api.unregisterEvents()`, deletes associated commands from `bot.commands`, removes module from Node `require.cache`, and removes from `this.plugins`.

##### `async reload(name: string): Promise<boolean>`
- **Parameters:** `name` (`string`) — Plugin name.
- **Return:** `Promise<boolean>` — Unloads and re-reads manifest to mount clean instance.

##### `async enable(name: string): Promise<boolean>`
- **Parameters:** `name` (`string`) — Plugin name.
- **Return:** `Promise<boolean>` — Persists enabled state in `plugins.json` and loads plugin.

##### `async disable(name: string): Promise<boolean>`
- **Parameters:** `name` (`string`) — Plugin name.
- **Return:** `Promise<boolean>` — Persists disabled state in `plugins.json` and unloads plugin.

##### `list(): Array<Object>`
- **Return:** Array of metadata objects for all loaded plugins (`name`, `version`, `description`, `commands`, `enabled`).

---

## 4. Plugin API Reference

### 4.1 PluginAPI Specification

Each plugin receives a dedicated instance of `PluginAPI` during execution of its `onLoad(api)` hook.

```javascript
class PluginAPI {
  constructor(bot, pluginName)
}
```

#### Members
- `api.bot`: Direct reference to root `Bot` engine.
- `api.pluginName`: String identifier of the current plugin.
- `api.client`: Active `discord.js` Client instance.
- `api.db`: Database instance (`DB`).
- `api.config`: Configuration manager instance (`Config`).

#### Methods

##### `registerCommand(name: string, handler: Function, opts?: Object): void`
Registers a command isolated under this plugin's scope.
- **Parameters:**
  - `name` (`string`): Command trigger.
  - `handler` (`(message: Message, args: string[], bot: Bot) => Promise<any>`): Handler function.
  - `opts.description` (`string`): Description text for `.help`.
  - `opts.usage` (`string`): Syntax usage string.
  - `opts.permissions` (`Array<string>`): Required Discord permission flags (e.g., `['MANAGE_CHANNELS']`).
  - `opts.cooldown` (`number`): Cooldown period in seconds.

##### `registerEvent(name: string, handler: Function, opts?: Object): void`
Binds an event listener to `client`. Listeners registered through this method are tracked and automatically purged when the plugin is unloaded.
- **Parameters:**
  - `name` (`string`): Gateway event name (e.g., `'interactionCreate'`, `'guildMemberAdd'`).
  - `handler` (`(...args, bot) => Promise<any>`): Event handler callback.
  - `opts.once` (`boolean`): If `true`, binds via `client.once`.

##### `unregisterEvents(): void`
Removes all gateway listeners bound by this specific plugin.

##### `getPluginData(key: string): any`
Retrieves globally-scoped data for this plugin from SQLite. Shorthand for `db.getPluginData(pluginName, 'global', key)`.

##### `setPluginData(key: string, value: any): void`
Persists globally-scoped data for this plugin in SQLite. Shorthand for `db.setPluginData(pluginName, 'global', key, value)`.

##### `getGuildData(guildId: string, key: string): any`
Retrieves guild-scoped data for this plugin from SQLite.

##### `setGuildData(guildId: string, key: string, value: any): void`
Persists guild-scoped data for this plugin in SQLite.

##### `log(level: string, msg: string, extra?: any): void`
Dispatches a log line to the core logger tagged with `[pluginName]`.

### 4.2 Lifecycle Contracts (`onLoad`, `onUnload`)

Every plugin entry module must satisfy the following contract:

```javascript
module.exports = {
  // Invoked during plugin initialization
  async onLoad(api) {
    // 1. Register commands
    // 2. Register event listeners
    // 3. Load initial database state
  },

  // Invoked during plugin teardown or reload
  async onUnload() {
    // Clean up timers, close background connections
  }
};
```

---

## 5. Commands Reference

### 5.1 Command Object Specification

Command modules export objects adhering to this interface:

```typescript
interface Command {
  name: string;
  description?: string;
  usage?: string;
  permissions?: string[]; // Discord Permission Flags
  cooldown?: number;      // Duration in seconds
  _plugin?: string;       // Attached automatically by PluginAPI
  execute: (message: Message, args: string[], bot: Bot) => Promise<any>;
}
```

### 5.2 Execution Flow & Middleware Pipeline

When a user posts a message in a guild:
1. `messageCreate` event handler runs.
2. Bot author filter: `if (message.author.bot) return;`.
3. Guild restriction: `if (!message.guild) return;`.
4. Prefix matching: Checks `message.content.startsWith(prefix)`.
5. Extraction: Tokenizes arguments and extracts `cmdName = args.shift().toLowerCase()`.
6. Command lookup: `bot.commands.get(cmdName)`.
7. **Permission Check**:
   ```javascript
   if (cmd.permissions?.length) {
     const missing = cmd.permissions.filter(p => !message.member.permissions.has(p));
     if (missing.length) return message.reply(`You need: ${missing.join(', ')}`);
   }
   ```
8. **Cooldown Check**: Evaluates `${message.author.id}:${cmd.name}` in `bot.cooldowns`. Rejects with notice if active.
9. **Execution**: Invokes `cmd.execute(message, args, bot)` inside error containment `try...catch`.

### 5.3 Built-in Command Implementations

#### `.ping` (`src/commands/ping.js`)
- **Category:** Core
- **Description:** Assesses bot round-trip message dispatch latency and Discord WebSocket ping.
- **Workflow:** Dispatches initial reply `"Pinging..."`, measures delta `sent.createdTimestamp - message.createdTimestamp`, reads `bot.client.ws.ping`, and edits message with rich metrics embed.

#### `.help [command]` (`src/commands/help.js`)
- **Category:** Core
- **Description:** Generates an indexed catalog of commands or detailed field breakdown for a specific command.
- **Workflow:** If argument provided, displays title, description, usage, and required permissions. If no argument provided, aggregates commands from `bot.commands`, categorizing into `Core` and dynamic `Plugin: <name>` groups.

---

## 6. Events Reference

### 6.1 Event Definition Standard

Core events reside in `src/events/*.js` and export objects adhering to:

```javascript
module.exports = {
  name: 'eventName',
  once: false, // optional boolean
  execute(arg1, arg2, bot) {
    // Handling logic
  }
};
```

### 6.2 Handled Gateway Events

#### `clientReady` (`src/events/ready.js`)
- **Invocation:** Emitted once upon gateway handshake completion.
- **Handler:** Logs logged-in user tag and snowflake ID. Sets bot presence via `client.user.setPresence()` applying `bot.status` and `bot.status_text` from configuration.

#### `messageCreate` (`src/events/messageCreate.js`)
- **Invocation:** Emitted whenever a message is posted in any readable channel.
- **Handler:** Evaluates prefix, command token, permissions, cooldowns, and executes command handler.

---

## 7. Configuration Reference

### 7.1 config.json Formal Schema

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "ARDCBOTConfig",
  "type": "object",
  "required": ["bot", "database", "permissions", "plugins"],
  "properties": {
    "bot": {
      "type": "object",
      "required": ["prefix", "status", "status_text", "intents"],
      "properties": {
        "token": { "type": "string" },
        "prefix": { "type": "string", "default": "." },
        "status": { "type": "string", "enum": ["online", "idle", "dnd", "invisible"], "default": "online" },
        "status_text": { "type": "string", "default": "ALRIOS | .help" },
        "intents": {
          "type": "array",
          "items": { "type": "string" }
        }
      }
    },
    "database": {
      "type": "object",
      "required": ["type", "path"],
      "properties": {
        "type": { "type": "string", "enum": ["sqlite"] },
        "path": { "type": "string" }
      }
    },
    "permissions": {
      "type": "object",
      "properties": {
        "owner_ids": { "type": "array", "items": { "type": "string" } },
        "admin_role": { "type": ["string", "null"] }
      }
    },
    "plugins": {
      "type": "object",
      "required": ["dir", "auto_load"],
      "properties": {
        "dir": { "type": "string", "default": "./plugins" },
        "auto_load": { "type": "boolean", "default": true }
      }
    },
    "logging": {
      "type": "object",
      "properties": {
        "discord_channel_id": { "type": ["string", "null"] },
        "discord_min_level": { "type": "string", "enum": ["debug", "info", "warn", "error"] },
        "batch_ms": { "type": "integer", "default": 1500 }
      }
    }
  }
}
```

### 7.2 plugins.json Formal Schema

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "ARDCBOTPluginMatrix",
  "type": "object",
  "required": ["enabled", "disabled"],
  "properties": {
    "enabled": {
      "type": "array",
      "items": { "type": "string" }
    },
    "disabled": {
      "type": "array",
      "items": { "type": "string" }
    }
  }
}
```

### 7.3 Environment Variables (.env)

- `DISCORD_TOKEN`: Primary authentication credential for the Discord Gateway API. Required. If missing from environment and `bot.token` in `config.json` is empty, bot initialization terminates immediately with process status `1`.

---

## 8. Built-in Plugins

### 8.1 Ticket System (`plugins/ticket`)

#### Architecture & State
- **Manifest:** `plugins/ticket/plugin.json`
- **Permissions:** `MANAGE_CHANNELS`, `SEND_MESSAGES`, `EMBED_LINKS`
- **Data Keys in `plugin_data`**:
  - `config`: Guild configuration object (`category_id`, `log_channel`, `staff_role`, `max_tickets`, `ticket_panel`).
  - `user_${userId}`: Integer counter of current open tickets for specific user.
  - `ticket_${channelId}`: Metadata object `{ user_id, opened_at, reason }`.

#### Functional Workflow
1. **Interactive Panel:** Admin runs `.ticketsetup #channel`. Bot sends an embed equipped with a primary button (`customId: 'ticket_create'`).
2. **Channel Provisioning:**
   - Button click or `.ticket [reason]` triggers concurrency check against `max_tickets` (default 5).
   - Bot calls `guild.channels.create()` generating a text channel named `ticket-${username}`.
   - Applies strict `permissionOverwrites`:
     - `@everyone`: Deny `ViewChannel`.
     - Member: Allow `ViewChannel`, `SendMessages`.
     - `staff_role` (if configured): Allow `ViewChannel`, `SendMessages`.
   - Dispatches initial guidance embed equipped with a danger button (`customId: 'ticket_close'`).
3. **Channel Closure:**
   - Triggered by `.close [reason]` or clicking the `ticket_close` button.
   - Decrements `user_${userId}` counter, deletes `ticket_${channelId}` metadata record.
   - Posts closing summary embed to configured `log_channel`.
   - Sends `"Closing in 5 seconds..."` notice and executes `channel.delete()` after a 5000ms delay.

---

### 8.2 Welcome (`plugins/welcome`)

#### Architecture & State
- **Manifest:** `plugins/welcome/plugin.json`
- **Permissions:** `SEND_MESSAGES`, `MANAGE_ROLES`
- **Data Keys in `plugin_data`**:
  - `config`: Configuration object containing `welcome_channel`, `welcome_message`, `goodbye_channel`, `goodbye_message`, `auto_role`.

#### Template Variable Expansion Engine
The `formatMessage(template, member)` routine supports real-time interpolation:
- `{user}`: Member mention string (`<@memberId>`).
- `{username}`: Plain username string.
- `{server}`: Guild name string.
- `{count}`: Guild member count total.

#### Event Handling
- `guildMemberAdd`: Ignores bots (`member.user.bot`). Fetches `config.auto_role` and assigns role if found. If `welcome_channel` and `welcome_message` are configured, renders an embed with avatar thumbnail and dispatches to the channel.
- `guildMemberRemove`: Ignores bots. Formats `goodbye_message` and sends to `goodbye_channel`.
- `.welcome`: Sends a preview of the welcome embed to the current channel.
- `.setwelcome #channel`: Configures target welcome channel ID.
- `.setrole @role`: Configures auto-assigned role ID.

---

### 8.3 GitHub Relay (`plugins/github-relay`)

#### Architecture & Parsing Engine
- **Manifest:** `plugins/github-relay/plugin.json`
- **Permissions:** `MANAGE_CHANNELS`, `SEND_MESSAGES`, `MANAGE_MESSAGES`, `EMBED_LINKS`
- **Core Functionality:** Bridges GitHub Webhooks to structured channel hierarchies.

#### Embed Parsing Regular Expressions
- Title matching: `/\[([^\]]+):([^\]]+)\]/` -> extracts `repo` and `branch`.
- Commit lines: `/\[`([0-9a-f]{7,40})`\]\(([^)]+)\)\s*(.+)/` -> extracts `hash`, `url`, `message`, and `author`.

#### Channel Provisioning Protocol
1. Sanitizes repo and branch: `repo.toLowerCase().replace(/[^a-z0-9-]/g, '-')`.
2. Formats target channel name: `📁・github-${org}-${safeRepo}-${safeBranch}`.
3. Checks if channel already exists under `category_id`. If not, executes `guild.channels.create()` automatically under the target category.
4. Posts rich changelog embed displaying GitHub logo, author name, formatted commit list, and timestamp.
5. Deletes the raw webhook ingest message via `message.delete()` to prevent channel clutter.
6. Commands: `.ghset channel <id>`, `.ghset category <id>`, `.ghset org <name>`.

---

### 8.4 Gatekeeper Anti-Alt & VPN (`plugins/verification`)

#### Architecture & Specifications
- **Manifest:** `plugins/verification/plugin.json`
- **Permissions:** `MANAGE_ROLES`, `MANAGE_CHANNELS`, `MANAGE_MESSAGES`, `SEND_MESSAGES`, `EMBED_LINKS`
- **Core Functionality:** Sovereign entry protection inspired by Double Counter, integrating a Discord gatekeeper, VPN/Proxy detection, cryptographic hashing of IPs, alternative-account alerts, real-time queries and isolated persistence per guild.

#### Key Mechanics & Endpoints
1. **Interactive Panel & Ephemeral Tokens**:
   - Deployment via `.verifysetup #canal @cargo [#logs]`.
   - Clicking the `synth_verify_start` button generates an HMAC cryptographic token with a 7-minute TTL containing `{ userId, guildId, timestamp, nonce }`.
   - Responds with an ephemeral message that self-destructs in 7 minutes and a secure link to `https://arsynth.alrigroup.com/verify?session=<token>`.
2. **Internal Webhook Receiver**:
   - Listens on the internal port (`127.0.0.1:3051`) at `/api/verify/complete`.
   - Requires strict signature authentication in the `X-ALRI-Signature` header via `crypto.timingSafeEqual`.
   - Grants the authenticated member roles and records the verification in the guild's isolated SQLite (`data/guilds/{guildId}.db`).
   - **Active Anti-Alt Policy**: Cross-checks the IP hash and hardware fingerprint against existing records in the guild. If there is a collision, it fires an immediate alert in the Staff log channel.
3. **Real-Time Chat and Voice Gatekeeping**:
   - `voiceStateUpdate`: Blocks and disconnects unverified members when they try to join voice calls, sending an explanatory notification via DM.
   - `messageCreate`: Deletes messages from unverified members in chat and emits a temporary self-destructing 5-second warning.
   - `VerificationCache`: In-RAM memory cache with a 15-minute TTL and an auto-clean cycle every 10 minutes to absorb all checks with zero latency.
4. **Periodic Active Re-check (24h)**:
   - Triggered only when the member sends messages in the server. Validates with the Discord API whether the OAuth2 authorization is still active; if revoked, it removes the authenticated role, restores the unauthenticated role and sends a DM.
5. **Audit Commands & Real-Time Query**:
   - `.getsynthinfos @usuario`: Complete forensic dossier (real IP, Geo, ISP, Device, Fingerprint, Servers and Connections).
   - `.synthliveguilds @usuario`: Real-time query to the Discord API for all the member's current guilds (detects Owner and Admin).
   - `.synthliveconns @usuario`: Live query of the member's connected accounts (Steam, GitHub, Twitch, YouTube, etc.).
   - `.verifyroles`: Role transition matrix configuration (initial, onverify, onrevoke).
   - `.verifycheck @usuario`: Quick summary of the verification status.
   - `.verifyreset @usuario`: Removes the record, removes the verified roles and restores the unauthenticated roles.

---

## 9. ARWE Web Portal & Verification API

### 9.1 Official ARWE Portal (`apps/arsynth-web`)
- **Configuration File:** `apps/arsynth-web/config.arwe`.
- **Operation Mode:** Compiled and served by the **ARWE** engine (Zero-Disk I/O directly from RAM).
- **Routes:**
  - `/`: Official Synth Landing Page (presentation, statistics, invite button).
  - `/verify`: Gatekeeper verification interface with hardware fingerprint collection (Canvas, WebGL, Screen) and an authorization button.

### 9.2 Authentication API (`services/verify-api`)
- **Location:** `services/verify-api/src/server.js`.
- **Default Port:** `3052` (accessible via reverse proxy on the `/api` route).
- **VPN / Proxy Detection:**
  - Cloudflare WAF headers (`CF-IPCountry`, `CF-Threat-Score`).
  - Asynchronous query with timeout and in-memory cache (LRU 24h) to the **ProxyCheck.io** API.
- **Discord OAuth2 Flow (`identify`)**:
  - Secure exchange of `code` for `access_token` and query to `GET /users/@me`.
  - Strict cross-validation between the user who authorized and the original requester of the session.
  - Deterministic hashing of the IP: `HMAC-SHA256(ip, PEPPER)`.

---

## 10. Security & CyberSec Threat Model

### 1. Secret Sanitization & Privilege Separation
- Token values are parsed strictly via process environment (`.env`). Hardcoding tokens in repository files is strictly prohibited.
- File system access permissions for `.env` and `data/ardcbot.db` must be restricted to `0600` (read/write by owner only).

### 2. Injection Prevention (SQL / NoSQL)
- SQLite database operations utilize parameterized queries (`stmt.bind(params)`) in `database.js`. Raw SQL string concatenation of user input is forbidden.

### 3. Denial of Service (DoS) Mitigation
- Command invocation rate-limiting is implemented per user and command via `bot.cooldowns`.
- Ticket creation concurrency caps prevent malicious users from saturating guild channel limits (Discord allows maximum 500 channels per guild).
- Discord logging output is debounced and throttled at 1500ms intervals with character slicing (1900 chars) to prevent Discord REST API 429 rate-limit blocks.

---

## 11. Sovereign Web Dashboard & Isomorphic Plugin System

ARSYNTH v0.4+ includes a **BYOB (Bring Your Own Bot) Web Dashboard** at `/dashboard` (`apps/arsynth-web`) backed by the BFF in `services/verify-api` and the unified `CoreBridge` loopback server (`src/core/bridge.js`, `127.0.0.1:3051`).

### 11.1 Creating a Full-Stack Plugin (Bot + Web)

A plugin in `plugins/<name>/` can expose both Discord bot logic (`index.js`) and Web Dashboard UI (`plugin.json` + optional `web/client.js` & `web/style.css`):

1. **Declarative Zero-Code UI (`plugin.json`)**:
   Add a `"web"` block with `"enabled": true`, `"nav"`, and `"settingsSchema"`. Supported field types: `discord_channel`, `discord_category`, `discord_role`, `discord_role_multi`, `string`, `textarea`, `number`, `boolean`. The Dashboard automatically renders form controls with real-time bot role hierarchy validation.
2. **Custom Interactive UI (`web/client.js`)**:
   Export `export async function mount(container, sdk)` as a native ES Module. The `sdk` provides:
   - `sdk.guild`: Guild metadata, `channels`, and `roles` (with `assignableByBot`).
   - `sdk.actor`: Authenticated operator's RBAC flags (`isInstanceOwner`, `isAdmin`, `canManageGuild`, `permissions`).
   - `sdk.plugin`: `getConfig()` and `saveConfig(patch)`.
   - `sdk.api`: Authenticated CSRF-protected client (`get`, `post`, `put`, `del`) scoped to `/api/dashboard/guilds/:guildId/plugins/<name>/...`.
   - `sdk.events.on(eventName, cb)`: Subscribe to live SSE events emitted via `api.emitDashboardEvent(guildId, eventName, payload)`.
   - `sdk.ui`: Glassmorphism primitives (`createCard`, `createDataTable`, `createRolePicker`, `createChannelPicker`, `renderSettingsForm`).
3. **Backend Web Routes (`index.js`)**:
   Register authenticated guild-scoped routes via `api.registerWebRoute(method, subPath, handler, { permission })` and internal webhooks via `api.registerWebhook(method, subPath, handler, { legacyPath })`. All routes are automatically unregistered on `pluginLoader.unload()`.

---

<p align="center">© 2020-2026 ALRI Group — Sovereign Technology & Engineering. All rights reserved.</p>
