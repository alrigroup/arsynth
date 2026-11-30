const { Client, Collection, GatewayIntentBits } = require('discord.js');
const Logger = require('./logger');
const Config = require('./config');
const DB = require('./database');
const CommandLoader = require('../commands/loader');
const EventLoader = require('../events/loader');
const PluginLoader = require('../plugins/loader');
const CoreBridge = require('./bridge');

const INTENT_MAP = {
  Guilds: GatewayIntentBits.Guilds,
  GuildMessages: GatewayIntentBits.GuildMessages,
  GuildMembers: GatewayIntentBits.GuildMembers,
  MessageContent: GatewayIntentBits.MessageContent,
  GuildBans: GatewayIntentBits.GuildBans,
  GuildInvites: GatewayIntentBits.GuildInvites,
  DirectMessages: GatewayIntentBits.DirectMessages,
  GuildVoiceStates: GatewayIntentBits.GuildVoiceStates
};

class Bot {
  constructor() {
    this.log = new Logger({ prefix: 'CORE' });
    this.config = new Config(this.log);
    this.db = null;
    this.client = null;
    this.commands = new Collection();
    this.cooldowns = new Collection();
    this.commandLoader = null;
    this.eventLoader = null;
    this.pluginLoader = null;
    this.bridge = null;
    this._running = false;
    this._stopping = false;
    this._cooldownSweep = null;
  }

  async start() {
    this.log.info('Starting ARSYNTH (Synth)...');

    this.config.load();

    this.db = new DB(this.config, this.log);
    await this.db.init();

    const intents = (this.config.get('bot.intents') || [])
      .map(i => INTENT_MAP[i])
      .filter(Boolean);

    this.client = new Client({ intents });
    this.bridge = new CoreBridge(this);

    this.commandLoader = new CommandLoader(this);
    this.eventLoader = new EventLoader(this);
    this.pluginLoader = new PluginLoader(this);

    await this.commandLoader.loadAll();
    await this.eventLoader.loadAll();
    await this.pluginLoader.loadAll();
    await this.bridge.start();

    const token = process.env.DISCORD_TOKEN;
    if (!token) {
      throw new Error('DISCORD_TOKEN is required and must be injected at runtime');
    }

    await this.client.login(token);
    this._running = true;
    this._cooldownSweep = setInterval(() => {
      const cutoff = Date.now() - 3600000;
      for (const [key, timestamp] of this.cooldowns) {
        if (timestamp < cutoff) this.cooldowns.delete(key);
      }
    }, 300000);
    this._cooldownSweep.unref();

    const logCfg = this.config.get('logging', {});
    if (logCfg.discord_channel_id) {
      this.log.setDiscordSink(
        this.client,
        logCfg.discord_channel_id,
        logCfg.discord_min_level || 'info',
        logCfg.batch_ms || 1500
      );
      this.log.info(`Discord log channel enabled: ${logCfg.discord_channel_id}`);
    }

    this.log.info('ARSYNTH (Synth) is online');
  }

  async stop() {
    if (this._stopping) return;
    this._stopping = true;
    this.log.info('Shutting down ARSYNTH...');
    this._running = false;
    if (this._cooldownSweep) {
      clearInterval(this._cooldownSweep);
      this._cooldownSweep = null;
    }
    if (this.bridge) await this.bridge.stop();
    if (this.pluginLoader) await this.pluginLoader.unloadAll();
    if (this.eventLoader) this.eventLoader.unloadAll();
    if (this.client) this.client.destroy();
    if (this.db) this.db.close();
    this.log.info('ARSYNTH stopped');
  }

  isRunning() { return this._running; }
}

module.exports = Bot;
