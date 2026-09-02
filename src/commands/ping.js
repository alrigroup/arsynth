const { PermissionFlagsBits } = require('discord.js');

module.exports = {
  name: 'ping',
  description: 'Check bot latency',
  usage: '.ping',
  permissions: [],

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
  }
};
