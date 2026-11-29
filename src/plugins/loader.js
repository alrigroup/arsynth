/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

const fs = require('fs');
const path = require('path');

class PluginAPI {
  constructor(bot, pluginName) {
    this.bot = bot;
    this.pluginName = pluginName;
    this.client = bot.client;
    this.db = bot.db;
    this.config = bot.config;
    this._events = [];
    this._webRoutes = [];
    this._webhooks = [];
    this._configListeners = [];
  }

  registerCommand(name, handler, opts = {}) {
    this.bot.commands.set(name, {
      name,
      description: opts.description || '',
      usage: opts.usage || `.${name}`,
      permissions: opts.permissions || [],
      cooldown: opts.cooldown || 0,
      slash: opts.slash !== undefined ? opts.slash : true,
      options: opts.options || [],
      executeSlash: opts.executeSlash || null,
      slashBuilder: opts.slashBuilder || null,
      _plugin: this.pluginName,
      execute: handler
    });
    this.bot.log.info(`[${this.pluginName}] Registered command: ${name} (slash: ${opts.slash !== false})`);
  }

  registerEvent(name, handler, opts = {}) {
    const handlerWrap = async (...args) => {
      try { await handler(...args, this.bot); }
      catch (e) { this.bot.log.error(`[${this.pluginName}] Event ${name} error`, { error: e.message }); }
    };
    if (opts.once) this.client.once(name, handlerWrap);
    else this.client.on(name, handlerWrap);

    this._events.push({ name, handler: handlerWrap });
  }

  registerWebRoute(method, subPath, handler, opts = {}) {
    const cleanMethod = String(method || 'GET').toUpperCase();
    const cleanPath = subPath.startsWith('/') ? subPath : `/${subPath}`;
    const routeDef = {
      plugin: this.pluginName,
      method: cleanMethod,
      subPath: cleanPath,
      permission: opts.permission || 'ManageGuild',
      handler
    };
    this._webRoutes.push(routeDef);
    if (this.bot.bridge) {
      this.bot.bridge.registerPluginRoute(routeDef);
    }
  }

  registerWebhook(method, subPath, handler, opts = {}) {
    const cleanMethod = String(method || 'POST').toUpperCase();
    const cleanPath = subPath.startsWith('/') ? subPath : `/${subPath}`;
    const hookDef = {
      plugin: this.pluginName,
      method: cleanMethod,
      subPath: cleanPath,
      legacyPath: opts.legacyPath || null,
      handler
    };
    this._webhooks.push(hookDef);
    if (this.bot.bridge) {
      this.bot.bridge.registerPluginWebhook(hookDef);
    }
  }

  onConfigUpdate(handler) {
    if (typeof handler === 'function') {
      this._configListeners.push(handler);
    }
  }

  async _notifyConfigUpdate(guildId, newConfig, actor) {
    for (const fn of this._configListeners) {
      try {
        await fn(guildId, newConfig, actor);
      } catch (e) {
        this.bot.log.error(`[${this.pluginName}] onConfigUpdate error`, { error: e.message });
      }
    }
  }

  emitDashboardEvent(guildId, eventName, payload = {}) {
    if (this.bot.bridge) {
      this.bot.bridge.emitGuildEvent(guildId, {
        plugin: this.pluginName,
        event: eventName,
        payload,
        ts: Date.now()
      });
    }
  }

  unregisterEvents() {
    if (!this._events) return;
    for (const ev of this._events) {
      this.client.removeListener(ev.name, ev.handler);
    }
    this._events = [];
  }

  unregisterWeb() {
    if (this.bot.bridge) {
      this.bot.bridge.unregisterPlugin(this.pluginName);
    }
    this._webRoutes = [];
    this._webhooks = [];
    this._configListeners = [];
  }

  getPluginData(key) {
    return this.db.getPluginData(this.pluginName, 'global', key);
  }

  setPluginData(key, value) {
    this.db.setPluginData(this.pluginName, 'global', key, value);
  }

  getGuildData(guildId, key) {
    return this.db.getPluginData(this.pluginName, guildId, key);
  }

  setGuildData(guildId, key, value) {
    this.db.setPluginData(this.pluginName, guildId, key, value);
  }

  deleteGuildData(guildId, key) {
    this.db.deletePluginData(this.pluginName, guildId, key);
  }

  log(level, msg, extra) {
    if (!['debug', 'info', 'warn', 'error'].includes(level)) {
      throw new Error(`Invalid log level: ${level}`);
    }
    this.bot.log[level](`[${this.pluginName}] ${msg}`, extra);
  }
}

class PluginLoader {
  constructor(bot) {
    this.bot = bot;
    this.log = bot.log.child('plugins');
    this.plugins = new Map();
    this.dir = path.join(process.cwd(), bot.config.get('plugins.dir', './plugins'));
  }

  async loadAll() {
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
      this.log.info('Created plugins directory');
      return;
    }

