const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits } = require('discord.js');

let api;

module.exports = {
  async onLoad(pluginApi) {
    api = pluginApi;
    api.log('info', 'Ticket plugin loaded');

    api.registerCommand('ticket', handleTicket, {
      description: 'Open a support ticket',
      usage: '.ticket [reason]'
    });

    api.registerCommand('close', handleClose, {
      description: 'Close the current ticket',
      usage: '.close [reason]',
      permissions: ['ManageChannels']
    });

    api.registerCommand('ticketsetup', handleSetup, {
      description: 'Set up the ticket panel',
      usage: '.ticketsetup #channel',
      permissions: ['ManageGuild'],
      options: [
        { name: 'channel', type: 'CHANNEL', description: 'Channel where the ticket panel will be posted', required: true }
      ]
    });

    api.registerEvent('interactionCreate', handleInteraction);

    // Web Dashboard Routes
    api.registerWebRoute('GET', '/active', async (_req, ctx) => {
      const entries = api.db.listPluginDataByPrefix('ticket', ctx.guildId, 'ticket_');
      const active = [];
      for (const entry of entries) {
        const channelId = entry.key.replace(/^ticket_/, '');
        const ch = ctx.guild.channels.cache.get(channelId);
        if (!ch) {
          api.deleteGuildData(ctx.guildId, entry.key);
          continue;
        }
        const openerId = entry.value?.user_id || null;
        const opener = openerId ? ctx.guild.members.cache.get(openerId) : null;
        active.push({
          channelId,
          channelName: ch.name,
          userId: openerId,
          username: opener ? opener.user.username : null,
          openedAt: entry.value?.opened_at || null,
          reason: entry.value?.reason || 'No reason provided'
        });
      }
      return { status: 200, data: { tickets: active.sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0)) } };
    }, { permission: 'ManageGuild' });

    api.registerWebRoute('POST', '/deploy-panel', async (_req, ctx) => {
      const config = api.getGuildData(ctx.guildId, 'config') || {};
      const channelId = String(ctx.body.channelId || config.ticket_panel || '').replace(/[^\d]/g, '');
      if (!channelId) return { status: 400, data: { error: 'Select a target channel first' } };

      const channel = ctx.guild.channels.cache.get(channelId)
        || await ctx.guild.channels.fetch(channelId).catch(() => null);
      if (!channel || !channel.isTextBased()) {
        return { status: 400, data: { error: 'Invalid text channel' } };
      }

      const embed = new EmbedBuilder()
        .setTitle(String(ctx.body.title || '📩 Support Tickets').slice(0, 100))
        .setDescription(String(ctx.body.description || 'Click the button below to open a private support channel with our staff.').slice(0, 1500))
        .setColor(0x00d2ff)
        .setFooter({ text: 'ARSynth Support Engine' })
        .setTimestamp();

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('ticket_create')
          .setLabel(String(ctx.body.buttonLabel || 'Open Ticket').slice(0, 50))
          .setStyle(ButtonStyle.Primary)
      );

      await channel.send({ embeds: [embed], components: [row] });
      config.ticket_panel = channel.id;
      api.setGuildData(ctx.guildId, 'config', config);
      api.log('info', `Ticket panel deployed to #${channel.name} by ${ctx.actor.username}`);
      return { status: 200, data: { success: true, channelId: channel.id } };
    }, { permission: 'ManageGuild' });

    api.registerWebRoute('POST', '/close/:channelId', async (_req, ctx) => {
      const channelId = String(ctx.params.channelId || '').replace(/[^\d]/g, '');
      const channel = ctx.guild.channels.cache.get(channelId)
        || await ctx.guild.channels.fetch(channelId).catch(() => null);
      if (!channel) return { status: 404, data: { error: 'Ticket channel not found' } };

      let rejectedError = null;
      await closeTicket({
        guild: ctx.guild,
        channel,
        actor: `<@${ctx.actor.userId}> (Web Dashboard)`,
        reason: String(ctx.body.reason || 'Closed remotely from ARSynth Dashboard'),
        reject: msg => { rejectedError = msg; }
      });

      if (rejectedError) return { status: 400, data: { error: rejectedError } };
      api.emitDashboardEvent(ctx.guildId, 'ticket_closed', { channelId });
      return { status: 200, data: { success: true } };
    }, { permission: 'ManageChannels' });
  },

  async onUnload() {
    api.log('info', 'Ticket plugin unloaded');
  }
};

async function handleTicket(message, args, bot) {
  const guild = message.guild;
  const config = api.getGuildData(guild.id, 'config') || {};
  const categoryId = config.category_id;

  const userTickets = api.getGuildData(guild.id, `user_${message.author.id}`) || 0;
  const maxTickets = config.max_tickets || 5;

  if (userTickets >= maxTickets) {
    return message.reply(`You already have ${userTickets} open tickets (max: ${maxTickets})`);
  }

  const channel = await guild.channels.create({
    name: `ticket-${message.author.username}`,
    type: ChannelType.GuildText,
    parent: categoryId || null,
    permissionOverwrites: [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: message.author.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
      ...(config.staff_role ? [{ id: config.staff_role, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }] : [])
    ]
  });

  api.setGuildData(guild.id, `user_${message.author.id}`, userTickets + 1);
  api.setGuildData(guild.id, `ticket_${channel.id}`, {
    user_id: message.author.id,
    opened_at: Date.now(),
    reason: args.join(' ') || 'No reason provided'
  });

  const embed = new EmbedBuilder()
    .setTitle('Ticket Opened')
    .setDescription(`Hello ${message.author}! A staff member will be with you shortly.\n\n**Reason:** ${args.join(' ') || 'No reason provided'}`)
    .setColor(0xffaa00)
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket_close')
      .setLabel('Close Ticket')
      .setStyle(ButtonStyle.Danger)
  );

  channel.send({ embeds: [embed], components: [row] });
  api.emitDashboardEvent(guild.id, 'ticket_opened', { channelId: channel.id, userId: message.author.id });
  message.reply(`Ticket opened: ${channel}`);
}

