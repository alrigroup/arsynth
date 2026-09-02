require('dotenv').config();
const Bot = require('./core/bot');

const bot = new Bot();

process.on('SIGINT', async () => {
  await bot.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await bot.stop();
  process.exit(0);
});

process.on('unhandledRejection', (err) => {
  bot.log.error('Unhandled rejection', { error: err?.message || String(err) });
});

bot.start().catch(e => {
  bot.log.error('Failed to start', { error: e.message });
  process.exit(1);
});
