/* Eray Hocam · Games — yenilenen oyunların ortak parçaları (2026-12-26). son.js'ten sonra, oyunlardan önce yüklenir. Stil: ortak.css */
window.OY = (function () {
  const DAR = matchMedia('(max-width: 700px), (max-width: 1024px) and (orientation: portrait)');
  const $ = (s, k = document) => k.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
  const karistir = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ad = (s) => `${s.name} ${s.surname || ''}`.trim();
  const zaman = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const bekle = (ms) => new Promise(r => setTimeout(r, ms));
  // yazı: kutusuna sığan en büyük boy
  function sigdir(d, enCok, enAz = 14) {
    let a = enAz, b = enCok; if (!d.clientWidth) return;
    while (a < b) { const m = Math.ceil((a + b) / 2); d.style.fontSize = m + 'px'; if (d.scrollWidth > d.clientWidth || d.scrollHeight > d.clientHeight) b = m - 1; else a = m; }
    d.style.fontSize = a + 'px';
  }
  // doğru cevabın yeri: her 4 soruda A, B, C, D birer kez, düzensiz; aynı yer art arda gelmez
  function yerTorbasi(n = 4) { let L = [], son = -1; return () => { if (!L.length) do L = karistir([...Array(n).keys()]); while (L[0] === son); return son = L.shift(); }; }
  const temaKelimeleri = () => { let L = []; if (!selectedThemeIds.length) selectedThemeIds = ['tema']; selectedThemeIds.forEach(id => { const t = vocabulary.find(v => v.id === id); if (t) L = L.concat(t.words); }); return L; };
  // doğru kelime + anlamı onunla ve birbiriyle çakışmayan n-1 çeldirici; doğru 'yer'e konur
  // "ceremony / school ceremony" gibi biri ötekinin içinde geçen kelimeler aynı soruda şık olmaz
  const icIce = (a, b) => { const [A, B] = [a, b].map(x => new Set(x.en.toLowerCase().match(/[a-z']{3,}/g) || [])), ic = (X, Y) => X.size && [...X].every(k => Y.has(k)); return ic(A, B) || ic(B, A); };
  function secenekler(w, hepsi, yer, n = 4) {
    const D = hepsi.filter(x => x !== w), uygun = D.filter(x => !icIce(w, x)), L = anlamCakismasiz([w, ...karistir(uygun.length >= n * 2 ? uygun : D)], n).slice(1);
    L.splice(yer, 0, w); return L;
  }
  // Türkçesi yakın ya da aynı kökten iki kelime aynı soruda bulunmaz: ikisi de doğru sayılabilir
  const YAKIN = [['chore', 'household chores'], ['hang on', 'hold (on)'], ['connect', 'put someone through'], ['predict', 'prediction', 'make a guess'], ['amusing', 'entertaining'], ['trendy', 'fashionable'], ['jacket', 'coat'], ['canoeing', 'kayaking'], ['municipality', 'municipal office', 'city hall'], ['outfit', 'clothes / clothing'], ['forest', 'jungle'], ['pot', 'saucepan'], ['chop', 'dice'], ['countryside', 'rural'], ['follow the rules', 'obey'], ['meal', 'dish'], ['fail', 'successful'], ['disaster', 'natural disaster'], ['wild / furry', 'wild animals']].map(L => new Set(L));
  const kok = (a, b) => { const [k, u] = a.length < b.length ? [a, b] : [b, a], q = k.replace(/e$/, ''); return q.length >= 3 && u.startsWith(q); };
  const ayri = (a, b) => { const x = a.en.toLowerCase(), y = b.en.toLowerCase(), tek = /^[a-z]+$/; return YAKIN.some(S => S.has(x) && S.has(y)) || (tek.test(x) && tek.test(y) && kok(x, y)); };
  const orta = (d) => { const r = d.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  function ucanYazi(d, yazi, cls = '') { const r = d.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * .22, p = el('oy-puan ' + cls); p.textContent = yazi; p.style.top = y + 'px'; document.body.append(p); const g = p.offsetWidth / 2 * 1.15 + 6; p.style.left = Math.max(g, Math.min(innerWidth - g, x)) + 'px'; setTimeout(() => p.remove(), 1300); }
  function parcacik(d, renk, n = 14) {
    if (document.documentElement.dataset.fast === '1') return;
    const [x, y] = orta(d);
    for (let i = 0; i < n; i++) { const p = el('oy-parca'), a = Math.random() * 6.3, u = 80 + Math.random() * 170, b = 10 + Math.random() * 14; p.style.cssText = `left:${x}px;top:${y}px;width:${b}px;height:${b}px;background:${renk};--x:${Math.cos(a) * u}px;--y:${Math.sin(a) * u}px`; document.body.append(p); setTimeout(() => p.remove(), 720); }
  }
  const yildiz = (y) => `<div class="kb-yildiz">${'★'.repeat(y)}<s>${'★'.repeat(3 - y)}</s></div>`;
  // resim varsa gelir, yoksa null: oyun kendi çizimini gösterir
  const RES = {};
  const resim = (u) => (RES[u] ||= new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; }));
  // kız / erkek şubesi: 'kiz' | 'erkek' | '' (karışık); resimT: o türün resmi varsa o, yoksa karışık olan (halat/dur.webp → halat/kiz/dur.webp)
  const tur = () => { const k = String(currentClass || '').replace(/[^0-9A-ZÇĞİÖŞÜ]/gi, '').toUpperCase(), T = window.SINIF_TURU || {}; return ['kiz', 'erkek'].find(t => (T[t] || []).includes(k)) || ''; };
  const turYol = (u, t) => u.replace(/([^/]+)$/, `${t}/$1`);
  // bir takımın bütün resimleri aynı türden olur: biri eksikse hepsi karışık takımdan gelir
  async function resimT(L) { const t = tur(); if (t) { const R = await Promise.all(L.map(u => resim(turYol(u, t)))); if (R.every(Boolean)) return R; } return Promise.all(L.map(resim)); }
  const salla = (d, k) => d.animate([0, -1, 1, -.7, .7, 0].map(x => ({ transform: `translateX(${x * k}px)` })), { duration: 380, composite: 'add' });   // 'add': öğenin kendi yerine eklenir (yoksa ortalanmış öğe yana sıçrar)
  // yeni açılan düğmeler kısa süre dokunma almaz: çift dokunmanın ikincisi onlara gitmesin
  const kilit = (d, ms = 450) => { d.style.pointerEvents = 'none'; setTimeout(() => { d.style.pointerEvents = ''; }, ms); };
  // kısa ad: ilk ad; L içinde başkasında da varsa (ya da "Öğrenci 7" gibiyse) ayırt edilecek kadar uzun
  function kisaAd(s, L) {
    const ilk = (x) => ad(x).split(' ')[0], son = (x) => ad(x).split(' ').slice(1), es = L.filter(x => x.id !== s.id && ilk(x) === ilk(s)); if (!es.length || !son(s).length) return ilk(s);
    const harf = (x) => ilk(x) + ' ' + son(x).map(k => (/^\d/.test(k) ? k : k[0] + '.')).join(' '); return es.some(x => harf(x) === harf(s)) ? ad(s) : harf(s);
  }
  let bekTakim = null;   // takım ekranında "Başlat" dendi ama perde henüz geçilmedi: altı öğrenci "Başla" ile oynamış sayılır
  const takimSay = (T) => { T.forEach(s => { s.drawCount = (s.drawCount || 0) + 1; }); saveData(); EGKura.isaretle(T); };
  // açılış perdesi: başlık, üç kural, başlat düğmesi
  function perde(ekran, { baslik, alt = '', kural, dugme, renk }, basla) {
    const tek = null;
    $('.pt-perde', ekran)?.remove(); const T = bekTakim; bekTakim = null;
    const p = el('pt-perde', `<div style="--z1:${renk}"><h1>${esc(baslik)}</h1>${alt ? `<div class="pt-alt">${alt}</div>` : ''}${tek ? '<div class="pt-ogr"></div>' : ''}<div class="pt-kural">${kural.map(([i, t]) => `<p><i>${i}</i>${t}</p>`).join('')}</div><button class="pt-basla">${dugme}</button><br><button class="pt-cik">🎮 Oyunlar</button></div>`);
    $('.pt-basla', p).onclick = () => { p.remove(); if (T) takimSay(T); kilit(ekran); basla(); }; $('.pt-cik', p).onclick = () => OY.menuye(); ekran.append(p); kilit(p.firstChild);
    // tek kişilik oyun: sıradaki öğrenci başlamadan görünür, değiştirilebilir. tek: { mod, degis(öğrenci), birak() }
    if (tek) {
      const d = $('.pt-ogr', p), ciz = () => { d.innerHTML = `<img src="${avatarOf(currentStudent)}" alt=""><b>${esc(ad(currentStudent))}</b><button data-x="d">🎲 Başka öğrenci</button><button data-x="l">🙋 Listeden seç</button>`; };
      d.onclick = (e) => { const x = e.target.closest('button')?.dataset.x; if (x === 'd') { const eski = currentStudent, sayildi = !EGKura.bekliyorMu(); EGKura.beklet(eski); if (sayildi && eski !== currentStudent) { eski.drawCount = Math.max(0, (eski.drawCount || 0) - 1); saveData(); } playSound('select'); tek.degis(currentStudent); ciz(); }
        else if (x === 'l') { tek.birak(); EGKura.geriVer(currentStudent); selectedGameMode = currentClassListTab = tek.mod; openClassList(); } }; ciz();
    }
  }
  // oyunu açan öğrenci: listeden seçilen gönüllü ya da kuranın sıradaki öğrencisi (oyun başlayınca EGKura.basladi() ile oynamış sayılır). false: oynayacak kimse yok
  function ogrenci() { if (EGKura.kimseYok()) return false; if (!EGKura.kabulMu()) EGKura.beklet(); return !!currentStudent; }
  // süren oyunda sırası bu öğrencideyse ve bu oyunda henüz cevap vermediyse o oyun (yoklama kullanır, son.js)
  const surenler = () => ['EGDeste', 'EGParca', 'EGHata', 'EGTren', 'EGPatron', 'EGHazine', 'EGBalon', 'EGMerdiven', 'EGSifre', 'EGKule', 'EGGrup', 'EGKacis'].map(x => window[x]?.durum?.()).filter(o => o && !o.bitti && !o.T && o.katilan);
  // öğrenci bu sırada cevap verdi mi (aynı oyunda ikinci kez sırası gelmiş olabilir): siradaki() o anki kaydını saklar; d/y tutmayan oyunlar cevapta o.oynadi = true der
  const iz = (o, id) => JSON.stringify(o.kisi?.[id] || 0), hicOynadi = (o, id) => !!o.kisi?.[id] || id in (o.vuran || {});
  const oynadi = (o, id) => (o.izKim === id ? o.oynadi || iz(o, id) !== o.iz0 : hicOynadi(o, id));
  const sirada = (o) => { o.izKim = o.st.id; o.iz0 = iz(o, o.st.id); o.oynadi = false; };
  const oyundaki = (st) => surenler().find(o => o.st?.id === st.id && !oynadi(o, st.id) && o.bek?.st?.id !== st.id);
  // oyun yarıda bitiyor: sırası gelmiş ama henüz cevap vermemiş öğrencinin sırası yanmaz (o.bitti'den önce çağrılır)
  function birak() {
    if (EGKura.bekliyorMu()) return;   // perdedeki öğrenci zaten sayılmadı
    surenler().filter(o => !o.birakti).forEach(o => { const L = [o.st && oyundaki(o.st) === o && o.st, o.sonraki].filter(Boolean); o.birakti = true; L.forEach(s => { EGKura.geriVer(s); o.oyunda?.delete(s.id); if (!hicOynadi(o, s.id)) o.katilan.delete(s.id); }); });
  }

  // oyun öncesi seçim ekranı. konular(id) → cümle sayısı (yoksa konu sorulmaz); secim: [{ ad, baslik, L: [[değer, etiket, küçük yazı]] }]; kimler: [[id, etiket, küçük yazı]]; basla({ konu, kim, ...seçimler })
  function kurulum({ mod, baslik, renk, konular, secim = [], kimler, basla }) {
    const e = el('screen oy-tam-ekran oy-kur'); e.id = `screen-${mod}-kur`; e.style.setProperty('--z1', renk); $('#screen-draw').after(e); let S = null;
    const TK = window.THEME_GAMES?.topics || [];
    function ciz() {
      let n = 0; const no = () => (secim.length + !!konular > 1 ? `${++n}. ` : '');
      const kutu = (a, L) => `<div class="tr-konular">${L.map(([d, t, k]) => `<button data-s="${a}" data-d="${d}" class="${S[a] === d ? 'sec' : ''}"><b>${esc(t)}</b><small>${esc(k)}</small></button>`).join('')}</div>`;
      e.innerHTML = `<div class="kb-ust"><button data-a="cik">🎮 Oyunlar</button><h1>${esc(baslik)}</h1></div><div class="tr-kur">
        ${konular ? `<h2>${no()}Konuyu seç</h2>${kutu('konu', [{ id: 'all', label: 'Karma' }, ...TK].filter(t => konular(t.id)).map(t => [t.id, t.label, `${konular(t.id)} cümle`]))}` : ''}
        ${secim.map(x => `<h2>${no()}${esc(x.baslik)}</h2>${kutu(x.ad, x.L)}`).join('')}
        <div class="tr-basla"><button data-k="${kimler[0][0]}">▶ Başla</button></div></div>`;
    }
    e.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; const { a, s, d, k } = b.dataset; if (a) OY.menuye(); else if (s) { S[s] = d; playSound('select'); ciz(); } else if (k) basla({ ...S, kim: k }); });
    const ac = () => { S ||= { konu: 'all', ...Object.fromEntries(secim.map(x => [x.ad, x.L[0][0]])) }; ciz(); showScreen(e.id); kilit(e); };
    const _sec = window.chooseGameMode;
    window.chooseGameMode = function (m) { if (m !== mod) return _sec.apply(this, arguments); selectedGameMode = mod; updateGameModeBadges(); currentBook = String(EG.grade); selectedThemeIds = ['tema']; if (!konular && !secim.length) return basla({ kim: kimler[0][0] }); ac(); };
    return { id: e.id, secilen: () => S || { konu: 'all', ...Object.fromEntries(secim.map(x => [x.ad, x.L[0][0]])) } };
  }
  // üst çubuk düğmeleri: { cik, yok, bitir, pas }; oyun sürmüyorsa hiçbiri çalışmaz
  function ustDugme(ust, oyun, bitirSoru, is) {
    ust.addEventListener('click', (e) => { const a = e.target.closest('button')?.dataset.a, o = oyun(); if (!a || !o || o.bitti) return;
      if (a === 'cik') OY.menuye(); else if (a === 'yok') $('#eg-yok-fab')?.click(); else if (a === 'bitir') { if (confirm(typeof bitirSoru === 'function' ? bitirSoru(o) : bitirSoru)) { birak(); is.bitir(o); } } else { is[a]?.(o); if (a === 'pas') kilit(ust, 500); } });   // çift dokunma iki öğrenci geçirmesin
  }
  // takımlardan biri bu turda daha oynamadıysa bitirme sorusunda söylenir
  const eksikHak = (o, hak = (t) => t.dogru + t.yanlis) => { if (!o.T) return ''; const n = o.T.map(hak); return n[0] === n[1] ? '' : `${TAKIM.ad[n[0] < n[1] ? 0 : 1]} bu turdaki hakkını henüz bitirmedi.\n`; };
  const kimKart = (s) => `<div class="kb-kim"><img src="${avatarOf(s)}" alt=""><b>${esc(ad(s))}</b></div>`;
  const YOK_PAS = '';
  // sınıfça oyunda sıradaki öğrenci
  // kura turu oyunun ortasında bitip yenisi başlasa da, herkes bir kez gelmeden aynı oyunda kimse ikinci kez gelmez (o.oyunda)
  function siradaki(o) {
    const S = o.oyunda ||= new Set(o.katilan); S.add(o.st.id);
    let [y] = EGKura.sirala(students.filter(s => S.has(s.id))); if (!y) { S.clear(); S.add(o.st.id); [y] = EGKura.sirala([o.st]); }
    if (y) o.st = y; S.add(o.st.id); EGKura.isaretle([o.st]); o.katilan.add(o.st.id); sirada(o);
  }
  const uyeler = (L) => L.map(([s, yazi]) => `<div class="kb-uye"><img src="${avatarOf(s)}" alt=""><span>${esc(ad(s))}</span>${yazi}</div>`).join('');
  const konuAdi = (id) => (id === 'all' ? 'Karma' : window.THEME_GAMES.topics.find(t => t.id === id)?.label || '');
  // soru paneli: üstte öğrenci + kelime, altta dört şık. cevap(düğme, sıra)
  function soruCiz(d, { st, soru, siklar, dinle, sinif = '' }, cevap) {
    d.className = 'pt-soru ' + sinif;
    d.innerHTML = `<div class="pt-kelime"><div class="pt-kim"><img src="${avatarOf(st)}" alt=""><span>${esc(ad(st))}</span></div><div class="pt-w">${esc(soru)}</div>${dinle ? '<button>🔊 Dinle</button>' : ''}</div>
      ${siklar.map((t, i) => `<button class="pt-sik"><u>${'ABCD'[i]}</u><span>${esc(t)}</span></button>`).join('')}`;
    if (dinle) $('.pt-kelime button', d).onclick = () => speakEnglish(dinle);
    d.querySelectorAll('.pt-sik').forEach((b, i) => { b.onclick = () => cevap(b, i); }); soruSigdir(d);
  }
  function soruSigdir(d) {
    if (!d.firstChild || d.offsetParent === null) return; const h = innerHeight;
    sigdir($('.pt-w', d), Math.round(h * .085), 20);
    const S = [...d.querySelectorAll('.pt-sik span')]; S.forEach(s => sigdir(s, Math.round(h * .052), 16));
    const m = Math.min(...S.map(s => parseFloat(s.style.fontSize))); S.forEach(s => { s.style.fontSize = m + 'px'; });   // dört şık aynı boyda: uzunluk ipucu gibi durmasın
  }
  addEventListener('resize', () => document.querySelectorAll('.pt-soru').forEach(soruSigdir));
  const satir = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;

  // iki takım kurma ekranı (3'e 3). adlar: [çek, değiştir, başlat] → window'a yazılır, öğrenciler adil kuradan gelir. basla(kirmizi, mavi)
  function takimKur({ id, baslik, acik, adlar: [cek, degis, baslat], geri, basla }) {
    return () => {};   // sitede takım yok
    let k = [], m = [], liste = false;
    const kur = el('screen'); kur.id = id; $('#screen-draw').after(kur);
    const sinif = () => students.filter(s => s.class === currentClass);
    window[cek] = function () {
      const S = sinif(); if (S.length < 6) { alert(`İki takım için sınıfta en az 6 öğrenci olmalı (şu an: ${S.length}).`); return; }
      const L = karistir(S.slice(0, 6)); k = L.slice(0, 3); m = L.slice(3, 6);
    };
    window[degis] = function (renk, i) {
      const T = renk === 'red' ? k : m, yeni = sinif().find(s => !k.includes(s) && !m.includes(s));
      if (!yeni) { alert('Sınıfta takımlara girmemiş başka öğrenci kalmadı!'); return; }
      T[i] = yeni; playSound('pop');
    };
    window[baslat] = function () {
      if (k.length !== 3 || m.length !== 3) { alert('Her iki takımda da 3 öğrenci olmalı!'); return; }
      bekTakim = [...k, ...m]; basla([...k], [...m]); if (bekTakim) { takimSay(bekTakim); bekTakim = null; }   // perdesi olmayan oyun (Kutu) hemen başlar
    };
    function ciz() {
      const uye = (T, r) => T.map((s, i) => `<div class="kb-uye"><img src="${avatarOf(s)}" alt=""><span>${esc(ad(s))}</span><button data-d="${r}" data-i="${i}">🎲 Değiştir</button></div>`).join('');
      kur.innerHTML = `<div class="kb-kur"><h1>${baslik}</h1><p>${acik}</p>
        <button class="btn-primary small-btn" style="margin:0" data-a="cek">🎲 Yeniden çek</button> <button class="btn-warning small-btn" style="margin:0" data-a="liste">🙋 ${liste ? 'Listeyi kapat' : 'Listeden seç'}</button>
        <div class="kb-iki"><div><h3 style="color:#a30d26">🔴 Kırmızı takım (${k.length}/3)</h3>${uye(k, 'red')}</div><div><h3 style="color:#1553b5">🔵 Mavi takım (${m.length}/3)</h3>${uye(m, 'blue')}</div></div>
        ${liste ? `<div class="kb-liste">${sinif().map(s => `<button data-s="${esc(s.id)}" class="${k.includes(s) ? 'k' : m.includes(s) ? 'm' : ''}">${esc(ad(s))}</button>`).join('')}</div>` : ''}
        ${geri === 'screen-game-selection' ? '' : '<button class="btn-primary" style="margin:0 8px 0 0" data-a="geri">⬅️ Geri</button>'}<button class="btn-success" style="margin:0;font-size:1.3em" data-a="basla">🚀 Başlat</button></div>`;
    }
    kur.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const { a, d, i, s } = b.dataset;
      if (d) window[degis](d, +i);
      else if (s) {
        const st = students.find(x => x.id === s);
        if (k.includes(st)) k = k.filter(x => x !== st); else if (m.includes(st)) m = m.filter(x => x !== st);
        else if (k.length < 3) k.push(st); else if (m.length < 3) m.push(st); else showFloatingText('İki takım da dolu: çıkarmak için öğrenciye dokunun.', '#a30d26');
      } else if (a === 'cek') window[cek](); else if (a === 'liste') liste = !liste;
      else if (a === 'geri') return showScreen(geri); else if (a === 'basla') return window[baslat]();
      ciz();
    });
    EGKura.takim(cek, degis, (n) => (n ? k.length : [...k, ...m]), ciz);
    return () => { k = []; m = []; liste = false; window[cek](); ciz(); if (k.length) { showScreen(id); kilit(kur); } };
  }
  // ---------- kelime oyunlarının ortak işleri (Hazine Sandığı, Fetih, Patlayan Balon) ----------
  // sıradaki kelime: sınıfın zorlandıkları önce; yanlış bilinen 4 soru sonra yeniden gelir
  // Türkçesi İngilizcesiyle aynı yazılanlar (pizza, tsunami) sorulmaz, cevap soruda durur; şık olabilirler. eski: sona bırakılacak kelimeler (son oyunda çıkanlar)
  const sorulur = (L) => { const S = L.filter(w => w.en.trim().toLowerCase() !== w.tr.trim().toLowerCase()); return S.length >= 4 ? S : L; };
  function kelimeKaynagi(hepsi, eski = []) {
    hepsi = sorulur(hepsi);
    let L = [], son = null, no = 0; const geri = [];
    return {
      al() { no++; const g = geri.findIndex(x => x.no <= no); if (g >= 0) return son = geri.splice(g, 1)[0].w;
        if (!L.length) { L = prioritizeHardWords(hepsi).filter(w => w !== son && !geri.some(x => x.w === w)); if (eski.length) L = [...L.filter(w => !eski.includes(w.en)), ...L.filter(w => eski.includes(w.en))]; eski = []; } return son = L.shift() || geri.shift()?.w || hepsi[0]; },
      yanlis(w) { geri.push({ w, no: no + 4 }); } };
  }
  // o.w ve o.sik'i panele yazar; ters: Türkçesi sorulur, İngilizcesi seçilir
  const kelimeSor = (d, o, st, { ters, sinif = '' }, cevap) => soruCiz(d, { st, soru: ters ? o.w.tr : o.w.en, siklar: o.sik.map(w => (ters ? w.en : w.tr)), dinle: ters ? '' : o.w.en, sinif }, cevap);
  // cevabı işler: doğru şık yeşil, kelime istatistiği, öğrencinin puanı, o.kisi. Doğruysa true
  function kelimeCevap(d, b, i, o, st) {
    const ok = o.sik[i] === o.w, s = students.find(x => x.id === st.id), k = o.kisi[st.id] ||= { d: 0, y: 0 }; d.classList.add('kapali'); d.querySelectorAll('.pt-sik')[o.sik.indexOf(o.w)].classList.add('dogru'); if (!ok) { b.classList.add('yanlis'); o.kaynak.yanlis(o.w); }
    recordWordResult(o.w, ok); k[ok ? 'd' : 'y']++; if (s) { s.score[ok ? 'plus' : 'minus']++; saveData(); } if (ok) speakEnglish(o.w.en); return ok;
  }
  const TAKIM = { ad: ['Kırmızı takım', 'Mavi takım'], k: ['k', 'm'], renk: ['#c8102e', '#2f7df6'], koyu: ['#a30d26', '#1553b5'] };
  // üst çubukta takım kartı
  const takimKart = (t, puan, uye, aktif, not = 'sıra sende') => `<div class="kb-tk ${TAKIM.k[t]}${aktif ? ' aktif' : ''}"><i>${puan}</i><span>${TAKIM.ad[t]}${aktif ? ` · ${not}` : ''}<b>${aktif ? esc(ad(uye.simdi)) : esc(uye.L.map(s => kisaAd(s, uye.hepsi || uye.L)).join(', '))}</b></span></div>`;
  // iki takımlı oyunun sonuç kartı. g: kazanan (0, 1; berabere -1), puan: iki başlık yazısı
  const takimRapor = ({ T, g, alt, puan, kisi, dugme }) => `<div class="kb-rapor" style="max-width:820px"><div style="font-size:1.8em;font-weight:900;color:${g < 0 ? '#1f2340' : TAKIM.koyu[g]}">${g < 0 ? '🤝 Berabere!' : `🏆 ${TAKIM.ad[g]} kazandı!`}</div><div style="color:#5b6080;margin-bottom:10px">${alt}</div>
    <div class="kb-iki" style="margin:0 0 10px">${T.map((x, t) => `<div><h3 style="color:${TAKIM.koyu[t]}">${t ? '🔵 Mavi' : '🔴 Kırmızı'}: ${puan[t]}</h3>${uyeler(x.uye.map(s => [s, `✅ ${kisi[s.id]?.d || 0}`]))}</div>`).join('')}</div>${dugme}</div>`;
  function sonuc(html) { $('#result-summary').innerHTML = html; renderRandomAlfQuote(); renderSessionHardWords(); showScreen('screen-result'); }
  const yeniEkran = (id, html) => { const e = el('screen oy-tam-ekran', html); e.id = id; $('#screen-draw').after(e); return e; };
  function duyuru(kok, a, b = '', ms = 1800) { const d = el('pt-duyuru', `<b style="background:#1f2340">${a}${b ? `<small>${b}</small>` : ''}</b>`); kok.append(d); setTimeout(() => d.remove(), ms); }
  return { dar: () => DAR.matches, sorulur, ayri, sirada, kilit, kisaAd, birak, eksikHak, kelimeKaynagi, kelimeSor, kelimeCevap, TAKIM, takimKart, takimRapor, sonuc, yeniEkran, duyuru, $, esc, el, karistir, ad, zaman, bekle, sigdir, yerTorbasi, temaKelimeleri, secenekler, orta, ucanYazi, parcacik, yildiz, resim, resimT, tur, salla, perde, soruCiz, soruSigdir, satir, takimKur, ogrenci, kurulum, ustDugme, kimKart, YOK_PAS, siradaki, uyeler, konuAdi, oyundaki };
})();

