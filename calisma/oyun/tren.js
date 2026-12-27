/* Eray Hocam · Games — 🚂 Cümle Treni (2026-12-26 yenileme). oyun.html'deki eski tren kodunun yerine geçer. Stil: tren.css
   · 8 istasyon = 8 cümle. Türkçesi verilen cümlenin parçaları vagonlara dizilir: dokununca ilk boş vagona, sürükleyince istenen vagona gider; vagona dokununca geri iner.
   · Kontrol düğmesi yok: son vagon dolunca kendiliğinden bakılır. İlk yanlışta doğru yerdekiler kilitlenir, kalanlar geri iner (2. hak); ikinci yanlışta doğrusu ve kuralı gösterilir.
   · İlk hakta 30 puan + seri başına 10; ikinci hakta 15. Tek kişi ya da "her istasyonda yeni öğrenci" (adil kura, EGKura).
   · Anlamı değişmeden iki türlü dizilebilen cümlelerde ikisi de doğrudur (dizilisler).
   · Resimler (yoksa çizim): tren/manzara.jpg (yanlamasına döşenir) · tren/{loko,loko-uzgun,son,istasyon}.webp */
(function () {
  const G = window.THEME_GAMES; if (!G) return;
  const { $, esc, el, karistir, ad, bekle, sigdir, ucanYazi, parcacik, yildiz, resim, salla, satir } = OY;
  const DURAK = 8, konu = (id) => G.topics.find(t => t.id === id), kure = $('#screen-train-grammar-selection'), ekran = $('#screen-train-game');
  let O = null, secili = 'all';
  const canli = (o) => o === O && !o.bitti;
  const havuz = (id) => { const L = G.sentences.filter(s => s.w.length >= 3 && (id === 'all' || s.t === id)); return L; };

  // ---------- konu ekranı ----------
  function kurCiz() {
    const s = havuz(secili)[0], K = [{ id: 'all', label: 'Karma' }, ...G.topics].filter(t => havuz(t.id).length);
    kure.innerHTML = `<div class="kb-ust"><button data-a="geri">🎮 Oyunlar</button><h1>Cümle Treni</h1></div>
      <div class="tr-kur"><h2>Konuyu seç</h2><div class="tr-konular">${K.map(t => `<button data-k="${t.id}" class="${t.id === secili ? 'sec' : ''}"><b>${esc(t.label)}</b><small>${havuz(t.id).length} cümle</small></button>`).join('')}</div>
      <div class="tr-ornek">${s.w.map((w, i) => `<span class="r${i % 5}">${esc(w)}</span>`).join('')}</div>
      <div class="tr-basla"><button data-b="tek">▶ Başla</button></div></div>`;
  }
  kure.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const { a, k, b: kim } = b.dataset;
    if (a) OY.menuye(); else if (k) { secili = k; playSound('select'); kurCiz(); } else if (kim) basla(kim === 'sinif');
  });
  const _sec = window.chooseGameMode;
  window.chooseGameMode = function (m) { if (m !== 'train') return _sec.apply(this, arguments); selectedGameMode = 'train'; updateGameModeBadges(); secili = 'all'; kurCiz(); showScreen('screen-train-grammar-selection'); };

  // ---------- oyun ekranı ----------
  const LOKO = `<svg viewBox="0 0 320 240"><path d="M232 60h76v-18h-88v18z" fill="#7a0f1d"/><rect x="228" y="58" width="74" height="122" rx="6" fill="#c8102e"/><rect x="242" y="76" width="46" height="42" rx="6" fill="#bfe6ff" stroke="#7a0f1d" stroke-width="6"/><rect x="62" y="98" width="176" height="82" rx="38" fill="#e23b46"/><rect x="62" y="98" width="176" height="26" rx="13" fill="#f2737b"/>
    <path d="M96 100V60h-10l-8-22h52l-8 22h-8v40z" fill="#2b2f45"/><path d="M168 100q0-26 20-26t20 26z" fill="#ffc83d"/><circle cx="64" cy="138" r="38" fill="#ffd9b0" stroke="#7a0f1d" stroke-width="7"/><circle cx="50" cy="130" r="5.5" fill="#1f2340"/><circle cx="76" cy="130" r="5.5" fill="#1f2340"/><path class="agiz" d="M48 148q15 14 30 0" fill="none" stroke="#1f2340" stroke-width="5" stroke-linecap="round"/>
    <path d="M20 206l34-30h252v20H50z" fill="#ffc83d"/><g class="tk">${[[96, 30], [168, 30], [252, 30]].map(([x, r]) => `<g style="transform-origin:${x}px 204px"><circle cx="${x}" cy="204" r="${r}" fill="#2b2f45"/><circle cx="${x}" cy="204" r="${r - 9}" fill="#e8ecf5"/><path d="M${x - r + 9} 204h${2 * r - 18}M${x} ${204 - r + 9}v${2 * r - 18}" stroke="#2b2f45" stroke-width="6"/></g>`).join('')}</g></svg>`;
  const SON = '<svg viewBox="0 0 150 240"><path d="M8 84h134v-16H8z" fill="#124a9e"/><rect x="18" y="82" width="114" height="98" rx="8" fill="#2f7df6"/><circle cx="75" cy="130" r="36" fill="#fff"/><path d="M4 180h142v16H4z" fill="#ffc83d"/><g class="tk"><g style="transform-origin:44px 208px"><circle cx="44" cy="208" r="25" fill="#2b2f45"/><circle cx="44" cy="208" r="16" fill="#e8ecf5"/><path d="M28 208h32M44 192v32" stroke="#2b2f45" stroke-width="5"/></g><g style="transform-origin:108px 208px"><circle cx="108" cy="208" r="25" fill="#2b2f45"/><circle cx="108" cy="208" r="16" fill="#e8ecf5"/><path d="M92 208h32M108 192v32" stroke="#2b2f45" stroke-width="5"/></g></g></svg>';
  const IST = '<svg viewBox="0 0 420 260"><path d="M10 96L60 30h300l50 66z" fill="#a8432d"/><path d="M10 96h400v14H10z" fill="#7d2e1e"/><rect x="40" y="110" width="340" height="150" fill="#ffe9c4"/><rect x="180" y="140" width="62" height="120" rx="6" fill="#7d4a22"/><g fill="#9fd8f7" stroke="#fff" stroke-width="7"><rect x="68" y="146" width="74" height="60" rx="5"/><rect x="280" y="146" width="74" height="60" rx="5"/></g></svg>';
  ekran.innerHTML = `<div class="kb-ust"></div><div class="tr-sahne"><div class="tr-manzara"></div><div class="tr-yol"></div><div class="tr-istasyon"><div></div><b></b></div><div class="tr-peron"></div><div class="tr-ray"></div>
    <div class="tr-tren"><div class="tr-loko">${LOKO}</div><div class="tr-vagonlar"></div><div class="tr-son"><div>${SON}</div><b></b></div></div></div><div class="tr-bilgi"></div><div class="tr-depo"></div>`;
  const ust = $('.kb-ust', ekran), sahne = $('.tr-sahne', ekran), manzara = $('.tr-manzara', ekran), yol = $('.tr-yol', ekran), ist = $('.tr-istasyon', ekran), tren = $('.tr-tren', ekran), loko = $('.tr-loko', ekran), vagonlar = $('.tr-vagonlar', ekran), son = $('.tr-son', ekran), bilgi = $('.tr-bilgi', ekran), depo = $('.tr-depo', ekran);
  $('div', ist).innerHTML = IST;
  let lokoR = null;
  Promise.all(['loko', 'loko-uzgun', 'son', 'istasyon'].map(x => resim(`tren/${x}.webp`))).then(([a, b, c, d]) => { if (a && b) { lokoR = [a, b]; loko.replaceChildren(a); loko.classList.add('resimli'); } if (c) { $('div', son).replaceChildren(c); son.classList.add('resimli'); } if (d) $('div', ist).replaceChildren(d); });
  let oran = 0; resim('tren/manzara.jpg').then(i => { if (i) { oran = i.naturalWidth / i.naturalHeight; manzara.style.backgroundImage = `url(${i.src})`; } });
  const yuz = (uzgun) => { tren.classList.toggle('uzgun', uzgun); if (lokoR) loko.replaceChildren(lokoR[uzgun ? 1 : 0]); };

  // iki türlü dizilebilen cümleler: "tea or coffee", "goes hiking sometimes", "every day at the gym", "in the playground with them", "is now cooking", "in 1969 on the Moon"
  const KALIP = (w) => w.toLowerCase().replace(/[,]/g, '');
  function dizilisler(w) {
    const L = [w], n = w.length, son2 = KALIP(w[n - 2]);
    if (['and', 'or'].includes(son2)) L.push([...w.slice(0, n - 3), w[n - 1], w[n - 2], w[n - 3]]);
    const z = KALIP(w[0]) === 'how' ? -1 : w.findIndex((x, i) => i === 1 && ['sometimes', 'often'].includes(KALIP(x)));   // "How often" bölünmez
    if (z > 0) L.push([...w.slice(0, z), ...w.slice(z + 1), w[z]]);
    const p = w.findIndex((x, i) => i >= 2 && ['at', 'in'].includes(KALIP(x))); if (son2 === 'every' && p > 0 && p < n - 2) L.push([...w.slice(0, p), ...w.slice(n - 2), ...w.slice(p, n - 2)]);
    const iki = (a, b) => L.push([...w.slice(0, a), ...w.slice(b), ...w.slice(a, b)]), y = w.findIndex((x, i) => i >= 2 && KALIP(x) === 'with');   // sondaki iki öbek yer değiştirir
    if (y > 0 && y === n - 4 && ['at', 'in'].includes(son2)) iki(y, n - 2);
    if (/^\d{4}$/.test(w[n - 1]) && son2 === 'in' && n >= 6 && ['on', 'at', 'from'].includes(KALIP(w[n - 4]))) iki(n - 4, n - 2);
    const be = w.findIndex((x, i) => i < 3 && ['am', 'is', 'are', "isn't", "aren't"].includes(KALIP(x)));
    if (KALIP(w[n - 1]) === 'now' && son2 !== 'right' && be >= 0) { const k = be ? be + 1 : 2; if (k < n - 1) L.push([...w.slice(0, k), w[n - 1], ...w.slice(k, n - 1)]); }
    return L;
  }

  function cubuk(o) {
    ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button><div class="kb-kim"><img src="${avatarOf(o.st)}" alt=""><b>${esc(ad(o.st))}</b></div><div class="kb-say kb-seri${o.seri > 1 ? ' var' : ''}">🔥 ${o.seri}</div><div class="kb-say">🏆 ${o.puan}<small>puan</small></div>
      ${o.sinif ? '<button data-a="yok" title="Bugün gelmeyenler">🚫 Yoklama</button><button data-a="pas" title="Sıradaki öğrenci">⏭️ Pas</button>' : ''}<button class="kb-son" data-a="bitir">Bitir</button>`;
    yol.innerHTML = o.L.map((_, i) => `<i class="${o.iz[i] || (i === o.no ? 'simdi' : '')}">${i === o.no ? '🚂' : o.iz[i] === 'iyi' ? '★' : o.iz[i] === 'orta' ? '✓' : o.iz[i] === 'kotu' ? '•' : i + 1}</i>`).join('<s></s>') + '<s></s><i class="bayrak">🏁</i>';
  }
  ust.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a, o = O; if (!a || !o || o.bitti) return;
    if (a === 'cik') OY.menuye(); else if (a === 'yok') $('#eg-yok-fab')?.click();
    else if (a === 'bitir') { if (confirm('Sefer şimdi bitsin mi?')) { OY.birak(); bitir(o); } }
    else if (a === 'pas' && !o.dur) { playSound('select'); yeniOgrenci(o); cubuk(o); bilgiYaz(o); }
  });
  const yeniOgrenci = OY.siradaki;

  function basla(sinif) {
    if (!OY.ogrenci()) return;   // listeden seçilen gönüllü varsa o oynar
    const L = karistir(havuz(secili)).slice(0, DURAK); if (!L.length) return alert('Bu konuda cümle bulunamadı!');
    lastGameMode = 'train'; resetSessionHardWords(); if (O) O.bitti = true;
    const o = O = { sinif, konu: secili, L, no: 0, st: currentStudent, katilan: new Set([currentStudent.id]), iz: [], puan: 0, seri: 0, enSeri: 0, kisi: {}, dur: true, bitti: false, x: 0 };
    showScreen('screen-train-game'); manzaraYaz(o, 0, false); ist.style.transition = 'none'; ist.style.transform = ''; const kalk = () => { if (!canli(o)) return; EGKura.basladi(); cumle(o); playSound('trainWhistle'); };
    if (sinif) return kalk();
    cumle(o); o.dur = true;   // tek kişi: makinist kalkıştan önce görünür, değiştirilebilir (öteki tek kişilik oyunlar gibi)
    OY.perde($('#screen-train-game'), { baslik: 'Cümle Treni', renk: '#0e7490', dugme: 'Kalkış', tek: { mod: 'train', degis: (y) => { o.st = y; o.katilan = new Set([y.id]); cubuk(o); }, birak: () => { o.bitti = true; } },
      kural: [['🚃', 'Vagonları doğru sıraya diz'], ['🔁', 'İki deneme hakkın var'], ['🔥', 'Art arda doğrular daha çok puan']] }, kalk);
  }

  function cumle(o) {
    const s = o.s = o.L[o.no]; o.hak = 1; o.dur = false;
    let d; const n = s.w.length; do d = karistir([...Array(n).keys()]); while (n > 2 && d.every((x, i) => s.w[x] === s.w[i]));   // depo hiçbir zaman doğru sırada başlamaz
    o.parca = d.map(i => ({ w: s.w[i], yer: -1, kilit: false })); $('b', son).textContent = (s.full.match(/[.?!]$/) || ['.'])[0]; $('b', ist).textContent = `${o.no + 1}. istasyon`;
    yuz(false); cubuk(o); bilgiYaz(o); ciz(o);
  }
  function bilgiYaz(o) { bilgi.className = 'tr-bilgi'; bilgi.innerHTML = `<small>Bu cümleyi kur</small><b>${esc(o.s.tr)}</b>`; sigdir($('b', bilgi), Math.round(innerHeight * .058), 18); }

  // ---------- çizim ----------
  const olc = document.createElement('canvas').getContext('2d');
  const en = (w) => { olc.font = '900 100px Nunito, "Segoe UI", sans-serif'; return olc.measureText(w).width / 100; };
  function ciz(o, sinif = '') {
    const n = o.s.w.length, V = Array(n).fill(null); o.parca.forEach(p => { if (p.yer >= 0) V[p.yer] = p; });
    // bütün vagonlar aynı yazı boyunda ve trene sığacak kadar: boy cümlenin tamamına göre bir kez hesaplanır
    const bos = tren.clientWidth - (OY.dar() ? 0 : loko.offsetWidth + son.offsetWidth) - 8 * (n + 1), top = o.s.w.reduce((a, w) => a + en(w), 0);
    const f = Math.max(OY.dar() ? 11 : 16, Math.min(Math.round(innerHeight * (OY.dar() ? .032 : .06)), Math.floor(bos / (top + n * 1.15)))); tren.style.setProperty('--f', f + 'px'); tren.style.setProperty('--bos', f * (top / n + 1) + 'px');   // boş vagonlar hep eşit: uzunluk ipucu vermez
   
    vagonlar.innerHTML = V.map((p, i) => `<button class="tr-vagon r${i % 5}${p ? '' : ' bos'}${p?.kilit ? ' kilit' : ''} ${sinif}" data-y="${i}" ${p ? `data-p="${o.parca.indexOf(p)}"` : ''}><span>${p ? esc(p.w) : i + 1}</span><u></u><u></u></button>`).join('');
    depo.innerHTML = o.parca.map((p, i) => `<button class="tr-parca${p.yer >= 0 ? ' gitti' : ''}" data-p="${i}">${esc(p.w)}</button>`).join('');
  }
  addEventListener('resize', () => { if (O && !O.bitti && ekran.offsetParent !== null) { ciz(O); manzaraYaz(O, 0, false); } });

  // ---------- dokunma ve sürükleme ----------
  let tut = null;
  const vagonBul = (x, y) => { const r = [...vagonlar.children].map(v => [v, v.getBoundingClientRect()]).find(([, r]) => x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 60 && y <= r.bottom + 40); return r ? +r[0].dataset.y : -1; };
  ekran.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.tr-parca, .tr-vagon'), o = O; if (!b || !o || o.dur || tut || b.dataset.p === undefined) return;
    const p = o.parca[b.dataset.p]; if (p.kilit || (b.matches('.tr-parca') && p.yer >= 0)) return;
    tut = { b, p, id: e.pointerId, x: e.clientX, y: e.clientY, hareket: false };
  });
  addEventListener('pointermove', (e) => {
    if (!tut || e.pointerId !== tut.id) return; const dx = e.clientX - tut.x, dy = e.clientY - tut.y; if (!tut.hareket && Math.hypot(dx, dy) < 14) return;
    if (!tut.hareket) { tut.hareket = true; tut.b.classList.add('tutuldu'); } tut.b.style.transform = `translate(${dx}px, ${dy}px)`;
    const y = vagonBul(e.clientX, e.clientY); [...vagonlar.children].forEach((v, i) => v.classList.toggle('hedef', i === y));
  });
  function birak(e) {
    if (!tut || e.pointerId !== tut.id) return; const t = tut, o = O; tut = null;
    if (!o || o.dur || !o.parca.includes(t.p)) { if (o) ciz(o); return; }
    const p = t.p, eski = p.yer, dolu = (y) => o.parca.find(x => x.yer === y);
    if (e.type === 'pointercancel') return ciz(o);
    if (!t.hareket) { if (eski >= 0) p.yer = -1; else { let y = 0; while (dolu(y)) y++; p.yer = y; } }
    else { const y = vagonBul(e.clientX, e.clientY), d = y >= 0 ? dolu(y) : null; if (y < 0) p.yer = -1; else if (!d?.kilit) { if (d) d.yer = eski; p.yer = y; } }
    if (p.yer !== eski) playSound(p.yer >= 0 ? 'slot' : 'depot');
    ciz(o); if (o.parca.every(x => x.yer >= 0)) bak(o);
  }
  addEventListener('pointerup', birak); addEventListener('pointercancel', birak);

  // ---------- kendiliğinden kontrol ----------
  async function bak(o) {
    o.dur = true; await bekle(260); if (!canli(o)) return;
    const n = o.s.w.length, dizi = Array(n); o.parca.forEach(p => { dizi[p.yer] = p; });
    const uyan = (D) => dizi.filter((p, i) => p.w.toLowerCase() === D[i].toLowerCase()).length, D = dizilisler(o.s.w).sort((a, b) => uyan(b) - uyan(a))[0], dogru = uyan(D) === n, s = students.find(x => x.id === o.st.id);
    if (dogru) {
      const ilk = o.hak === 1; o.seri = ilk ? o.seri + 1 : 0; o.enSeri = Math.max(o.enSeri, o.seri); const p = ilk ? 30 + (o.seri - 1) * 10 : 15;
      o.puan += p; o.iz[o.no] = ilk ? 'iyi' : 'orta'; kisi(o, p);
      if (s) { s.score.plus++; s.trainScore = (s.trainScore || 0) + p; s.trainSentences = (s.trainSentences || 0) + 1; saveData(); }
      ciz(o, 'dogru'); cubuk(o); playSound('trainWhistle'); speakEnglish(dizi.map(x => x.w).join(' ') + $('b', son).textContent); ucanYazi(vagonlar, ilk && o.seri > 1 ? `🔥 +${p}` : `+${p}`, 'arti');
      await bekle(1500); if (canli(o)) yolaCik(o); return;
    }
    if (s) { s.score.minus++; saveData(); } kisi(o, 0);   // ilk hakkını kullanan da oynamış sayılır
    playSound('fail'); yuz(true); salla(tren, 16); o.seri = 0;
    const Y = [...vagonlar.children]; Y.forEach((v, i) => v.classList.add(dizi[i].w.toLowerCase() === D[i].toLowerCase() ? 'dogru' : 'yanlis')); cubuk(o);
    if (o.hak === 1) {
      const k = uyan(D); bilgi.className = 'tr-bilgi uyari'; bilgi.innerHTML = `<small>İkinci hak</small><b>${k ? `${k} vagon doğru yerde. Kırmızıları yeniden diz.` : 'Hepsi yer değiştirmeli. Yeniden dene.'}</b>`; sigdir($('b', bilgi), Math.round(innerHeight * .05), 18);
      await bekle(1700); if (!canli(o)) return;
      o.hak = 2; dizi.forEach((p, i) => { if (p.w.toLowerCase() === D[i].toLowerCase()) p.kilit = true; else p.yer = -1; }); yuz(false); ciz(o); bilgiYaz(o); o.dur = false; return;
    }
    o.iz[o.no] = 'kotu'; kisi(o, 0); await bekle(1100); if (!canli(o)) return;
    // doğrusu: aynı parçalar doğru sırada
    const kalan = [...o.parca]; o.s.w.forEach((w, i) => { const j = kalan.findIndex(p => p.w === w); kalan.splice(j, 1)[0].yer = i; }); ciz(o, 'dogru'); cubuk(o); speakEnglish(o.s.full);
    bilgi.className = 'tr-bilgi uyari'; bilgi.innerHTML = `<small>Doğrusu</small><b>${esc((konu(o.s.t)?.rule || o.s.why || '').replace(/<[^>]+>/g, ''))}</b><button>Devam ➜</button>`; sigdir($('b', bilgi), Math.round(innerHeight * .044), OY.dar() ? 12 : 14);
    $('button', bilgi).onclick = () => { if (canli(o)) { bilgi.innerHTML = ''; yolaCik(o); } };
  }
  const kisi = (o, p) => { const k = o.kisi[o.st.id] ||= { puan: 0, n: 0 }; o.oynadi = true; k.puan += p; if (p) k.n++; };

  // ---------- yolculuk: manzara ve istasyon birlikte kayar ----------
  function manzaraYaz(o, git, canlandir) {
    const h = sahne.clientHeight * 1.12, t = oran ? h * oran : h * 3; manzara.style.setProperty('--t', t + 'px'); o.x += git; manzara.style.width = sahne.clientWidth + 3 * t + 'px';
    if (!canlandir) { o.x %= t; manzara.style.transition = 'none'; } else manzara.style.transition = ''; manzara.style.transform = `translateX(${o.x - 2 * t}px)`;
  }
  async function yolaCik(o) {
    o.dur = true; yuz(false); depo.innerHTML = ''; bilgi.className = 'tr-bilgi'; bilgi.innerHTML = '';
    o.no++; if (o.no >= o.L.length) { tren.classList.add('gidiyor'); playSound('trainChug'); await bekle(500); tren.classList.remove('gidiyor'); return bitir(o); }
    if (o.sinif) yeniOgrenci(o); cubuk(o); bilgi.innerHTML = `<small>${o.no + 1}. istasyon</small><b>${o.sinif ? `Yeni makinist: ${esc(ad(o.st))}` : 'Sıradaki cümle geliyor'}</b>`; sigdir($('b', bilgi), Math.round(innerHeight * .05), 18);
    const W = sahne.clientWidth, hizli = document.documentElement.dataset.fast === '1';
    if (!hizli) {
      tren.classList.add('gidiyor'); playSound('trainChug'); manzaraYaz(o, W, true); ist.style.transition = ''; ist.style.transform = `translateX(${W}px)`; await bekle(1000); if (!canli(o)) return tren.classList.remove('gidiyor');
      ist.style.transition = 'none'; ist.style.transform = `translateX(${-W * .5}px)`; $('b', ist).textContent = `${o.no + 1}. istasyon`; void ist.offsetWidth; ist.style.transition = ''; ist.style.transform = ''; await bekle(1000); tren.classList.remove('gidiyor'); if (!canli(o)) return;
      manzaraYaz(o, 0, false);
    }
    cumle(o);
  }

  // ---------- bitiş ----------
  function bitir(o) {
    if (o.bitti) return; o.bitti = true; playSound('victory');
    const ilk = o.iz.filter(x => x === 'iyi').length, ik = o.iz.filter(x => x === 'orta').length, r = ilk / o.L.length, y = r >= .75 ? 3 : r >= .5 ? 2 : ilk + ik ? 1 : 0;
    const L = Object.entries(o.kisi).filter(([, k]) => k.puan).sort((a, b) => b[1].puan - a[1].puan).slice(0, 3).map(([id, k]) => { const s = students.find(x => x.id === id); return s ? `<div class="kb-uye"><img src="${avatarOf(s)}" alt=""><span>${esc(ad(s))}</span>🏆 ${k.puan}</div>` : ''; }).join('');
    $('#result-summary').innerHTML = `<div class="kb-rapor">${yildiz(y)}<div style="font-size:1.7em;font-weight:900">🏁 ${o.iz.filter(Boolean).length === o.L.length ? 'Son istasyona ulaştın!' : 'Sefer bitirildi'}</div>
      <div style="color:#5b6080;margin-bottom:10px">${o.sinif ? `Yolculuğa ${o.katilan.size} öğrenci katıldı` : `Makinist: ${esc(ad(o.st))}`} · ${esc(o.konu === 'all' ? 'Karma' : konu(o.konu).label)}</div>
      <table>${satir('★ İlk hakta kurulan', `${ilk} / ${o.L.length}`)}${satir('✓ İkinci hakta kurulan', ik)}${satir('🔥 En uzun seri', o.enSeri)}</table><div class="kb-toplam">${o.puan} puan</div>
      ${o.sinif && L ? `<div style="margin-top:12px;font-weight:900">En çok puan toplayanlar</div>${L}` : ''}<button class="btn-primary" style="margin:16px 0 0" onclick="chooseGameMode('train')">🚂 Yeni sefer</button></div>`;
    renderRandomAlfQuote(); renderSessionHardWords(); showScreen('screen-result');
  }
  window.confirmExitTrainGame = function () {
    if (O && !O.bitti && !confirm('Cümle Treni bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; showScreen('screen-game-selection');
  };
  window.startTrainGame = () => basla(false);
  window.EGTren = { durum: () => O, dizilisler, havuz };
})();
