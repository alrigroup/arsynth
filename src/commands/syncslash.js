/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

const { PermissionFlagsBits } = require('discord.js');

module.exports = {
  name: 'syncslash',
  description: 'Força a sincronização instantânea dos Slash Commands no servidor atual',
  usage: '.syncslash',
  permissions: ['Administrator'],
  slash: false,

  async execute(message, args, bot) {
    if (!message.guild) return;

    const statusMsg = await message.reply('⏳ Sincronizando Slash Commands na guilda em tempo real...');
    try {
      const success = await bot.commandLoader.syncSlashCommands(message.guild.id);
      if (success) {
        await statusMsg.edit(
          '✅ **Slash Commands sincronizados com sucesso neste servidor!**\n' +
          '• Se os comandos `/` ainda não aparecerem imediatamente no seu Discord, dê um `Ctrl + R` no app para recarregar o cache local.'
        );
      } else {
        await statusMsg.edit('❌ Falha ao sincronizar Slash Commands. Verifique as credenciais no .env.');
      }
    } catch (err) {
      await statusMsg.edit(`❌ Erro durante a sincronização: ${err.message}`);
    }
  }
};
