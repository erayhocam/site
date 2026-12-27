/* Eray Hocam · Games — 👾 Patron Savaşı (2026-12-26 yenileme). Bütün sınıf tek canavara karşı; oyun.html'deki eski patron kodunun yerine geçer. Stil: patron.css
   · Doğru = 100 vuruş. Art arda her 3. doğru süper vuruş: 200 ve sınıfa 1 can geri. Yanlış = canavar vurur: 1 can gider, kelime 4 soru sonra yeniden gelir.
   · Canavarın canı, sınıfın canı ve süre o gün sınıfta olanların sayısına göre ayarlanır: aşağı yukarı herkes bir kez vurur. Süre cevap gösterilirken durur.
   · Canavarın canı yarıya inince kızar: kelimeler Türkçe sorulur, İngilizcesi seçilir.
   · Sıra adil kuradan gelir (EGKura, son.js): bu turda çıkmayanlar önce, gelmeyenler hiç.
   · Resimler (yoksa simge): patron/<ad>-{dur,vur,yara,yenik}.webp · patron/<ad>-arena.jpg · patron/kahraman-{dur,vur,yara,yenik}.webp (yenik: kahramanda sevinç) */
(function () {
  if (!window.THEME_GAMES) return;
  const { $, esc, el, karistir, ad, zaman, bekle, yerTorbasi, temaKelimeleri, secenekler, orta, ucanYazi, parcacik, yildiz, salla, satir } = OY;
  const PATRON = [
    { id: 'ignis', ad: 'IGNIS · Alev Ejderhası', simge: '🐉', z: ['#7f1d1d', '#ea580c'], top: '#ff7a1a' },
    { id: 'gigabot', ad: 'GIGA-BOT · Siber Muhafız', simge: '🤖', z: ['#083344', '#0891b2'], top: '#22d3ee' },
    { id: 'kraken', ad: 'KRAKEN · Derinlerin Efendisi', simge: '🐙', z: ['#1e1b4b', '#2563eb'], top: '#818cf8' },
    { id: 'chimera', ad: 'CHIMERA · Çöl Aslanı', simge: '🦁', z: ['#78350f', '#f59e0b'], top: '#fbbf24' },
    { id: 'golem', ad: 'GOLEM · Taş Dev', simge: '🗿', z: ['#1c1917', '#78716c'], top: '#a3e635' }];
  const KAHRAMAN = { id: 'kahraman', simge: '🛡️' };
  const ekran = $('#screen-boss-fight');
  ekran.innerHTML = `<div class="kb-ust"></div><div class="pt-arena"><img class="pt-zemin" alt=""><div class="pt-ad"><b></b><div class="pt-cubuk"><i></i><i></i><span></span></div></div>
    <div class="pt-sol"><div class="pt-fig"></div><div class="pt-golge"></div></div><div class="pt-sag"><div class="pt-fig"></div><div class="pt-golge"></div></div></div><div class="pt-soru"></div>`;
  const ust = $('.kb-ust', ekran), arena = $('.pt-arena', ekran), zemin = $('.pt-zemin', ekran), solF = $('.pt-sol .pt-fig', ekran), sagF = $('.pt-sag .pt-fig', ekran), soruEl = $('.pt-soru', ekran);
  let O = null, sonPatron = null;
  const canli = (o) => o === O && !o.bitti;

  // resimler: dört poz da yüklenince simgenin yerine geçer
  const RES = {};
  function resimYukle(id) {
    if (id === 'kahraman') return OY.resimT(['dur', 'vur', 'yara', 'yenik'].map(p => `patron/kahraman-${p}.webp`)).then(([dur, vur, yara, yenik]) => (dur && vur && yara && yenik ? { dur, vur, yara, yenik } : null));   // kız / erkek şubesine göre
    return RES[id] ||= Promise.all(['dur', 'vur', 'yara', 'yenik'].map(p => new Promise((ok, yok) => { const i = new Image(); i.onload = () => ok([p, i]); i.onerror = yok; i.src = `patron/${id}-${p}.webp`; }))).then(L => Object.fromEntries(L), () => null); }
  async function poz(f, k, p) { f.dataset.poz = p; const R = await resimYukle(k.id); if (f.dataset.poz !== p) return; if (R) f.replaceChildren(R[p]); else if (!f.querySelector('i') || f.textContent !== k.simge) f.innerHTML = `<i>${k.simge}</i>`; }

  function cubuk(o) {
    ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button><div class="kb-say pt-can" title="Canın">${'❤️'.repeat(o.kalp)}<s>${'❤️'.repeat(o.enKalp - o.kalp)}</s></div><div style="flex:1"></div>
      <div class="kb-say kb-seri${o.seri ? ' var' : ''}">🔥 ${o.seri % 3 || (o.seri ? 3 : 0)}<small>/ 3</small></div><div class="kb-say kb-sure"><span></span></div><button class="kb-son" data-a="bitir">Bitir</button>`;
    saat(o);
    const y = o.hp / o.max * 100; arena.querySelectorAll('.pt-cubuk i').forEach(i => { i.style.width = y + '%'; }); $('.pt-cubuk span', arena).textContent = `${o.hp} / ${o.max}`;
  }
  const saat = (o) => { const s = $('.kb-sure', ust); if (!s) return; s.classList.toggle('az', o.kalan <= 30); s.classList.toggle('dur', o.dur); s.firstElementChild.textContent = `⏱️ ${zaman(o.kalan)}`; };
  ust.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a, o = O; if (!a || !o || o.bitti) return;
    if (a === 'cik') OY.menuye(); else if (a === 'yok') $('#eg-yok-fab')?.click();
    else if (a === 'bitir') { if (confirm('Savaş şimdi bitsin mi?')) bitir(o, false, 'el'); }
    else if (a === 'pas' && !o.dur) { playSound('select'); siradakiSoru(o, true); }
  });

  // ---------- başlat ----------
  window.startBossFight = function () {
    if (!OY.ogrenci()) return;   // kurada kabul edilen öğrenci varsa savaşı o açar
    if (!selectedThemeIds.length) selectedThemeIds = ['tema'];
    const hepsi = temaKelimeleri(); if (!hepsi.length) return alert('Bu temada kelime bulunamadı!');
    lastGameMode = 'boss'; resetSessionHardWords();
    const n = Math.max(1, EGKura.gelenler().length), p = karistir(PATRON.filter(x => x !== sonPatron))[0]; sonPatron = p;
    const sinir = (x, a, b) => Math.max(a, Math.min(b, x));
    if (O) O.bitti = true;
    const o = O = { p, hepsi, n, max: sinir(n, 10, 26) * 100, enKalp: sinir(Math.round(n * .34), 4, 8), sure: sinir(n * 14, 180, 360), seri: 0, dogru: 0, yanlis: 0, hasar: 0, st: currentStudent, acilis: true, w: null, havuz: [], geri: [], soruNo: 0,
      kizgin: false, dur: true, bitti: false, yer: yerTorbasi(), vuran: {}, katilan: new Set() };
    o.hp = o.max; o.kalp = o.enKalp; o.kalan = o.sure;
    arena.className = 'pt-arena'; ekran.style.setProperty('--z1', p.z[0]); ekran.style.setProperty('--z2', p.z[1]); ekran.style.setProperty('--tr', p.top);
    zemin.style.display = 'none'; zemin.onload = () => { zemin.style.display = ''; }; zemin.src = `patron/${p.id}-arena.jpg`;
    $('.pt-ad b', arena).textContent = p.ad; poz(sagF, p, 'dur'); poz(solF, KAHRAMAN, 'dur'); soruEl.innerHTML = ''; $('.pt-perde', ekran)?.remove();
    cubuk(o); showScreen('screen-boss-fight'); playSound('bossRoar');
    OY.perde(ekran, { baslik: p.ad, renk: p.z[0], dugme: 'Savaşa başla', kural: [['⚔️', 'Doğru cevap canavara vurur'], ['🔥', 'Art arda 3 doğru: süper vuruş ve 1 can'], ['💔', 'Yanlışta canavar vurur, 1 can gider']] }, () => { if (canli(o)) { EGKura.basladi(); playSound('select'); siradakiSoru(o); } });
    if (bossTimerInterval) clearInterval(bossTimerInterval);
    bossTimerInterval = setInterval(() => { if (!canli(o) || o.dur) return; o.kalan--; saat(o); if (o.kalan <= 0) bitir(o, false, 'sure'); }, 1000);
  };

  // ---------- soru ----------
  function siradakiSoru(o, pas) {
    if (!canli(o)) return;
    // sıra: ilk soru kuradan çıkan öğrencinin; sonra her soruda kuranın sıradaki öğrencisi (gelmeyenler listeye girince hemen atlanır)
    if (o.acilis) { o.acilis = false; o.st = currentStudent; } else OY.siradaki(o);
    o.katilan.add(o.st.id);
    if (!pas || !o.w) {
      o.soruNo++;
      const g = o.geri.findIndex(x => x.no <= o.soruNo);
      if (g >= 0) o.w = o.geri.splice(g, 1)[0].w;
      else { if (!o.havuz.length) o.havuz = prioritizeHardWords(OY.sorulur(o.hepsi)).filter(w => w !== o.w && !o.geri.some(x => x.w === w)); o.w = o.havuz.shift() || o.hepsi[0]; }
      o.sik = secenekler(o.w, o.hepsi, o.yer()); o.tr = o.kizgin;
    }
    OY.soruCiz(soruEl, { st: o.st, soru: o.tr ? o.w.tr : o.w.en, siklar: o.sik.map(w => (o.tr ? w.en : w.tr)), dinle: o.tr ? '' : o.w.en }, (b, i) => cevap(o, b, i));
    poz(sagF, o.p, 'dur'); poz(solF, KAHRAMAN, 'dur'); o.dur = false; cubuk(o);
  }

  // ---------- vuruş ----------
  async function firlat(nereden, nereye, renk, buyuk) {
    const [x1, y1] = orta(nereden), [x2, y2] = orta(nereye), t = el('pt-top' + (buyuk ? ' buyuk' : '')); t.style.setProperty('--tr', renk); t.style.left = x1 + 'px'; t.style.top = y1 + 'px'; document.body.append(t);
    const an = t.animate([{ transform: 'scale(.4)' }, { transform: `translate(${(x2 - x1) / 2}px, ${(y2 - y1) / 2 - 70}px) scale(1.1)` }, { transform: `translate(${x2 - x1}px, ${y2 - y1}px) scale(1.2)` }], { duration: 380, easing: 'ease-in' });
    await Promise.race([an.finished.catch(() => {}), bekle(450)]); t.remove();
  }

  async function cevap(o, b, i) {
    if (!canli(o) || o.dur) return; o.dur = true; saat(o);
    const w = o.w, dogru = o.sik[i] === w, s = students.find(x => x.id === o.st.id);
    soruEl.classList.add('kapali'); soruEl.querySelectorAll('.pt-sik')[o.sik.indexOf(w)].classList.add('dogru');
    recordWordResult(w, dogru);
    if (dogru) {
      o.seri++; o.dogru++; const sup = o.seri % 3 === 0, h = Math.min(o.hp, sup ? 200 : 100);
      o.hasar += h; o.oynadi = true; o.vuran[o.st.id] = (o.vuran[o.st.id] || 0) + h;
      if (s) { s.score.plus++; s.bossDamage = (s.bossDamage || 0) + h; s.bossHits = (s.bossHits || 0) + 1; saveData(); }
      speakEnglish(w.en); poz(solF, KAHRAMAN, 'vur');
      await firlat(solF, sagF, '#ffd60a', sup); if (!canli(o)) return;
      o.hp -= h; playSound('bossHit'); poz(sagF, o.p, 'yara'); salla(sagF, sup ? 34 : 18); parcacik(sagF, '#ffd60a', sup ? 30 : 14); ucanYazi(sagF, sup ? `⚡ SÜPER VURUŞ −${h}` : `−${h}`, sup ? 'super' : '');
      if (sup && o.kalp < o.enKalp) { o.kalp++; ucanYazi(solF, '❤️ +1', 'arti'); }
      cubuk(o);
      if (o.hp <= 0) { poz(sagF, o.p, 'yenik'); poz(solF, KAHRAMAN, 'yenik'); parcacik(sagF, o.p.top, 40); await bekle(1500); if (canli(o)) bitir(o, true); return; }
      await bekle(1150); if (!canli(o)) return;
      if (!o.kizgin && o.hp <= o.max / 2) {
        o.kizgin = true; arena.classList.add('kizgin'); poz(sagF, o.p, 'vur'); playSound('bossRoar'); salla(arena, 14);
        const d = el('pt-duyuru', '<b>😡 Canavar kızdı!<small>Şimdi Türkçesini gör, İngilizcesini seç</small></b>'); arena.append(d); await bekle(1800); d.remove(); if (!canli(o)) return;
      }
    } else {
      b.classList.add('yanlis'); o.seri = 0; o.yanlis++; o.kalp--; o.oynadi = true; o.vuran[o.st.id] ||= 0; o.geri.push({ w, no: o.soruNo + 4 });
      if (s) { s.score.minus++; saveData(); }
      playSound('bossRoar'); poz(sagF, o.p, 'vur');
      await firlat(sagF, solF, o.p.top, true); if (!canli(o)) return;
      poz(solF, KAHRAMAN, 'yara'); salla(arena, 16); parcacik(solF, o.p.top); ucanYazi(solF, '💔 −1 can', 'eksi'); cubuk(o);
      await bekle(1900); if (!canli(o)) return;   // doğru cevap okunacak kadar kalır
      if (o.kalp <= 0) return bitir(o, false, 'can');
    }
    siradakiSoru(o);
  }

  // ---------- bitiş ----------
  function bitir(o, zafer, neden) {
    if (o.bitti) return; OY.birak(); o.bitti = true;
    if (bossTimerInterval) { clearInterval(bossTimerInterval); bossTimerInterval = null; }
    playSound(zafer ? 'bossVictory' : 'fail');
    const y = zafer ? (o.kalp >= o.enKalp / 2 ? 3 : 2) : (o.hp <= o.max / 2 ? 1 : 0);
    const enler = Object.entries(o.vuran).filter(([, h]) => h).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, h]) => { const s = students.find(x => x.id === id); return s ? `<div class="kb-uye"><img src="${avatarOf(s)}" alt=""><span>${esc(ad(s))}</span>⚔️ ${h}</div>` : ''; }).join('');
    $('#result-summary').innerHTML = `<div class="kb-rapor">${yildiz(y)}<div style="font-size:1.7em;font-weight:900;color:${zafer ? '#15803d' : '#a30d26'}">${zafer ? '🏆 Canavar yenildi, zafer senin!' : neden === 'sure' ? '⏰ Süre doldu, canavar kaçtı!' : neden === 'can' ? '💔 Canlar bitti, canavar kazandı!' : 'Savaş bitirildi'}</div>
      <div style="color:#5b6080;margin-bottom:10px">${zafer ? (y === 3 ? 'Canların en az yarısı duruyor: üç yıldız!' : 'Üç yıldız için canların en az yarısını koru.') : `Canavarın kalan canı: ${o.hp} / ${o.max}`}</div>
      <table>${satir('✅ Doğru vuruş', o.dogru)}${satir('❌ Yanlış', o.yanlis)}${satir('⏱️ Süre', zaman(o.sure - o.kalan))}</table>
      <button class="btn-primary" style="margin:16px 0 0" onclick="startBossFight()">👾 Yeni savaş</button></div>`;
    renderRandomAlfQuote(); renderSessionHardWords(); showScreen('screen-result');
  }
  window.finishBossFight = (z) => { if (O) bitir(O, !!z, 'el'); };
  window.confirmExitBossGame = function () {
    if (O && !O.bitti && !confirm('Patron Savaşı bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; if (bossTimerInterval) clearInterval(bossTimerInterval); bossTimerInterval = null; showScreen('screen-game-selection');
  };
  // bütün sınıf oynadığı için kura ekranı beklenmez: menüden doğrudan başlar
  const _sec = window.chooseGameMode;
  window.chooseGameMode = function (m) { if (m !== 'boss') return _sec.apply(this, arguments); selectedGameMode = 'boss'; updateGameModeBadges(); currentBook = String(EG.grade); selectedThemeIds = ['tema']; startBossFight(); };
  window.EGPatron = { durum: () => O, liste: PATRON };   // sınama için
})();
