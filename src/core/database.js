/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

class DB {
  constructor(config, logger) {
    this.log = logger.child('database');
    this.config = config;
    this.SQL = null;
    this.coreDb = null;
    this.coreDbPath = null;
    this.guildsDir = null;
    this.guildDbs = new Map(); // Map<guildId, { db, path }>
  }

  async init() {
    this.coreDbPath = this.config.get('database.path', './data/arsynth_core.db');
    const baseDir = path.dirname(this.coreDbPath);
    this.guildsDir = path.join(baseDir, 'guilds');

    if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
    if (!fs.existsSync(this.guildsDir)) fs.mkdirSync(this.guildsDir, { recursive: true });

    this.SQL = await initSqlJs();

    // 1. Inicializa o banco central do Core (configurações gerais e plugins)
    if (fs.existsSync(this.coreDbPath)) {
      const buffer = fs.readFileSync(this.coreDbPath);
      this.coreDb = new this.SQL.Database(buffer);
    } else {
      this.coreDb = new this.SQL.Database();
    }

    this.coreDb.run('PRAGMA foreign_keys = ON');
    this._migrateCore();
    this.log.info('Core database initialized', { path: this.coreDbPath });
    return this;
  }

  _migrateCore() {
    this.coreDb.run(`
      CREATE TABLE IF NOT EXISTS guild_config (
        guild_id TEXT PRIMARY KEY,
        config TEXT NOT NULL DEFAULT '{}',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    this.coreDb.run(`
      CREATE TABLE IF NOT EXISTS plugin_data (
        plugin TEXT NOT NULL,
        guild_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT,
        PRIMARY KEY (plugin, guild_id, key)
      )
    `);
    this._saveCore();
  }

  _saveCore() {
    if (this.coreDb && this.coreDbPath) {
      const data = this.coreDb.export();
      const buffer = Buffer.from(data);
      const tempPath = `${this.coreDbPath}.tmp.${process.pid}`;
      fs.writeFileSync(tempPath, buffer, { mode: 0o600 });
      fs.renameSync(tempPath, this.coreDbPath);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Gerenciador de Banco de Dados Sharded por Guilda                    */
  /* ------------------------------------------------------------------ */

  getGuildDB(guildId) {
    if (!guildId) return null;
    if (this.guildDbs.has(guildId)) {
      return this.guildDbs.get(guildId);
    }

    const guildDbPath = path.join(this.guildsDir, `${guildId}.db`);
    let dbInstance;

    if (fs.existsSync(guildDbPath)) {
      const buffer = fs.readFileSync(guildDbPath);
      dbInstance = new this.SQL.Database(buffer);
    } else {
      dbInstance = new this.SQL.Database();
    }

    dbInstance.run('PRAGMA foreign_keys = ON');
    this._migrateGuildDB(dbInstance, guildDbPath);

    const guildEntry = { db: dbInstance, path: guildDbPath };
    this.guildDbs.set(guildId, guildEntry);
    return guildEntry;
  }

  _migrateGuildDB(db, dbPath) {
    db.run(`
      CREATE TABLE IF NOT EXISTS member_verifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        ip_hash TEXT NOT NULL,
        fingerprint_hash TEXT,
        vpn_detected INTEGER DEFAULT 0,
        is_alt INTEGER DEFAULT 0,
        linked_user_id TEXT,
        access_token TEXT,
        refresh_token TEXT,
        user_connections TEXT,
        guilds_count INTEGER DEFAULT 0,
        user_ip TEXT,
        geo_country TEXT,
        geo_city TEXT,
        isp_operator TEXT,
        user_agent TEXT,
        guilds_data TEXT,
        last_active_check INTEGER DEFAULT 0,
        verified_at INTEGER NOT NULL,
        UNIQUE(guild_id, user_id)
      )
    `);
    db.run(`CREATE INDEX IF NOT EXISTS idx_verif_user ON member_verifications(user_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_verif_ip ON member_verifications(ip_hash)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_verif_fp ON member_verifications(fingerprint_hash)`);

    // Migrações incrementais
    const columns = [
      'ALTER TABLE member_verifications ADD COLUMN access_token TEXT;',
      'ALTER TABLE member_verifications ADD COLUMN refresh_token TEXT;',
      'ALTER TABLE member_verifications ADD COLUMN user_connections TEXT;',
      'ALTER TABLE member_verifications ADD COLUMN guilds_count INTEGER DEFAULT 0;',
      'ALTER TABLE member_verifications ADD COLUMN user_ip TEXT;',
      'ALTER TABLE member_verifications ADD COLUMN geo_country TEXT;',
      'ALTER TABLE member_verifications ADD COLUMN geo_city TEXT;',
      'ALTER TABLE member_verifications ADD COLUMN isp_operator TEXT;',
      'ALTER TABLE member_verifications ADD COLUMN user_agent TEXT;',
      'ALTER TABLE member_verifications ADD COLUMN guilds_data TEXT;',
      'ALTER TABLE member_verifications ADD COLUMN last_active_check INTEGER DEFAULT 0;'
    ];
    for (const ddl of columns) {
      try { db.run(ddl); } catch (_) {}
    }

    this._saveGuild(db, dbPath);
  }

  _saveGuild(db, dbPath) {
    if (db && dbPath) {
      const data = db.export();
      const buffer = Buffer.from(data);
      const tempPath = `${dbPath}.tmp.${process.pid}`;
      fs.writeFileSync(tempPath, buffer, { mode: 0o600 });
      fs.renameSync(tempPath, dbPath);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Helpers de Execução de Queries no Core                              */
  /* ------------------------------------------------------------------ */

  _queryCore(sql, params = []) {
    const stmt = this.coreDb.prepare(sql);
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

  _runCore(sql, params = []) {
    this.coreDb.run(sql, params);
    this._saveCore();
  }

  getGuildConfig(guildId) {
    const rows = this._queryCore('SELECT config FROM guild_config WHERE guild_id = ?', [guildId]);
    return rows.length ? JSON.parse(rows[0].config) : {};
  }

  setGuildConfig(guildId, config) {
    const json = JSON.stringify(config);
    this._runCore(
      'INSERT OR REPLACE INTO guild_config (guild_id, config, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)',
      [guildId, json]
    );
  }

  getPluginData(plugin, guildId, key) {
    const rows = this._queryCore(
      'SELECT value FROM plugin_data WHERE plugin = ? AND guild_id = ? AND key = ?',
      [plugin, guildId, key]
    );
    return rows.length ? JSON.parse(rows[0].value) : null;
  }

  setPluginData(plugin, guildId, key, value) {
    const json = JSON.stringify(value);
    this._runCore(
      'INSERT OR REPLACE INTO plugin_data (plugin, guild_id, key, value) VALUES (?, ?, ?, ?)',
      [plugin, guildId, key, json]
    );
  }

  deletePluginData(plugin, guildId, key) {
    this._runCore(
      'DELETE FROM plugin_data WHERE plugin = ? AND guild_id = ? AND key = ?',
      [plugin, guildId, key]
    );
  }

  listPluginDataByPrefix(plugin, guildId, prefix = '') {
    const rows = this._queryCore(
      'SELECT key, value FROM plugin_data WHERE plugin = ? AND guild_id = ? AND key LIKE ?',
      [plugin, guildId, `${prefix}%`]
    );
    return rows.map(r => {
      let parsed = null;
      try { parsed = JSON.parse(r.value); } catch (_) { parsed = r.value; }
      return { key: r.key, value: parsed };
    });
  }

  /* ------------------------------------------------------------------ */
  /* Métodos Sharded para Operações de Verificação por Guilda           */
  /* ------------------------------------------------------------------ */

  recordVerification({
    guildId,
    userId,
    ipHash,
    fingerprintHash = null,
    vpnDetected = 0,
    isAlt = 0,
    linkedUserId = null,
    accessToken = null,
    refreshToken = null,
    userConnections = null,
    guildsCount = 0,
    userIp = null,
    geoCountry = null,
    geoCity = null,
    ispOperator = null,
    userAgent = null,
    guildsData = null
  }) {
    const g = this.getGuildDB(guildId);
    if (!g) return;

    const now = Math.floor(Date.now() / 1000);
    g.db.run(
      `INSERT OR REPLACE INTO member_verifications
       (guild_id, user_id, ip_hash, fingerprint_hash, vpn_detected, is_alt, linked_user_id, access_token, refresh_token, user_connections, guilds_count, user_ip, geo_country, geo_city, isp_operator, user_agent, guilds_data, last_active_check, verified_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        guildId,
        userId,
        ipHash,
        fingerprintHash,
        vpnDetected ? 1 : 0,
        isAlt ? 1 : 0,
        linkedUserId,
        accessToken,
        refreshToken,
        userConnections,
        guildsCount,
        userIp,
        geoCountry,
        geoCity,
        ispOperator,
        userAgent,
        guildsData,
        now,
        now
      ]
    );
    this._saveGuild(g.db, g.path);
  }

