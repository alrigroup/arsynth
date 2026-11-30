const fs = require('fs');
const path = require('path');

class EventLoader {
  constructor(bot) {
    this.bot = bot;
    this.log = bot.log.child('events');
    this.dir = path.join(__dirname);
    this._loaded = new Map();
  }

  async loadAll() {
    const files = fs.readdirSync(this.dir).filter(f => f.endsWith('.js') && f !== 'loader.js' && !/\.[0-9a-f]{8}\.js$/.test(f));
    for (const file of files) {
      try {
        const event = require(path.join(this.dir, file));
        if (event.name && event.execute) {
          this._register(event);
        }
      } catch (e) {
        this.log.error(`Failed to load event ${file}`, { error: e.message });
      }
    }
    this.log.info(`Loaded ${this._loaded.size} events`);
  }

  _register(event) {
    const handler = async (...args) => {
      try {
        await event.execute(...args, this.bot);
      } catch (e) {
        this.log.error(`Event ${event.name} error`, { error: e.message });
      }
    };

    if (event.once) {
      this.bot.client.once(event.name, handler);
    } else {
      this.bot.client.on(event.name, handler);
    }

    this._loaded.set(event.name, { event, handler });
  }

  async loadFromDir(dir) {
    if (!fs.existsSync(dir)) return 0;
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
    let loaded = 0;
    for (const file of files) {
      try {
        const event = require(path.join(dir, file));
        if (event.name && event.execute && !this._loaded.has(event.name)) {
          this._register(event);
          loaded++;
        }
      } catch (e) {
        this.log.error(`Failed to load ${file}`, { error: e.message });
      }
    }
    return loaded;
  }

  unload(eventName) {
    const entry = this._loaded.get(eventName);
    if (entry) {
      this.bot.client.removeListener(entry.event.name, entry.handler);
      this._loaded.delete(eventName);
      this.log.info(`Unloaded event: ${eventName}`);
      return true;
    }
    return false;
  }

  unloadAll() {
    for (const [name] of this._loaded) {
      this.unload(name);
    }
  }
}

module.exports = EventLoader;
