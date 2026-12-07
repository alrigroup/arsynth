/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 */
const fs = require('fs');
const path = require('path');
const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'roles-live-audit.json'), 'utf8'));

console.log('=== OS 5 CANAIS DA CATEGORIA ALRI GROUP ===');
console.log(JSON.stringify(data.alriGroupCategoryChannels, null, 2));

console.log('\n=== HIERARQUIA COMPLETA DE CARGOS (48 CARGOS) ===');
data.roles.forEach(r => {
  const adminTag = r.permissions.includes('Administrator') ? ' [ADMIN]' : '';
  const hoistTag = r.hoist ? ' [HOIST]' : '';
  const managedTag = r.managed ? ' [MANAGED/BOT]' : '';
  console.log(`[Pos ${r.position.toString().padStart(2, '0')}] ${r.name.padEnd(28, ' ')} | Membros: ${r.memberCount.toString().padStart(3, ' ')} | ID: ${r.id}${adminTag}${hoistTag}${managedTag}`);
});