  getVerification(guildId, userId) {
    const g = this.getGuildDB(guildId);
    if (!g) return null;

    const stmt = g.db.prepare('SELECT * FROM member_verifications WHERE user_id = ?');
    try {
      stmt.bind([userId]);
      return stmt.step() ? stmt.getAsObject() : null;
    } finally {
      stmt.free();
    }
  }

  getVerificationStats(guildId) {
    const g = this.getGuildDB(guildId);
    if (!g) return { totalVerified: 0, totalAlts: 0, totalVpn: 0, last24h: 0 };

    const cutoff24h = Math.floor(Date.now() / 1000) - 86400;
    const stmt = g.db.prepare(
      `SELECT
         COUNT(*) AS total_verified,
         COALESCE(SUM(CASE WHEN is_alt = 1 THEN 1 ELSE 0 END), 0) AS total_alts,
         COALESCE(SUM(CASE WHEN vpn_detected = 1 THEN 1 ELSE 0 END), 0) AS total_vpn,
         COALESCE(SUM(CASE WHEN verified_at >= ? THEN 1 ELSE 0 END), 0) AS last_24h
       FROM member_verifications`
    );
    try {
      stmt.bind([cutoff24h]);
      const row = stmt.step() ? stmt.getAsObject() : {};
      return {
        totalVerified: Number(row.total_verified || 0),
        totalAlts: Number(row.total_alts || 0),
        totalVpn: Number(row.total_vpn || 0),
        last24h: Number(row.last_24h || 0)
      };
    } finally {
      stmt.free();
    }
  }

