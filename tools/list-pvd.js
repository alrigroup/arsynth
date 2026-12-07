/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 */
const fs = require('fs');
const path = require('path');
const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'server-mapping-1417993044350861374.json'), 'utf8'));

const pvdCat = data.categories.find(c => c.name.includes('PVD'));
console.log('Categoria PVD:', pvdCat);

const pvdChannels = data.channels.filter(c => c.parentId === pvdCat.id);
console.log('\nCanais PVD atuais:');
pvdChannels.forEach(c => {
  console.log(`- [${c.type}] ${c.name} (id: ${c.id})`);
});
