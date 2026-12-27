/* Eray Hocam · Games — 🪜 Büyük Merdiven (2026-12-27, yeni oyun). Stil: merdiven.css
   · 9 basamak, üç bölüm: 1–3 İngilizce kelime, 4–6 Türkçe kelime, 7–9 boşluklu cümle (Eksik Parça'nın cümleleri). Soru yukarı çıktıkça zorlaşır.
   · Doğru bir basamak çıkarır; yanlış, son güvenli basamağa (3, 6) indirir. Güvenli basamağın altına inilmez: her bölüm bir yıldız.
   · Üç yardım: iki şık silinir, sınıfa / takıma sorulur, soru değişir. Her güvenli basamakta üçü de yenilenir.
   · Bütün sınıf: 15 soru, her soruda kuranın sıradaki öğrencisi. İki takım: herkes 3 kez oynar (9 tur), her turu öteki takım başlatır; yüksekte olan, eşitlikte çok bilen kazanır.
   · Resim (yoksa çizim): merdiven/sahne.jpg */
(function () {
  if (!window.THEME_GAMES) return;
  const { $, esc, karistir, ad, bekle, yerTorbasi, temaKelimeleri, secenekler, ucanYazi, parcacik, yildiz, resim, salla, satir, TAKIM, takimKart } = OY;
  const ZIRVE = 9, SORU = 15, TUR = 9, BOLUM = ['İngilizce kelime', 'Türkçe kelime', 'Cümle'], YARDIM = { yari: ['✂️', 'İki şıkkı sil'], sor: ['🍀', 'İkinci şans'], degis: ['🔄', 'Soruyu değiştir'] };
  const yer = (k) => ({ x: 2 + k * 9.6, y: 17 + k * 5.4 });   // basamağın sol kenarı ve boyu, sahnenin yüzdesi
  const ekran = OY.yeniEkran('screen-merdiven', `<div class="kb-ust"></div><div class="md-sahne"><div class="md-zemin"></div>
    ${Array.from({ length: ZIRVE + 1 }, (_, k) => `<div class="md-bas b${k ? Math.ceil(k / 3) : 0}${k === 3 || k === 6 ? ' guv' : ''}" data-k="${k}" style="left:${yer(k).x}%;height:${yer(k).y}%"><b>${k || ''}</b></div>`).join('')}
    ${BOLUM.map((b, i) => `<div class="md-bolum" style="left:${yer(i * 3 + 1).x}%">${b}</div>`).join('')}<div class="md-kupa" style="left:${yer(ZIRVE).x}%;bottom:${yer(ZIRVE).y}%">🏆</div>
    <div class="md-kisi k"><img alt=""></div><div class="md-kisi m"><img alt=""></div><div class="md-yardim"></div></div><div class="pt-soru"></div>`);
  const ust = $('.kb-ust', ekran), sahne = $('.md-sahne', ekran), soruEl = $('.pt-soru', ekran), yardimEl = $('.md-yardim', ekran), kisiEl = [$('.md-kisi.k', ekran), $('.md-kisi.m', ekran)], bas = (k) => $(`.md-bas[data-k="${k}"]`, ekran);
  let O = null; const canli = (o) => o === O && !o.bitti;
  resim('merdiven/sahne.jpg').then(i => { if (i) { $('.md-zemin', ekran).replaceChildren(i); sahne.classList.add('resimli'); } });

  const takimAc = OY.takimKur({ id: 'screen-merdiven-kur2', baslik: 'Büyük Merdiven: iki takım', acik: 'Takımlar aynı merdiveni tırmanır. Her oyuncu üç kez oynar, yüksekte olan kazanır.',
    adlar: ['generateMerdivenTeamsAuto', 'replaceSingleMerdivenStudent', 'startMerdivenMatch'], geri: 'screen-merdiven-kur', basla: (k, m) => basla({ kim: 'takim', T: [k, m] }) });
  OY.kurulum({ mod: 'merdiven', baslik: 'Büyük Merdiven', renk: '#4338ca', kimler: [['sinif', '👥 Bütün sınıf', `${SORU} soruda zirveye çıkın`], ['takim', '🔴🔵 İki takım', 'Kim daha yükseğe çıkacak?']], basla: (s) => (s.kim === 'takim' ? takimAc() : basla(s)) });

  const oynayan = (o) => (o.T ? o.T[o.sira].uye[o.T[o.sira].i % 3] : o.st);
  const cikan = (o) => (o.T ? o.T[o.sira] : o.K);   // { k: basamak, y: kalan yardımlar }
  const basi = (o) => (o.tur % 2 ? o.ilk : 1 - o.ilk);   // bu turu başlatan takım
  const hepsiVar = () => ({ yari: true, sor: true, degis: true });
  function cubuk(o) {
    if (o.T) {
      const kart = (t) => { const T = o.T[t]; return takimKart(t, T.k, { L: T.uye, hepsi: [...o.T[0].uye, ...o.T[1].uye], simdi: T.uye[T.i % 3] }, !o.bitti && o.sira === t); };
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${kart(0)}<div class="kb-say">Tur ${Math.min(o.tur, TUR)}<small>/ ${TUR}</small></div>${kart(1)}<button class="kb-son" data-a="bitir">Bitir</button>`;
    } else ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${OY.kimKart(o.st)}<div class="kb-say">🪜 ${o.K.k}<small>/ ${ZIRVE}</small></div><div class="kb-say">Soru ${Math.min(o.no, SORU)}<small>/ ${SORU}</small></div>${OY.YOK_PAS}<button class="kb-son" data-a="bitir">Bitir</button>`;
    ekran.querySelectorAll('.md-bas').forEach(d => { const k = +d.dataset.k; d.classList.toggle('gecti', o.T ? o.T.some(t => t.k >= k) : o.K.k >= k); d.classList.toggle('hedef', !o.bitti && cikan(o).k + 1 === k); });
    kisiEl.forEach((d, t) => {
      if (!o.T && t) { d.style.display = 'none'; return; } d.style.display = '';
      const C = o.T ? o.T[t] : o.K, y = yer(C.k), s = o.T ? C.uye[C.i % 3] : o.st, img = d.firstChild, src = avatarOf(s); d.style.left = y.x + (o.T ? (t ? 7 : 2.4) : 4.7) + '%'; d.style.bottom = y.y + '%'; d.classList.toggle('simdi', !o.T || o.sira === t); if (img.getAttribute('src') !== src) img.src = src;
    });
  }
  function yardimCiz(o) {
    const C = cikan(o), acik = o.asama === 'soru';
    yardimEl.className = 'md-yardim ' + (o.soruyor ? 'soruyor ' : '') + (o.T ? TAKIM.k[o.sira] : ''); yardimEl.innerHTML = Object.entries(YARDIM).map(([a, [i, t]]) => `<button data-y="${a}" ${C.y[a] && acik ? '' : 'disabled'} class="${C.y[a] ? '' : 'bitti'}"><i>${i}</i>${a === 'sor' && o.T ? 'Takıma sor' : t}</button>`).join('') + (o.soruyor ? '<p>🍀 Bu soruda ilk yanlışın sayılmaz</p>' : '');
  }
  OY.ustDugme(ust, () => O, (o) => `${OY.eksikHak(o)}Büyük Merdiven şimdi bitsin mi?${o.T ? ' Yüksekte olan kazanır.' : ''}`, { bitir: (o) => bitir(o), pas: (o) => { if (o.asama !== 'soru') return; playSound('select'); OY.siradaki(o); sor(o, true); } });

  function basla({ kim, T }) {
    const hepsi = temaKelimeleri(); if (!hepsi.length) return alert('Bu temada kelime bulunamadı!');
    if (!T && !OY.ogrenci()) return;
    lastGameMode = 'merdiven'; resetSessionHardWords(); if (O) O.bitti = true;
    const ilk = Math.random() < .5 ? 0 : 1;
    const o = O = { kim, hepsi, kaynak: OY.kelimeKaynagi(hepsi), cumleler: karistir(window.THEME_GAMES.sentences || []), yer: yerTorbasi(), kisi: {}, bitti: false, asama: 'perde', no: 0, dogru: 0, yanlis: 0, seri: 0, enSeri: 0, soruyor: false, w: null, s: null, sik: [],
      T: T ? T.map(uye => ({ uye, i: 0, k: 0, y: hepsiVar(), dogru: 0, yanlis: 0 })) : null, K: T ? null : { k: 0, y: hepsiVar() }, ilk, sira: ilk, tur: 1, st: T ? null : currentStudent, katilan: new Set(T ? [] : [currentStudent.id]) };
    soruEl.innerHTML = ''; soruEl.className = 'pt-soru'; ekran.classList.toggle('takimli', !!T); kisiEl.forEach(d => { d.style.transition = 'none'; }); cubuk(o); yardimCiz(o); void sahne.offsetWidth; kisiEl.forEach(d => { d.style.transition = ''; }); showScreen('screen-merdiven');
    OY.perde(ekran, { baslik: 'Büyük Merdiven', renk: '#4338ca', dugme: 'Başla', alt: T ? `🎲 İlk soru: <span style="color:${TAKIM.koyu[ilk]}">${TAKIM.ad[ilk]}</span>` : `${ZIRVE} basamak, ${SORU} soru`,
      kural: [['🪜', 'Her doğru cevap bir basamak çıkarır'], ['🛡️', 'Yanlış cevap, son güvenli basamağa indirir'], ['✂️', 'Üç yardım, her güvenli basamakta yenilenir']] },
      () => { if (!canli(o)) return; if (!T) EGKura.basladi(); playSound('select'); sor(o); });
  }

  // ayni: pas ya da ekran yenilemesi, soru değişmez
  function sor(o, ayni) {
    if (!canli(o)) return; const bolum = Math.min(2, Math.floor(cikan(o).k / 3)), st = oynayan(o), sinif = (o.T ? 'ht-' + TAKIM.k[o.sira] : '') + ' md-soru';
    if (!ayni) {
      o.no++; o.soruyor = false; o.silinen = []; o.s = o.w = null;
      if (bolum === 2 && o.cumleler.length) { const s = o.s = o.cumleler.shift(), y = o.yer(); o.cumleler.push(s); o.sik = karistir(s.o).slice(0, 3); o.sik.splice(y, 0, s.correct); }
      else { o.w = o.kaynak.al(); o.ters = bolum > 0; o.sik = secenekler(o.w, o.hepsi, o.yer()); }
    }
    o.asama = 'soru'; cubuk(o); yardimCiz(o); const c = (b, i) => cevap(o, b, i);
    if (o.s) OY.soruCiz(soruEl, { st, soru: `${o.s.before} _____${/^[.,?!]/.test(o.s.after) ? '' : ' '}${o.s.after}${o.s.h ? `  (${o.s.h})` : ''}`.trim(), siklar: o.sik, sinif }, c); else OY.kelimeSor(soruEl, o, st, { ters: o.ters, sinif }, c);
    o.silinen.forEach(i => { soruEl.querySelectorAll('.pt-sik')[i].classList.add('silindi'); }); if (!ayni) OY.kilit(soruEl);
  }
  yardimEl.addEventListener('click', (e) => {
    const y = e.target.closest('button')?.dataset.y, o = O; if (!y || !o || o.bitti || o.asama !== 'soru') return; const C = cikan(o); if (!C.y[y]) return; C.y[y] = false; playSound('slot');
    if (y === 'yari') { const d = o.sik.indexOf(o.s ? o.s.correct : o.w); o.silinen = [...o.silinen, ...karistir([0, 1, 2, 3].filter(i => i !== d && !o.silinen.includes(i))).slice(0, 2 - o.silinen.length)]; o.silinen.forEach(i => soruEl.querySelectorAll('.pt-sik')[i].classList.add('silindi')); yardimCiz(o); }
    else if (y === 'sor') { o.soruyor = true; yardimCiz(o); }
    else { o.no--; sor(o); }
  });

  async function cevap(o, b, i) {
    if (!canli(o) || o.asama !== 'soru' || o.silinen.includes(i)) return;
    if (o.soruyor && o.sik[i] !== (o.s ? o.s.correct : o.w)) { o.soruyor = false; o.silinen.push(i); b.classList.add('silindi'); playSound('fail'); yardimCiz(o); ucanYazi(sahne, '🍀 Bir daha dene', 'arti'); return; }
    o.asama = 'cevap'; const st = oynayan(o), C = cikan(o), once = C.k; let ok;
    if (o.s) {
      ok = o.sik[i] === o.s.correct; const k = o.kisi[st.id] ||= { d: 0, y: 0 }, x = students.find(z => z.id === st.id); k[ok ? 'd' : 'y']++; if (x) { x.score[ok ? 'plus' : 'minus']++; saveData(); }
      soruEl.classList.add('kapali'); soruEl.querySelectorAll('.pt-sik')[o.sik.indexOf(o.s.correct)].classList.add('dogru'); if (ok) speakEnglish(o.s.full); else b.classList.add('yanlis');
    } else ok = OY.kelimeCevap(soruEl, b, i, o, st);
    o[ok ? 'dogru' : 'yanlis']++; if (o.T) C[ok ? 'dogru' : 'yanlis']++; o.seri = ok ? o.seri + 1 : 0; o.enSeri = Math.max(o.enSeri, o.seri); o.soruyor = false; yardimCiz(o);
    const kisi = kisiEl[o.T ? o.sira : 0]; C.k = ok ? once + 1 : Math.floor(once / 3) * 3; playSound(ok ? 'success' : 'fail'); cubuk(o);
    if (ok) {
      const guv = C.k % 3 === 0; ucanYazi(sahne, C.k === ZIRVE ? '🏆 Zirve!' : guv ? '🛡️ Güvenli basamak' : `${C.k}. basamak`, guv ? 'super' : 'arti'); if (guv) { C.y = hepsiVar(); if (C.k < ZIRVE) playSound('depot'); parcacik(bas(C.k), '#ffd60a', 26); } await bekle(o.s ? 2100 : 1700);
    } else {
      if (once !== C.k) salla(kisi, 12); ucanYazi(sahne, once === C.k ? 'Basamak korundu' : `${C.k ? C.k + '. basamağa' : 'Başa'} indi`, 'eksi');
      if (o.s) return acikla(o);   // yanlış cümle: doğrusu ve nedeni durur, öğretmen Devam ile geçer
      await bekle(2300);
    }
    ilerle(o);
  }
  function acikla(o) {
    const w = $('.pt-w', soruEl); w.innerHTML = `<div>${esc(o.s.full)}<small>💡 ${esc(o.s.why || o.s.tr || '')}</small></div>`; const d = document.createElement('button'); d.textContent = 'Devam ➜'; d.className = 'md-devam'; w.after(d); OY.soruSigdir(soruEl); OY.kilit(d, 600); d.onclick = () => { d.onclick = null; ilerle(o); };
  }
  function ilerle(o) {
    if (!canli(o)) return;
    if (o.T) {
      o.T[o.sira].i++; if (o.sira === basi(o)) o.sira = 1 - o.sira; else { if (o.tur >= TUR || o.T.some(t => t.k >= ZIRVE)) return bitir(o); o.tur++; o.sira = basi(o); }
      return sor(o);
    }
    if (o.K.k >= ZIRVE || o.no >= SORU) return bitir(o); OY.siradaki(o); sor(o);
  }

  function bitir(o) {
    if (o.bitti) return; o.bitti = true; playSound('victory');
    if (o.T) {
      const [a, b] = o.T, f = a.k - b.k || a.dogru - b.dogru, g = !f ? -1 : f > 0 ? 0 : 1;
      return OY.sonuc(OY.takimRapor({ T: o.T, g, kisi: o.kisi, alt: `Basamaklar: ${a.k} – ${b.k}${a.k === b.k && f ? ' · Basamaklar eşit, çok bilen takım kazandı' : ''}`, puan: o.T.map(x => `${x.k}. basamak, ${x.dogru} doğru`),
        dugme: '<button class="btn-primary" style="margin:12px 8px 0 0" onclick="startMerdivenMatch()">🔁 Rövanş</button><button class="btn-success" style="margin:12px 0 0" onclick="chooseGameMode(\'merdiven\')">🪜 Yeni oyun</button>' }));
    }
    const k = o.K.k, y = Math.floor(k / 3);
    OY.sonuc(`<div class="kb-rapor">${yildiz(y)}<div style="font-size:1.7em;font-weight:900;color:${k === ZIRVE ? '#15803d' : '#1f2340'}">${k === ZIRVE ? '🏆 Zirveye çıktın!' : k ? `🪜 ${k}. basamağa çıktın` : 'Merdivenin başındasın'}</div><div style="color:#5b6080;margin-bottom:10px">Her güvenli basamak ve zirve bir yıldız.</div>
      <table>${satir('✅ Doğru', o.dogru)}${satir('❌ Yanlış', o.yanlis)}${satir('🔥 En uzun seri', o.enSeri)}</table><button class="btn-primary" style="margin:16px 8px 0 0" onclick="EGMerdiven.yine()">🔁 Yeniden tırman</button></div>`);
  }
  window.confirmExitMerdiven = function () {
    if (O && !O.bitti && !confirm('Büyük Merdiven bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; showScreen('screen-game-selection');
  };
  window.EGMerdiven = { durum: () => O, yine: () => basla({ kim: 'sinif' }) };
})();