  searchVerifications(guildId, opts = {}) {
    const g = this.getGuildDB(guildId);
    if (!g) {
      return { items: [], total: 0, stats: { totalVerified: 0, totalAlts: 0, totalVpn: 0, last24h: 0 } };
    }

    const rawQ = String(opts.query || '').trim();
    const likeQ = `%${rawQ}%`;
    const allowIpSearch = opts.allowIpSearch ? 1 : 0;
    const onlyAlts = opts.filter === 'alts' ? 1 : 0;
    const onlyVpn = opts.filter === 'vpn' ? 1 : 0;
    const onlyExpiredCheck = opts.filter === 'expired_check' ? 1 : 0;
    const expiredCutoff = Math.floor(Date.now() / 1000) - 86400;
    const limit = Math.min(Math.max(1, Number(opts.limit) || 50), 200);
    const offset = Math.max(0, Number(opts.offset) || 0);

    const filterParams = [
      rawQ, likeQ, likeQ, likeQ, likeQ, likeQ, likeQ, allowIpSearch, likeQ,
      onlyAlts,
      onlyVpn,
      onlyExpiredCheck, expiredCutoff
    ];

    const countStmt = g.db.prepare(
      `SELECT COUNT(*) AS cnt
       FROM member_verifications
       WHERE (? = '' OR user_id LIKE ? OR ip_hash LIKE ? OR COALESCE(fingerprint_hash, '') LIKE ? OR COALESCE(geo_country, '') LIKE ? OR COALESCE(geo_city, '') LIKE ? OR COALESCE(isp_operator, '') LIKE ? OR (? = 1 AND COALESCE(user_ip, '') LIKE ?))
         AND (? = 0 OR is_alt = 1)
         AND (? = 0 OR vpn_detected = 1)
         AND (? = 0 OR last_active_check < ?)`
    );

    let total = 0;
    try {
      countStmt.bind(filterParams);
      if (countStmt.step()) {
        total = Number(countStmt.getAsObject().cnt || 0);
      }
    } finally {
      countStmt.free();
    }

    const dataStmt = g.db.prepare(
      `SELECT *
       FROM member_verifications
       WHERE (? = '' OR user_id LIKE ? OR ip_hash LIKE ? OR COALESCE(fingerprint_hash, '') LIKE ? OR COALESCE(geo_country, '') LIKE ? OR COALESCE(geo_city, '') LIKE ? OR COALESCE(isp_operator, '') LIKE ? OR (? = 1 AND COALESCE(user_ip, '') LIKE ?))
         AND (? = 0 OR is_alt = 1)
         AND (? = 0 OR vpn_detected = 1)
         AND (? = 0 OR last_active_check < ?)
       ORDER BY verified_at DESC
       LIMIT ? OFFSET ?`
    );

    const items = [];
    try {
      dataStmt.bind([...filterParams, limit, offset]);
      while (dataStmt.step()) {
        items.push(dataStmt.getAsObject());
      }
    } finally {
      dataStmt.free();
    }

    return {
      items,
      total,
      stats: this.getVerificationStats(guildId)
    };
  }