// ---------- oyun menüsü: bütün oyunlar tek ekranda, resimli kartlar (resim: kart/<oyun>.jpg; yoksa renk + simge) ----------
(function () {
  if (!window.THEME_GAMES) return;
  const { $, esc } = OY, ekran = $('#screen-game-selection');
  const TEK = ['👤', 'Tek'], SINIF = ['👥', 'Sınıfça'], TAKIM = ['🔴🔵', 'Takım'];
  const OYUNLAR = [
    ['Kelime oyunları', [
      ['tellme', 'Tell Me', 'Sınıf anlatır, arkadaşı bulur', [SINIF], '🗣️', '#4f46e5', '#db2777', 'tellme_kart.jpg'],
      ['quiz', 'Kelime Kartı', 'Kelimeyi gör, anlamını söyle', [TEK, SINIF], '🎴', '#15803d', '#4ade80'],
      ['box', 'Kutu Patlatma', 'Eşleştir, renkleri patlat', [TEK, TAKIM], '💥', '#7e22ce', '#f472b6'],
      ['boss', 'Patron Savaşı', 'Bütün sınıf canavara karşı', [SINIF], '🐉', '#991b1b', '#fb923c'],
      ['tug', 'Halat Çekme', 'Bilen takım halatı çeker', [TAKIM], '🪢', '#b45309', '#facc15'],
      ['hazine', 'Hazine Sandığı', 'Bil, sandığını seç', [SINIF, TAKIM], '💰', '#0369a1', '#fbbf24'],
      ['fetih', 'Fetih', 'Bölge bölge haritayı al', [TAKIM], '🏰', '#3b0764', '#60a5fa'],
      ['balon', 'Patlayan Balon', 'Patlamadan soruyu bil', [SINIF, TAKIM], '🎈', '#be185d', '#fda4af'],
      ['sifre', 'Şifreli Kelime', 'Harfleri bul, kasayı aç', [SINIF, TAKIM], '🔐', '#0e7490', '#5eead4'],
      ['kule', 'Kule Dik', 'Bil, katı tam ortaya bırak', [SINIF, TAKIM], '🏗️', '#c2410c', '#fcd34d'],
      ['grup', 'Dört Grup', 'Aynı gruptan dört kelimeyi bul', [SINIF, TAKIM], '🧠', '#6d28d9', '#c4b5fd']]],
    ['Cümle oyunları', [
      ['train', 'Cümle Treni', 'Kelimeleri sıraya diz', [TEK, SINIF], '🚂', '#0e7490', '#67e8f9'],
      ['piece', 'Eksik Parça', 'Doğru parçayı koy, resmi aç', [TEK, SINIF, TAKIM], '🧩', '#0f766e', '#5eead4'],
      ['detective', 'Hata Avcısı', 'Cümledeki hatayı yakala', [TEK, SINIF, TAKIM], '🕵️', '#334155', '#fbbf24'],
      ['penalty', 'Penaltı', 'Soruyu bil, golü at', [TEK, TAKIM], '⚽', '#14532d', '#86efac', 'penalti_kart.jpg?v=20261112h'],
      ['merdiven', 'Büyük Merdiven', 'Kelimeden cümleye tırman', [SINIF, TAKIM], '🪜', '#4338ca', '#a5b4fc'],
      ['kacis', 'Kaçış Odası', 'Bulmacaları çöz, kapıyı aç', [SINIF, TAKIM], '🗝️', '#134e4a', '#fbbf24']]]];
  ekran.innerHTML = `<div class="kb-ust"><button data-a="sinif">⬅️ Sınıflar</button><h1 id="game-select-class-title"></h1><button data-a="basari">🏆 Başarı</button><button data-a="yok">🚫 Yoklama</button></div>
    ${[].map(([baslik, L]) => `<section class="mn-grup" style="--n:6;flex:${Math.ceil(L.length / 6)}"><h2>${baslik}</h2><div class="mn-kartlar">${L.map(([id, isim, acik, tur, simge, r1, r2, resim]) =>
      `<button class="mn-kart" data-o="${id}" style="--r1:${r1};--r2:${r2}"><span class="mn-resim"><i>${simge}</i><img src="${resim || `kart/${id}.jpg`}" alt="" onerror="this.remove()"><em>${tur.map(t => `<span>${t[0]} ${t[1]}</span>`).join('')}</em></span>
        <span class="mn-ad"><b>${esc(isim)}</b><small>${esc(acik)}</small></span></button>`).join('')}</div></section>`).join('')}`;
  ekran.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const { a, o } = b.dataset;
    if (o === 'tellme') TellMe.open(); else if (o) chooseGameMode(o);
    else if (a === 'sinif') showScreen('screen-class-selection'); else if (a === 'basari') openLeaderboardDirect(currentClass); else if (a === 'yok') $('#eg-yok-fab')?.click();
  });
  // öğrenci görünen kartlar şubeye göre: kart/kiz/<oyun>.jpg, kart/erkek/<oyun>.jpg
  const INSANLI = ['tellme', 'boss', 'tug', 'detective'], ilkSrc = {};
  async function kartlar() { for (const o of INSANLI) { const i = $(`.mn-kart[data-o="${o}"] img`, ekran); if (!i) continue; ilkSrc[o] ||= i.getAttribute('src'); const t = OY.tur(), y = `kart/${t}/${o}.jpg`, src = t && await OY.resim(y) ? y : ilkSrc[o]; if (t === OY.tur() && i.getAttribute('src') !== src) i.src = src; } }
  // sonuç tek ekrana sığar: solda sonuç kartı, sağda zorlanılan kelimeler ve söz; sığmayan sütun küçülür
  const sonucEkrani = $('#screen-result'), yan = OY.el('oy-yan'), ozet = $('#result-summary'); ozet.after(yan); yan.append($('#result-hard-words'), $('#alf-quote-container'));
  function sonucSigdir() {
    const L = [ozet, yan]; L.forEach(d => { d.style.zoom = ''; }); if (!sonucEkrani.matches('.yeni.active')) return;
    if (innerWidth < 1024) { for (let z = .95; z > .45 && sonucEkrani.offsetHeight > innerHeight; z -= .05) L.forEach(d => { d.style.zoom = z.toFixed(2); }); return; }
    L.forEach((d, i) => { const oteki = L[1 - i]; oteki.style.display = 'none'; for (let z = .95; z > .4 && sonucEkrani.offsetHeight > innerHeight; z -= .05) d.style.zoom = z.toFixed(2); oteki.style.display = ''; });
    for (let n = 0; n < 9 && sonucEkrani.offsetHeight > innerHeight; n++) yan.style.zoom = ((+yan.style.zoom || 1) - .05).toFixed(2);   // kart geniş olunca sağ sütun daralıp uzayabilir
  }
  addEventListener('resize', sonucSigdir);
  const _show = window.showScreen;
  window.showScreen = function (id) { _show.apply(this, arguments); if (id === 'screen-game-selection') kartlar();
    if (id === 'screen-result') { sonucEkrani.classList.toggle('yeni', !!$('#result-summary .kb-rapor')); sonucEkrani.classList.toggle('dugmeli', !!$('#result-summary .kb-rapor button')); sonucSigdir(); scrollTo(0, 0); OY.kilit(sonucEkrani, 700); }   // yenilenen oyunlar kendi başlığını yazar
    document.body.classList.toggle('oy-tam', ['screen-game-selection', 'screen-boss-fight', 'screen-tug-game', 'screen-train-game', 'screen-train-grammar-selection'].includes(id) || !!document.getElementById(id)?.classList.contains('oy-tam-ekran')); if (document.body.classList.contains('oy-tam')) scrollTo(0, 0); };
})();

