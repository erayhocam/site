/* Eray Hocam · Games — 💥 Kutu Patlatma (2026-12-26 yenileme). oyun.html'deki eski kutu oyununun yerine geçer; son.js'ten SONRA yüklenir (stil: kutu.css).
   · 5 düz renk (simge yok: 2026-12-26 kullanıcı istemedi); aynı renkten 3 kutu birbirine değince patlar. Yan yana iki aynı renk köprüyle bağlanır: hangi kelime çözülürse üçüncünün geleceği düşünülür.
   · Patlayan kelimeler anlamlarıyla gösterilir (süre durur). Aynı kelimede 2. yanlıştan sonra doğru karşılık yanıp söner (o kelime 10 puan, seri artmaz).
   · Puan: doğru 25 + seri (her art arda doğruda +5, en çok +25) · patlayan kutu 10 × zincir · yanlış −5 · tek oyuncuda hepsi biterse kalan saniye kadar bonus.
   · İki takım: aynı tahta, sırayla birer deneme; takımlar adil kuradan (EGKura, son.js). Süre biterse başlamayan takım son hamlesini yapar. */
(function () {
  if (!window.THEME_GAMES) return;
  const $ = (s, k = document) => k.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
  const karistir = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const RENK = 5, SURE = 240, SURE_TAKIM = 360, KELIME = 32;
  const ad = (s) => `${s.name} ${s.surname || ''}`.trim();
  const zaman = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const ayni = (a, b) => a.en.toLowerCase().trim() === b.en.toLowerCase().trim();

  // ---------- ekran ----------
  const ekran = $('#screen-box-game');
  ekran.innerHTML = '<div class="kb-ust"></div><div class="kb-alan"><div class="kb-tahta"><div class="kb-en"></div></div><div class="kb-tahta"><div class="kb-tr"></div></div></div>';
  const ust = $('.kb-ust', ekran), alan = $('.kb-alan', ekran), solEl = $('.kb-en', ekran), sagEl = $('.kb-tr', ekran);

  let O = null;       // açık oyun
  const bekle = (ms) => new Promise(r => setTimeout(r, ms));
  const canli = (o) => o === O && !o.bitti;   // geri dönülüp yeni oyun açıldıysa eski oyunun gecikmiş adımları çalışmaz

  // ---------- tahta hesabı ----------
  const KOMSU = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  function kume(B, r, c) {
    const renk = B[r][c].renk, gor = new Set([r * 4 + c]), q = [[r, c]];
    while (q.length) { const [a, b] = q.pop(); for (const [x, y] of KOMSU) { const p = a + x, s = b + y; if (p >= 0 && p < 4 && s >= 0 && s < 4 && !gor.has(p * 4 + s) && B[p][s]?.renk === renk) { gor.add(p * 4 + s); q.push([p, s]); } } }
    return gor;
  }
  // yeni kutu kendiliğinden patlama yapmasın: patlama öğrencinin hamlesinden gelir
  function guvenliRenk(B, r, c) {
    let iyi = 0, en = 99;
    for (const k of karistir([...Array(RENK).keys()])) { B[r][c] = { renk: k }; const n = kume(B, r, c).size; B[r][c] = null; if (n < 3) return k; if (n < en) { en = n; iyi = k; } }
    return iyi;
  }
  const patlayanlar = (B) => { const S = new Set(); for (let i = 0; i < 16; i++) { const r = i >> 2, c = i & 3; if (B[r][c] && !S.has(i)) { const k = kume(B, r, c); if (k.size >= 3) k.forEach(x => S.add(x)); } } return S; };

  function kutuYap(o, w, r, c, basla) {
    const t = { w, renk: guvenliRenk(o.B, r, c), el: null };
    const d = t.el = el('kb-t r' + t.renk, `<button class="kb-k"><span class="kb-y"></span></button>`);
    $('.kb-y', d).textContent = w.en;
    d.style.setProperty('--c', c); d.style.setProperty('--r', basla ?? r);
    d.firstChild.onclick = () => solDokun(t);
    solEl.append(d); o.B[r][c] = t; o.yeni.push(d);
    return t;
  }
  function sagYaz(o, i, w, canlandir) {
    const s = sagEl.children[i]; o.sag[i] = w; s.className = 'kb-s' + (w ? '' : ' bos'); s.innerHTML = '';
    if (!w) return;
    s.innerHTML = '<button class="kb-k"><span class="kb-y"></span></button>'; $('.kb-y', s).textContent = w.tr;
    s.firstChild.onclick = () => sagDokun(i);
    if (canlandir) s.classList.add('yeni');
    o.yeni.push(s);
  }
  // yazı: kutuya sığan en büyük boy; kelime ortasından bölünmez
  function sigdir(liste) {
    for (const d of liste) {
      const y = $('.kb-y', d); if (!y || !y.clientWidth) continue;
      let a = 11, b = Math.max(14, Math.min(56, Math.floor(d.clientHeight * .3)));
      while (a < b) { const m = Math.ceil((a + b) / 2); y.style.fontSize = m + 'px'; if (y.scrollWidth > y.clientWidth || y.scrollHeight > y.clientHeight) b = m - 1; else a = m; }
      y.style.fontSize = a + 'px';
    }
  }
  // kutuları yerine indir, boş kalan üst sıraları yeni kelimelerle doldur; bosSag: sağda boşalan yerler
  function yerlestir(o, bosSag) {
    const B = o.B, yeniler = [];
    for (let c = 0; c < 4; c++) { const L = []; for (let r = 3; r >= 0; r--) if (B[r][c]) L.push(B[r][c]); for (let r = 3; r >= 0; r--) B[r][c] = L[3 - r] || null; }
    for (let r = 3; r >= 0; r--) for (const c of karistir([0, 1, 2, 3])) if (!B[r][c] && o.kuyruk.length) { const w = o.kuyruk.shift(); kutuYap(o, w, r, c, r - 4); yeniler.push(w); }
    solEl.offsetHeight;   // yeni kutular yukarıdan düşsün
    for (let i = 0; i < 16; i++) { const t = B[i >> 2][i & 3]; if (t) t.el.style.setProperty('--r', i >> 2); }
    const yer = karistir(bosSag);
    yer.forEach((i, j) => sagYaz(o, i, yeniler[j] || null, true));
    // tek kelimede yeni anlam hep boşalan yere gelirse yeri ezberlenir: rastgele bir kartla yer değiştirir
    if (yer.length === 1 && yeniler.length) { const D = [...Array(16).keys()].filter(i => i !== yer[0] && o.sag[i]); if (D.length) { const k = D[Math.floor(Math.random() * D.length)], a = o.sag[k]; sagYaz(o, k, yeniler[0], true); sagYaz(o, yer[0], a, true); } }
    sigdir(o.yeni); o.yeni = [];
    baglar(o);
  }
  // yan yana iki aynı renk: köprü + parıltı
  function baglar(o) {
    solEl.querySelectorAll('.kb-kopru').forEach(k => k.remove());
    for (let i = 0; i < 16; i++) {
      const r = i >> 2, c = i & 3, t = o.B[r][c]; if (!t) continue;
      t.el.classList.toggle('cift', kume(o.B, r, c).size === 2);
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const k = o.B[r + dr]?.[c + dc]; if (!k || k.renk !== t.renk) continue;
        const b = el('kb-kopru r' + t.renk);
        b.style.cssText = dc ? `left:calc(${(c + 1) * 25}% - 12px);width:24px;top:${r * 25 + 7.5}%;height:10%` : `top:calc(${(r + 1) * 25}% - 12px);height:24px;left:${c * 25 + 7.5}%;width:10%`;
        solEl.append(b);
      }
    }
  }

  // ---------- üst çubuk ----------
  const taraf = (o) => (o.takim ? o.T[o.sira] : o.T[0]);
  const oyuncu = (o) => { const t = taraf(o); return t.uye[t.i % t.uye.length]; };
  function cubuk(o) {
    const sure = `<div class="kb-say kb-sure${o.kalan <= 30 ? ' az' : ''}">⏱️ <span>${zaman(o.kalan)}</span></div>`;
    const kalanK = `<div class="kb-say" title="Biten kelime">🎯 ${o.biten}<small>/ ${o.toplam}</small></div>`;
    const seri = `<div class="kb-say kb-seri${taraf(o).seri > 1 ? ' var' : ''}">🔥 ${taraf(o).seri}</div>`;
    if (o.takim) {
      const kart = (t, k) => `<div class="kb-tk ${k}${o.T[o.sira] === t ? ' aktif' : ''}"><i>${t.puan}</i><span>${t.ad}${o.T[o.sira] === t ? ' · sıra sende' : ''}<b>${esc(ad(t.uye[t.i % t.uye.length]))}</b></span></div>`;
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${kart(o.T[0], 'k')}${sure}${kalanK}${seri}${kart(o.T[1], 'm')}<button data-a="pas">⏭️ Pas</button><button class="kb-son" data-a="bitir">Bitir</button>`;
      alan.className = 'kb-alan sira-' + (o.sira ? 'm' : 'k');
    } else {
      const s = currentStudent;
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button><div class="kb-kim"><img src="${avatarOf(s)}" alt=""><b>${esc(ad(s))}</b></div>${seri}${sure}<div class="kb-say">🏆 ${o.T[0].puan}<small>puan</small></div>${kalanK}<div class="kb-say">❌ ${o.T[0].yanlis}</div><button class="kb-son" data-a="bitir">Bitir</button>`;
      alan.className = 'kb-alan';
    }
  }
  ust.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a, o = O; if (!a || !o || o.bitti) return;
    if (a === 'cik') OY.menuye();
    else if (a === 'bitir') { if (confirm('Oyun şimdi bitsin mi?')) bitir(o, 'el'); }
    else if (a === 'pas' && !o.mesgul) { taraf(o).seri = 0; secimSil(o); siraGec(o); }
  });
  const saat = (o) => { const s = $('.kb-sure', ust); if (!s) return; s.classList.toggle('az', o.kalan <= 30); s.classList.toggle('dur', o.dur); s.lastElementChild.textContent = zaman(o.kalan); };

  // ---------- başlat ----------
  function basla(T, takim) {
    if (!selectedThemeIds.length) selectedThemeIds = ['tema'];
    let L = []; selectedThemeIds.forEach(id => { const t = vocabulary.find(v => v.id === id); if (t) L = L.concat(t.words); });
    if (!L.length) return alert('Bu temada kelime bulunamadı!');
    lastGameMode = 'box'; resetSessionHardWords();
    let havuz = anlamCakismasiz(prioritizeHardWords(OY.sorulur(L)), KELIME);   // aynı ya da eş anlamlı kelimeler birlikte gelmez; zor kelimeler önce
    if (havuz.length < 16) havuz = havuz.concat(karistir(L.filter(w => !havuz.includes(w))).slice(0, 16 - havuz.length));
    if (O) O.bitti = true;
    const o = O = { takim, T, sira: takim && Math.random() < .5 ? 1 : 0, B: [0, 1, 2, 3].map(() => [null, null, null, null]), sag: Array(16).fill(null), kuyruk: havuz.slice(16), toplam: havuz.length,
      biten: 0, kalan: takim ? SURE_TAKIM : SURE, sol: null, sagSec: null, mesgul: false, dur: false, bitti: false, sureBitti: false, yanlis: {}, yeni: [] };
    o.ilk = o.sira;
    solEl.innerHTML = ''; sagEl.innerHTML = ''; for (let i = 0; i < 16; i++) sagEl.append(el('kb-s bos'));
    const ilk = havuz.slice(0, 16);
    ilk.forEach((w, i) => kutuYap(o, w, i >> 2, i & 3));
    karistir(ilk).forEach((w, i) => sagYaz(o, i, w));
    cubuk(o); showScreen('screen-box-game'); o.dur = true;
    OY.perde(ekran, { baslik: 'Kutu Patlatma', renk: '#7e22ce', dugme: 'Başla', alt: `${o.toplam} kelime, ${zaman(o.kalan)} süre`,
      kural: [['👆', 'İngilizce kutuya, sonra Türkçesine dokun'], ['💥', 'Yan yana aynı renkler birlikte patlar'], ['⏱️', 'Süre bitmeden bütün kelimeleri bitir']] },
      () => { if (canli(o)) { o.dur = false; saat(o); playSound('select'); } });
    sigdir(o.yeni); o.yeni = []; baglar(o);
    if (boxTimerInterval) clearInterval(boxTimerInterval);
    boxTimerInterval = setInterval(() => {
      if (!canli(o)) return;
      if (o.dur || o.sureBitti) return saat(o);
      o.kalan = Math.max(0, o.kalan - 1); saat(o);
      if (o.kalan === 0) { o.sureBitti = true; if (!o.mesgul) sureDoldu(o); }
    }, 1000);
    if (takim) showFloatingText(`🪙 Yazı-tura: ${T[o.sira].ad} başlıyor!`, o.sira ? '#1553b5' : '#a30d26');
  }
  const yeniTaraf = (isim, uye) => ({ ad: isim, uye, i: 0, puan: 0, seri: 0, dogru: 0, yanlis: 0, patlama: 0, patPuan: 0, seriPuan: 0, dogruPuan: 0 });
  window.startBoxGame = () => basla([yeniTaraf('', [currentStudent])], false);

  // ---------- hamle ----------
  function secimSil(o) { solEl.querySelectorAll('.secili').forEach(x => x.classList.remove('secili')); sagEl.querySelectorAll('.secili').forEach(x => x.classList.remove('secili')); o.sol = null; o.sagSec = null; }
  function solDokun(t) {
    const o = O; if (!canli(o) || o.mesgul) return;
    playSound('select');
    const ayniSec = o.sol === t, sag = o.sagSec; solEl.querySelectorAll('.secili').forEach(x => x.classList.remove('secili')); o.sol = null;
    if (ayniSec) return;
    o.sol = t; t.el.classList.add('secili');
    if (sag !== null) dene(o, t, sag);
  }
  function sagDokun(i) {
    const o = O; if (!canli(o) || o.mesgul || !o.sag[i]) return;
    if (o.sol) return dene(o, o.sol, i);
    playSound('select');   // önce Türkçesine de dokunulabilir
    const ayniSec = o.sagSec === i; sagEl.querySelectorAll('.secili').forEach(x => x.classList.remove('secili')); o.sagSec = null;
    if (!ayniSec) { o.sagSec = i; sagEl.children[i].classList.add('secili'); }
  }
  const orta = (d) => { const r = d.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  function puanYaz(d, yazi, eksi) { const [x, y] = orta(d), p = el('kb-puan' + (eksi ? ' eksi' : '')); p.textContent = yazi; p.style.left = x + 'px'; p.style.top = y + 'px'; document.body.append(p); setTimeout(() => p.remove(), 1100); }
  function parcala(t) {
    const [x, y] = orta(t.el);
    for (let i = 0; i < 7; i++) { const p = el('kb-parca r' + t.renk), a = Math.random() * 6.3, u = 60 + Math.random() * 90; p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.setProperty('--x', Math.cos(a) * u + 'px'); p.style.setProperty('--y', Math.sin(a) * u + 'px'); document.body.append(p); setTimeout(() => p.remove(), 620); }
    t.el.classList.add('kb-pat');
  }

  async function dene(o, t, i) {
    o.mesgul = true;
    const kim = taraf(o), w = t.w, anahtar = w.en.toLowerCase(), ipuclu = (o.yanlis[anahtar] || 0) >= 2, slot = sagEl.children[i], st = oyuncu(o);
    secimSil(o); sagEl.querySelectorAll('.ipucu').forEach(x => x.classList.remove('ipucu'));
    if (!ayni(w, o.sag[i])) {
      recordWordResult(w, false);
      o.yanlis[anahtar] = (o.yanlis[anahtar] || 0) + 1;
      kim.puan -= 5; kim.yanlis++; kim.seri = 0; kisiYaz(o, st, false);
      playSound('fail'); puanYaz(slot, '−5', true); t.el.classList.add('kb-yanlis'); slot.classList.add('kb-yanlis'); cubuk(o);
      await bekle(450); if (!canli(o)) return;
      t.el.classList.remove('kb-yanlis'); slot.classList.remove('kb-yanlis');
      if (o.yanlis[anahtar] >= 2) {   // ikinci yanlış: doğru karşılık yanıp söner (kelime çözülene ya da başka hamleye kadar)
        const d = o.sag.findIndex(x => x && ayni(x, w)); if (d >= 0) sagEl.children[d].classList.add('ipucu');
      }
      return hamleBitti(o);
    }
    if (!ipuclu) { recordWordResult(w, true); kim.seri++; }
    const ek = ipuclu ? 0 : Math.min(kim.seri - 1, 5) * 5, p = ipuclu ? 10 : 25;
    kim.puan += p + ek; kim.dogruPuan += p; kim.seriPuan += ek; kim.dogru++; o.biten++; kisiYaz(o, st, true);
    playSound('success'); cubuk(o);
    slot.classList.add('vurgu', 'r' + t.renk); puanYaz(t.el, `+${p}${ek ? ` 🔥+${ek}` : ''}`); parcala(t);
    await bekle(330); if (!canli(o)) return;
    kaldir(o, t); yerlestir(o, [i]);
    await bekle(330); if (!canli(o)) return;
    await patlat(o, kim, 1);
    if (canli(o)) hamleBitti(o);
  }
  function kaldir(o, t) { for (let i = 0; i < 16; i++) if (o.B[i >> 2][i & 3] === t) o.B[i >> 2][i & 3] = null; t.el.remove(); }

  async function patlat(o, kim, zincir) {
    const S = [...patlayanlar(o.B)]; if (!S.length) return;
    const L = S.map(i => o.B[i >> 2][i & 3]), bos = [], n = L.length, p = n * 10 * zincir;
    L.forEach(t => {
      const i = o.sag.findIndex((x, j) => x && !bos.includes(j) && ayni(x, t.w)); if (i >= 0) { bos.push(i); sagEl.children[i].classList.add('vurgu', 'r' + t.renk); }
      t.el.classList.add('vurgu');
    });
    kim.puan += p; kim.patPuan += p; kim.patlama += n; o.biten += n; cubuk(o); playSound('blast');
    // öğreten patlama: giden kelimeler anlamlarıyla görünür, bu sırada süre durur; dokununca geçilir
    o.dur = true; saat(o);
    await bekle(350);
    if (canli(o)) await new Promise((tamam) => {
      const s = el('kb-serit', `<div><h3>💥 ${n} kutu patladı! +${p}${zincir > 1 ? ` <span style="color:#c8102e">Zincir ×${zincir}</span>` : ''}</h3>${L.map(t => `<p class="r${t.renk}"><span>${esc(t.w.en)}</span>=<em>${esc(t.w.tr)}</em></p>`).join('')}</div>`);
      const k = () => { clearTimeout(z); s.remove(); tamam(); }, z = setTimeout(k, Math.min(5000, 1100 + n * 600)); s.onclick = k; ekran.append(s);
    });
    o.dur = false; if (!canli(o)) return;
    saat(o); L.forEach(parcala);
    await bekle(330); if (!canli(o)) return;
    L.forEach(t => kaldir(o, t)); yerlestir(o, bos);
    await bekle(360); if (!canli(o)) return;
    return patlat(o, kim, zincir + 1);
  }

  function hamleBitti(o) {
    o.mesgul = false;
    if (!o.kuyruk.length && o.B.every(s => s.every(x => !x))) return bitir(o, 'hepsi');
    if (o.takim) return siraGec(o);
    cubuk(o); if (o.sureBitti) sureDoldu(o);
  }
  function siraGec(o) {
    taraf(o).i++; o.sira = 1 - o.sira; cubuk(o);
    if (o.sureBitti) sureDoldu(o);
  }
  // süre doldu: iki takımda, tur yarım kaldıysa öteki takım da son hamlesini yapar
  function sureDoldu(o) {
    if (o.takim && o.sira !== o.ilk) { showFloatingText(`⏰ Süre doldu! Son hamle: ${taraf(o).ad}`, '#7a3b00'); return; }
    playSound('fail'); showFloatingText('⏰ Süre doldu!', '#a30d26'); o.mesgul = true;
    setTimeout(() => { if (canli(o)) bitir(o, 'sure'); }, 900);
  }
  // takım oyununda cevabı veren öğrencinin doğru / yanlış sayısı (tek oyuncuda bitince toplu yazılır)
  function kisiYaz(o, st, dogru) { if (!o.takim) return; const s = students.find(x => x.id === st.id); if (s) { dogru ? s.score.plus++ : s.score.minus++; saveData(); } (o.kisi ||= {})[st.id] = (o.kisi[st.id] || 0) + (dogru ? 1 : 0); }

  // ---------- bitiş ----------
  function bitir(o, neden) {
    if (o.bitti) return; o.bitti = true; lastGameMode = 'box';
    if (boxTimerInterval) { clearInterval(boxTimerInterval); boxTimerInterval = null; }
    $('.kb-serit', ekran)?.remove();
    const hepsi = neden === 'hepsi', satir = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`, R = $('#result-summary');
    if (o.takim) {
      const [k, m] = o.T, g = k.puan === m.puan ? null : (k.puan > m.puan ? k : m);
      playSound('victory');
      R.innerHTML = `<div class="kb-rapor"><div style="font-size:1.9em;font-weight:900;color:${g ? (g === k ? '#a30d26' : '#1553b5') : '#1f2340'}">${g ? `🏆 ${g.ad} kazandı!` : '🤝 Berabere!'}</div>
        <div class="kb-iki">${[k, m].map(t => `<div><h3>${t.ad}: ${t.puan} puan</h3>${t.uye.map(s => `<div class="kb-uye"><img src="${avatarOf(s)}" alt=""><span>${esc(ad(s))}</span>✅ ${o.kisi?.[s.id] || 0}</div>`).join('')}</div>`).join('')}</div>
        <table><tr><td></td><td style="text-align:right;font-weight:800">${k.ad.split(' ')[0]}</td><td>${m.ad.split(' ')[0]}</td></tr>${[['✅ Doğru', 'dogru'], ['💥 Patlayan kutu', 'patlama'], ['❌ Yanlış', 'yanlis']].map(([a, x]) => `<tr><td>${a}</td><td style="text-align:right;font-weight:800">${k[x]}</td><td>${m[x]}</td></tr>`).join('')}</table>
        <button class="btn-primary" style="margin:16px 0 0" onclick="openBoxTeamSetup()">🔴🔵 Yeni takımlar</button></div>`;
    } else {
      const t = o.T[0], bonus = hepsi ? o.kalan : 0; t.puan += bonus; if (hepsi) playSound('victory');
      const y = hepsi && t.yanlis <= 3 ? 3 : (hepsi || o.biten >= o.toplam * .6 ? 2 : 1);
      const s = students.find(x => x.id === currentStudent.id);
      if (s) { s.score.plus += t.dogru; s.score.minus += t.yanlis; s.boxScore = (s.boxScore || 0) + t.puan; if (!s.boxHighScore || t.puan > s.boxHighScore) s.boxHighScore = t.puan; saveData(); }
      R.innerHTML = `<div class="kb-rapor"><div class="kb-yildiz">${'★'.repeat(y)}<s>${'★'.repeat(3 - y)}</s></div><div style="font-size:1.4em;font-weight:900">${esc(ad(currentStudent))}</div>
        <div style="color:#5b6080;margin-bottom:10px">${y === 3 ? 'Bütün kelimeler bitti, en çok 3 yanlış!' : y === 2 ? 'Üç yıldız için: bütün kelimeleri en çok 3 yanlışla bitir.' : 'İki yıldız için: kelimelerin en az %60\'ını bitir.'}</div>
        <table>${satir('🎯 Biten kelime', `${o.biten} / ${o.toplam}`)}${satir('✅ Doğru eşleştirme', `${t.dogru} (+${t.dogruPuan})`)}${satir('🔥 Seri ek puanı', `+${t.seriPuan}`)}${satir('💥 Patlayan kutu', `${t.patlama} (+${t.patPuan})`)}${satir('❌ Yanlış', `${t.yanlis} (−${t.yanlis * 5})`)}${hepsi ? satir('⏱️ Kalan süre bonusu', `+${bonus}`) : ''}</table>
        <div class="kb-toplam">${t.puan} puan</div><button class="btn-primary" style="margin:16px 0 0" onclick="startBoxGame()">🔁 Yeniden oyna</button></div>`;
    }
    renderRandomAlfQuote(); renderSessionHardWords(); showScreen('screen-result');
  }
  window.finishBoxGame = () => { if (O) bitir(O, 'el'); };
  window.confirmExitBoxGame = function () {
    if (O && !O.bitti && !confirm('Oyun bitsin mi?')) return;
    if (O) O.bitti = true; if (boxTimerInterval) clearInterval(boxTimerInterval); boxTimerInterval = null;
    $('.kb-serit', ekran)?.remove(); showScreen('screen-draw');
  };
  window.fitBoxCells = () => sigdir(ekran.querySelectorAll('.kb-t, .kb-s'));   // pencere boyu değişince oyun.html çağırır
  document.fonts?.ready.then(() => { if (ekran.offsetParent !== null && O) window.fitBoxCells(); });

  // ---------- iki takım: kurma ekranı ----------
  window.openBoxTeamSetup = OY.takimKur({ id: 'screen-box-team-setup', baslik: '💥 Kutu Patlatma: iki takım', acik: 'Takımlar sırayla birer kutu dener. Yanlışta sıra geçer, öteki takım aynı kelimeyi kapabilir!',
    adlar: ['generateBoxTeamsAuto', 'replaceSingleBoxStudent', 'startBoxTeamMatch'], geri: 'screen-draw', basla: (k, m) => basla([yeniTaraf('Kırmızı takım', k), yeniTaraf('Mavi takım', m)], true) });

  // kura ekranında, oyun Kutu Patlatma ise "iki takım" düğmesi
  const takimBtn = document.createElement('button'); takimBtn.id = 'kb-takim-btn'; takimBtn.textContent = '🔴🔵 İki takımla oyna'; takimBtn.onclick = () => openBoxTeamSetup();
  
  const _show = window.showScreen;
  window.showScreen = function (id) {
    _show.apply(this, arguments);
    document.body.classList.toggle('kb-oyun', id === 'screen-box-game');
    if (id === 'screen-draw') takimBtn.style.display = selectedGameMode === 'box' ? '' : 'none';
    if (id === 'screen-box-game') scrollTo(0, 0);
  };
  window.EGKutu = { durum: () => O };   // sınama için
})();
