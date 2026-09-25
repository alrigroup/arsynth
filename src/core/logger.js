const fs = require('fs');
const path = require('path');

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
const COLORS = {
  debug: '\x1b[90m',
  info: '\x1b[36m',
  warn: '\x1b[33m',
  error: '\x1b[31m',
  reset: '\x1b[0m'
};

class Logger {
  constructor(opts = {}) {
    this.level = LEVELS[opts.level || 'info'] ?? 1;
    this.prefix = opts.prefix || 'ARDCBOT';
    this.logDir = opts.logDir || path.join(process.cwd(), 'logs');
    this._stream = null;
    this._discordClient = null;
    this._discordChannelId = null;
    this._discordMinLevel = 1;
    this._dcQueue = [];
    this._dcFlushTimer = null;
    this._dcBatchMs = 1500;
    this._dcFailed = 0;
  }

  setDiscordSink(client, channelId, minLevel = 'info', batchMs = 1500) {
    this._discordClient = client;
    this._discordChannelId = channelId;
    this._discordMinLevel = LEVELS[minLevel] ?? 1;
    this._dcBatchMs = batchMs;
  }

  _dcPush(lvl, line) {
    if (!this._discordClient || !this._discordChannelId) return;
    if (LEVELS[lvl] < this._discordMinLevel) return;
    this._dcQueue.push(`\`\`\`ansi\n\x1b[${lvl === 'error' ? 31 : lvl === 'warn' ? 33 : 36}m${line}\n\`\`\``);
    if (this._dcQueue.length >= 8) { this._dcFlush(); return; }
    if (!this._dcFlushTimer) {
      this._dcFlushTimer = setTimeout(() => { this._dcFlush(); }, this._dcBatchMs);
    }
  }

  async _dcFlush() {
    if (this._dcFlushTimer) { clearTimeout(this._dcFlushTimer); this._dcFlushTimer = null; }
    if (!this._dcQueue.length) return;
    const batch = this._dcQueue.splice(0, this._dcQueue.length).join('\n');
    if (batch.length > 1900) {
      const chunks = [];
      let cur = '';
      for (const block of batch.split('\n')) {
        if ((cur + '\n' + block).length > 1900) { chunks.push(cur); cur = block; }
        else cur = cur ? cur + '\n' + block : block;
      }
      if (cur) chunks.push(cur);
      for (const c of chunks) {
        try { await this._discordClient.channels.cache.get(this._discordChannelId)?.send(c); this._dcFailed = 0; }
        catch (_) { this._dcFailed++; if (this._dcFailed >= 3) { this._dcQueue = []; return; } }
      }
      return;
    }
    try {
      await this._discordClient.channels.cache.get(this._discordChannelId)?.send(batch);
      this._dcFailed = 0;
    } catch (_) {
      this._dcFailed++;
      if (this._dcFailed >= 3) { this._dcQueue = []; return; }
      if (this._dcQueue.length < 8 && this._dcBatchMs) {
        setTimeout(() => this._dcFlush(), 2000);
      }
    }
  }

  _ts() {
    return new Date().toISOString();
  }

  _fmt(lvl, msg, extra) {
    const tag = `[${this._ts()}] [${lvl.toUpperCase()}] [${this.prefix}]`;
    const base = `${COLORS[lvl] || ''}${tag}${COLORS.reset} ${msg}`;
    return extra ? `${base} ${JSON.stringify(extra)}` : base;
  }

  _write(lvl, msg, extra) {
    if (LEVELS[lvl] < this.level) return;
    const line = this._fmt(lvl, msg, extra);
    console.log(line);
    this._toFile(lvl, msg, extra);
    this._dcPush(lvl, line.replace(/\x1b\[[0-9;]*m/g, ''));
  }

  _toFile(lvl, msg, extra) {
    try {
      if (!fs.existsSync(this.logDir)) fs.mkdirSync(this.logDir, { recursive: true });
      const file = path.join(this.logDir, `${this._ts().slice(0, 10)}.log`);
      const line = `${this._ts()} [${lvl.toUpperCase()}] [${this.prefix}] ${msg}${extra ? ' ' + JSON.stringify(extra) : ''}\n`;
      fs.appendFileSync(file, line);
    } catch (_) {}
  }

  debug(msg, extra) { this._write('debug', msg, extra); }
  info(msg, extra) { this._write('info', msg, extra); }
  warn(msg, extra) { this._write('warn', msg, extra); }
  error(msg, extra) { this._write('error', msg, extra); }

  child(prefix) {
    const child = new Logger({ level: Object.keys(LEVELS)[this.level], prefix: `${this.prefix}:${prefix}`, logDir: this.logDir });
    child._discordClient = this._discordClient;
    child._discordChannelId = this._discordChannelId;
    child._discordMinLevel = this._discordMinLevel;
    child._dcBatchMs = this._dcBatchMs;
    return child;
  }
}

module.exports = Logger;