// ---------- "🎮 Oyunlar": her oyun ekranında aynı düğme, hep oyun menüsüne döner; tarayıcının Geri tuşu da aynı işi yapar ----------
(function () {
  const { $ } = OY, MENU = 'screen-game-selection', SINIF = 'screen-class-selection';
  const CIK = { 'screen-quiz': 'confirmExitQuiz', 'screen-box-game': 'confirmExitBoxGame', 'screen-boss-fight': 'confirmExitBossGame', 'screen-train-game': 'confirmExitTrainGame', 'screen-tug-game': 'confirmExitTugGame', 'screen-piece-game': 'confirmExitPieceGame', 'screen-detective-game': 'confirmExitDetectiveGame', 'screen-penalty-game': 'confirmExitPenaltyGame', 'screen-hazine': 'confirmExitHazine', 'screen-fetih': 'confirmExitFetih', 'screen-balon': 'confirmExitBalon', 'screen-merdiven': 'confirmExitMerdiven', 'screen-sifre': 'confirmExitSifre', 'screen-kule': 'confirmExitKule', 'screen-grup': 'confirmExitGrup', 'screen-kacis': 'confirmExitKacis' };
  const acikEkran = () => $('.screen.active')?.id, tm = () => !!window.TellMe?.acik?.();
  const menude = () => !tm() && [MENU, SINIF, undefined].includes(acikEkran());
  // oyun sürüyorsa bir kez sorar; false: öğretmen vazgeçti
  OY.menuye = function () {
    if (tm()) { TellMe.close(); return true; }
    const id = acikEkran(), cik = CIK[id]; if (id === MENU || id === SINIF) return true;
    if (cik) {
      if (!$('#' + id + ' .pt-perde') && !confirm('Oyun bitsin mi?')) return false;
      OY.birak();
      const c = window.confirm; window.confirm = () => true; try { window[cik](); } finally { window.confirm = c; }   // oyunun kendi temizliği (saat, durum); ikinci kez sormaz
    }
    showScreen(MENU); return true;
  };
  // Geri tuşu: menüden bir oyuna girilince geçmişe tek kayıt eklenir. Geri → oyun menüsü; menüdeyken Geri → eskisi gibi bir önceki sayfa
  let kayit = false;
  const ekle = () => {};
  const _show = window.showScreen; window.showScreen = function (id) {
    const once = acikEkran(), r = _show.apply(this, arguments);
    if (once !== id) { document.querySelectorAll('.pt-perde').forEach(p => { if (p.closest('.screen')?.id !== id) p.remove(); }); if (CIK[once] && once !== 'screen-penalty-game') try { speechSynthesis.cancel(); } catch {} }   // yarım kalan perde ve okunan cümle öteki ekrana taşmasın
    duzen(); ekle(); return r;
  };
  addEventListener('DOMContentLoaded', () => { if (!window.TellMe) return; const ac = TellMe.open; TellMe.open = function () { const r = ac.apply(this, arguments); ekle(); return r; }; });   // tellme_ui.js bu dosyadan sonra yüklenir
  addEventListener('popstate', (e) => {
    if (e.state?.oyun) { kayit = true; return; }
    if (!kayit) return; kayit = false;
    if (menude()) history.back(); else if (OY.menuye() === false) ekle();
  });
  // eski ekranlar: menüye götüren öteki düğmeler gizlenir, yalnız bir adım geri gidenler kalır (Oyunlar düğmesinin sağında)
  const MENUYE = `[onclick="showScreen('${MENU}')"]`;
  document.querySelectorAll(`.top-left-btn${MENUYE}, #screen-draw ${MENUYE}, #screen-result [onclick="goToHomeScreen()"], .btn-danger[onclick^="confirmExit"]`).forEach(b => { if (b.closest('#screen-piece-game')) b.style.visibility = 'hidden'; else b.style.display = 'none'; });   // Eksik Parça'da puanlar ortada kalsın
  document.querySelectorAll('.top-left-btn').forEach(b => { if (b.textContent.trim() === 'Geri Dön') b.textContent = '⬅️ Geri'; });
  function duzen() { const b = $('#screen-draw > .top-left-btn'); if (b) b.style.display = ['train', 'piece', 'detective', 'penalty'].includes(selectedGameMode) ? '' : 'none'; }   // kelime oyunlarında kuradan bir geri zaten menü
})();
