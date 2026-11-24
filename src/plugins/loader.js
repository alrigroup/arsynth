const fs = require('fs');
const path = require('path');

class PluginAPI {
  constructor(bot, pluginName) {
    this.bot = bot;
    this.pluginName = pluginName;
    this.client = bot.client;
    this.db = bot.db;
    this.config = bot.config;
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

    if (!this._events) this._events = [];
    this._events.push({ name, handler: handlerWrap });
  }

  unregisterEvents() {
    if (!this._events) return;
    for (const ev of this._events) {
      this.client.removeListener(ev.name, ev.handler);
    }
    this._events = [];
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

      for (const [cmdName, cmd] of this.bot.commands) {
        if (cmd._plugin === name) this.bot.commands.delete(cmdName);
      }

      this.plugins.delete(name);
      delete require.cache[require.resolve(path.join(plugin.dir, plugin.manifest.entry || 'index.js'))];
      this.log.info(`Unloaded plugin: ${name}`);
      return true;
    } catch (e) {
      this.log.error(`Failed to unload plugin ${name}`, { error: e.message });
      return false;
    }
  }

  async reload(name) {
    await this.unload(name);
    const pluginDir = path.join(this.dir, name);
    const manifest = this._readManifest(pluginDir);
    if (!manifest) return false;
    return this.load(name, pluginDir, manifest);
  }

  async enable(name) {
    this.bot.config.enablePlugin(name);
    const pluginDir = path.join(this.dir, name);
    const manifest = this._readManifest(pluginDir);
    if (manifest) return this.load(name, pluginDir, manifest);
    return false;
  }

  async disable(name) {
    this.bot.config.disablePlugin(name);
    return this.unload(name);
  }

  async unloadAll() {
    for (const [name] of this.plugins) {
      await this.unload(name);
    }
  }

  list() {
    return [...this.plugins.entries()].map(([name, p]) => ({
      name,
      version: p.manifest.version || '0.0.0',
      description: p.manifest.description || '',
      commands: p.manifest.commands || [],
      enabled: true
    }));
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