    const entries = fs.readdirSync(this.dir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const pluginDir = path.join(this.dir, entry.name);
      const manifest = this._readManifest(pluginDir);
      if (!manifest) continue;

      const name = manifest.name || entry.name;
      if (!this.bot.config.isPluginEnabled(name)) {
        this.log.info(`Plugin ${name} is disabled, skipping`);
        continue;
      }

      await this.load(name, pluginDir, manifest);
    }
    this.log.info(`Loaded ${this.plugins.size} plugins`);
  }

  async load(name, pluginDir, manifest) {
    try {
      const api = new PluginAPI(this.bot, name);
      const entryPath = path.join(pluginDir, manifest.entry || 'index.js');
      const pluginModule = require(entryPath);

      if (pluginModule.onLoad) {
        await pluginModule.onLoad(api);
      }

      this.plugins.set(name, { manifest, module: pluginModule, api, dir: pluginDir });
      this.log.info(`Loaded plugin: ${name} v${manifest.version || '0.0.0'}`);
      return true;
    } catch (e) {
      this.log.error(`Failed to load plugin ${name}`, { error: e.message });
      return false;
    }
  }

  async unload(name) {
    const plugin = this.plugins.get(name);
    if (!plugin) return false;

    try {
      if (plugin.module.onUnload) {
        await plugin.module.onUnload(plugin.api);
      }
      plugin.api.unregisterEvents();
      plugin.api.unregisterWeb();

      for (const [cmdName, cmd] of this.bot.commands) {
        if (cmd._plugin === name) this.bot.commands.delete(cmdName);
      }

      this.plugins.delete(name);
      const normalizedDir = path.resolve(plugin.dir) + path.sep;
      for (const cachedKey of Object.keys(require.cache)) {
        if (cachedKey.startsWith(normalizedDir)) {
          delete require.cache[cachedKey];
        }
      }

      this.log.info(`Unloaded plugin: ${name}`);
      return true;
    } catch (e) {
      this.log.error(`Failed to unload plugin ${name}`, { error: e.message });
      return false;
    }
  }

  async reload(name) {
    const existing = this.plugins.get(name);
    const pluginDir = existing ? existing.dir : path.join(this.dir, name);
    await this.unload(name);
    const manifest = this._readManifest(pluginDir);
    if (!manifest) return false;
    return this.load(name, pluginDir, manifest);
  }

  async enable(name) {
    this.bot.config.enablePlugin(name);
    if (this.plugins.has(name)) return true;
    const pluginDir = this._resolvePluginDir(name);
    if (!pluginDir) return false;
    const manifest = this._readManifest(pluginDir);
    if (manifest) return this.load(name, pluginDir, manifest);
    return false;
  }

  async disable(name) {
    this.bot.config.disablePlugin(name);
    if (!this.plugins.has(name)) return true;
    return this.unload(name);
  }

  async unloadAll() {
    for (const [name] of [...this.plugins.entries()]) {
      await this.unload(name);
    }
  }

  list() {
    return [...this.plugins.entries()].map(([name, p]) => ({
      name,
      version: p.manifest.version || '0.0.0',
      description: p.manifest.description || '',
      author: p.manifest.author || 'Community',
      commands: p.manifest.commands || [],
      permissions: p.manifest.permissions || [],
      web: p.manifest.web || null,
      defaultConfig: p.manifest.config || {},
      enabled: true
    }));
  }

  discoverAll() {
    if (!fs.existsSync(this.dir)) return [];
    const results = [];
    const entries = fs.readdirSync(this.dir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const pluginDir = path.join(this.dir, entry.name);
      const manifest = this._readManifest(pluginDir);
      if (!manifest) continue;
      const name = manifest.name || entry.name;
      const loaded = this.plugins.get(name);
      const activeManifest = loaded ? loaded.manifest : manifest;
      const webMeta = activeManifest.web ? { ...activeManifest.web } : null;
      const hasCustomClient = !!(webMeta?.entry && fs.existsSync(path.join(pluginDir, webMeta.entry)));
      const hasCustomStyle = !!(webMeta?.style && fs.existsSync(path.join(pluginDir, webMeta.style)));

      results.push({
        name,
        dirName: entry.name,
        dir: pluginDir,
        version: activeManifest.version || '0.0.0',
        description: activeManifest.description || '',
        author: activeManifest.author || 'Community',
        commands: activeManifest.commands || [],
        permissions: activeManifest.permissions || [],
        defaultConfig: activeManifest.config || {},
        enabled: this.plugins.has(name),
        configuredEnabled: this.bot.config.isPluginEnabled(name),
        web: webMeta
          ? {
              ...webMeta,
              hasCustomClient,
              hasCustomStyle
            }
          : null
      });
    }
    return results.sort((a, b) => {
      const oa = a.web?.nav?.order ?? 999;
      const ob = b.web?.nav?.order ?? 999;
      return oa !== ob ? oa - ob : a.name.localeCompare(b.name);
    });
  }

  _resolvePluginDir(name) {
    const direct = path.join(this.dir, name);
    if (fs.existsSync(direct) && fs.statSync(direct).isDirectory()) return direct;
    if (!fs.existsSync(this.dir)) return null;
    for (const entry of fs.readdirSync(this.dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const candidate = path.join(this.dir, entry.name);
      const m = this._readManifest(candidate);
      if (m && m.name === name) return candidate;
    }
    return null;
  }

  get(name) { return this.plugins.get(name); }

  _readManifest(dir) {
    const file = path.join(dir, 'plugin.json');
    if (!fs.existsSync(file)) return null;
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      this.log.error(`Invalid plugin.json in ${dir}`, { error: e.message });
      return null;
    }
  }
}

module.exports = PluginLoader;
