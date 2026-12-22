/* 🖨 kagit_pdf.py'nin baskı motoru (22.12.2026): tek Chrome'da birkaç sekme, her kâğıdı 2 sayfaya sığdırmayı dener.
   node kagit_bas.mjs <isler.json> <chrome> <profil>   isler: [{url, hedef, sikis}] → her iş için bir JSON satırı yazar.
   Deneme sırası: olduğu gibi → bölümler sayfada bölünebilir → biraz küçült (en az %82). Hiçbiri 2'ye sığmazsa en az sayfalı, en büyük yazılı hâl. */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const [, , isDosya, chrome, profil] = process.argv;
const isler = JSON.parse(readFileSync(isDosya, 'utf8'));
const BOL = `.ws .wsec{break-inside:auto!important;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.ws .wsec h3{break-after:avoid}.ws .lrwh,.ws .lrwh+.wline{break-after:avoid}.ws .wsec>*,.ws .wsec li{break-inside:avoid}.ws .wsec>ol{break-inside:auto}`;
// sıkı düzen: aralıklar ve sıralama kartlarındaki resimler biraz küçülür
const SIKI = `.ws .comic{width:86%;margin-inline:auto}.ws .wpage .wsec{margin-top:8px;padding-top:7px;padding-bottom:8px}.ws .wpage:not(.renkli) .wsec{padding-top:2px;padding-bottom:0}.ws .pcards{gap:6px 9px}.ws .pcards.one>li{grid-template-columns:108px 1fr;padding-block:4px}
.ws .pcards.one img{width:108px}.ws .mind{height:245px}.ws .revl li{margin:2px 0}.ws .revl .rvp img{width:42px;height:42px}.ws .codeq li{margin:2px 0}.ws .gbox{min-height:92px}.ws .wrimg{grid-template-columns:140px 1fr}`;
const DENE = [[0, 1, 0], [0, 1, 1], [0, .95, 1], [0, .9, 1], [1, 1, 1], [1, .95, 1], [1, .9, 1], [1, .86, 1], [1, .82, 1]];
const p = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profil}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = new WebSocket(await new Promise((ok, no) => {
  let s = ''; p.stderr.on('data', d => { s += d; const m = /listening on (ws:\S+)/.exec(s); if (m) ok(m[1]); }); p.on('exit', () => no(new Error('Chrome açılmadı: ' + s.slice(0, 300))));
}));
await new Promise(ok => { ws.onopen = ok; });
let no = 0; const bekle = new Map(), olay = new Map();
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id) { const [ok, hata] = bekle.get(m.id); bekle.delete(m.id); m.error ? hata(new Error(m.error.message)) : ok(m.result); }
  else if (m.method === 'Page.loadEventFired') olay.get(m.sessionId)?.();
};
const cdp = (method, params = {}, sessionId) => new Promise((ok, h) => { bekle.set(++no, [ok, h]); setTimeout(() => h(new Error(method + ': 20 sn yanıt yok')), 20000).unref(); ws.send(JSON.stringify({ id: no, method, params, sessionId })); });
let sira = 0;
async function sekme() {
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Page.enable', {}, s);
  while (sira < isler.length) {
    const is = isler[sira++];
    try {
      const yuk = new Promise(ok => olay.set(s, ok));
      await cdp('Page.navigate', { url: is.url }, s); await Promise.race([yuk, new Promise((_, h) => setTimeout(() => h(new Error('sayfa yüklenmedi')), 20000).unref())]);
      await cdp('Runtime.evaluate', { awaitPromise: true, expression: `document.fonts.ready.then(()=>{const e=document.createElement('style');e.id='sik';document.head.append(e)})` }, s);
      let en = null;
      for (const [bol, z, siki] of is.sikis ? DENE : DENE.slice(0, 1)) {
        const css = (bol ? BOL : '') + (siki ? SIKI : '') + (z < 1 ? `.ws{zoom:${z}}.ws .wpage{width:calc(210mm/${z})!important}` : '');
        await cdp('Runtime.evaluate', { expression: `document.getElementById('sik').textContent=${JSON.stringify(css)}` }, s);
        const { data } = await cdp('Page.printToPDF', { printBackground: true, preferCSSPageSize: true }, s);
        const b = Buffer.from(data, 'base64'), n = (b.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
        if (!en || n < en.n) en = { n, z, bol, b };
        if (n <= 2) break;
      }
      writeFileSync(is.hedef, en.b);
      console.log(JSON.stringify({ hedef: is.hedef, n: en.n, z: en.z, bol: en.bol }));
    } catch (e) { console.log(JSON.stringify({ hedef: is.hedef, hata: String(e) })); }
  }
}
await Promise.all(Array.from({ length: 4 }, sekme));
p.kill(); process.exit(0);
