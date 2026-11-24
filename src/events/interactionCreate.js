/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

module.exports = {
  name: 'interactionCreate',
  async execute(interaction, bot) {
    if (!interaction.isChatInputCommand()) return;

    const cmd = bot.commands.get(interaction.commandName);
    if (!cmd) return;

    // 1. Validação de Permissões
    if (cmd.permissions?.length && interaction.member) {
      const missing = cmd.permissions.filter(p => !interaction.member.permissions.has(p));
      if (missing.length) {
        return interaction.reply({
          content: `You need the following permissions: ${missing.join(', ')}`,
          ephemeral: true
        });
      }
    }

    // 2. Validação de Cooldown
    if (cmd.cooldown) {
      const now = Date.now();
      const key = `${interaction.user.id}:${cmd.name}`;
      const last = bot.cooldowns.get(key) || 0;
      if (now - last < cmd.cooldown * 1000) {
        return interaction.reply({
          content: `Please wait ${cmd.cooldown}s before using this command again.`,
          ephemeral: true
        });
      }
      bot.cooldowns.set(key, now);
    }

    // 3. Execução do Comando Slash
    try {
      if (cmd.executeSlash) {
        await cmd.executeSlash(interaction, bot);
      } else {
        // Fallback para comando padrão se não tiver handler específico
        await cmd.execute(interaction, [], bot);
      }
    } catch (e) {
      bot.log.error(`Slash command /${cmd.name} execution failed`, { error: e.message });
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ content: 'Command execution error.', ephemeral: true }).catch(() => {});
      } else {
        await interaction.reply({ content: 'Command execution error.', ephemeral: true }).catch(() => {});
      }
    }
  }
};
