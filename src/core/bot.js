const { Client, Collection, GatewayIntentBits } = require('discord.js');
const Logger = require('./logger');
const Config = require('./config');
const DB = require('./database');
const CommandLoader = require('../commands/loader');
const EventLoader = require('../events/loader');
const PluginLoader = require('../plugins/loader');

const INTENT_MAP = {
  Guilds: GatewayIntentBits.Guilds,
  GuildMessages: GatewayIntentBits.GuildMessages,
  GuildMembers: GatewayIntentBits.GuildMembers,
  MessageContent: GatewayIntentBits.MessageContent,
  GuildBans: GatewayIntentBits.GuildBans,
  GuildInvites: GatewayIntentBits.GuildInvites,
  DirectMessages: GatewayIntentBits.DirectMessages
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
    this._running = false;
  }

  async start() {
    this.log.info('Starting ARDCBOT...');

    this.config.load();

    this.db = new DB(this.config, this.log);
    await this.db.init();

    const intents = (this.config.get('bot.intents') || [])
      .map(i => INTENT_MAP[i])
      .filter(Boolean);

    this.client = new Client({ intents });

    this.commandLoader = new CommandLoader(this);
    this.eventLoader = new EventLoader(this);
    this.pluginLoader = new PluginLoader(this);

    await this.commandLoader.loadAll();
    await this.eventLoader.loadAll();
    await this.pluginLoader.loadAll();

    const token = this.config.get('bot.token') || process.env.DISCORD_TOKEN;
    if (!token) {
      this.log.error('No bot token! Set DISCORD_TOKEN in .env or bot.token in config/config.json');
      process.exit(1);
    }

    await this.client.login(token);
    this._running = true;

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

    this.log.info('ARDCBOT is online');
  }

  async stop() {
    this.log.info('Shutting down ARDCBOT...');
    this._running = false;
    await this.pluginLoader.unloadAll();
    this.client.destroy();
    this.db.close();
    this.log.info('ARDCBOT stopped');
  }

  isRunning() { return this._running; }
}

module.exports = Bot;
