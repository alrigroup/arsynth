const fs = require('fs');
const path = require('path');

const FORBIDDEN_PATH_SEGMENTS = new Set(['__proto__', 'prototype', 'constructor']);

const DEFAULT_CONFIG = {
  bot: {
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
        fs.writeFileSync(filePath, JSON.stringify(defaults, null, 2), { mode: 0o600 });
        return structuredClone(defaults);
      }
      const raw = fs.readFileSync(filePath, 'utf8');
      return this._merge(defaults, JSON.parse(raw));
    } catch (e) {
      this.log.error(`Failed to read ${filePath}`, { error: e.message });
      return structuredClone(defaults);
    }
  }

  _merge(defaults, supplied) {
    if (!supplied || typeof supplied !== 'object' || Array.isArray(supplied)) {
      throw new TypeError('Configuration root must be a JSON object');
    }

    const result = structuredClone(defaults);
    for (const [key, value] of Object.entries(supplied)) {
      if (FORBIDDEN_PATH_SEGMENTS.has(key)) {
        throw new Error(`Forbidden configuration key: ${key}`);
      }
      const defaultValue = result[key];
      if (value && typeof value === 'object' && !Array.isArray(value) &&
          defaultValue && typeof defaultValue === 'object' && !Array.isArray(defaultValue)) {
        result[key] = this._merge(defaultValue, value);
      } else {
        result[key] = value;
      }
    }
    return result;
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
    if (typeof key !== 'string' || !key.length) {
      throw new TypeError('Configuration key must be a non-empty string');
    }
    const keys = key.split('.');
    if (keys.some(segment => !segment || FORBIDDEN_PATH_SEGMENTS.has(segment))) {
      throw new Error('Configuration key contains a forbidden path segment');
    }
    const last = keys.pop();
    const target = keys.reduce((obj, segment) => {
      const current = obj[segment];
      if (!current || typeof current !== 'object' || Array.isArray(current)) {
        obj[segment] = Object.create(null);
      }
      return obj[segment];
    }, this.data);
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
