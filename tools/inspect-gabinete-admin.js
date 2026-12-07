/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 */

'use strict';

const fs = require('fs');
const path = require('path');
const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'server-mapping-1417993044350861374.json'), 'utf8'));

const TARGETS = ['Administrativo ALRI', 'Gabinete do Alex'];

console.log('=== MAPEAMENTO DETALHADO: GABINETE + ADMINISTRATIVO ===\n');

for (const term of TARGETS) {
  const cat = data.categories.find(c => c.name.includes(term));
  if (!cat) {
    console.log(`[NAO ENCONTRADA] ${term}`);
    continue;
  }
  console.log(`\n======================================================`);
  console.log(`CATEGORIA: ${cat.name} (ID: ${cat.id}, pos: ${cat.position})`);
  console.log(`======================================================`);

  const chs = data.channels.filter(c => c.parentId === cat.id);
  if (!chs.length) {
    console.log('  (sem canais)');
    continue;
  }

  for (const c of chs) {
    console.log(`\n  Canal: [${c.type}] #${c.name} (ID: ${c.id}, pos: ${c.position})`);
    console.log(`    Topico: ${c.topic || '(sem topico)'}`);
    if (!c.permissionOverwrites.length) {
      console.log(`    Overwrites: NENHUM`);
    } else {
      c.permissionOverwrites.forEach(ow => {
        console.log(`    Overwrite -> ${ow.kind} ${ow.id}`);
        console.log(`      ALLOW: [${ow.allow.join(', ') || '-'}]`);
        console.log(`      DENY:  [${ow.deny.join(', ') || '-'}]`);
      });
    }
  }
}

// Resolver nomes dos IDs de cargo/membro desconhecidos
console.log('\n\n=== RESOLUCAO DE IDs DE CARGOS REFERENCIADOS ===\n');
const referencedRoleIds = new Set();
for (const term of TARGETS) {
  const cat = data.categories.find(c => c.name.includes(term));
  if (!cat) continue;
  const chs = data.channels.filter(c => c.parentId === cat.id);
  for (const c of chs) {
    for (const ow of c.permissionOverwrites) {
      if (ow.kind === 'role') referencedRoleIds.add(ow.id);
    }
  }
}

for (const rid of referencedRoleIds) {
  const role = data.roles.find(r => r.id === rid);
  console.log(`- ${rid} => ${role ? role.name : 'CARGO NAO ENCONTRADO (provavelmente deletado ou cargo gerenciado de bot)'}`);
}
