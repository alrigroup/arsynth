const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class DB {
  constructor(config, logger) {
    this.log = logger.child('database');
    this.config = config;
    this.sqlite = null;
  }

  init() {
    const dbPath = this.config.get('database.path', './data/ardcbot.db');
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    this.sqlite = new Database(dbPath);
    this.sqlite.pragma('journal_mode = WAL');
    this.sqlite.pragma('foreign_keys = ON');
    this._migrate();
    this.log.info('Database initialized', { path: dbPath });
    return this;
  }

  _migrate() {
    this.sqlite.exec(`
      CREATE TABLE IF NOT EXISTS guild_config (
        guild_id TEXT PRIMARY KEY,
        config JSON NOT NULL DEFAULT '{}',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS plugin_data (
        plugin TEXT NOT NULL,
        guild_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value JSON,
        PRIMARY KEY (plugin, guild_id, key)
      );
    `);
  }

  getGuildConfig(guildId) {
    const row = this.sqlite.prepare('SELECT config FROM guild_config WHERE guild_id = ?').get(guildId);
    return row ? JSON.parse(row.config) : {};
  }

  setGuildConfig(guildId, config) {
    this.sqlite.prepare(`
      INSERT INTO guild_config (guild_id, config, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(guild_id) DO UPDATE SET config = ?, updated_at = CURRENT_TIMESTAMP
    `).run(guildId, JSON.stringify(config), JSON.stringify(config));
  }

  getPluginData(plugin, guildId, key) {
    const row = this.sqlite.prepare(
      'SELECT value FROM plugin_data WHERE plugin = ? AND guild_id = ? AND key = ?'
    ).get(plugin, guildId, key);
    return row ? JSON.parse(row.value) : null;
  }

  setPluginData(plugin, guildId, key, value) {
    this.sqlite.prepare(`
      INSERT INTO plugin_data (plugin, guild_id, key, value) VALUES (?, ?, ?, ?)
      ON CONFLICT(plugin, guild_id, key) DO UPDATE SET value = ?
    `).run(plugin, guildId, key, JSON.stringify(value), JSON.stringify(value));
  }

  deletePluginData(plugin, guildId, key) {
    this.sqlite.prepare('DELETE FROM plugin_data WHERE plugin = ? AND guild_id = ? AND key = ?')
      .run(plugin, guildId, key);
  }

  raw() { return this.sqlite; }

  close() {
    if (this.sqlite) this.sqlite.close();
  }
}

module.exports = DB;
