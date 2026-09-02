module.exports = {
  name: 'clientReady',
  once: true,
  execute(client, bot) {
    bot.log.info(`Logged in as ${client.user.tag} (${client.user.id})`);
    client.user.setPresence({
      status: bot.config.get('bot.status', 'online'),
      activities: [{
        name: bot.config.get('bot.status_text', 'ALRIOS | .help'),
        type: 0
      }]
    });
  }
};
