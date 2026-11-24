/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

const fs = require('fs');
const path = require('path');
const { Collection, REST, Routes, SlashCommandBuilder } = require('discord.js');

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

  /**
   * Sincroniza todos os comandos com suporte a Slash Command no Discord via REST API
   */
  async syncSlashCommands(guildId = null) {
    const token = process.env.DISCORD_TOKEN;
    const clientId = process.env.DISCORD_CLIENT_ID || this.bot.client?.user?.id;

    if (!token || !clientId) {
      this.log.warn('Cannot sync slash commands: Missing DISCORD_TOKEN or DISCORD_CLIENT_ID');
      return false;
    }

    const rest = new REST({ version: '10' }).setToken(token);
    const slashPayloads = [];

    for (const [name, cmd] of this.bot.commands) {
      if (cmd.slashBuilder) {
        slashPayloads.push(cmd.slashBuilder.toJSON());
      } else if (cmd.slash !== false) {
        // Construtor automático de Slash Command para comandos simples
        const builder = new SlashCommandBuilder()
          .setName(cmd.name)
          .setDescription(cmd.description ? cmd.description.slice(0, 100) : 'ARSynth command');

        // Adiciona opções declaradas no comando
        if (Array.isArray(cmd.options)) {
          for (const opt of cmd.options) {
            if (opt.type === 'USER') {
              builder.addUserOption(o => o.setName(opt.name).setDescription(opt.description || 'Target user').setRequired(!!opt.required));
            } else if (opt.type === 'CHANNEL') {
              builder.addChannelOption(o => o.setName(opt.name).setDescription(opt.description || 'Target channel').setRequired(!!opt.required));
            } else if (opt.type === 'ROLE') {
              builder.addRoleOption(o => o.setName(opt.name).setDescription(opt.description || 'Target role').setRequired(!!opt.required));
            } else {
              builder.addStringOption(o => o.setName(opt.name).setDescription(opt.description || 'Argument').setRequired(!!opt.required));
            }
          }
        }

        slashPayloads.push(builder.toJSON());
      }
    }

    try {
      this.log.info(`Syncing ${slashPayloads.length} slash commands to Discord...`);
      if (guildId) {
        await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: slashPayloads });
        this.log.info(`Successfully registered ${slashPayloads.length} slash commands for guild ${guildId}`);
      } else {
        await rest.put(Routes.applicationCommands(clientId), { body: slashPayloads });
        this.log.info(`Successfully registered ${slashPayloads.length} global slash commands`);
      }
      return true;
    } catch (err) {
      this.log.error('Failed to register slash commands via Discord REST API', { error: err.message });
      return false;
    }
  }
}

module.exports = CommandLoader;
