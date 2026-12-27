/* Eray Hocam · Games — Kura Oyunu'nun temaya uyarlanması, 2/2: oyunun ana betiğinden SONRA çalışır.
   · Kelimeler: temanın temel kelimeleri (THEME_GAMES.words) — kitap/tema seçimi yok
   · Dilbilgisi oyunları (Tren, Eksik Parça, Hata Avcısı, Penaltı): temanın cümle havuzu (THEME_GAMES.sentences), konu = cümle türü
   · Öğrenciler: açık öğretmen profilindeki bu sınıf düzeyinin şubeleri (fotoğrafsız); kayıtlara ad yazılmaz, yalnızca puan/kura sayıları */
(function () {
  const G = window.THEME_GAMES || null;
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = (s) => document.querySelector(s);
  const TOPICS = G ? G.topics : [];
  const topic = (id) => TOPICS.find(t => t.id === id);
  const count = (id) => (G ? G.sentences.filter(s => id === 'all' || s.t === id).length : 0);
  const TITLE = G ? `${EG.grade}. Sınıf · Theme ${EG.no}: ${G.title}` : '';
  const GUEST = 'misafir';

  // ---------- cümle havuzu: Kura Oyunu'nun Simple Present arşivi yerine temanın cümleleri ----------
  simplePresentSentences.length = 0;
  if (G) simplePresentSentences.push(...G.sentences.map(s => ({
    id: s.id, type: s.t, full: s.full, before: s.before, after: s.after, correct: s.correct, verb: s.h,
    options: [s.correct, ...s.o], meaning: s.tr, words: s.w, tense: s.t, tenseLabel: topic(s.t)?.label || '', x: s.x, why: s.why,
  })));

  // ---------- veriler ----------
  const KAYIT = 'vocab_game_students_v3';
  const kayitlar = () => { try { return JSON.parse(localStorage.getItem(KAYIT)) || []; } catch { return []; } };
  window.loadData = function () {
    vocabulary = G ? [{ book: String(EG.grade), id: 'tema', title: TITLE, words: G.words.map(([en, tr]) => ({ en, tr })) }] : [];
    const saved = {}; kayitlar().forEach(s => { saved[s.id] = s; });
    const cls = window.ErayProfile ? ErayProfile.classes() : {};
    students = [];
    for (const [k, c] of Object.entries(cls)) {
      if (c.grade !== EG.grade) continue;
      for (const [no, name] of c.students) {
        const id = `${k}-${no}`;
        students.push({ score: { plus: 0, minus: 0 }, drawCount: 0, ...(saved[id] || {}), id, class: k, name, surname: '', no });
      }
    }
    if (!students.length) {   // liste yoksa: numaralı "misafir" sınıf (öğrenci adı yok)
      for (let i = 1; i <= 30; i++) { const id = `${GUEST}-${i}`; students.push({ score: { plus: 0, minus: 0 }, drawCount: 0, ...(saved[id] || {}), id, class: GUEST, name: `Öğrenci ${i}`, surname: '', no: i }); }
    }
  };
  // kayda ad / sınıf yazılmaz (ad listesi şifreli profilde durur); öteki sınıf düzeylerinin kayıtları korunur
  window.saveData = function () {
    const all = {}; kayitlar().forEach(s => { all[s.id] = s; });
    for (const s of students) { const { name, surname, class: c, no, ...rest } = s; all[s.id] = rest; }
    localStorage.setItem(KAYIT, JSON.stringify(Object.values(all)));
  };
  const etiket = (k) => (k === GUEST ? 'Öğrenci listesi olmadan' : (window.ErayProfile?.classes()[k]?.label || k));

  // ---------- akış: sınıf → oyun → (konu) → kura ----------
  const _selectClass = window.selectClass;
  window.selectClass = function (k) {
    _selectClass(k); currentStudent = null; bekleyen = null;   // başka şubenin öğrencisi kalmasın
    const t = $('#game-select-class-title'); if (t) t.innerText = k === GUEST ? TITLE : `${etiket(k)} · ${TITLE}`;
  };
  const _choose = window.chooseGameMode;
  window.chooseGameMode = function (mode) {
    if (['train', 'piece', 'detective', 'penalty'].includes(mode)) return _choose(mode);
    selectedGameMode = mode; updateGameModeBadges();
    currentBook = String(EG.grade); selectedThemeIds = ['tema'];
    prepareDrawScreen();
  };
  const _drawBack = window.handleDrawBack;
  window.handleDrawBack = function () {
    if (['train', 'piece', 'detective', 'penalty'].includes(selectedGameMode)) return _drawBack();
    showScreen('screen-game-selection');
  };
  // ---------- bugün gelmeyenler: kitaptaki 🎲 kurayla aynı kayıt ('absent:<şube>' = { d: tarih, n: [numara] }); o gün kuraya girmezler ----------
  const bugun = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const yokAnahtar = (k) => 'eray:' + (window.ErayProfile ? ErayProfile.k('absent:' + k) : 'absent:' + k);
  const yoklar = (k) => { try { const a = JSON.parse(localStorage.getItem(yokAnahtar(k))); return new Set(a?.d === bugun() ? a.n.map(String) : []); } catch { return new Set(); } };
  const yokYaz = (k, set) => localStorage.setItem(yokAnahtar(k), JSON.stringify({ d: bugun(), n: [...set] }));

  // ---------- kura torbası (2026-12-26): bütün oyunlar aynı turdan çeker ----------
  // Eskiden "toplam kura sayısı en az olan" seçiliyordu: sayısı geride kalan 3 öğrenci aralarında dönüyor, sayısı önde olan hiç çıkmıyordu.
  // Şimdi: adı ekrana gelen öğrenci, o gün sınıfta olan HERKES çıkana kadar yeniden çıkmaz; tur günler ve temalar arasında sürer. drawCount yalnızca istatistiktir.
  // 'oyunTur:<şube>' = { c: bu turda çıkanlar (sırayla), n: aynı turda ikinci kez oynayanlar (sonraki turda çıkmış sayılır), s: önceki turun son çıkanları (yeni turun başında gelmez) }
  const turK = (k) => 'eray:' + (window.ErayProfile ? ErayProfile.k('oyunTur:' + k) : 'oyunTur:' + k);
  const turOku = () => { let t = null; try { t = JSON.parse(localStorage.getItem(turK(currentClass))); } catch {} const d = (x) => (Array.isArray(x) ? x.map(String) : []); return { c: d(t?.c), n: d(t?.n), s: d(t?.s) }; };
  const turYaz = (t) => { const v = JSON.stringify(t); if (window.ErayDepo) return ErayDepo.yaz(turK(currentClass), v); try { localStorage.setItem(turK(currentClass), v); } catch {} };
  const gelenler = () => { const Y = yoklar(currentClass); return students.filter(s => s.class === currentClass && !Y.has(String(s.no))); };
  let bekleyen = null;    // kurada çıktı ama oyunu henüz başlamadı (öğrenci id)
  let kabulde = false;    // acceptStudent çalışırken true: öğrenci zaten işaretlendi
  // sınıfta olanlar, çıkma sırasıyla: çıkmayanlar (rastgele) → önceki turun sonunda çıkanlar → bu turda çıkanlar (en eski çıkan önce)
  function sirala(haric = []) {
    const P = gelenler(), H = new Set(haric.filter(Boolean).map(s => s.id));
    let t = turOku();
    for (let i = 0; i < 2 && P.length && P.every(s => t.c.includes(String(s.no))); i++) {   // herkes çıktı: yeni tur
      t = { c: t.n, n: [], s: t.c.slice(-Math.max(1, Math.floor(P.length / 3))) }; turYaz(t);
    }
    const yer = (s) => { const i = t.c.indexOf(String(s.no)); return i >= 0 ? 2 + i : (t.s.includes(String(s.no)) ? 1 : 0); };
    return shuffle(P.filter(s => !H.has(s.id))).sort((a, b) => yer(a) - yer(b));
  }
  function isaretle(liste) {
    const t = turOku();
    for (const s of liste) { const n = String(s.no); if (!t.c.includes(n)) t.c.push(n); else if (!t.n.includes(n)) t.n.push(n); }
    turYaz(t); turYazisi();
  }
  // oyunun kendi seçme kodu yalnızca kuranın seçtiği öğrencileri görür
  function kisitla(liste, fn) {
    const hepsi = students, I = new Set(liste);
    students = hepsi.filter(s => s.class !== currentClass || I.has(s));
    try { return fn(); } finally { students = hepsi; }
  }
  const kimseYok = () => { if (gelenler().length || !students.some(s => s.class === currentClass)) return false; alert('Bugün herkes "gelmedi" olarak işaretli.'); return true; };
  const bekliyorMu = () => !!(bekleyen && currentStudent && currentStudent.id === bekleyen && currentStudent.class === currentClass);

  // Yenilenen oyunlar: öğrenci açılış perdesinde görünür ama ancak "Başla" ile oynamış sayılır. Perdeden vazgeçilirse sıradaki oyuna o gelir.
  let perdede = false, sayilan = null;   // sayilan: 'Katılım (Kura) Sayısı' en son artırılan öğrenci (id); oynamadan bırakırsa sayı geri alınır
  const geriAlinan = new Map();          // yoklamada 'gelmedi' denince sırası geri verilenler: 'geldi'ye çevrilirse eski hâline döner
  const bekleyenKisi = () => (bekleyen && gelenler().find(s => s.id === bekleyen)) || null;
  function beklet(haric) {   // haric: "Başka öğrenci" denince ekrandaki kişi
    const b = haric ? null : bekleyenKisi(); if (b) { currentStudent = b; perdede = true; return; }
    const [st] = sirala([haric]); if (!st) return;
    currentStudent = st; isaretle([st]); bekleyen = st.id; perdede = true;
  }
  function basladi() { if (bekliyorMu()) { currentStudent.drawCount++; sayilan = currentStudent.id; saveData(); bekleyen = null; } perdede = false; }
  function geriVer(st) {   // oynamadan bırakılan öğrencinin sırası yanmasın
    const t = turOku(), n = String(st.no); if (t.n.includes(n)) t.n = t.n.filter(x => x !== n); else t.c = t.c.filter(x => x !== n);
    turYaz(t); if (bekleyen === st.id) { bekleyen = null; perdede = false; }
    if (sayilan === st.id) { st.drawCount = Math.max(0, (st.drawCount || 0) - 1); sayilan = null; saveData(); } turYazisi();
  }
  // yoklama: çıktı ama sınıfta yokmuş (kurada bekleyen ya da süren oyunda sırası gelip henüz cevap vermemiş öğrenci): sırası yanmasın
  function gelmedi(st, bekledi) {
    const o = bekledi ? null : window.OY?.oyundaki?.(st); if (!bekledi && !o) return;
    geriAlinan.set(st.id, { bekledi, o, perdede, sayildi: sayilan === st.id }); geriVer(st); if (o) { o.oyunda?.delete(st.id); if (!o.kisi?.[st.id] && !(st.id in (o.vuran || {}))) o.katilan.delete(st.id); }
  }
  // yanlışlıkla 'gelmedi' denmiş: öğrenci hâlâ ekrandaysa sırası yeniden işlenir
  function geldi(st) {
    const g = geriAlinan.get(st.id); geriAlinan.delete(st.id); if (!g) return;
    if (g.bekledi) { if (!bekleyen && currentStudent?.id === st.id) { isaretle([st]); bekleyen = st.id; perdede = g.perdede; } }
    else if (!g.o.bitti && g.o.st?.id === st.id) { isaretle([st]); g.o.katilan.add(st.id); g.o.oyunda?.add(st.id); if (g.sayildi) { st.drawCount = (st.drawCount || 0) + 1; sayilan = st.id; saveData(); } }
  }

  const _drawStudent = window.drawStudent;
  window.drawStudent = function () {
    if (kimseYok()) return;
    const b = perdede ? bekleyenKisi() : null, [st] = b ? [b] : sirala(); perdede = false; if (!st) return _drawStudent();
    kisitla([st], _drawStudent); if (!b) isaretle([st]); bekleyen = st.id;
  };
  const _accept = window.acceptStudent;
  window.acceptStudent = function () {
    if (!bekliyorMu() && currentStudent) isaretle([currentStudent]);   // listeden seçilen gönüllü de bu turda oynamış sayılır
    bekleyen = null; kabulde = true; sayilan = currentStudent?.id ?? null;   // sayıyı oyunun kendi kabul kodu artırır
    try { return _accept.apply(this, arguments); } finally { kabulde = false; }
  };
  // kura ekranı açılmadan başlayan oyunlar (Tren): önceki oyunun öğrencisi kalmasın, sıradaki çıksın
  function siradaki() {
    if (bekliyorMu()) { currentStudent.drawCount++; saveData(); bekleyen = null; return; }
    const [st] = sirala(); if (!st) return;
    currentStudent = st; st.drawCount++; saveData(); isaretle([st]);
  }

  // takım oyunları: Halat, Eksik Parça, Hata Avcısı
  function takim(uret, degis, oku, ciz) {
    const _uret = window[uret], _degis = window[degis];   // takımların oynamış sayılması: OY.takimKur (ortak.js)
    window[uret] = function () {
      const once = new Set(oku().map(s => s.id)), L = sirala(), t = turOku();
      const yer = (s) => (t.c.includes(String(s.no)) ? 2 : 0) + (once.has(s.id) ? 1 : 0);   // yeniden çekilince önce henüz görünmeyenler
      kisitla(L.sort((a, b) => yer(a) - yer(b)).slice(0, 6), _uret); ciz();
    };
    window[degis] = function (renk, i) {
      const eski = oku(), cikan = eski[(renk === 'red' ? 0 : oku(true)) + i];
      if (!cikan) return;
      const [yeni] = sirala(eski);
      kisitla(yeni ? [...eski, yeni] : eski, () => _degis(renk, i));
      if (yeni) isaretle([cikan]);   // değiştirilen öğrenci de çıkmış sayılır: birkaç kişi arasında dönmesin
      ciz();
    };
  }
  takim('generateTugTeamsAuto', 'replaceSingleTugStudent', (n) => (n ? tugRedTeam.length : [...tugRedTeam, ...tugBlueTeam]), () => renderTugStudentPicker());
  takim('generatePieceTeamsAuto', 'replaceSinglePieceStudent', (n) => (n ? pieceRedTeam.length : [...pieceRedTeam, ...pieceBlueTeam]), () => renderPieceStudentPicker());
  takim('generateDetectiveTeamsAuto', 'replaceSingleDetectiveStudent', (n) => (n ? detectiveRedTeam.length : [...detectiveRedTeam, ...detectiveBlueTeam]), () => renderDetectiveStudentPicker());

  window.EGKura = { sirala, isaretle, gelenler, takim, siradaki, kimseYok, kabulMu: () => kabulde, beklet, basladi, geriVer, bekliyorMu };   // yenilenen oyunlar (kutu.js, patron.js) aynı turdan çeker

  // Penaltı
  const _penMod = window.startPenaltyModeSelection;
  window.startPenaltyModeSelection = function (mode) { if (kimseYok()) return; if (mode === 'solo') { if (bekliyorMu()) siradaki(); else currentStudent = null; } return _penMod.apply(this, arguments); };
  const _pen = window.startPenaltyGame;
  window.startPenaltyGame = function () {
    const derbi = penaltyMode === 'derby';
    if (!derbi && currentStudent && currentStudent.class === currentClass) return _pen.apply(this, arguments);
    const L = sirala().slice(0, derbi ? 2 : 1); if (!derbi) currentStudent = null;
    const r = kisitla(L, () => _pen.apply(this, arguments)); isaretle(L); return r;
  };
  const _penYeni = window.drawPenaltyNewStudent;
  window.drawPenaltyNewStudent = function () {
    const [st] = sirala(penaltyMode === 'derby' ? [penaltyRedShooter, penaltyBlueShooter] : [currentStudent]); if (!st) return;
    kisitla([st], _penYeni); isaretle([st]);
  };

  // kura ekranlarında turun durumu
  function turYazisi() {
    if (!currentClass) return;
    const P = gelenler(), t = turOku(), n = P.filter(s => t.c.includes(String(s.no))).length;
    for (const [id, yer] of [['eg-tur-1', '#screen-draw .btn-huge'], ['eg-tur-2', '#approval-game-badge']]) {
      let d = $('#' + id);
      if (!d) {
        const y = $(yer); if (!y) continue;
        d = document.createElement('div'); d.id = id; d.style.cssText = 'margin:14px 0;font-size:1.1em;font-weight:700;color:#455a64;'; y.after(d);
      }
      d.innerHTML = `🎲 Bu turda <b>${n} / ${P.length}</b> öğrenci çıktı${n >= P.length && P.length ? ' · sıradaki kurada yeni tur başlar' : ''}`
        + (id === 'eg-tur-1' && n ? ' <button class="small-btn btn-primary" style="margin:0 0 0 10px;padding:6px 12px;font-size:.85em;" title="Herkes yeniden çıkabilir">↺ Yeni tur</button>' : '');
      const b = d.querySelector('button'); if (b) b.onclick = () => { turYaz({ c: [], n: [], s: turOku().c.slice(-Math.floor(P.length / 3)) }); bekleyen = null; turYazisi(); };
    }
  }
  function yokListesi() {
    let ov = $('#eg-yok');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'eg-yok';
      ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;';
      ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
      document.body.appendChild(ov);
    }
    const Y = yoklar(currentClass), cs = students.filter(s => s.class === currentClass), cikti = new Set(turOku().c);
    ov.innerHTML = `<div style="background:#fff;border-radius:20px;padding:22px;width:min(760px,94vw);max-height:88vh;overflow:auto;text-align:left;">
      <h2 style="margin:0 0 4px;">🚫 Bugün gelmeyenler · ${esc(etiket(currentClass))}</h2>
      <p style="margin:0 0 14px;color:#666;">Gelmeyen öğrencilere dokunun: bugünkü kuralara girmezler (yarın kendiliğinden kalkar). ✓ = bu turda kurada çıktı.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;">
        ${cs.map(s => { const y = Y.has(String(s.no)); return `<button data-no="${esc(s.no)}" style="margin:0;padding:10px;border-radius:12px;font-size:1em;text-align:left;cursor:pointer;border:2px solid ${y ? '#e57373' : '#ddd'};background:${y ? '#ffebee' : '#fff'};color:${y ? '#b71c1c' : '#333'};${y ? 'text-decoration:line-through;' : ''}"><b>${esc(s.no)}</b> ${esc(s.name)}${y ? ' 🚫' : cikti.has(String(s.no)) ? ' <span style="color:#2e7d32;">✓</span>' : ''}</button>`; }).join('')}
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px;">
        ${Y.size ? '<button class="btn-warning small-btn" style="margin:0;" data-hepsi="1">Herkes geldi</button>' : ''}
        <button class="btn-success small-btn" style="margin:0;" data-kapat="1">Tamam</button>
      </div></div>`;
    ov.querySelectorAll('button[data-no]').forEach(b => b.onclick = () => { const no = b.dataset.no, bekleyenOnce = bekleyen; Y.has(no) ? Y.delete(no) : Y.add(no); yokYaz(currentClass, Y);
      const st = students.find(s => s.class === currentClass && String(s.no) === no); if (st) Y.has(no) ? gelmedi(st, bekleyenOnce === st.id) : geldi(st);
      turYazisi(); yokListesi(); });
    ov.querySelector('[data-hepsi]')?.addEventListener('click', () => { const L = cs.filter(s => Y.has(String(s.no))); yokYaz(currentClass, new Set()); L.forEach(geldi); turYazisi(); yokListesi(); });
    ov.querySelector('[data-kapat]').onclick = () => { ov.remove(); yokDugme(); };
  }
  function yokDugme() {
    let b = $('#eg-yok-btn');
    if (!b) {
      const yer = document.querySelector('#screen-draw [onclick="openClassList()"]')?.parentElement; if (!yer) return;
      b = document.createElement('button'); b.id = 'eg-yok-btn'; b.className = 'btn-danger small-btn'; b.style.margin = '0';
      b.onclick = yokListesi; yer.appendChild(b);
    }
    const n = yoklar(currentClass).size;
    b.innerText = n ? `🚫 Gelmeyenler (${n})` : '🚫 Bugün gelmeyenler';
  }
  const _prepare = window.prepareDrawScreen;
  window.prepareDrawScreen = function () { _prepare(); yokDugme(); turYazisi(); };
  const _show = window.showScreen;
  window.showScreen = function (id) { _show.apply(this, arguments); if (id === 'screen-draw' && currentClass) { yokDugme(); turYazisi(); } };
  // oyun sırasında da yoklama: şube seçildiyse sol altta her ekranda duran küçük düğme (sonradan gelen / giden olabilir)
  const fab = document.createElement('button'); fab.id = 'eg-yok-fab';
  fab.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:9000;margin:0;padding:8px 16px;border-radius:999px;border:1px solid rgba(255,255,255,.9);background:rgba(255,255,255,.62);backdrop-filter:blur(18px) saturate(1.4);color:#b42318;font-weight:800;font-size:15px;box-shadow:0 8px 22px rgba(30,30,70,.16);cursor:pointer;display:none;';   // Glass hap
  fab.onclick = () => yokListesi(); document.body.appendChild(fab);
  setInterval(() => {
    const ok = typeof currentClass !== 'undefined' && currentClass && students.some(s => s.class === currentClass) && !document.getElementById('eg-yok');
    fab.style.display = ok ? '' : 'none';
    if (ok) { const n = yoklar(currentClass).size; fab.textContent = n ? `🚫 Gelmeyenler (${n})` : '🚫 Yoklama'; }
  }, 700);

  window.getGameModeTitle = function (mode) {
    return ({ box: '💥 Renkli Kutu Patlatma', boss: '👾 Sınıfça Patron Savaşı', train: '🚂 Sentence Train', tug: '🪢 Halat Çekme',
      piece: '🧩 Eksik Parça', detective: '🕵️‍♂️ Hata Avcısı', penalty: '⚽ Penaltı Ligi', hazine: '💰 Hazine Sandığı', fetih: '🏰 Fetih', balon: '🎈 Patlayan Balon', merdiven: '🪜 Büyük Merdiven', sifre: '🔐 Şifreli Kelime', kule: '🏗️ Kule Dik', grup: '🧠 Dört Grup', kacis: '🗝️ Kaçış Odası' })[mode] || '🎴 Klasik Kelime Kartı';
  };
  window.goToHomeScreen = (function (orig) {
    return function () { orig(); if (oda()) showScreen('screen-game-selection'); };
  })(window.goToHomeScreen);

  // ---------- dilbilgisi konuları (Cümle Treni: tren.js) ----------
  window.getGrammarRuleExplanation = (q) => topic(q.type)?.rule || '';
  window.egTopicLabel = (id) => topic(id)?.label || 'Karma (Bütün Konular)';
  // ---------- Eksik Parça / Hata Avcısı / Penaltı: konu düğmeleri ----------
  function konuSec(prefix, renk, golge) {
    return function (cat) {
      if (prefix === 'piece') pieceCategoryFilter = cat;
      if (prefix === 'detective') detectiveCategoryFilter = cat;
      if (prefix === 'penalty') penaltyCategory = cat;
      document.querySelectorAll(`[id^="${prefix}-cat-btn-"]`).forEach(b => {
        const on = b.id === `${prefix}-cat-btn-${cat}`;
        b.style.background = on ? renk : '#78909C'; b.style.boxShadow = on ? `0 0 10px ${golge}` : 'none';
      });
    };
  }
  window.selectPieceCategory = konuSec('piece', '#00897B', 'rgba(0,137,123,0.5)');
  window.selectDetectiveCategory = konuSec('detective', '#F57F17', 'rgba(245,127,23,0.5)');
  window.selectPenaltyCategory = konuSec('penalty', '#2E7D32', 'rgba(46,125,50,0.5)');
  window.initPieceSentencePool = function () {
    let pool = simplePresentSentences.filter(s => pieceCategoryFilter === 'all' || s.type === pieceCategoryFilter);
    pieceActivePool = shuffle(pool.length ? pool : simplePresentSentences);
  };
  window.initDetectiveSentencePool = function () {
    let pool = simplePresentSentences.filter(s => detectiveCategoryFilter === 'all' || s.type === detectiveCategoryFilter);
    detectiveActivePool = shuffle(pool.length ? pool : simplePresentSentences);
    detectiveCurrentIndex = 0;
  };

  // Hata Avcısı: boşluktaki parça hatalı biçimle (x) gösterilir; büyüteçle bulunup doğrusu seçilir
  window.generateDetectiveCase = function (item) {
    const before = item.before ? item.before.split(/\s+/) : [];
    let after = item.after || '';
    const lead = (after.match(/^[.,?!]+/) || [''])[0];
    after = after.slice(lead.length).trim();
    const wrong = item.x + lead;
    return {
      sentenceId: item.id, originalFull: item.full,
      words: [...before, wrong, ...(after ? after.split(/\s+/) : [])],
      faultyIdx: before.length, corruptedWord: wrong, correctWord: item.correct,
      options: shuffle([...new Set([item.correct, item.x, ...item.options.slice(1)])].slice(0, 4)),
      explanation: item.why || `Doğrusu: "${item.correct}"`,
    };
  };

  // Penaltı: boşluklu cümle + 4 seçenek (Türkçe anlam ipucu olarak)
  window.generatePenaltyQuestions = function () {
    let src = simplePresentSentences.filter(s => penaltyCategory === 'all' || s.type === penaltyCategory);
    if (!src.length) src = [...simplePresentSentences];
    return shuffle(src).slice(0, 15).map(it => {
      const opts = shuffle(it.options.slice(0, 4));
      const prompt = `${it.before} ______${it.verb ? ` (${it.verb})` : ''} ${it.after}`.replace(/\s+([.,?!])/g, '$1').trim();
      return { prompt, full: it.full, options: opts, correctIndex: opts.indexOf(it.correct), correctText: it.correct, turkish: it.meaning };
    });
  };

  // ---------- ekranlar ----------
  const oda = () => { try { const k = JSON.parse(localStorage.getItem('eray:' + (window.ErayProfile ? ErayProfile.k('classroom') : 'classroom'))); return students.some(s => s.class === k) ? k : null; } catch { return null; } };

  function sinifEkrani() {
    const scr = $('#screen-class-selection');
    const siniflar = [...new Set(students.map(s => s.class))].sort((a, b) => a.localeCompare(b, 'tr'));
    const profil = window.ErayProfile?.activeId();
    // Glass görünüm (saha.css): üstte başlık, altında şubeler alt alta — her satır: şube + öğrenci sayısı, yanında 🏆 başarı listesi
    const kac = (k) => students.filter(s => s.class === k).length;
    scr.innerHTML = `
      <div class="ghero"><span class="gikon">🎮</span><h1>Games</h1><p>${esc(TITLE)}</p></div>
      <div class="gsiniflar">
        ${siniflar.map((k) => `<div class="gsinif">
          <button class="gsec" onclick="selectClass('${k}')"><span class="gad">${k === GUEST ? '👥 Öğrenci listesi olmadan oyna' : 'Class ' + esc(etiket(k))}</span>
            <small>${k === GUEST ? 'Kurada numaralar çıkar' : kac(k) + ' öğrenci'}</small><i>›</i></button>
          <button class="gkupa" onclick="openLeaderboardDirect('${k}')" title="Başarı Listesi">🏆</button></div>`).join('')}
      </div>
      ${siniflar[0] === GUEST ? `<p class="gnot">${profil
        ? `Profilinizde ${EG.grade}. sınıf şubesi yok. Ana menüdeki ⚙️ Settings'ten sınıflarınızı ekleyebilirsiniz.`
        : 'Kendi sınıf listenizle oynamak için ana menüde öğretmen profilinize giriş yapın (👤 → PIN).'} Kurada öğrenciler numarayla çıkar.</p>` : ''}`;
  }

  function hazirDegil() {
    $('#screen-class-selection').innerHTML = `
      <div class="ghero"><span class="gikon">🎮</span><h1>Games</h1>
      <p>The games for this theme are not ready yet.<br><small>Bu temanın oyunları henüz hazır değil.</small></p></div>`;
    const hb = $('#global-home-btn'); if (hb) hb.style.display = 'none';
  }

  // oyun kartlarının ve konu ekranlarının Simple Present'e özel yazıları
  function yazilar() {
    const kart = (mode) => document.querySelector(`#screen-game-selection .game-card[onclick="chooseGameMode('${mode}')"]`);
    const p = (mode, t) => { const el = kart(mode)?.querySelector('p'); if (el) el.innerText = t; };
    const n = count('all');
    p('quiz', `Temanın ${G.words.length} temel kelimesi: kartı göster, anlamını sor, doğru/yanlış puanla.`);
    p('box', 'Kelimeyi anlamıyla eşleştir, aynı renkten 3 kutuyu yan yana getir ve patlat! Tek oyuncu ya da iki takım.');
    p('train', `Temanın ${n} cümlesini kelime kelime vagonlara diz: ${TOPICS.map(t => t.label).join(' · ')}`);
    p('piece', `Boşluğa doğru parçayı yerleştir! ${n} cümle · tek oyuncu ya da bölünmüş tahtada iki takım.`);
    p('detective', 'Cümledeki dilbilgisi hatasını büyüteçle yakala ve doğrusunu seç! Her 5 rozette rütbe atla.');
    p('penalty', 'Doğru seçeneğin olduğu köşeye şut çek, kaleciyi geç! Tek oyuncu ya da Kırmızı–Mavi derbi.');
    // Glass kartlar (saha.css): her oyunun kendi rengi kartın çerçeve renginden --gc olarak alınır
    document.querySelectorAll('#screen-game-selection .game-card').forEach(c => { const m = (c.getAttribute('style') || '').match(/border:\s*\d+px solid\s*(#[0-9a-f]{3,6})/i); if (m) c.style.setProperty('--gc', m[1]); });
    const sp = kart('train')?.querySelector('span'); if (sp) sp.remove();
    const sp2 = kart('penalty')?.querySelector('span'); if (sp2) sp2.remove();

    // Eksik Parça / Hata Avcısı / Penaltı konu düğmeleri
    for (const [prefix, scr, title, fn] of [
      ['piece', '#screen-piece-topic-selection', 'Eksik Parça', 'selectPieceCategory'],
      ['detective', '#screen-detective-topic-selection', 'Hata Avcısı: Spot the Mistake', 'selectDetectiveCategory'],
      ['penalty', '#screen-penalty-topic-selection', 'Penaltı Ligi', 'selectPenaltyCategory']]) {
      const s = $(scr);
      s.querySelector('h1').innerText = title;
      s.querySelector('p').innerText = `${TITLE} · ${n} cümle. Konuyu seç, sonra başla:`;
      const h3 = s.querySelector(`[id^="${prefix}-cat-btn-"]`)?.parentElement?.previousElementSibling;
      if (h3 && h3.tagName === 'H3') h3.innerText = 'Konu';
      const box = s.querySelector(`[id^="${prefix}-cat-btn-"]`).parentElement;
      box.innerHTML = [{ id: 'all', label: '🌟 Karma' }, ...TOPICS].map(t =>
        `<button id="${prefix}-cat-btn-${t.id}" class="btn-primary small-btn" style="margin:4px;" onclick="${fn}('${t.id}')">${esc(t.label)} (${count(t.id)})</button>`).join('');
      window[fn]('all');
    }
  }

  // ---------- başlangıç ----------
  window.onload = function () {
    document.title = 'Games · ' + (G ? TITLE : 'Eray Hocam');
    if (!G) return hazirDegil();
    loadData(); saveData(); loadHardWords();
    yazilar();
    sinifEkrani();
    const k = oda();   // bu tahtanın sınıfı bu sınıf düzeyindeyse doğrudan oyun seçimi
    if (k) selectClass(k);
  };
})();
