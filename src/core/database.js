const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

class DB {
  constructor(config, logger) {
    this.log = logger.child('database');
    this.config = config;
    this.db = null;
    this.dbPath = null;
  }

  async init() {
    const dataDir = process.env.ALRIOS_DATA_DIR;
    if (dataDir && path.isAbsolute(dataDir) && !dataDir.includes('..')) {
      this.dbPath = path.join(dataDir, 'ardcbot.db');
    } else {
      this.dbPath = this.config.get('database.path', './data/ardcbot.db');
    }
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const SQL = await initSqlJs();

    if (fs.existsSync(this.dbPath)) {
      const buffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
    } else {
      this.db = new SQL.Database();
    }

    this.db.run('PRAGMA foreign_keys = ON');
    this._migrate();
    this.log.info('Database initialized', { path: this.dbPath });
    return this;
  }

  _migrate() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS guild_config (
        guild_id TEXT PRIMARY KEY,
        config TEXT NOT NULL DEFAULT '{}',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS plugin_data (
        plugin TEXT NOT NULL,
        guild_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT,
        PRIMARY KEY (plugin, guild_id, key)
      )
    `);
    this._save();
  }

  _save() {
    if (this.db && this.dbPath) {
      const data = this.db.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(this.dbPath, buffer);
    }
  }

  _query(sql, params = []) {
    const stmt = this.db.prepare(sql);
    const results = [];
    try {
      stmt.bind(params);
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      return results;
    } finally {
      stmt.free();
    }
  }

  _run(sql, params = []) {
    this.db.run(sql, params);
    this._save();
  }

  getGuildConfig(guildId) {
    const rows = this._query('SELECT config FROM guild_config WHERE guild_id = ?', [guildId]);
    return rows.length ? JSON.parse(rows[0].config) : {};
  }

  setGuildConfig(guildId, config) {
    const json = JSON.stringify(config);
    this._run(
      'INSERT OR REPLACE INTO guild_config (guild_id, config, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)',
      [guildId, json]
    );
  }

  getPluginData(plugin, guildId, key) {
    const rows = this._query(
      'SELECT value FROM plugin_data WHERE plugin = ? AND guild_id = ? AND key = ?',
      [plugin, guildId, key]
    );
    return rows.length ? JSON.parse(rows[0].value) : null;
  }

  setPluginData(plugin, guildId, key, value) {
    const json = JSON.stringify(value);
    this._run(
      'INSERT OR REPLACE INTO plugin_data (plugin, guild_id, key, value) VALUES (?, ?, ?, ?)',
      [plugin, guildId, key, json]
    );
  }

  deletePluginData(plugin, guildId, key) {
    this._run(
      'DELETE FROM plugin_data WHERE plugin = ? AND guild_id = ? AND key = ?',
      [plugin, guildId, key]
    );
  }

  raw() { return this.db; }

  close() {
    if (this.db) {
      this._save();
      this.db.close();
    }
  }
}

module.exports = DB;
