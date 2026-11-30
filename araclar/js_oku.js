// node js_oku.js <dosya.js> : dosyayı window nesnesiyle çalıştırır, window'a eklenen anahtarları JSON yazar
const fs = require('fs'), vm = require('vm');
const win = {}; const ctx = { window: win, document: { currentScript: null }, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[2], 'utf8'), ctx, { filename: process.argv[2] });
process.stdout.write(JSON.stringify(win));
