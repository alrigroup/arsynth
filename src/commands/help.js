const { EmbedBuilder } = require('discord.js');

module.exports = {
  name: 'help',
  description: 'List all commands or get info about a command',
  usage: '.help [command]',
  permissions: [],

  async execute(message, args, bot) {
    const prefix = bot.config.get('bot.prefix', '.');

    if (args[0]) {
      const cmd = bot.commands.get(args[0].toLowerCase());
      if (!cmd) return message.reply(`Unknown command: \`${args[0]}\``);

      const embed = new EmbedBuilder()
        .setTitle(`Command: ${cmd.name}`)
        .setDescription(cmd.description || 'No description')
        .setColor(0x00ff88)
        .addFields(
          { name: 'Usage', value: `\`${cmd.usage || prefix + cmd.name}\``, inline: true },
          { name: 'Permissions', value: cmd.permissions?.length ? cmd.permissions.join(', ') : 'None', inline: true }
        );
      return message.reply({ embeds: [embed] });
    }

    const embed = new EmbedBuilder()
      .setTitle('ARDCBOT Commands')
      .setDescription('All available commands')
      .setColor(0x00ff88)
      .setFooter({ text: `Use ${prefix}help <command> for more info` });

    const cmds = [...bot.commands.values()];
    const pluginCmds = cmds.filter(c => c._plugin);
    const coreCmds = cmds.filter(c => !c._plugin);

    if (coreCmds.length) {
      embed.addFields({
        name: 'Core',
        value: coreCmds.map(c => `\`${prefix}${c.name}\` - ${c.description || 'No desc'}`).join('\n')
      });
    }

    const plugins = {};
    for (const c of pluginCmds) {
      const p = c._plugin || 'unknown';
      if (!plugins[p]) plugins[p] = [];
      plugins[p].push(c);
    }
    for (const [plugin, cmds] of Object.entries(plugins)) {
      embed.addFields({
        name: `Plugin: ${plugin}`,
        value: cmds.map(c => `\`${prefix}${c.name}\` - ${c.description || 'No desc'}`).join('\n')
      });
    }

    message.reply({ embeds: [embed] });
  }
};
