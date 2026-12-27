/* Eray Hocam · Games — 🧠 Dört Grup (2026-12-27, yeni oyun). Stil: grup.css · İçerik: THEME_GAMES.groups (_araclar/grup_kaynak.py)
   · 16 kelime karışık durur; dörder dörder dört gruba aittir. Öğrenci aynı gruptan dört kelimeye dokunur, dördüncüde hemen değerlendirilir.
   · Grup adları baştan görünür ya da (zor) grup bulununca açılır. Üç grup bulununca dördüncü kendiliğinden açılır, sayılmaz.
   · Bütün sınıf: 2 tahta, her denemede kuranın sıradaki öğrencisi, tahtada 4 yanlış hakkı. İki takım: aynı tahtada sırayla denerler, bulunan her grup 1 puan; ikinci tahtayı öteki takım başlatır.
   · Yanlış deneme öğrencinin puanını kırmaz; açılamayan grupların kelimeleri zorlanılanlara yazılır.
   · Aynı etiketi (e) taşıyan gruplar aynı tahtada bulunmaz: kelime ikisine de uyabilir. */
(function () {
  const G = window.THEME_GAMES?.groups; if (!G) return;
  const { $, esc, el, ad, bekle, karistir, yildiz, satir, salla, parcacik, ucanYazi, TAKIM, takimKart } = OY;
  const TAHTA = 2, HAK = 4, THAK = 6, RENK = ['#15803d', '#1553b5', '#7e22ce', '#b45309'];
  const ekran = OY.yeniEkran('screen-grup', '<div class="kb-ust"></div><div class="gr-orta"><div class="gr-tahta"></div><div class="gr-yan"><div class="gr-kim"></div><div class="gr-adlar"></div><div class="gr-hak"></div><div class="gr-dugme"><button data-g="karistir">🔀 Karıştır</button><button data-g="birak">✖️ Seçimi bırak</button></div></div></div>');
  const ust = $('.kb-ust', ekran), tahta = $('.gr-tahta', ekran), kimEl = $('.gr-kim', ekran), adlar = $('.gr-adlar', ekran), hakEl = $('.gr-hak', ekran);
  let O = null, eski = new Set(); const canli = (o) => o === O && !o.bitti;

  const takimAc = OY.takimKur({ id: 'screen-grup-kur2', baslik: 'Dört Grup: iki takım', acik: 'Takımlar aynı tahtada sırayla dener. Bulunan her grup 1 puan.',
    adlar: ['generateGrupTeamsAuto', 'replaceSingleGrupStudent', 'startGrupMatch'], geri: 'screen-grup-kur', basla: (k, m) => basla({ ...kur.secilen(), kim: 'takim', T: [k, m] }) });
  const kur = OY.kurulum({ mod: 'grup', baslik: 'Dört Grup', renk: '#7e22ce', secim: [{ ad: 'adlar', baslik: 'Grup adları', L: [['acik', 'Baştan görünür', 'Gruba uyan dört kelimeyi bul'], ['gizli', 'Sonradan açılır', 'Zor: neyin grubu olduğunu da sen bul']] }],
    kimler: [['sinif', '👥 Bütün sınıf', `${TAHTA} tahtayı birlikte çözün`], ['takim', '🔴🔵 İki takım', 'Çok grup bulan kazanır']], basla: (s) => (s.kim === 'takim' ? takimAc() : basla(s)) });

  // ---------- tahtalar ----------
  const cakisir = (a, b) => (a.e || []).some(x => (b.e || []).includes(x));
  // iki tahta: 4 + 4 ayrı grup, bir tahtada çakışan grup yok. Kelimeler: son oyunda çıkmayanlar önce
  function tahtalar() {
    for (let n = 0; n < 4000; n++) {
      const K = karistir(G), T = []; for (let t = 0; t < TAHTA; t++) { const L = []; for (const g of [...K]) if (L.length < 4 && !L.some(x => cakisir(x, g))) { L.push(g); K.splice(K.indexOf(g), 1); } T.push(L); }
      if (T.every(L => L.length === 4)) return T.map(L => L.map((g, i) => ({ ad: g.tr, renk: RENK[i], w: karistir(g.w).sort((a, b) => eski.has(a[0]) - eski.has(b[0])).slice(0, 4).map(([en, tr]) => ({ en, tr })) })));
    }
    return null;
  }
  // karışık diziliş: hiçbir satırda aynı gruptan üç kelime yan yana hazır durmaz
  function dagit(L) {
    let D; for (let n = 0; n < 400; n++) { D = karistir(L); let ok = true; for (let i = 0; i < D.length; i += 4) { const s = {}; D.slice(i, i + 4).forEach(k => { s[k.g] = (s[k.g] || 0) + 1; }); if (Math.max(...Object.values(s)) > 2) ok = false; } if (ok) break; } return D;
  }

  const oynayan = (o) => (o.T ? o.T[o.sira].uye[o.T[o.sira].i % 3] : o.st);
  const hakki = (o) => (o.T ? THAK : HAK), kalanGrup = (o) => o.gruplar.filter(g => !g.acik);
  function cubuk(o) {
    if (o.T) {
      const kart = (t) => { const T = o.T[t]; return takimKart(t, T.dogru, { L: T.uye, hepsi: [...o.T[0].uye, ...o.T[1].uye], simdi: T.uye[T.i % 3] }, !o.bitti && o.sira === t); };
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${kart(0)}<div class="kb-say">Tahta ${o.no}<small>/ ${TAHTA}</small></div>${kart(1)}<button class="kb-son" data-a="bitir">Bitir</button>`;
    } else ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${OY.kimKart(o.st)}<div class="kb-say">🧠 ${o.bulunan}<small>grup</small></div><div class="kb-say">Tahta ${o.no}<small>/ ${TAHTA}</small></div>${OY.YOK_PAS}<button class="kb-son" data-a="bitir">Bitir</button>`;
    const st = oynayan(o); kimEl.className = 'gr-kim ' + (o.T ? TAKIM.k[o.sira] : ''); kimEl.innerHTML = `<img src="${avatarOf(st)}" alt=""><b>${esc(ad(st))}</b>`;
    const K = o.adlar === 'acik' ? kalanGrup(o) : []; adlar.className = 'gr-adlar' + (K.length ? '' : ' gizli'); adlar.innerHTML = K.length ? `<small>Aranan gruplar</small>${karistir(K.map(g => g.ad)).sort((a, b) => o.adSira.indexOf(a) - o.adSira.indexOf(b)).map(a => `<b>${esc(a)}</b>`).join('')}` : `<p>${o.adlar === 'acik' ? '' : 'Ortak yönü olan dört kelimeyi bul. Grup adı bulununca açılır.'}</p>`;
    hakEl.innerHTML = `<span>Yanlış hakkı</span><i>${'●'.repeat(Math.max(0, hakki(o) - o.hata))}<s>${'●'.repeat(Math.min(o.hata, hakki(o)))}</s></i>`;
  }
  const satirHtml = (g) => `<div class="gr-satir" style="background:${g.fon}"><b>${esc(g.ad)}</b><div>${g.w.map(w => `<span>${esc(w.en)}<small>${esc(w.tr)}</small></span>`).join('')}</div></div>`;
  function ciz(o) {
    tahta.innerHTML = o.acilanlar.map(satirHtml).join('') + o.kart.map((k, i) => `<button class="gr-kart${o.sec.includes(k) ? ' sec' : ''}" data-i="${i}"><span>${esc(k.en)}</span></button>`).join(''); boyla();
  }
  // kelimeler olabildiğince aynı boyda; yalnız çok uzun olan küçülür
  function boyla() {
    if (!tahta.firstChild || ekran.offsetParent === null) return; const tavan = Math.round(innerHeight * .055), S = [...tahta.querySelectorAll('.gr-kart span')], B = S.map(s => { OY.sigdir(s, tavan, OY.dar() ? 10 : 15); return parseFloat(s.style.fontSize); }), m = Math.max(Math.min(...B), tavan * .7); S.forEach((s, i) => { s.style.fontSize = Math.min(B[i], m) + 'px'; });
    tahta.querySelectorAll('.gr-satir').forEach(d => { d.style.setProperty('--b', '1'); for (let z = 1; z > .5 && (d.scrollHeight > d.clientHeight || d.scrollWidth > d.clientWidth || [...d.querySelectorAll('span')].some(s => s.scrollWidth > s.clientWidth)); z -= .05) d.style.setProperty('--b', z.toFixed(2)); });
  }
  addEventListener('resize', boyla);
  OY.ustDugme(ust, () => O, (o) => `${o.T && o.asama !== 'bitti' ? 'Bu tahta henüz bitmedi.\n' : ''}${o.asama === 'bitti' && o.no >= TAHTA ? '' : OY.eksikHak(o)}${o.T && o.no % 2 ? `${TAKIM.ad[1 - o.ilk]} henüz bir tahta başlatmadı.\n` : ''}Dört Grup şimdi bitsin mi?${o.T ? ' Çok grup bulan takım kazanır.' : ''}`, { bitir: (o) => bitir(o), pas: (o) => { if (o.asama !== 'sec') return; playSound('select'); OY.siradaki(o); o.sec = []; cubuk(o); ciz(o); } });
  $('.gr-dugme', ekran).addEventListener('click', (e) => { const g = e.target.closest('button')?.dataset.g, o = O; if (!g || !o || o.bitti || o.asama !== 'sec') return; playSound('select'); if (g === 'karistir') o.kart = dagit(o.kart); else o.sec = []; ciz(o); });

  function basla({ kim, adlar: a, T }) {
    const L = tahtalar(); if (!L) return alert('Bu temada kelime grubu yetmiyor!');
    if (!T && !OY.ogrenci()) return;
    lastGameMode = 'grup'; resetSessionHardWords(); if (O) O.bitti = true; eski = new Set(L.flat().flatMap(g => g.w.map(w => w.en)));
    const ilk = Math.random() < .5 ? 0 : 1;
    const o = O = { kim, adlar: a, L, kisi: {}, bitti: false, asama: 'perde', no: 0, bulunan: 0, deneme: 0, hata: 0, gruplar: [], acilanlar: [], kart: [], sec: [], denenen: new Set(), adSira: [],
      T: T ? T.map(uye => ({ uye, i: 0, dogru: 0, yanlis: 0 })) : null, ilk, sira: ilk, st: T ? null : currentStudent, katilan: new Set(T ? [] : [currentStudent.id]) };
    yeniTahta(o); o.asama = 'perde'; showScreen('screen-grup'); cubuk(o); ciz(o);
    OY.perde(ekran, { baslik: 'Dört Grup', renk: '#7e22ce', dugme: 'Başla', alt: T ? `🎲 İlk tahtayı <span style="color:${TAKIM.koyu[ilk]}">${TAKIM.ad[ilk]}</span> başlatıyor` : `${TAHTA} tahta, her tahtada ${HAK} yanlış hakkı`,
      kural: [['🔎', '16 kelimenin içinde dört grup saklı'], ['👆', 'Aynı gruptan dört kelimeye dokun'], ['🔁', T ? 'Sonra sıra öteki takıma geçer' : 'Yanlış dörtlü bir hak götürür']] },
      () => { if (!canli(o)) return; if (!T) EGKura.basladi(); playSound('select'); o.asama = 'sec'; });
  }
  function yeniTahta(o) {
    o.gruplar = o.L[o.no++].map(g => ({ ...g, acik: false })); o.adSira = karistir(o.gruplar.map(g => g.ad)); o.acilanlar = []; o.sec = []; o.hata = 0; o.denenen = new Set(); if (o.T) o.sira = o.no % 2 ? o.ilk : 1 - o.ilk;
    o.kart = dagit(o.gruplar.flatMap((g, i) => g.w.map(w => ({ ...w, g: i })))); o.asama = 'sec'; $('.gr-bitti', ekran)?.remove();
  }
  tahta.addEventListener('click', (e) => {
    const b = e.target.closest('.gr-kart'), o = O; if (!b || !o || !canli(o) || o.asama !== 'sec') return; const k = o.kart[+b.dataset.i], j = o.sec.indexOf(k);
    if (j < 0 && o.sec.length === 4) return salla(b, 6);   // denenmiş dörtlü seçili duruyor: önce biri bırakılır
    if (j >= 0) o.sec.splice(j, 1); else o.sec.push(k); b.classList.toggle('sec', j < 0); playSound('select'); if (o.sec.length === 4) dene(o);
  });
  const grubuAc = (o, g, fon) => { g.acik = true; g.fon = fon; o.acilanlar.push(g); const i = o.gruplar.indexOf(g); o.kart = o.kart.filter(k => k.g !== i); };
  async function dene(o) {
    const S = [...o.sec], imza = S.map(k => k.en).sort().join('|'), dugmeler = [...tahta.querySelectorAll('.gr-kart.sec')]; o.asama = 'bak'; await bekle(350); if (!canli(o)) return;
    if (o.denenen.has(imza)) { OY.duyuru(tahta, 'Bu dörtlü denendi', 'Birini bırak, başkasını seç', 1500); dugmeler.forEach(d => salla(d, 8)); await bekle(1500); if (canli(o)) o.asama = 'sec'; return; }
    const st = oynayan(o), s = students.find(x => x.id === st.id), say = {}; S.forEach(k => { say[k.g] = (say[k.g] || 0) + 1; }); const en = Math.max(...Object.values(say)), ok = en === 4, T = o.T?.[o.sira], kk = o.kisi[st.id] ||= { d: 0, y: 0 };
    kk[ok ? 'd' : 'y']++; o.deneme++; if (T) T[ok ? 'dogru' : 'yanlis']++;
    if (ok) {
      const g = o.gruplar[S[0].g]; if (s) { s.score.plus++; saveData(); } o.bulunan++; g.w.forEach(w => recordWordResult(w, true)); playSound('success'); dugmeler.forEach((d, i) => { d.classList.add('dogru'); parcacik(d, g.renk, 8); }); ucanYazi(tahta, 'Grup tamam!', 'arti');
      await bekle(650); if (!canli(o)) return; grubuAc(o, g, T ? TAKIM.koyu[o.sira] : g.renk); o.sec = []; ciz(o); cubuk(o); speakEnglish(g.w.map(w => w.en).join(', '));
      if (kalanGrup(o).length === 1) { await bekle(1300); if (!canli(o)) return; grubuAc(o, kalanGrup(o)[0], '#4a5168'); ciz(o); cubuk(o); return tahtaBitti(o, true); }
      await bekle(1500);
    } else {
      o.denenen.add(imza); o.hata++; playSound('fail'); dugmeler.forEach(d => { d.classList.add('yanlis'); salla(d, 10); }); cubuk(o); OY.duyuru(tahta, en === 3 ? 'Çok yakın!' : 'Aynı grup değil', en === 3 ? 'Üçü aynı grupta, biri değil' : '', 1900); await bekle(1900); if (!canli(o)) return;
      if (o.hata >= hakki(o)) { kalanGrup(o).forEach(g => { g.w.forEach(w => recordWordResult(w, false)); grubuAc(o, g, '#4a5168'); }); o.sec = []; ciz(o); cubuk(o); return tahtaBitti(o, false); }
    }
    if (!canli(o)) return; o.sec = []; if (o.T) { T.i++; o.sira = 1 - o.sira; } else OY.siradaki(o); o.asama = 'sec'; cubuk(o); ciz(o);
  }
  function tahtaBitti(o, ok) {
    o.asama = 'bitti'; if (ok) playSound('depot'); const son = o.no >= TAHTA; adlar.className = 'gr-adlar gizli'; adlar.innerHTML = '';
    const d = el('gr-bitti', `<b>${ok ? '✅ Tahta tamam!' : 'Hak bitti, gruplar açıldı'}</b><button>${son ? 'Sonuç' : 'Sıradaki tahta'} ➜</button>`); adlar.append(d); OY.kilit(d, 700);
    $('button', d).onclick = () => { if (!canli(o) || !d.isConnected) return; d.remove(); if (son) return bitir(o); if (o.T) o.T[o.sira].i++; else OY.siradaki(o); yeniTahta(o); cubuk(o); ciz(o); };
  }

  function bitir(o) {
    if (o.bitti) return; o.bitti = true; playSound('victory');
    if (o.T) {
      const [a, b] = o.T, g = a.dogru === b.dogru ? -1 : a.dogru > b.dogru ? 0 : 1;
      return OY.sonuc(OY.takimRapor({ T: o.T, g, kisi: o.kisi, alt: `Bulunan gruplar: ${a.dogru} – ${b.dogru}`, puan: o.T.map(x => `${x.dogru} grup`),
        dugme: '<button class="btn-primary" style="margin:12px 8px 0 0" onclick="startGrupMatch()">🔁 Rövanş</button><button class="btn-success" style="margin:12px 0 0" onclick="chooseGameMode(\'grup\')">🧠 Yeni oyun</button>' }));
    }
    const N = TAHTA * 3, y = o.bulunan >= N ? 3 : o.bulunan >= Math.ceil(N * .6) ? 2 : o.bulunan ? 1 : 0;
    OY.sonuc(`<div class="kb-rapor">${yildiz(y)}<div style="font-size:1.7em;font-weight:900;color:${o.bulunan ? '#15803d' : '#1f2340'}">${o.bulunan >= N ? '🏆 Bütün tahtalar çözüldü!' : o.bulunan ? `🧠 ${o.bulunan} grup bulundu` : 'Grup bulunamadı'}</div><div style="color:#5b6080;margin-bottom:10px">Her tahtada üç grup bulunur, dördüncü kendiliğinden açılır.</div>
      <table>${satir('🧠 Gruplar', `${o.bulunan} / ${N}`)}${satir('👆 Deneme', o.deneme)}</table><button class="btn-primary" style="margin:16px 8px 0 0" onclick="EGGrup.yine()">🔁 Yeni tahtalar</button><button class="btn-success" style="margin:16px 0 0" onclick="chooseGameMode('grup')">⚙️ Seçimi değiştir</button></div>`);
  }
  window.confirmExitGrup = function () {
    if (O && !O.bitti && !confirm('Dört Grup bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; showScreen('screen-game-selection');
  };
  window.EGGrup = { durum: () => O, tahtalar, cakisir, yine: () => basla({ kim: 'sinif', adlar: O?.adlar || 'acik' }) };
})();
