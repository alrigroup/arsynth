/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 */

const fs = require('fs');
const path = require('path');

const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'server-mapping-1417993044350861374.json'), 'utf8'));

console.log('=== CATEGORIAS (' + data.categories.length + ') ===');
data.categories.forEach(c => console.log(`[CAT] ${c.name} (id: ${c.id})`));

console.log('\n=== CANAIS POR CATEGORIA ===');
data.categories.forEach(cat => {
  const chs = data.channels.filter(c => c.parentId === cat.id);
  console.log(`\n📁 CATEGORIA: ${cat.name} (${chs.length} canais)`);
  chs.forEach(c => {
    console.log(`   - [${c.type}] ${c.name} | Topic: ${c.topic || '(sem topico)'}`);
  });
});

const orphans = data.channels.filter(c => !c.parentId);
if (orphans.length) {
  console.log('\n📁 SEM CATEGORIA (' + orphans.length + ' canais):');
  orphans.forEach(c => console.log(`   - [${c.type}] ${c.name}`));
}

console.log('\n=== CARGOS RELEVANTES (' + data.roles.length + ' total) ===');
data.roles.filter(r => r.hoist || r.permissions.includes('Administrator')).forEach(r => {
  console.log(`   - [Pos ${r.position}] ${r.name} | Admin: ${r.permissions.includes('Administrator')} | Hoist: ${r.hoist}`);
});
