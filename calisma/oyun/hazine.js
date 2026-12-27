/* Eray Hocam · Games — 💰 Hazine Sandığı (2026-12-27, yeni oyun). Stil: hazine.css
   · Kelimeyi bilen üç kapalı sandıktan birini seçer; içindeki altın kasaya girer. Bilemeyince sandıklar kilitli kalır, kelime 4 soru sonra yeniden gelir.
   · Sandıkta: altın (50–300), 💎 (sonraki altın 2 kat), 🕸️ boş, 🦀 yengeç (kasadan 100 alır), takımda 🧲 mıknatıs (rakipten 100 çeker). Açılınca öteki ikisinin içi de görünür.
   · Bütün sınıf: tek kasa, her soruda kuranın sıradaki öğrencisi; hedef soru sayısına göre. Yıldızlar altından gelir.
   · İki takım: 9 tur, son turda altın iki kat. Aynı turda iki takımın sandıklarında aynı şeyler vardır (yerleri karışık): şans iki tarafa eşit dağılır.
   · Resimler (yoksa çizim): hazine/sahne.jpg · hazine/sandik-{kapali,altin,bos,yengec}.webp */
(function () {
  if (!window.THEME_GAMES) return;
  const { $, esc, el, karistir, ad, bekle, yerTorbasi, temaKelimeleri, secenekler, ucanYazi, parcacik, yildiz, resim, orta, salla, satir, TAKIM, takimKart, duyuru } = OY;
  const TUR = 9, KAYIP = 100, ALTINCI = 85;   // ALTINCI: 3 yıldız için soru başına gereken altın
  // sandık üçlüleri: sayı = altın
  const SINIF_UCLU = [[100, 150, 200], [50, 100, 300], [100, 200, 'bos'], [50, 200, 'kat'], [100, 300, 'yengec'], [100, 150, 'kat'], [150, 200, 'bos'], [50, 150, 250]];
  const TAKIM_UCLU = [[100, 150, 200], [100, 150, 'miknatis'], [50, 200, 'miknatis'], [100, 300, 'bos'], [100, 200, 'yengec'], [100, 150, 'kat'], [50, 100, 300], [150, 200, 'miknatis'], [100, 200, 'kat']];
  const ESYA = { kat: ['💎', 'Sonraki altın 2 kat'], bos: ['🕸️', 'Boş sandık'], yengec: ['🦀', `Yengeç ${KAYIP} altın kaptı`], miknatis: ['🧲', 'Rakipten 100 altın'] };
  const para = '<svg class="hz-para" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#b97a00"/><circle cx="20" cy="18.5" r="17.5" fill="#ffd02e"/><circle cx="20" cy="18.5" r="12.5" fill="none" stroke="#c98a00" stroke-width="2.6"/><path d="M20 10l2.6 5.4 5.9.7-4.3 4.1 1.1 5.8-5.3-2.9-5.3 2.9 1.1-5.8-4.3-4.1 5.9-.7z" fill="#c98a00"/></svg>';
  const sandikCiz = `<svg viewBox="0 0 300 250"><g class="kapak"><path d="M26 128V92q0-64 64-64h120q64 0 64 64v36z" fill="#9c5826"/><path d="M34 88q8-42 58-44h116q50 2 58 44" fill="none" stroke="#7b421a" stroke-width="5"/><path d="M52 128V78q0-34 14-46l22-4q-12 16-12 50v50zM248 128V78q0-34-14-46l-22-4q12 16 12 50v50z" fill="#e0a21b"/><path d="M26 110h248v18H26z" fill="#e0a21b"/><path d="M26 110h248v6H26z" fill="#ffd75e"/><path class="oyuk" d="M52 118q6-62 46-66h104q40 4 46 66z" fill="#3a1a08"/></g><g class="ic"><path d="M36 108h228v44H36z" fill="#2a1206"/><g fill="#ffd02e" stroke="#c98a00" stroke-width="3"><circle cx="70" cy="122" r="20"/><circle cx="110" cy="114" r="22"/><circle cx="152" cy="108" r="24"/><circle cx="195" cy="114" r="22"/><circle cx="232" cy="122" r="20"/></g></g>
    <g class="govde"><path d="M30 126h240l-12 108q-1 10-12 10H54q-11 0-12-10z" fill="#8a4b1f"/><path d="M34 160h232M38 196h224" stroke="#6d3813" stroke-width="5"/><path d="M30 126h240l-2 20H32z" fill="#e0a21b"/><path d="M58 126h26l4 118H70zM242 126h-26l-4 118h18z" fill="#e0a21b"/><path d="M58 126h26l.6 18H60zM242 126h-26l-.6 18H240z" fill="#ffd75e"/></g>
        <g class="kilit"><rect x="124" y="104" width="52" height="58" rx="10" fill="#ffd75e" stroke="#b97a00" stroke-width="4"/><circle cx="150" cy="127" r="8" fill="#5a3200"/><path d="M146 128h8l4 20h-16z" fill="#5a3200"/></g></svg>`;
  const ekran = OY.yeniEkran('screen-hazine', `<div class="kb-ust"></div><div class="hz-sahne"><div class="hz-zemin"></div><div class="hz-hedef"><div><p><u>★</u><u>★</u><u>★</u></p><s><i></i><em style="left:35%"></em><em style="left:65%"></em></s><b></b></div></div>
    <div class="hz-kasa k"><div></div><b></b></div><div class="hz-orta"><div class="hz-yazi"></div><div class="hz-sandiklar"></div></div><div class="hz-kasa m"><div></div><b></b></div></div><div class="pt-soru"></div>`);
  const ust = $('.kb-ust', ekran), sahne = $('.hz-sahne', ekran), yazi = $('.hz-yazi', ekran), kutu = $('.hz-sandiklar', ekran), kasaEl = [$('.hz-kasa.k', ekran), $('.hz-kasa.m', ekran)], hedefEl = $('.hz-hedef', ekran), soruEl = $('.pt-soru', ekran);
  let O = null, SR = null;
  const canli = (o) => o === O && !o.bitti;
  const hazir = Promise.all([resim('hazine/sahne.jpg').then(i => { if (i) { $('.hz-zemin', ekran).replaceChildren(i); sahne.classList.add('resimli'); } }), Promise.all(['kapali', 'altin', 'bos', 'yengec'].map(x => resim(`hazine/sandik-${x}.webp`))).then(R => { if (R.every(Boolean)) SR = { kapali: R[0].src, altin: R[1].src, bos: R[2].src, yengec: R[3].src }; })]);

  const takimAc = OY.takimKur({ id: 'screen-hazine-kur2', baslik: 'Hazine Sandığı: iki takım', acik: 'Takımlara sırayla birer kelime sorulur. Bilen takım bir sandık seçer.',
    adlar: ['generateHazineTeamsAuto', 'replaceSingleHazineStudent', 'startHazineMatch'], geri: 'screen-hazine-kur', basla: (k, m) => basla({ ...kur.secilen(), kim: 'takim', T: [k, m] }) });
  const kur = OY.kurulum({ mod: 'hazine', baslik: 'Hazine Sandığı', renk: '#0369a1', secim: [{ ad: 'yon', baslik: 'Soru', L: [['en', 'İngilizce kelime', 'Türkçesi seçilir'], ['tr', 'Türkçe kelime', 'İngilizcesi seçilir']] }],
    kimler: [['sinif', '👥 Bütün sınıf', 'Tek kasa, her soruda sıradaki öğrenci'], ['takim', '🔴🔵 İki takım', 'Sırayla sorular, 3 kişilik takımlar']], basla: (s) => (s.kim === 'takim' ? takimAc() : basla(s)) });

  const kasa = (o) => (o.T ? o.T[o.sira] : o.K), oynayan = (o) => (o.T ? o.T[o.sira].uye[o.T[o.sira].i % 3] : o.st);
  function cubuk(o) {
    if (o.T) {
      const kart = (t) => { const T = o.T[t]; return takimKart(t, T.altin, { L: T.uye, simdi: T.uye[T.i % 3] }, !o.bitti && o.sira === t); };
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${kart(0)}<div class="kb-say">Tur ${o.tur}<small>/ ${TUR}</small></div>${kart(1)}<button class="kb-son" data-a="bitir">Bitir</button>`;
    } else ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${OY.kimKart(o.st)}<div class="kb-say">Soru ${Math.min(o.no, o.N)}<small>/ ${o.N}</small></div>${OY.YOK_PAS}<button class="kb-son" data-a="bitir">Bitir</button>`;
    kasaCiz(o);
  }
  const yildizi = (p) => (p >= 1 ? 3 : p >= .65 ? 2 : p >= .35 ? 1 : 0);
  function kasaCiz(o) {
    (o.T || [o.K]).forEach((T, t) => {
      const d = kasaEl[t], n = Math.min(24, Math.ceil(T.altin / 50)); $('b', d).innerHTML = `${para}${T.altin}${T.kat ? '<em>💎 2 kat</em>' : ''}`;
      const y = d.firstChild; while (y.children.length > n) y.lastChild.remove(); while (y.children.length < n) { y.append(el('hz-pul')); }
    });
    if (!o.T) { const p = o.K.altin / o.hedef, y = yildizi(p); $('i', hedefEl).style.width = Math.min(100, p * 100) + '%'; $('b', hedefEl).textContent = `Hedef ${o.hedef}`; hedefEl.querySelectorAll('u').forEach((u, i) => u.classList.toggle('var', i < y)); }
  }
  OY.ustDugme(ust, () => O, (o) => (o.T ? `${OY.eksikHak(o)}Hazine Sandığı şimdi bitsin mi? Kasasında çok altın olan kazanır.` : 'Hazine Sandığı şimdi bitsin mi?'), { bitir: (o) => bitir(o), pas: (o) => { if (o.dur) return; playSound('select'); OY.siradaki(o); cubuk(o); panel(o); } });

  function basla({ kim, yon, T }) {
    const hepsi = temaKelimeleri(); if (!hepsi.length) return alert('Bu temada kelime bulunamadı!');
    if (!T && !OY.ogrenci()) return;
    lastGameMode = 'hazine'; resetSessionHardWords(); if (O) O.bitti = true;
    const N = Math.max(10, Math.min(24, EGKura.gelenler().length)), yeniKasa = () => ({ altin: 0, kat: false, dogru: 0, yanlis: 0 }), ilk = Math.random() < .5 ? 0 : 1;
    const o = O = { kim, yon, ters: yon === 'tr', hepsi, kaynak: OY.kelimeKaynagi(hepsi), yer: yerTorbasi(), kisi: {}, dur: true, bitti: false, no: 0, N, hedef: N * ALTINCI, K: yeniKasa(), T: T ? T.map(uye => ({ uye, i: 0, ...yeniKasa() })) : null, ilk, sira: ilk, tur: 1, L: [], uclu: null,
      st: T ? null : currentStudent, katilan: new Set(T ? [] : [currentStudent.id]) };
    ekran.classList.toggle('takim', !!T); soruEl.innerHTML = ''; sandiklar(); cubuk(o); showScreen('screen-hazine'); hazir.then(() => { if (canli(o) && !o.w) sandiklar(); });
    OY.perde(ekran, { baslik: 'Hazine Sandığı', renk: '#0369a1', dugme: 'Hazineye doğru', alt: T ? `🎲 <span style="color:${TAKIM.koyu[ilk]}">${TAKIM.ad[ilk]}</span> başlıyor` : `Hedef: ${o.hedef} altın`,
      kural: [['🔑', 'Kelimeyi bilen bir sandık seçer'], ['🎁', 'Altın da çıkabilir, sürpriz de'], T ? ['🏆', `${TUR} turda çok altın toplayan kazanır`] : ['⭐', 'Hedefi doldurursan üç yıldız alırsın']] },
      () => { if (!canli(o)) return; if (!T) EGKura.basladi(); playSound('select'); sor(o); });
  }

  function sandiklar(L) {   // L: içindekiler (yoksa kapalı üç sandık)
    kutu.innerHTML = [0, 1, 2].map(i => `<button class="hz-sandik" data-i="${i}"><span class="hz-ic"></span><span class="hz-govde">${SR ? `<img class="kp" src="${SR.kapali}" alt=""><img class="ac" src="${SR.altin}" alt="">` : sandikCiz}</span></button>`).join('');
    sahne.classList.remove('sec', 'secildi'); yazi.innerHTML = ''; if (O) O.icinde = L;
  }
  function uclu(o) {   // takımda bir turun iki sorusu aynı üçlüyü kullanır
    if (!o.T || !o.uclu || o.sira === o.ilk) { if (!o.L.length) o.L = karistir(o.T ? TAKIM_UCLU : SINIF_UCLU); o.uclu = o.L.shift(); }
    const kat = o.T && o.tur === TUR ? 2 : 1, rakip = o.T ? o.T[1 - o.sira].altin : 0;
    const son = o.T ? o.tur === TUR : o.no >= o.N;   // son hakta 💎 boşa gider: yerine altın
    return karistir(o.uclu).map(x => (x === 'kat' && son ? 150 : x)).map(x => (x === 'miknatis' && rakip < KAYIP ? 150 : x)).map(x => (typeof x === 'number' ? x * kat : x));   // rakibin kasası boşsa mıknatıs yerine altın
  }
  const panel = (o) => { OY.kelimeSor(soruEl, o, oynayan(o), { ters: o.ters, sinif: o.T ? 'ht-' + TAKIM.k[o.sira] : '' }, (b, i) => cevap(o, b, i)); };
  function sor(o) {
    if (!canli(o)) return; if (!o.T && o.no >= o.N) return bitir(o);
    if (!o.T && o.no) OY.siradaki(o); o.no++; o.w = o.kaynak.al(); o.sik = secenekler(o.w, o.hepsi, o.yer());
    sandiklar(uclu(o)); cubuk(o); panel(o); o.dur = false;
  }
  async function cevap(o, b, i) {
    if (!canli(o) || o.dur) return; o.dur = true; const K = kasa(o), ok = OY.kelimeCevap(soruEl, b, i, o, oynayan(o)); K[ok ? 'dogru' : 'yanlis']++;
    if (!ok) { playSound('fail'); kutu.querySelectorAll('.hz-sandik').forEach(s => salla(s, 9)); yazi.innerHTML = '<b class="kotu">🔒 Sandıklar kilitli kaldı</b>'; await bekle(2100); return ilerle(o); }
    playSound('success'); yazi.innerHTML = '<b>👇 Bir sandık seç</b>'; o.secim = true; sahne.classList.add('sec');
  }
  kutu.addEventListener('click', (e) => { const s = e.target.closest('.hz-sandik'), o = O; if (s && o && canli(o) && o.secim) { o.secim = false; ac(o, s, +s.dataset.i); } });
  const icerik = (x) => (typeof x === 'number' ? `${para}<b>${x}</b>` : `<i>${ESYA[x][0]}</i>`);
  const goster = (d, x) => { const c = $('.hz-ic', d); c.innerHTML = icerik(x); const r = $('img.ac', d); if (r) r.src = SR[typeof x === 'number' ? 'altin' : x === 'yengec' ? 'yengec' : 'bos']; d.classList.add('acik', typeof x === 'number' ? 'altin' : x); };
  async function ac(o, d, i) {
    const x = o.icinde[i], K = kasa(o), R = o.T ? o.T[1 - o.sira] : null, benim = kasaEl[o.T ? o.sira : 0];
    sahne.classList.remove('sec'); sahne.classList.add('secildi'); d.classList.add('secilen'); playSound('pop'); salla(d, 8); await bekle(420); if (!canli(o)) return;
    goster(d, x);
    if (typeof x === 'number') {
      const n = x * (K.kat ? 2 : 1); yazi.innerHTML = `<b class="iyi">${K.kat ? `💎 2 × ${x} = ` : ''}${n} altın!</b>`; K.kat = false; playSound('victory'); parcacik(d, '#ffd02e', 22); await uc(d, benim, Math.min(9, 2 + Math.round(n / 50))); if (!canli(o)) return; K.altin += n;
    } else if (x === 'kat') { K.kat = true; playSound('success'); yazi.innerHTML = '<b class="iyi">💎 Sonraki altının 2 kat sayılacak</b>'; }
    else if (x === 'bos') { playSound('fail'); yazi.innerHTML = '<b class="kotu">🕸️ Bu sandık boşmuş</b>'; }
    else if (x === 'yengec') { const n = Math.min(KAYIP, K.altin); playSound('fail'); yazi.innerHTML = `<b class="kotu">🦀 ${n ? `Yengeç kasadan ${n} altın kaptı` : 'Yengeç kasada altın bulamadı'}</b>`; if (n) { salla(benim, 10); await uc(benim, d, 4); if (!canli(o)) return; K.altin -= n; } }
    else { const n = Math.min(KAYIP, R.altin); playSound('success'); yazi.innerHTML = `<b class="iyi">🧲 Rakipten ${n} altın çekildi</b>`; await uc(kasaEl[1 - o.sira], benim, 5); if (!canli(o)) return; R.altin -= n; K.altin += n; }
    kasaCiz(o); if (o.T) cubuk(o); await bekle(450); if (!canli(o)) return;
    kutu.querySelectorAll('.hz-sandik').forEach((s, j) => { if (j !== i) goster(s, o.icinde[j]); }); await bekle(1700); ilerle(o);
  }
  async function uc(a, b, n) {   // altınlar a'dan b'ye uçar
    if (document.documentElement.dataset.fast === '1') return bekle(200);
    const [x1, y1] = orta(a), [x2, y2] = orta(b);
    for (let i = 0; i < n; i++) { const p = el('hz-ucan', para), k = (Math.random() - .5) * 90; p.style.left = x1 + 'px'; p.style.top = y1 + 'px'; document.body.append(p);
      p.animate([{ transform: 'translate(-50%,-50%) scale(.5)' }, { transform: `translate(calc(-50% + ${(x2 - x1) * .4 + k}px), calc(-50% + ${(y2 - y1) * .4 - 130}px)) scale(1.15)`, offset: .45 }, { transform: `translate(calc(-50% + ${x2 - x1}px), calc(-50% + ${y2 - y1}px)) scale(.8)` }], { duration: 640, delay: i * 55, easing: 'ease-in', fill: 'both' }); setTimeout(() => p.remove(), 660 + i * 55); }
    await bekle(660 + n * 55);
  }
  async function ilerle(o) {
    if (!canli(o)) return;
    if (o.T) {
      o.T[o.sira].i++; const son = o.sira !== o.ilk; if (son && o.tur >= TUR) return bitir(o);
      o.sira = 1 - o.sira; if (son) { o.tur++; if (o.tur === TUR) { cubuk(o); duyuru(sahne, '⭐ Son tur', 'Sandıklardaki altınlar iki kat'); await bekle(1800); if (!canli(o)) return; } }
    }
    sor(o);
  }

  function bitir(o) {
    if (o.bitti) return; o.bitti = true; playSound('victory');
    if (o.T) {
      const [a, b] = o.T, g = a.altin === b.altin ? -1 : a.altin > b.altin ? 0 : 1;
      return OY.sonuc(OY.takimRapor({ T: o.T, g, kisi: o.kisi, alt: g < 0 ? 'İki kasada da aynı altın var.' : `Kasalar arasında ${Math.abs(a.altin - b.altin)} altın fark var.`, puan: o.T.map(x => `${x.altin} altın, ${x.dogru} doğru`),
        dugme: '<button class="btn-primary" style="margin:12px 8px 0 0" onclick="startHazineMatch()">🔁 Rövanş</button><button class="btn-success" style="margin:12px 0 0" onclick="chooseGameMode(\'hazine\')">💰 Yeni oyun</button>' }));
    }
    const p = o.K.altin / o.hedef, y = yildizi(p);
    OY.sonuc(`<div class="kb-rapor">${yildiz(y)}<div style="font-size:1.7em;font-weight:900">${y === 3 ? '🏆 Hazine senin oldu!' : 'Hazine avı bitti'}</div><div style="color:#5b6080;margin-bottom:10px">Hedef: ${o.hedef} altın</div><div class="kb-toplam" style="margin:0 0 10px">${o.K.altin} altın</div>
      <table>${satir('✅ Açılan sandık', o.K.dogru)}${satir('🔒 Kilitli kalan', o.K.yanlis)}</table><button class="btn-primary" style="margin:16px 8px 0 0" onclick="EGHazine.yine()">🔁 Yeni av</button><button class="btn-success" style="margin:16px 0 0" onclick="chooseGameMode('hazine')">⚙️ Seçimi değiştir</button></div>`);
  }
  window.confirmExitHazine = function () {
    if (O && !O.bitti && !confirm('Hazine Sandığı bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; showScreen('screen-game-selection');
  };
  window.EGHazine = { durum: () => O, yine: () => basla({ kim: 'sinif', yon: O?.yon || 'en' }) };
})();
