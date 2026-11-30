const { PermissionFlagsBits } = require('discord.js');

module.exports = {
  name: 'ping',
  description: 'Check bot latency',
  usage: '.ping or /ping',
  permissions: [],
  slash: true,

  async execute(message, args, bot) {
    const sent = await message.reply('Pinging...');
    const latency = sent.createdTimestamp - message.createdTimestamp;
    const wsLatency = bot.client.ws.ping;

    sent.edit({
      content: null,
      embeds: [{
        title: 'Pong!',
        color: 0x00ff88,
        fields: [
          { name: 'Message Latency', value: `${latency}ms`, inline: true },
          { name: 'WebSocket', value: `${wsLatency}ms`, inline: true }
        ],
        timestamp: new Date().toISOString()
      }]
    });
  },

  async executeSlash(interaction, bot) {
    await interaction.deferReply();
    const sent = await interaction.fetchReply();
    const latency = sent.createdTimestamp - interaction.createdTimestamp;
    const wsLatency = bot.client.ws.ping;

    await interaction.editReply({
      content: null,
      embeds: [{
        title: 'Pong!',
        color: 0x00ff88,
        fields: [
          { name: 'Interaction Latency', value: `${latency}ms`, inline: true },
          { name: 'WebSocket', value: `${wsLatency}ms`, inline: true }
        ],
        timestamp: new Date().toISOString()
      }]
    });
  }
};
