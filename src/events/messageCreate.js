module.exports = {
  name: 'messageCreate',
  async execute(message, bot) {
    if (message.author.bot) return;
    if (!message.guild) return;

    const prefix = bot.config.get('bot.prefix', '.');
    if (!message.content.startsWith(prefix)) return;

    const args = message.content.slice(prefix.length).trim().split(/\s+/);
    const cmdName = args.shift().toLowerCase();

    const cmd = bot.commands.get(cmdName);
    if (!cmd) return;

    if (cmd.permissions?.length) {
      const missing = cmd.permissions.filter(p => !message.member.permissions.has(p));
      if (missing.length) {
        return message.reply(`You need: ${missing.join(', ')}`);
      }
    }

    if (cmd.cooldown) {
      const now = Date.now();
      const key = `${message.author.id}:${cmd.name}`;
      const last = bot.cooldowns.get(key) || 0;
      if (now - last < cmd.cooldown * 1000) {
        return message.reply(`Cooldown: ${cmd.cooldown}s`);
      }
      bot.cooldowns.set(key, now);
    }

    try {
      await cmd.execute(message, args, bot);
    } catch (e) {
      bot.log.error(`Command ${cmd.name} failed`, { error: e.message });
      message.reply('Command error.').catch(() => {});
    }
  }
};