  findAltsByHash(guildId, ipHash, fingerprintHash, currentUserId) {
    const g = this.getGuildDB(guildId);
    if (!g) return [];

    const stmt = g.db.prepare(
      `SELECT user_id, ip_hash, fingerprint_hash, verified_at
       FROM member_verifications
       WHERE user_id != ? AND (ip_hash = ? OR (fingerprint_hash IS NOT NULL AND fingerprint_hash = ?))`
    );
    const results = [];
    try {
      stmt.bind([currentUserId, ipHash, fingerprintHash || '']);
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      return results;
    } finally {
      stmt.free();
    }
  }

  deleteVerification(guildId, userId) {
    const g = this.getGuildDB(guildId);
    if (!g) return;

    g.db.run('DELETE FROM member_verifications WHERE user_id = ?', [userId]);
    this._saveGuild(g.db, g.path);
  }

  updateActiveCheck(guildId, userId) {
    const g = this.getGuildDB(guildId);
    if (!g) return;

    const now = Math.floor(Date.now() / 1000);
    g.db.run('UPDATE member_verifications SET last_active_check = ? WHERE user_id = ?', [now, userId]);
    this._saveGuild(g.db, g.path);
  }

  updateTokens(guildId, userId, accessToken, refreshToken) {
    const g = this.getGuildDB(guildId);
    if (!g) return;

    g.db.run(
      'UPDATE member_verifications SET access_token = ?, refresh_token = ? WHERE user_id = ?',
      [accessToken, refreshToken, userId]
    );
    this._saveGuild(g.db, g.path);
  }

  close() {
    this._saveCore();
    if (this.coreDb) this.coreDb.close();

    for (const [id, g] of this.guildDbs) {
      this._saveGuild(g.db, g.path);
      g.db.close();
    }
    this.guildDbs.clear();
  }
}

module.exports = DB;