async function handleClose(message, args) {
  return closeTicket({
    guild: message.guild,
    channel: message.channel,
    actor: message.author,
    reason: args.join(' ') || 'No reason',
    reject: content => message.reply(content)
  });
}

async function closeTicket({ guild, channel, actor, reason, reject }) {
  const config = api.getGuildData(guild.id, 'config') || {};
  const logChannel = config.log_channel ? guild.channels.cache.get(config.log_channel) : null;
  const ticketData = api.getGuildData(guild.id, `ticket_${channel.id}`);
  if (!ticketData) return reject('This is not a ticket channel.');

  const embed = new EmbedBuilder()
    .setTitle('Ticket Closed')
    .setDescription(`Closed by ${actor}\n**Reason:** ${reason}`)
    .setColor(0xff0000)
    .setTimestamp();

  if (logChannel) {
    await logChannel.send({ embeds: [embed] }).catch(error => {
      api.log('warn', 'Failed to write ticket close audit log', { error: error.message });
    });
  }

  const userId = ticketData.user_id;
  const userTickets = api.getGuildData(guild.id, `user_${userId}`) || 0;
  api.setGuildData(guild.id, `user_${userId}`, Math.max(0, userTickets - 1));
  api.deleteGuildData(guild.id, `ticket_${channel.id}`);

  await channel.send('Closing in 5 seconds...');
  const closeTimer = setTimeout(() => {
    channel.delete().catch(error => {
      api.log('warn', 'Failed to delete closed ticket channel', { error: error.message });
    });
  }, 5000);
  closeTimer.unref();
}

async function handleSetup(message, args, bot) {
  let channel = message.mentions?.channels?.first ? message.mentions.channels.first() : null;
  if (!channel && args?.[0]) {
    channel = message.guild.channels.cache.get(String(args[0]).replace(/[<#>]/g, ''));
  }
  if (!channel) return message.reply('Usage: `.ticketsetup #channel`');

  const embed = new EmbedBuilder()
    .setTitle('Support Tickets')
    .setDescription('Click the button below to open a support ticket.')
    .setColor(0x00aaff)
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket_create')
      .setLabel('Open Ticket')
      .setStyle(ButtonStyle.Primary)
  );

  await channel.send({ embeds: [embed], components: [row] });

  const config = api.getGuildData(message.guild.id, 'config') || {};
  config.ticket_panel = channel.id;
  api.setGuildData(message.guild.id, 'config', config);

  message.reply(`Ticket panel sent to ${channel}`);
}

async function handleInteraction(interaction, bot) {
  if (!interaction.isButton()) return;

  if (interaction.customId === 'ticket_create') {
    const guild = interaction.guild;
    const config = api.getGuildData(guild.id, 'config') || {};

    const userTickets = api.getGuildData(guild.id, `user_${interaction.user.id}`) || 0;
    if (userTickets >= (config.max_tickets || 5)) {
      return interaction.reply({ content: 'You have too many open tickets.', ephemeral: true });
    }

    const channel = await guild.channels.create({
      name: `ticket-${interaction.user.username}`,
      type: ChannelType.GuildText,
      parent: config.category_id || null,
      permissionOverwrites: [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
        ...(config.staff_role ? [{ id: config.staff_role, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }] : [])
      ]
    });

    api.setGuildData(guild.id, `user_${interaction.user.id}`, userTickets + 1);
    api.setGuildData(guild.id, `ticket_${channel.id}`, {
      user_id: interaction.user.id,
      opened_at: Date.now(),
      reason: 'Created via button'
    });

    api.emitDashboardEvent(guild.id, 'ticket_opened', { channelId: channel.id, userId: interaction.user.id });
    interaction.reply({ content: `Ticket created: ${channel}`, ephemeral: true });

    const embed = new EmbedBuilder()
      .setTitle('Ticket Opened')
      .setDescription(`Hello ${interaction.user}! A staff member will assist you.`)
      .setColor(0xffaa00);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket_close').setLabel('Close').setStyle(ButtonStyle.Danger)
    );

    channel.send({ embeds: [embed], components: [row] });
  }

  if (interaction.customId === 'ticket_close') {
    if (!interaction.guild || !interaction.channel) return;
    await interaction.deferReply({ ephemeral: true });
    await closeTicket({
      guild: interaction.guild,
      channel: interaction.channel,
      actor: interaction.user,
      reason: 'Closed from ticket button',
      reject: content => interaction.editReply({ content })
    });
    await interaction.editReply({ content: 'Ticket is closing.' });
  }
}
