/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 */
const fs = require('fs');
const path = require('path');
const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'server-mapping-1417993044350861374.json'), 'utf8'));

console.log('=== VERIFICAÇÃO DE CANAIS PÚBLICOS E PERMISSÕES DO @everyone ===');
const publicCats = ['🛬・Visitantes', '🌍・Membros', '📁 Windows Mod AROS'];

data.channels.filter(c => publicCats.includes(c.parentName)).forEach(c => {
  console.log(`\n[${c.parentName}] #${c.name} (${c.type})`);
  c.permissionOverwrites.forEach(ow => {
    console.log(`  - Target: ${ow.kind} ${ow.id} | Allow: [${ow.allow.join(', ')}] | Deny: [${ow.deny.join(', ')}]`);
  });
});
