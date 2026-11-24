const { EmbedBuilder } = require('discord.js');

let api;

module.exports = {
  async onLoad(pluginApi) {
    api = pluginApi;
    api.log('info', 'Welcome plugin loaded');

    api.registerCommand('welcome', handleTest, {
      description: 'Test the welcome message',
      usage: '.welcome',
      permissions: ['ManageGuild']
    });

    api.registerCommand('setwelcome', handleSetWelcome, {
      description: 'Set the welcome channel',
      usage: '.setwelcome #channel',
      permissions: ['ManageGuild']
    });

    api.registerCommand('setrole', handleSetRole, {
      description: 'Define os cargos padrão para novos membros (aceita múltiplos cargos)',
      usage: '.setrole @cargo1 [@cargo2...]',
      permissions: ['ManageGuild']
    });

    api.registerEvent('guildMemberAdd', handleMemberAdd);
    api.registerEvent('guildMemberRemove', handleMemberRemove);
  },

  async onUnload() {
    api.log('info', 'Welcome plugin unloaded');
  }
};

function formatMessage(template, member) {
  return template
    .replaceAll('{user}', `<@${member.id}>`)
    .replaceAll('{username}', member.user.username)
    .replaceAll('{server}', member.guild.name)
    .replaceAll('{count}', String(member.guild.memberCount));
}

async function handleMemberAdd(member, bot) {
  if (member.user.bot) return;

  const config = api.getGuildData(member.guild.id, 'config') || {};

  // 1. Atribui os cargos configurados no Welcome
  if (config.auto_role) {
    const roleIds = Array.isArray(config.auto_role) ? config.auto_role : [config.auto_role];
    for (const rId of roleIds) {
      try {
        const role = member.guild.roles.cache.get(rId);
        if (role) await member.roles.add(role);
      } catch (e) {
        api.log('error', `Failed to auto-role ${rId}: ${e.message}`);
      }
    }
  }

  // 2. Integração com cargos iniciais da portaria do Verification (se configurados)
  const verifConfig = api.bot.db.getPluginData('verification', member.guild.id, 'config') || {};
  if (verifConfig.roles?.initial_add && Array.isArray(verifConfig.roles.initial_add)) {
    for (const rId of verifConfig.roles.initial_add) {
      try {
        const role = member.guild.roles.cache.get(rId);
        if (role && !member.roles.cache.has(rId)) await member.roles.add(role);
      } catch (e) {
        api.log('error', `Failed to add initial verif role ${rId}: ${e.message}`);
      }
    }
  }

  if (config.welcome_channel && config.welcome_message) {
    const channel = member.guild.channels.cache.get(config.welcome_channel);
    if (!channel) return;

    const text = formatMessage(config.welcome_message, member);
    const embed = new EmbedBuilder()
      .setDescription(text)
      .setColor(0x00ff88)
      .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
      .setTimestamp();

    channel.send({ embeds: [embed] }).catch(() => {});
  }
}

async function handleMemberRemove(member, bot) {
  if (member.user.bot) return;

  const config = api.getGuildData(member.guild.id, 'config') || {};
  if (config.goodbye_channel && config.goodbye_message) {
    const channel = member.guild.channels.cache.get(config.goodbye_channel);
    if (!channel) return;

    const text = formatMessage(config.goodbye_message, member);
    const embed = new EmbedBuilder()
      .setDescription(text)
      .setColor(0xff4444)
      .setTimestamp();

    channel.send({ embeds: [embed] }).catch(() => {});
  }
}

async function handleTest(message, args, bot) {
  const member = message.member;
  const config = api.getGuildData(message.guild.id, 'config') || {};

  if (!config.welcome_message) {
    return message.reply('No welcome message set. Use `.setwelcome #channel` first.');
  }

  const text = formatMessage(config.welcome_message, member);
  const embed = new EmbedBuilder()
    .setTitle('Welcome Preview')
    .setDescription(text)
    .setColor(0x00ff88)
    .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
    .setTimestamp();

  message.reply({ embeds: [embed] });
}

async function handleSetWelcome(message, args, bot) {
  const channel = message.mentions.channels.first();
  if (!channel) return message.reply('Usage: `.setwelcome #channel`');

  const config = api.getGuildData(message.guild.id, 'config') || {};
  config.welcome_channel = channel.id;
  api.setGuildData(message.guild.id, 'config', config);

  message.reply(`Welcome channel set to ${channel}`);
}

async function handleSetRole(message, args, bot) {
  const roles = [...message.mentions.roles.values()];
  if (!roles.length) return message.reply('Uso: `.setrole @cargo1 [@cargo2...]`');

  const botMember = message.guild.members.me;
  const validRoleIds = [];

  for (const role of roles) {
    if (role.managed) {
      return message.reply(`❌ O cargo ${role} é gerenciado por uma integração/bot e não pode ser atribuído automaticamente.`);
    }
    if (botMember && role.position >= botMember.roles.highest.position) {
      return message.reply(`❌ O cargo ${role} está acima ou na mesma posição do cargo do bot.`);
    }
    validRoleIds.push(role.id);
  }

  const config = api.getGuildData(message.guild.id, 'config') || {};
  config.auto_role = validRoleIds;
  api.setGuildData(message.guild.id, 'config', config);

  message.reply(`✅ Cargos de entrada automática configurados: ${roles.join(', ')}`);
}
