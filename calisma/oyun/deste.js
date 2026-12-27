/* Eray Hocam · Games — 🎴 Kelime Kartı (2026-12-27 yenileme). oyun.html'deki eski quiz kodunun yerine geçer. Stil: deste.css
   · Kelime ipte mandalla asılı kartta çıkar; öğrenci anlamını söyler, öğretmen ✓ / ✗ ile karar verir. Karta dokununca döner, anlamı görünür.
   · Tek öğrenci: 60 saniyede bildiği kart sayısı. Yanlışta kart döner, saat o sırada durur. Süre bitince ekrandaki son kart da cevaplanır. Rekor tema + yön başına şubenin kaydında (desteRekor).
   · Bütün sınıf: süresiz, her kartta kuranın sıradaki öğrencisi (EGKura); o gün sınıfta kaç kişi varsa o kadar kart (10–30).
   · Bilinemeyen kart 4 kart sonra yeniden gelir. ↩️ son kararı geri alır: karar bir sonraki karta kadar kayda işlenmez (o.bek).
   · Resim (yoksa çizim): deste/sahne.jpg */
(function () {
  if (!window.THEME_GAMES) return;
  const { $, esc, el, karistir, ad, bekle, sigdir, ucanYazi, parcacik, yildiz, resim, orta, satir, temaKelimeleri } = OY;
  const SURE = 60, ekran = $('#screen-quiz'), BUGUN = {};
  ekran.classList.add('oy-tam-ekran');
  ekran.innerHTML = `<div class="kb-ust"></div><div class="ds-sahne"><svg class="ds-ip" viewBox="0 0 1000 60" preserveAspectRatio="none"><path d="M0 6Q500 62 1000 6" fill="none" stroke="#8a5a2b" stroke-width="5" vector-effect="non-scaling-stroke"/></svg>
    <div class="ds-kutu k"><b>0</b><span>Tekrar gelecek</span></div><div class="ds-kutu y"><b>0</b><span>Bildim</span></div><div class="ds-arkada a"><i></i>?</div><div class="ds-arkada b"><i></i>?</div>
    <div class="ds-kart"><i class="ds-mandal"></i><div class="ds-ic"><div class="ds-yuz on"><b></b></div><div class="ds-yuz arka"><b></b></div></div></div></div>
    <div class="ds-alt"><button data-a="yanlis">✗ Bilemedim</button><div><button data-a="cevir">🔄 Kartı çevir</button><button data-a="dinle">🔊 Dinle</button><button data-a="geri">↩️ Geri al</button></div><button data-a="dogru">✓ Bildim</button></div>`;
  const ust = $('.kb-ust', ekran), sahne = $('.ds-sahne', ekran), kart = $('.ds-kart', ekran), on = $('.on b', ekran), arka = $('.arka b', ekran), alt = $('.ds-alt', ekran), kutu = { k: $('.ds-kutu.k', ekran), y: $('.ds-kutu.y', ekran) };
  resim('deste/sahne.jpg').then(i => { if (i) { sahne.style.backgroundImage = `url(${i.src})`; sahne.classList.add('resimli'); } });
  let O = null, saat = null;
  const canli = (o) => o === O && !o.bitti;
  const anahtar = (o) => `${EG.grade}-${EG.no}${o.ters ? '-t' : ''}`;
  const rekor = (o) => students.filter(s => s.class === currentClass && s.desteRekor?.[anahtar(o)]).map(s => [s, s.desteRekor[anahtar(o)]]).sort((a, b) => b[1] - a[1])[0];

  const kur = OY.kurulum({ mod: 'quiz', baslik: 'Kelime Kartı', renk: '#15803d', secim: [{ ad: 'yon', baslik: 'Kartın yüzü', L: [['en', 'İngilizce', 'Türkçesi söylenir'], ['tr', 'Türkçe', 'İngilizcesi söylenir']] }],
    kimler: [['tek', '👤 60 saniye turu', 'Bir öğrenci bildiği kadar kart toplar'], ['sinif', '👥 Bütün sınıf', 'Süre yok, her kartta sıradaki öğrenci']], basla });

  function cubuk(o) {
    ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${OY.kimKart(o.st)}<div class="kb-say kb-seri${o.seri > 1 ? ' var' : ''}">🔥 ${o.seri}</div>
      ${o.kim === 'tek' ? '<div class="kb-say kb-sure"></div>' : `<div class="kb-say">Kart ${Math.min(o.no, o.hedef)}<small>/ ${o.hedef}</small></div>${OY.YOK_PAS}`}<button class="kb-son" data-a="bitir">Bitir</button>`;
    kutu.k.firstChild.textContent = o.yanlis; kutu.y.firstChild.textContent = o.dogru; $('[data-a=geri]', alt).disabled = !o.bek; saatYaz(o);
  }
  function saatYaz(o) { const s = $('.kb-sure', ust); if (!s) return; s.textContent = o.kalan > 0 ? `⏱️ ${o.kalan}` : '⏰ Son kart'; s.classList.toggle('az', o.kalan <= 10); s.classList.toggle('dur', o.dur); }
  OY.ustDugme(ust, () => O, 'Kelime Kartı şimdi bitsin mi?', { bitir: (o) => bitir(o), pas: (o) => { if (o.dur) return; playSound('select'); OY.siradaki(o); cubuk(o); } });

  function basla({ kim, yon }) {
    const hepsi = OY.sorulur(temaKelimeleri()); if (!hepsi.length) return alert('Bu temada kelime bulunamadı!');
    if (!OY.ogrenci()) return;
    lastGameMode = 'quiz'; resetSessionHardWords(); if (O) O.bitti = true; clearInterval(saat);
    const o = O = { kim, ters: yon === 'tr', hepsi, st: currentStudent, katilan: new Set([currentStudent.id]), L: [], geri: [], w: null, no: 0, hedef: Math.max(10, Math.min(30, EGKura.gelenler().length)), kalan: SURE, dur: true, bitti: false,
      dogru: 0, yanlis: 0, seri: 0, enSeri: 0, kisi: {}, bek: null, sonraki: null };
    kart.style.visibility = 'hidden'; cubuk(o); showScreen('screen-quiz'); const r = rekor(o);
    OY.perde(ekran, { baslik: 'Kelime Kartı', renk: '#15803d', dugme: 'Başla', tek: kim === 'tek' ? { mod: 'quiz', degis: (s) => { o.st = s; o.katilan = new Set([s.id]); cubuk(o); }, birak: () => { o.bitti = true; } } : null,
      alt: kim === 'tek' && r ? `🏆 Rekorun: ${r[1]} kart` : '',
      kural: kim === 'tek' ? [['🗣️', o.ters ? 'İngilizcesini söyle, sonra kartı çevir' : 'Anlamını söyle, sonra kartı çevir'], ['⏱️', 'Bildiysen Bildim de: 60 saniyede kart topla'], ['🔁', 'Bilemediğin kart az sonra yeniden gelir']]
        : [['🗣️', o.ters ? 'Kelimenin İngilizcesini söyle' : 'Kelimenin anlamını söyle'], ['👥', 'Her kartta sıradaki öğrenci gelir'], ['🔁', 'Bilinemeyen kart başka bir arkadaşa gelir']] },
      () => { if (!canli(o)) return; EGKura.basladi(); playSound('select'); siradakiKart(o); if (kim === 'tek') saat = setInterval(() => { if (!canli(o)) return clearInterval(saat); if (o.dur || o.kalan <= 0) return; o.kalan--; if (!o.kalan) playSound('refereeWhistle'); saatYaz(o); }, 1000); });
  }
  window.startQuiz = () => basla({ ...kur.secilen(), kim: 'tek' });

  function kelimeSec(o) {
    const g = o.geri.findIndex(x => x.no <= o.no); if (g >= 0) return o.geri.splice(g, 1)[0].w;
    const uygun = (w) => w !== o.w && !o.geri.some(x => x.w === w);
    if (!o.L.length) o.L = (o.kim === 'tek' ? karistir(o.hepsi) : prioritizeHardWords(o.hepsi)).filter(uygun);   // tek kişilik turda kartlar düz karışık: herkesin destesi eşit zorlukta
    return o.L.shift() || o.geri.shift()?.w || o.hepsi[0];
  }
  function kartYaz(o, nereden) {
    kart.getAnimations({ subtree: true }).forEach(a => a.cancel()); kart.classList.add('ani'); kart.classList.remove('ters'); ekran.classList.remove('cevrik'); kart.style.visibility = '';
    kart.classList.toggle('tr', o.ters); on.textContent = o.ters ? o.w.tr : o.w.en; arka.textContent = o.ters ? o.w.en : o.w.tr; boyla(); void kart.offsetWidth; kart.classList.remove('ani');   // geri dönüş canlandırılmaz: yeni kartın cevabı bir an bile görünmesin
    $('[data-a=dinle]', alt).style.visibility = o.ters ? 'hidden' : '';   // Türkçe yüzde ses cevabı söylerdi
    if (document.documentElement.dataset.fast !== '1') kart.animate([{ transform: `translateX(${nereden}) rotate(5deg)`, opacity: .2 }, { transform: 'translateX(0) rotate(-3deg)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
    o.dur = false; o.an = performance.now(); cubuk(o);
  }
  function boyla() { const h = Math.round(innerHeight * .17); sigdir(on, h, 20); sigdir(arka, h, 20); }
  addEventListener('resize', () => { if (O && !O.bitti && ekran.offsetParent !== null && O.w) boyla(); });
  function siradakiKart(o) {
    if (!canli(o)) return;
    if ((o.kim === 'tek' && o.kalan <= 0 && !o.sonHak) || (o.kim === 'sinif' && o.no >= o.hedef)) return bitir(o);
    if (o.kim === 'sinif' && o.no) { if (o.sonraki) { o.st = o.sonraki; o.sonraki = null; OY.sirada(o); } else OY.siradaki(o); }
    o.no++; o.w = o.sonHak ? o.L.shift() : kelimeSec(o); o.sonHak = false; kartYaz(o, '70%');
  }

  // karar kayda ancak bir sonraki kararda ya da oyun bitince işlenir: ↩️ iz bırakmadan geri alır
  function isle(o) {
    const b = o.bek; if (!b) return; o.bek = null; recordWordResult(b.w, b.ok);
    const s = students.find(x => x.id === b.st.id); if (s) { if (b.ok) s.score.plus++; else s.score.minus++; saveData(); }
    const k = o.kisi[b.st.id] ||= { d: 0, y: 0 }; k[b.ok ? 'd' : 'y']++;
  }
  async function karar(o, ok) {
    if (!canli(o) || o.dur || !o.w || !ekran.classList.contains('cevrik')) return; o.dur = true; isle(o);
    o.bek = { w: o.w, ok, st: o.st, seri: o.seri, enSeri: o.enSeri, no: o.no };
    if (ok) { o.dogru++; o.seri++; o.enSeri = Math.max(o.enSeri, o.seri); playSound('success'); } else { o.yanlis++; o.seri = 0; o.geri.push({ w: o.w, no: o.no + 4 }); playSound('fail'); }
    saatYaz(o);
    // yanlışta (ve sınıfça oyunda her zaman) anlamı herkes görür
    if (o.kim === 'sinif') { kart.classList.add('ters'); speakEnglish(o.w.en); await bekle(ok ? 900 : 1700); if (!canli(o)) return; }
    await uc(kutu[ok ? 'y' : 'k'], ok); if (!canli(o)) return;
    cubuk(o); if (ok && o.seri % 5 === 0) ucanYazi(kutu.y, `🔥 ${o.seri} seri`, 'super'); siradakiKart(o);
  }
  async function uc(hedef, ok) {
    if (document.documentElement.dataset.fast !== '1') {
      const [x1, y1] = orta(kart), [x2, y2] = orta(hedef), a = kart.animate([{ transform: 'none' }, { transform: `translate(${x2 - x1}px, ${y2 - y1}px) scale(.12) rotate(${ok ? 14 : -14}deg)`, opacity: .5 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
      await Promise.race([a.finished.catch(() => {}), bekle(330)]); parcacik(hedef, ok ? '#22c55e' : '#f97316', 8);
    }
    hedef.classList.remove('hop'); void hedef.offsetWidth; hedef.classList.add('hop');
  }
  function geriAl(o) {
    const b = o.bek; if (!b || o.dur) return; o.bek = null; playSound('select');
    if (b.ok) o.dogru--; else { o.yanlis--; o.geri = o.geri.filter(x => x.w !== b.w); }
    if (o.kim === 'tek' && o.kalan <= 0) o.sonHak = true;   // süre bittiyse ekrandaki son kart yine sorulur
    o.L.unshift(o.w); if (o.kim === 'sinif' && o.st !== b.st) o.sonraki = o.st;   // öne geçen öğrencinin sırası yanmasın
    Object.assign(o, { w: b.w, st: b.st, seri: b.seri, enSeri: b.enSeri, no: b.no }); if (o.kim === 'sinif') OY.sirada(o); kartYaz(o, b.ok ? '45%' : '-45%');
  }
  const cevir = (o) => { if (!canli(o) || o.dur || !o.w) return; playSound('select'); kart.classList.toggle('ters'); if (!ekran.classList.contains('cevrik')) { ekran.classList.add('cevrik'); o.an = performance.now(); speakEnglish(o.w.en); } if (o.ters) $('[data-a=dinle]', alt).style.visibility = kart.classList.contains('ters') ? '' : 'hidden'; };
  kart.addEventListener('click', () => { if (O) cevir(O); });
  alt.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a, o = O; if (!a || !o || o.bitti || o.dur) return;
    if (a === 'dogru' || a === 'yanlis') { if (performance.now() - o.an > 450) karar(o, a === 'dogru'); }   // çift dokunma, daha okunmamış yeni kartı da saymasın
    else if (a === 'cevir') cevir(o); else if (a === 'dinle') speakEnglish(o.w.en); else if (a === 'geri') geriAl(o);
  });

  function bitir(o) {
    if (o.bitti) return; isle(o); o.bitti = true; clearInterval(saat); playSound('victory');
    const top = o.dogru + o.yanlis, oran = top ? o.dogru / top : 0; let govde;
    if (o.kim === 'tek') {
      const once = rekor(o), a = anahtar(o), s = students.find(x => x.id === o.st.id), tam = o.kalan <= 0;   // yarıda bitirilen tur rekora sayılmaz
      const yeni = tam && o.dogru > (once?.[1] || 0);
      if (tam && s && o.dogru > (s.desteRekor?.[a] || 0)) { s.desteRekor = { ...s.desteRekor, [a]: o.dogru }; saveData(); }
      const T = BUGUN[currentClass + a] ||= []; if (tam) T.push([o.st, o.dogru]); T.sort((x, y) => y[1] - x[1]);
      govde = `<div style="font-size:1.7em;font-weight:900">${yeni ? '🏆 Yeni rekor!' : tam ? '⏰ Süre doldu' : 'Tur bitirildi'}</div><div style="color:#5b6080;margin-bottom:6px">${esc(ad(o.st))}${once && !yeni ? ` · Rekorun: ${once[1]} kart` : ''}</div>
        <div class="kb-toplam" style="margin:0 0 10px">${o.dogru} kart</div><table>${satir('🔁 Bilemediğin', o.yanlis)}${satir('🔥 En uzun seri', o.enSeri)}</table>
        ${T.length > 1 ? `<div style="margin-top:12px;font-weight:900">Bugünkü turlar</div>${OY.uyeler(T.slice(0, 5).map(([x, n]) => [x, `🎴 ${n}`]))}` : ''}`;
    } else {
      const L = Object.values(o.kisi).filter(k => k.d).length;
      govde = `${yildiz(oran >= .8 ? 3 : oran >= .6 ? 2 : oran >= .3 ? 1 : 0)}<div style="font-size:1.7em;font-weight:900">Sınıf ${o.dogru} kart bildi</div><div style="color:#5b6080;margin-bottom:10px">${top} kartta %${Math.round(oran * 100)} başarı</div>
        <table>${satir('👥 Kart çeken öğrenci', o.katilan.size)}${satir('✅ Kartını bilen öğrenci', L)}${satir('🔥 En uzun seri', o.enSeri)}</table>`;
    }
    $('#result-summary').innerHTML = `<div class="kb-rapor">${govde}<button class="btn-primary" style="margin:16px 8px 0 0" onclick="EGDeste.yine()">${o.kim === 'tek' ? '🔁 Yeniden oyna' : '🔁 Yeni deste'}</button><button class="btn-success" style="margin:16px 0 0" onclick="chooseGameMode('quiz')">⚙️ Seçimi değiştir</button></div>`;
    renderRandomAlfQuote(); renderSessionHardWords(); showScreen('screen-result');
  }
  window.finishQuiz = () => { if (O) bitir(O); };
  window.confirmExitQuiz = function () {
    if (O && !O.bitti && !confirm('Oyun bitsin mi?')) return;
    if (O) { if (!O.bitti) isle(O); O.bitti = true; } clearInterval(saat); showScreen('screen-game-selection');
  };
  window.EGDeste = { durum: () => O, yine: () => basla({ kim: O?.kim || 'tek', yon: O?.ters ? 'tr' : 'en' }) };
})();
