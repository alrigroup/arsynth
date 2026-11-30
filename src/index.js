require('dotenv').config();
const fs = require('fs');
const path = require('path');
const Bot = require('./core/bot');

const PID_FILE = path.resolve(process.cwd(), './data/arsynth.pid');

/**
 * Trava de instância única para evitar instâncias duplicadas no Gateway
 */
async function acquirePidLock() {
  const dir = path.dirname(PID_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  if (fs.existsSync(PID_FILE)) {
    try {
      const oldPid = parseInt(fs.readFileSync(PID_FILE, 'utf-8').trim(), 10);
      if (oldPid && !isNaN(oldPid) && oldPid !== process.pid) {
        // Testa se o processo ainda existe
        try {
          process.kill(oldPid, 0);
          console.warn(`[CORE:lock] Instância anterior detectada (PID ${oldPid}). Enviando SIGTERM para takeover...`);
          process.kill(oldPid, 'SIGTERM');
          // Aguarda encerramento do processo anterior
          await new Promise(resolve => setTimeout(resolve, 1500));
        } catch (e) {
          // Processo não existe mais (stale PID)
        }
      }
    } catch (_) {}
  }

  fs.writeFileSync(PID_FILE, String(process.pid), 'utf-8');
}

function releasePidLock() {
  try {
    if (fs.existsSync(PID_FILE)) {
      const recorded = parseInt(fs.readFileSync(PID_FILE, 'utf-8').trim(), 10);
      if (recorded === process.pid) {
        fs.unlinkSync(PID_FILE);
      }
    }
  } catch (_) {}
}

const bot = new Bot();

// Handlers de encerramento gracioso
process.on('SIGINT', async () => {
  await bot.stop();
  releasePidLock();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await bot.stop();
  releasePidLock();
  process.exit(0);
});

process.on('exit', () => {
  releasePidLock();
});

// Handler de Hot Reload ao vivo sem derrubar conexão do Gateway
process.on('SIGUSR2', async () => {
  bot.log.info('Sinal SIGUSR2 recebido: Executando HOT RELOAD de todos os plugins...');
  if (bot.pluginLoader) {
    const pluginNames = [...bot.pluginLoader.plugins.keys()];
    for (const name of pluginNames) {
      try {
        await bot.pluginLoader.reload(name);
        bot.log.info(`[HOTRELOAD] Plugin ${name} recarregado com sucesso`);
      } catch (err) {
        bot.log.error(`[HOTRELOAD] Falha ao recarregar plugin ${name}`, { error: err.message });
      }
    }
  }
  bot.log.info('Hot reload de plugins concluído!');
});

process.on('unhandledRejection', (err) => {
  bot.log.error('Unhandled rejection', { error: err?.message || String(err) });
});

(async () => {
  await acquirePidLock();
  await bot.start();
})().catch(e => {
  bot.log.error('Failed to start', { error: e.message });
  releasePidLock();
  process.exit(1);
});
