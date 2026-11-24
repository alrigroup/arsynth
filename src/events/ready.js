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

    // Sincroniza Slash Commands com a API do Discord
    if (bot.commandLoader) {
      setTimeout(async () => {
        try {
          await bot.commandLoader.syncSlashCommands();
        } catch (e) {
          bot.log.error('Auto sync slash commands failed on ready', { error: e.message });
        }
      }, 3000);
    }
  }
};
