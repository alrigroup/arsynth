/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 */
const fs = require('fs');
const path = require('path');
const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'server-mapping-1417993044350861374.json'), 'utf8'));

const botRole = data.roles.find(r => r.name.includes('ALRI DCBOT') || r.name.includes('ARDCBOT'));
console.log('Posição do Bot ALRI DCBOT:', botRole ? `${botRole.name} na posição ${botRole.position}` : 'Nao achado');

const adminRoles = data.roles.filter(r => r.permissions.includes('Administrator'));
console.log('\nTodos os cargos com Administrator:');
adminRoles.forEach(r => {
  const belowBot = botRole ? r.position < botRole.position : false;
  console.log(`- [Pos ${r.position}] "${r.name}" (ID: ${r.id}) | managed: ${r.managed} | Abaixo do bot: ${belowBot}`);
});
