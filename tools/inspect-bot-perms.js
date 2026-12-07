/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 */

const fs = require('fs');
const path = require('path');
const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'server-mapping-1417993044350861374.json'), 'utf8'));

const botRoleIds = [
  '1456809049034064007', // Loritta
  '1456805150151807010', // Dyno
  '1495069426846924945', // FlaviBot 2
  '1495069484757549099', // FlaviBot 3
  '1500668527261253686', // Jockie Music
  '1511166167753031783', // FlaviBot Premium
  '1511166246476054570', // FlaviBot Beta
  '1539819337165049990', // FlaviBot
  '1546325352639496306'  // Muse
];

console.log('Permissões atuais de cada bot a rebaixar:');
data.roles.filter(r => botRoleIds.includes(r.id)).forEach(r => {
  console.log(`\nBot: ${r.name} (ID: ${r.id})`);
  console.log(`Total perms: ${r.permissions.length} | Perms: ${r.permissions.join(', ')}`);
});
