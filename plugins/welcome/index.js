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
      permissions: ['ManageGuild'],
      options: [
        { name: 'channel', type: 'CHANNEL', description: 'Canal para mensagens de boas-vindas', required: true }
      ]
    });

    api.registerCommand('setrole', handleSetRole, {
      description: 'Define os cargos padrão para novos membros (aceita múltiplos cargos)',
      usage: '.setrole @cargo1 [@cargo2...]',
      permissions: ['ManageGuild'],
      options: [
        { name: 'role', type: 'ROLE', description: 'Cargo inicial para novos membros', required: true }
      ]
    });

    api.registerEvent('guildMemberAdd', handleMemberAdd);
    api.registerEvent('guildMemberRemove', handleMemberRemove);

    api.registerWebRoute('POST', '/test-welcome', async (_req, ctx) => {
      const config = api.getGuildData(ctx.guildId, 'config') || {};
      const channelId = String(ctx.body.channelId || config.welcome_channel || '').replace(/[^\d]/g, '');
      if (!channelId) {
        return { status: 400, data: { error: 'Configure or select a welcome channel first' } };
      }

      const channel = ctx.guild.channels.cache.get(channelId)
        || await ctx.guild.channels.fetch(channelId).catch(() => null);
      if (!channel || !channel.isTextBased()) {
        return { status: 400, data: { error: 'Invalid text channel' } };
      }

      const member = ctx.guild.members.cache.get(ctx.actor.userId)
        || await ctx.guild.members.fetch(ctx.actor.userId).catch(() => null);
      const template = String(ctx.body.template || config.welcome_message || 'Welcome to **{server}**, {user}! You are member #{count}.');

      const text = member
        ? formatMessage(template, member)
        : template.replaceAll('{server}', ctx.guild.name).replaceAll('{count}', String(ctx.guild.memberCount));

      const embed = new EmbedBuilder()
        .setTitle('Welcome Preview')
        .setDescription(text)
        .setColor(0x00ff88)
        .setThumbnail(member ? member.user.displayAvatarURL({ dynamic: true }) : ctx.guild.iconURL({ dynamic: true }))
        .setFooter({ text: 'ARSynth Welcome Preview' })
        .setTimestamp();

      await channel.send({ embeds: [embed] });
      api.log('info', `Test welcome embed dispatched to #${channel.name} by ${ctx.actor.username}`);
      return { status: 200, data: { success: true, channelId: channel.id } };
    }, { permission: 'ManageGuild' });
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
        if (role) {
          await member.roles.add(role);
          api.log('info', `Auto-role ${role.name} (${rId}) assigned to new member ${member.user.tag} (${member.id})`);
        }
      } catch (e) {
        api.log('error', `Failed to auto-role ${rId} on ${member.id}: ${e.message}`);
      }
    }
  }

  // 2. Integração com cargos iniciais da portaria do Verification (se configurados)
  const verifConfig = api.bot.db.getPluginData('verification', member.guild.id, 'config') || {};
  if (verifConfig.roles?.initial_add && Array.isArray(verifConfig.roles.initial_add)) {
    for (const rId of verifConfig.roles.initial_add) {
      try {
        const role = member.guild.roles.cache.get(rId);
        if (role && !member.roles.cache.has(rId)) {
          await member.roles.add(role);
          api.log('info', `Initial verif role ${role.name} (${rId}) assigned to new member ${member.user.tag} (${member.id})`);
        }
      } catch (e) {
        api.log('error', `Failed to add initial verif role ${rId} on ${member.id}: ${e.message}`);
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
  let channel = message.mentions?.channels?.first ? message.mentions.channels.first() : null;
  if (!channel && args?.[0]) {
    const cleanId = String(args[0]).replace(/[<#>]/g, '');
    channel = message.guild.channels.cache.get(cleanId);
  }
  if (!channel) return message.reply('Uso: `.setwelcome #canal` ou `/setwelcome channel:#canal`');

  const config = api.getGuildData(message.guild.id, 'config') || {};
  config.welcome_channel = channel.id;
  api.setGuildData(message.guild.id, 'config', config);

  message.reply(`✅ Canal de boas-vindas configurado para ${channel}`);
}

async function handleSetRole(message, args, bot) {
  let roles = [];
  if (message.mentions?.roles?.size) {
    roles = [...message.mentions.roles.values()];
  }
  if (!roles.length && args?.length) {
    for (const arg of args) {
      const cleanId = String(arg).replace(/[<@&>]/g, '');
      const r = message.guild.roles.cache.get(cleanId);
      if (r && !roles.some(existing => existing.id === r.id)) {
        roles.push(r);
      }
    }
  }

  if (!roles.length) return message.reply('Uso: `.setrole @cargo1 [@cargo2...]` ou `/setrole role:@cargo`');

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
