const fs = require('fs');
const path = require('path');

const DEFAULT_CONFIG = {
  bot: {
    token: '',
    prefix: '.',
    status: 'online',
    status_text: 'ALRIOS | .help',
    intents: ['Guilds', 'GuildMessages', 'GuildMembers', 'MessageContent']
  },
  database: {
    type: 'sqlite',
    path: './data/ardcbot.db',
    ardb_host: '127.0.0.1',
    ardb_port: 5432
  },
  permissions: {
    owner_ids: [],
    admin_role: null
  },
  plugins: {
    dir: './plugins',
    auto_load: true
  }
};

class Config {
  constructor(logger) {
    this.log = logger.child('config');
    this.configPath = path.join(process.cwd(), 'config', 'config.json');
    this.pluginsPath = path.join(process.cwd(), 'config', 'plugins.json');
    this.data = {};
    this.plugins = {};
  }

  load() {
    this.data = this._read(this.configPath, DEFAULT_CONFIG);
    this.plugins = this._read(this.pluginsPath, { enabled: [], disabled: [] });
    this.log.info('Configuration loaded');
    return this.data;
  }

  _read(filePath, defaults) {
    try {
      if (!fs.existsSync(filePath)) {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, JSON.stringify(defaults, null, 2));
        return { ...defaults };
      }
      const raw = fs.readFileSync(filePath, 'utf8');
      return { ...defaults, ...JSON.parse(raw) };
    } catch (e) {
      this.log.error(`Failed to read ${filePath}`, { error: e.message });
      return { ...defaults };
    }
  }

  save() {
    this._write(this.configPath, this.data);
    this._write(this.pluginsPath, this.plugins);
  }

  _write(filePath, obj) {
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(obj, null, 2));
    } catch (e) {
      this.log.error(`Failed to write ${filePath}`, { error: e.message });
    }
  }

  get(key, fallback) {
    return key.split('.').reduce((o, k) => o?.[k], this.data) ?? fallback;
  }

  set(key, value) {
    const keys = key.split('.');
    const last = keys.pop();
    const target = keys.reduce((o, k) => o[k] = o[k] || {}, this.data);
    target[last] = value;
    this.save();
  }

  isPluginEnabled(name) {
    return this.plugins.enabled.includes(name);
  }

  enablePlugin(name) {
    if (!this.plugins.enabled.includes(name)) {
      this.plugins.enabled.push(name);
      this.plugins.disabled = this.plugins.disabled.filter(n => n !== name);
      this.save();
    }
  }

  disablePlugin(name) {
    if (!this.plugins.disabled.includes(name)) {
      this.plugins.disabled.push(name);
      this.plugins.enabled = this.plugins.enabled.filter(n => n !== name);
      this.save();
    }
  }
}

module.exports = Config;
