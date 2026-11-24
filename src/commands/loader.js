const fs = require('fs');
const path = require('path');
const { Collection } = require('discord.js');

class CommandLoader {
  constructor(bot) {
    this.bot = bot;
    this.log = bot.log.child('commands');
    this.dir = path.join(__dirname);
  }

  async loadAll() {
    const files = fs.readdirSync(this.dir).filter(f => f.endsWith('.js') && f !== 'loader.js' && !/\.[0-9a-f]{8}\.js$/.test(f));
    for (const file of files) {
      try {
        const cmd = require(path.join(this.dir, file));
        if (cmd.name && cmd.execute) {
          this.bot.commands.set(cmd.name, cmd);
          this.log.info(`Loaded command: ${cmd.name}`);
        }
      } catch (e) {
        this.log.error(`Failed to load command ${file}`, { error: e.message });
      }
    }
    this.log.info(`Loaded ${this.bot.commands.size} commands`);
  }

  async loadFromDir(dir) {
    if (!fs.existsSync(dir)) return 0;
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
    let loaded = 0;
    for (const file of files) {
      try {
        const cmd = require(path.join(dir, file));
        if (cmd.name && cmd.execute) {
          this.bot.commands.set(cmd.name, cmd);
          loaded++;
        }
      } catch (e) {
        this.log.error(`Failed to load ${file}`, { error: e.message });
      }
    }
    return loaded;
  }

  unload(name) {
    const cmd = this.bot.commands.get(name);
    if (cmd) {
      this.bot.commands.delete(name);
      this.log.info(`Unloaded command: ${name}`);
      return true;
    }
    return false;
  }

  has(name) { return this.bot.commands.has(name); }
}

module.exports = CommandLoader;
