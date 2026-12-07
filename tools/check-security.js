/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 */
const fs = require('fs');
const path = require('path');
const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'server-mapping-1417993044350861374.json'), 'utf8'));

console.log('=== OVERWRITES DE SEGURANCA EM CANAIS SENSIVEIS ===');
const sensitiveCats = ['👑・Gabinete do Alex', '👑・Administrativo ALRI', '🔑・PVD', '🛡️・ALRI CYBERSECURITY'];

data.channels.filter(c => sensitiveCats.includes(c.parentName)).forEach(c => {
  console.log(`\nCanal: [${c.parentName}] #${c.name}`);
  if (!c.permissionOverwrites.length) {
    console.log('  ⚠️ SEM OVERWRITES EXPLICITOS (Herda categoria ou @everyone pode ver!)');
  } else {
    c.permissionOverwrites.forEach(ow => {
      console.log(`  - Target: ${ow.kind} ${ow.id} | Allow: [${ow.allow.join(', ')}] | Deny: [${ow.deny.join(', ')}]`);
    });
  }
});
