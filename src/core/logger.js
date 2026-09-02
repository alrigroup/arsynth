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
    return new Logger({ level: Object.keys(LEVELS)[this.level], prefix: `${this.prefix}:${prefix}`, logDir: this.logDir });
  }
}

module.exports = Logger;
