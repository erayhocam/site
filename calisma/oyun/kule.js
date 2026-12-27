/* Eray Hocam · Games — 🏗️ Kule Dik (2026-12-27, yeni oyun). Stil: kule.css
   · Kelimeyi bilen öğrenci vinci kullanır: kat sağa sola sallanır, dokununca düşer. Kulenin üstüne oturursa 1 kat, tam ortaya oturursa 2 kat; kıyıya gelirse yuvarlanır.
   · Kat genişliği ve vincin hızı oyun boyunca değişmez: her öğrenciye eşit zorluk. Yanlışta vinç çalışmaz, kule olduğu gibi kalır.
   · Bütün sınıf: o gün sınıfta kaç kişi varsa o kadar soru (10–24); yıldızlar soru sayısına göre konan üç yükseklik çizgisi. İki takım: yan yana iki kule, herkes 3 kez oynar (9 tur), her turu öteki takım başlatır.
   · Resim (yoksa çizim): kule/sahne.jpg (dik resim: altta şehir, üstte gökyüzü; kule yükseldikçe kayar) */
(function () {
  if (!window.THEME_GAMES) return;
  const { $, esc, el, ad, bekle, yerTorbasi, temaKelimeleri, secenekler, ucanYazi, parcacik, yildiz, resim, salla, satir, TAKIM, takimKart } = OY;
  const TUR = 9, SALLAN = 115, SURE = 3, TAM = 9, KIYI = 55, HEDEF = [.4, .7, 1];   // birim: kat genişliği 100. Vinç ±115 sallanır, bir gidiş geliş 3 sn; |fark| ≤ 9 tam orta, > 55 düşer
  const RENK = ['#c8102e', '#f59e0b', '#1d5fd1', '#15803d', '#7e22ce'], T_RENK = [['#c8102e', '#8f0d22'], ['#2f7df6', '#124a9e']];
  const alan = '<div class="kl-alan"><div class="kl-dunya"><div class="kl-temel"></div></div><div class="kl-vinc"><i></i><div class="kl-kat"></div></div></div>';
  const ekran = OY.yeniEkran('screen-kule', `<div class="kb-ust"></div><div class="kl-orta"><div class="kl-sahne"><div class="kl-zemin"></div>${alan}${alan}</div><div class="kl-yan"><div class="pt-soru"></div><button class="kl-birak"></button></div></div>`);
  const ust = $('.kb-ust', ekran), sahne = $('.kl-sahne', ekran), zemin = $('.kl-zemin', ekran), A = [...ekran.querySelectorAll('.kl-alan')], yan = $('.kl-yan', ekran), soruEl = $('.pt-soru', ekran), birakEl = $('.kl-birak', ekran);
  let O = null; const canli = (o) => o === O && !o.bitti, hizli = () => document.documentElement.dataset.fast === '1';
  resim('kule/sahne.jpg').then(i => { if (i) { zemin.replaceChildren(i); sahne.classList.add('resimli'); if (O) kamera(O); } });

  const takimAc = OY.takimKur({ id: 'screen-kule-kur2', baslik: 'Kule Dik: iki takım', acik: 'Bilen oyuncu takımının kulesine kat koyar. Herkes üç kez oynar, yüksek kule kazanır.',
    adlar: ['generateKuleTeamsAuto', 'replaceSingleKuleStudent', 'startKuleMatch'], geri: 'screen-kule-kur', basla: (k, m) => basla({ ...kur.secilen(), kim: 'takim', T: [k, m] }) });
  const kur = OY.kurulum({ mod: 'kule', baslik: 'Kule Dik', renk: '#c2410c', secim: [{ ad: 'yon', baslik: 'Soru', L: [['en', 'İngilizce kelime', 'Türkçesi seçilir'], ['tr', 'Türkçe kelime', 'İngilizcesi seçilir']] }],
    kimler: [['sinif', '👥 Bütün sınıf', 'Sınıfın kulesini birlikte dikin'], ['takim', '🔴🔵 İki takım', 'Hangi kule daha yüksek olacak?']], basla: (s) => (s.kim === 'takim' ? takimAc() : basla(s)) });

  const oynayan = (o) => (o.T ? o.T[o.sira].uye[o.T[o.sira].i % 3] : o.st);
  const kule = (o) => o.K[o.T ? o.sira : 0];   // { kat, L: [x], ust: en üst katın yeri }
  const basi = (o) => (o.tur % 2 ? o.ilk : 1 - o.ilk);
  const hedef = (o) => HEDEF.map(h => Math.ceil(o.N * h));
  const sonraki = (o) => hedef(o).find(h => h > o.K[0].kat);
  const yildizi = (o) => hedef(o).filter(h => o.K[0].kat >= h).length;
  function cubuk(o) {
    if (o.T) {
      const kart = (t) => { const T = o.T[t]; return takimKart(t, o.K[t].kat, { L: T.uye, hepsi: [...o.T[0].uye, ...o.T[1].uye], simdi: T.uye[T.i % 3] }, !o.bitti && o.sira === t); };
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${kart(0)}<div class="kb-say">Tur ${Math.min(o.tur, TUR)}<small>/ ${TUR}</small></div>${kart(1)}<button class="kb-son" data-a="bitir">Bitir</button>`;
    } else ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${OY.kimKart(o.st)}<div class="kb-say">🏢 ${o.K[0].kat}<small>kat${sonraki(o) ? ` · sıradaki ★ ${sonraki(o)}` : ''}</small></div><div class="kb-say">Soru ${Math.min(o.no, o.N)}<small>/ ${o.N}</small></div>${OY.YOK_PAS}<button class="kb-son" data-a="bitir">Bitir</button>`;
    sahne.dataset.sira = o.T ? TAKIM.k[o.sira] : '';
  }
  // ölçüler: kat boyu sahnenin %13'ü; --w bir katın genişliği (100 birim)
  function olc() { const h = Math.round(sahne.clientHeight * .13), w = Math.round(Math.min(A[0].clientWidth * .3, h * 2.7)); sahne.style.setProperty('--h', h + 'px'); sahne.style.setProperty('--w', w + 'px'); return { h, w }; }
  function kamera(o) {
    const { h, w } = olc(), H = sahne.clientHeight; let en = 0;
    A.forEach((a, t) => { const K = o.K[t]; if (!K) return; const y = Math.max(0, (K.kat + .5) * h - H * .42); en = Math.max(en, K.kat); $('.kl-dunya', a).style.setProperty('--kx', (K.ust * w / 100).toFixed(1) + 'px'); $('.kl-dunya', a).style.transform = `translate(${(-K.ust * w / 100).toFixed(1)}px, ${y.toFixed(1)}px)`; });
    const boy = zemin.offsetHeight - H, son = (o.T ? TUR : o.N) * 1.3; zemin.style.transform = `translateY(${(Math.max(0, boy) * Math.min(1, en / son)).toFixed(1)}px)`;
  }
  addEventListener('resize', () => { if (O && ekran.offsetParent !== null) { kamera(O); ekran.querySelectorAll('.kl-kat b').forEach(etiket); } });
  // kattaki ad: tek satıra okunur boyda sığmazsa iki satır olur
  function etiket(b) { const m = Math.round(sahne.clientHeight * .036); b.classList.remove('iki'); OY.sigdir(b, m, 10); if (parseFloat(b.style.fontSize) < Math.min(m, 15) && /\s/.test(b.textContent)) { b.classList.add('iki'); OY.sigdir(b, m, 9); } }
  const katHtml = (renk, isim) => `<div class="kl-kat" style="--r:${renk}"><b>${esc(isim)}</b></div>`;
  function katKoy(o, t, x, renk, isim) { const K = o.K[t], d = el('', katHtml(renk, isim)).firstChild; d.style.bottom = `calc(var(--t) + ${K.kat} * var(--h))`; d.style.left = `calc(50% + ${x.toFixed(2)} * var(--w) / 100)`; $('.kl-dunya', A[t]).append(d); etiket($('b', d)); K.kat++; K.ust = x; return d; }
  OY.ustDugme(ust, () => O, (o) => `${OY.eksikHak(o, t => t.i)}Kule Dik şimdi bitsin mi?${o.T ? ' Yüksek kule kazanır.' : ''}`, { bitir: (o) => bitir(o), pas: (o) => { if (o.asama !== 'soru') return; playSound('select'); OY.siradaki(o); sor(o, true); } });

  function basla({ kim, yon, T }) {
    const hepsi = temaKelimeleri(); if (!hepsi.length) return alert('Bu temada kelime bulunamadı!');
    if (!T && !OY.ogrenci()) return;
    lastGameMode = 'kule'; resetSessionHardWords(); if (O) O.bitti = true;
    const N = Math.max(10, Math.min(24, EGKura.gelenler().length)), ilk = Math.random() < .5 ? 0 : 1, yeni = () => ({ kat: 0, ust: 0, tam: 0, dusen: 0 });
    const o = O = { kim, yon, ters: yon === 'tr', hepsi, kaynak: OY.kelimeKaynagi(hepsi), yer: yerTorbasi(), kisi: {}, bitti: false, asama: 'perde', no: 0, N, dogru: 0, yanlis: 0, x: 0, w: null, K: T ? [yeni(), yeni()] : [yeni()],
      T: T ? T.map(uye => ({ uye, i: 0, dogru: 0, yanlis: 0 })) : null, ilk, sira: ilk, tur: 1, st: T ? null : currentStudent, katilan: new Set(T ? [] : [currentStudent.id]) };
    ekran.classList.toggle('takimli', !!T); ekran.querySelectorAll('.kl-dunya .kl-kat, .kl-hedef').forEach(d => d.remove()); A.forEach(a => a.classList.remove('vinc')); yan.className = 'kl-yan'; soruEl.innerHTML = '';
    if (!T) hedef(o).forEach((h, i) => { const d = el('kl-hedef', `<b>${'★'.repeat(i + 1)} ${h}. kat</b>`); d.style.bottom = `calc(var(--t) + ${h} * var(--h))`; $('.kl-dunya', A[0]).append(d); });
    cubuk(o); showScreen('screen-kule'); kamera(o);
    OY.perde(ekran, { baslik: 'Kule Dik', renk: '#c2410c', dugme: 'Başla', alt: T ? `🎲 İlk soru: <span style="color:${TAKIM.koyu[ilk]}">${TAKIM.ad[ilk]}</span>` : `${N} soru · ${hedef(o).map((h, i) => '★'.repeat(i + 1) + ' ' + h + ' kat').join(' · ')}`,
      kural: [['✅', 'Doğru cevap vinci çalıştırır'], ['🏗️', 'Kat kulenin üstüne gelince dokun, düşsün'], ['🎯', 'Tam ortaya oturan kat, iki kat sayılır']] },
      () => { if (!canli(o)) return; if (!T) EGKura.basladi(); playSound('select'); sor(o); });
  }
  function sor(o, ayni) {
    if (!canli(o)) return; if (!ayni) { o.no++; o.w = o.kaynak.al(); o.sik = secenekler(o.w, o.hepsi, o.yer()); }
    o.asama = 'soru'; yan.className = 'kl-yan sor'; cubuk(o); OY.kelimeSor(soruEl, o, oynayan(o), { ters: o.ters, sinif: o.T ? 'ht-' + TAKIM.k[o.sira] : '' }, (b, i) => cevap(o, b, i)); if (!ayni) OY.kilit(soruEl);
  }
  async function cevap(o, b, i) {
    if (!canli(o) || o.asama !== 'soru') return; o.asama = 'cevap'; const ok = OY.kelimeCevap(soruEl, b, i, o, oynayan(o)); o[ok ? 'dogru' : 'yanlis']++; if (o.T) o.T[o.sira][ok ? 'dogru' : 'yanlis']++; playSound(ok ? 'success' : 'fail');
    if (ok) { await bekle(900); return canli(o) && vinc(o); }
    ucanYazi(A[o.T ? o.sira : 0], 'Vinç çalışmadı', 'eksi'); await bekle(2300); ilerle(o);
  }

  // ---------- vinç ----------
  const renkOf = (o) => (o.T ? T_RENK[o.sira][o.K[o.sira].kat % 2] : RENK[(o.no - 1) % RENK.length]);
  const isimOf = (o) => o.w.en;   // katın üstünde bilinen kelime yazar
  function vinc(o) {
    const a = A[o.T ? o.sira : 0], v = $('.kl-vinc', a), k = $('.kl-kat', v), st = oynayan(o); k.style.setProperty('--r', renkOf(o)); k.innerHTML = `<b>${esc(isimOf(o))}</b>`; a.classList.add('vinc'); etiket(k.firstChild); yan.className = 'kl-yan birak ' + (o.T ? TAKIM.k[o.sira] : '');
    birakEl.innerHTML = `<img src="${avatarOf(st)}" alt=""><b>${esc(ad(st))}</b><span>Kat, kulenin tam üstüne gelince dokun</span><u>⬇️ Bırak</u>`;
    const t0 = performance.now(), yon = Math.random() < .5 ? 1 : -1; o.asama = 'vinc'; o.acildi = t0; OY.kilit(birakEl, 350);
    const ciz = () => { if (!canli(o) || o.asama !== 'vinc') return; o.x = yon * SALLAN * Math.cos((performance.now() - t0) / 1000 / SURE * 2 * Math.PI); v.style.setProperty('--x', (o.x / 100).toFixed(4)); requestAnimationFrame(ciz); }; ciz();
  }
  async function birak(o) {
    if (!canli(o) || o.asama !== 'vinc' || performance.now() - o.acildi < 350) return; o.asama = 'dus'; playSound('select');
    const t = o.T ? o.sira : 0, a = A[t], K = o.K[t], v = $('.kl-vinc', a), x = o.x, ilkKat = !K.kat, tam = Math.abs(x) <= TAM, dustu = !ilkKat && Math.abs(x) > KIYI, renk = renkOf(o), isim = isimOf(o), { h } = olc();
    const from = $('.kl-kat', v).getBoundingClientRect(); a.classList.remove('vinc'); const yx = K.ust + (tam ? 0 : ilkKat ? Math.max(-KIYI, Math.min(KIYI, x)) : x), d = katKoy(o, t, yx, renk, isim), to = d.getBoundingClientRect(), dy = from.top - to.top, dx = from.left - to.left;
    if (dustu) {   // kıyıya geldi: yuvarlanır, kule değişmez
      K.kat--; K.ust = yx - x; K.dusen++; const s = Math.sign(x); d.classList.add('dusen');
      if (!hizli()) { d.animate([{ transform: `translate(calc(-50% + ${dx}px), ${dy}px)` }, { transform: 'translate(-50%, 0)', offset: .4, easing: 'ease-out' }, { transform: `translate(calc(-50% + ${s * h * 1.4}px), ${-h * .3}px) rotate(${s * 50}deg)`, offset: .6, easing: 'ease-in' }, { transform: `translate(calc(-50% + ${s * h * 2.6}px), ${h * 7}px) rotate(${s * 200}deg)` }], { duration: 1300, fill: 'forwards' }); } else d.style.transform = `translate(calc(-50% + ${s * h * 2.4}px), ${h * 1.2}px) rotate(${s * 50}deg)`;
      await bekle(480); if (!canli(o)) return d.remove(); playSound('fail'); ucanYazi(a, 'Kat yuvarlandı', 'eksi'); await bekle(1100); d.remove(); if (!canli(o)) return;
    } else {
      if (!hizli()) d.animate([{ transform: `translate(calc(-50% + ${dx}px), ${dy}px)`, easing: 'cubic-bezier(.5,0,1,.6)' }, { transform: 'translate(-50%, 0)', offset: .7 }, { transform: `translate(-50%, ${-h * .08}px)`, offset: .85 }, { transform: 'translate(-50%, 0)' }], { duration: 560 });
      await bekle(400); if (!canli(o)) return; playSound('depot'); if (!hizli()) salla($('.kl-temel', a), 5);
      if (tam) { K.tam++; const e = katKoy(o, t, yx, renk, isim); e.classList.add('ek'); playSound('blast'); parcacik(e, '#ffd60a', 30); ucanYazi(a, o.T ? '🎯 2 kat!' : '🎯 Tam isabet: 2 kat', 'super'); } else ucanYazi(a, '🏢 1 kat', 'arti');
      cubuk(o); await bekle(420); if (!canli(o)) return; kamera(o); await bekle(1000);
    }
    ilerle(o);
  }
  birakEl.onclick = () => { if (O) birak(O); }; birakEl.addEventListener('pointerdown', () => { if (O) birak(O); });   // kat, parmak değdiği anda düşer (sahnedeki gibi)
  sahne.addEventListener('pointerdown', () => { if (O) birak(O); });

  function ilerle(o) {
    if (!canli(o)) return;
    if (o.T) { o.T[o.sira].i++; if (o.sira === basi(o)) o.sira = 1 - o.sira; else { if (o.tur >= TUR) return bitir(o); o.tur++; o.sira = basi(o); } return sor(o); }
    if (o.no >= o.N) return bitir(o); OY.siradaki(o); sor(o);
  }
  function bitir(o) {
    if (o.bitti) return; o.bitti = true; A.forEach(a => a.classList.remove('vinc')); playSound('victory');
    if (o.T) {
      const [a, b] = o.K, g = a.kat === b.kat ? -1 : a.kat > b.kat ? 0 : 1;
      return OY.sonuc(OY.takimRapor({ T: o.T, g, kisi: o.kisi, alt: `Kuleler: ${a.kat} – ${b.kat} kat`, puan: o.K.map(x => `${x.kat} kat, ${x.tam} tam isabet`),
        dugme: '<button class="btn-primary" style="margin:12px 8px 0 0" onclick="startKuleMatch()">🔁 Rövanş</button><button class="btn-success" style="margin:12px 0 0" onclick="chooseGameMode(\'kule\')">🏗️ Yeni oyun</button>' }));
    }
    const K = o.K[0], y = yildizi(o), s = sonraki(o);
    OY.sonuc(`<div class="kb-rapor">${yildiz(y)}<div style="font-size:1.7em;font-weight:900;color:${y === 3 ? '#15803d' : '#1f2340'}">${y === 3 ? '🏆 ' : ''}Kulen ${K.kat} kat oldu</div><div style="color:#5b6080;margin-bottom:10px">${s ? `Sıradaki yıldız ${s}. katta.` : 'Kule en yüksek çizgiyi geçti.'}</div>
      <table>${satir('✅ Doğru', o.dogru)}${satir('❌ Yanlış', o.yanlis)}${satir('🎯 Tam isabet', K.tam)}${satir('💨 Yuvarlanan kat', K.dusen)}</table><button class="btn-primary" style="margin:16px 8px 0 0" onclick="EGKule.yine()">🔁 Yeni kule</button><button class="btn-success" style="margin:16px 0 0" onclick="chooseGameMode('kule')">⚙️ Seçimi değiştir</button></div>`);
  }
  window.confirmExitKule = function () {
    if (O && !O.bitti && !confirm('Kule Dik bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; A.forEach(a => a.classList.remove('vinc')); showScreen('screen-game-selection');
  };
  window.EGKule = { durum: () => O, birak: (x) => { if (O) { if (x !== undefined) O.x = x; return birak(O); } }, yine: () => basla({ kim: 'sinif', yon: O?.yon || 'en' }) };
})();
