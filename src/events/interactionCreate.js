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

    // 3. Montagem inteligente de argumentos a partir das opções do Slash Command
    const args = [];
    if (interaction.options) {
      const targetUser = interaction.options.getUser('user') || interaction.options.getUser('usuario') || interaction.options.getUser('target');
      if (targetUser) {
        args.push(targetUser.id);
      }
      const targetRole = interaction.options.getRole('role') || interaction.options.getRole('cargo');
      if (targetRole) {
        args.push(targetRole.id);
      }
      const targetChannel = interaction.options.getChannel('channel') || interaction.options.getChannel('canal');
      if (targetChannel) {
        args.push(targetChannel.id);
      }
      // Outros argumentos de texto
      for (const opt of interaction.options.data) {
        if (!['user', 'usuario', 'target', 'role', 'cargo', 'channel', 'canal'].includes(opt.name) && opt.value !== undefined) {
          args.push(String(opt.value));
        }
      }
    }

    // 4. Criação de contexto adaptativo (unifica Message e Interaction)
    const ctx = Object.create(interaction);
    ctx.author = interaction.user;

    // Acknowledgment instantâneo para evitar timeout de 3s do Discord ("O aplicativo não respondeu")
    try {
      await interaction.deferReply({ ephemeral: cmd.ephemeral === true });
    } catch (_) {}

    // Wrapper transparente de reply
    ctx.reply = async function (options) {
      let opt = typeof options === 'string' ? { content: options } : { ...options };
      if (interaction.deferred) {
        return await interaction.editReply(opt);
      } else if (interaction.replied) {
        return await interaction.followUp(opt);
      } else {
        return await interaction.reply(opt);
      }
    };

    // 5. Execução do Comando
    try {
      if (cmd.executeSlash) {
        await cmd.executeSlash(interaction, bot);
      } else {
        await cmd.execute(ctx, args, bot);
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
