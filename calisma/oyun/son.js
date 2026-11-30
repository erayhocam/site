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
    _selectClass(k);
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
  const _drawStudent = window.drawStudent;
  window.drawStudent = function () {
    const Y = yoklar(currentClass);
    if (!Y.size) return _drawStudent();
    const hepsi = students;
    students = students.filter(s => !(s.class === currentClass && Y.has(String(s.no))));
    if (!students.some(s => s.class === currentClass)) { students = hepsi; alert('Bugün herkes "gelmedi" olarak işaretli.'); return; }
    try { _drawStudent(); } finally { students = hepsi; }
  };
  function yokListesi() {
    let ov = $('#eg-yok');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'eg-yok';
      ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;';
      ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
      document.body.appendChild(ov);
    }
    const Y = yoklar(currentClass), cs = students.filter(s => s.class === currentClass);
    ov.innerHTML = `<div style="background:#fff;border-radius:20px;padding:22px;width:min(760px,94vw);max-height:88vh;overflow:auto;text-align:left;">
      <h2 style="margin:0 0 4px;">🚫 Bugün gelmeyenler · ${esc(etiket(currentClass))}</h2>
      <p style="margin:0 0 14px;color:#666;">Gelmeyen öğrencilere dokunun: bugünkü kuralara girmezler (yarın kendiliğinden kalkar).</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;">
        ${cs.map(s => { const y = Y.has(String(s.no)); return `<button data-no="${esc(s.no)}" style="margin:0;padding:10px;border-radius:12px;font-size:1em;text-align:left;cursor:pointer;border:2px solid ${y ? '#e57373' : '#ddd'};background:${y ? '#ffebee' : '#fff'};color:${y ? '#b71c1c' : '#333'};${y ? 'text-decoration:line-through;' : ''}"><b>${esc(s.no)}</b> ${esc(s.name)}${y ? ' 🚫' : ''}</button>`; }).join('')}
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px;">
        ${Y.size ? '<button class="btn-warning small-btn" style="margin:0;" data-hepsi="1">Herkes geldi</button>' : ''}
        <button class="btn-success small-btn" style="margin:0;" data-kapat="1">Tamam</button>
      </div></div>`;
    ov.querySelectorAll('button[data-no]').forEach(b => b.onclick = () => { const no = b.dataset.no; Y.has(no) ? Y.delete(no) : Y.add(no); yokYaz(currentClass, Y); yokListesi(); });
    ov.querySelector('[data-hepsi]')?.addEventListener('click', () => { yokYaz(currentClass, new Set()); yokListesi(); });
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
  window.prepareDrawScreen = function () { _prepare(); yokDugme(); };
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
      piece: '🧩 Eksik Parça', detective: '🕵️‍♂️ Hata Avcısı', penalty: '⚽ Penaltı Ligi' })[mode] || '🎴 Klasik Kelime Kartı';
  };
  window.goToHomeScreen = (function (orig) {
    return function () { orig(); if (oda()) showScreen('screen-game-selection'); };
  })(window.goToHomeScreen);

  // ---------- Cümle Treni ----------
  window.getGrammarRuleExplanation = (q) => topic(q.type)?.rule || '';
  window.egTopicLabel = (id) => topic(id)?.label || 'Karma (Bütün Konular)';
  const trenStil = () => document.querySelectorAll('.train-filter-btn').forEach(b => b.classList.toggle('active', b.dataset.t === trainGrammarFilter));
  window.selectTrainGrammar = function (f) {
    trainGrammarFilter = f; selectedGameMode = 'train'; updateGameModeBadges(); trenStil();
    if (!currentStudent && currentClass) {
      const cs = students.filter(s => s.class === currentClass);
      if (cs.length) currentStudent = cs[Math.floor(Math.random() * cs.length)];
    }
    startTrainGame(true);
  };
  window.setTrainGrammarFilter = function (f) { trainGrammarFilter = f; trenStil(); startTrainGame(true); };
  // noktalama vagon değil: trenin sonunda kendiliğinden durur (. ya da ?)
  const _slots = window.renderTrainSlots;
  window.renderTrainSlots = function () {
    _slots();
    const w = document.getElementById('train-slots-wrapper'), key = (trainCurrentQuestion?.words || []).join(' ');
    const p = ((simplePresentSentences.find(s => s.words.join(' ') === key)?.full || '').match(/[.?!]$/) || [''])[0];
    if (w && p) w.insertAdjacentHTML('beforeend', `<div class="train-coupler"></div><div style="display:flex;align-items:center;justify-content:center;min-width:46px;height:62px;border-radius:12px;background:#ECEFF1;border:3px solid #90A4AE;font-size:2.2em;font-weight:900;color:#37474F;" title="Noktalama kendiliğinden gelir">${p}</div>`);
  };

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
    p('box', '4x4 İngilizce–Türkçe eşleştirme, renk patlamaları ve 4 dakikalık geri sayım — temanın kelimeleriyle!');
    p('train', `Temanın ${n} cümlesini kelime kelime vagonlara diz: ${TOPICS.map(t => t.label).join(' · ')}`);
    p('piece', `Boşluğa doğru parçayı yerleştir! ${n} cümle · tek oyuncu ya da bölünmüş tahtada iki takım.`);
    p('detective', 'Cümledeki dilbilgisi hatasını büyüteçle yakala ve doğrusunu seç! Her 5 rozette rütbe atla.');
    p('penalty', 'Doğru seçeneğin olduğu köşeye şut çek, kaleciyi geç! Tek oyuncu ya da Kırmızı–Mavi derbi.');
    // Glass kartlar (saha.css): her oyunun kendi rengi kartın çerçeve renginden --gc olarak alınır
    document.querySelectorAll('#screen-game-selection .game-card').forEach(c => { const m = (c.getAttribute('style') || '').match(/border:\s*\d+px solid\s*(#[0-9a-f]{3,6})/i); if (m) c.style.setProperty('--gc', m[1]); });
    const sp = kart('train')?.querySelector('span'); if (sp) sp.remove();
    const sp2 = kart('penalty')?.querySelector('span'); if (sp2) sp2.remove();

    // Tren konu ekranı: konu kartları
    const tg = document.querySelector('#screen-train-grammar-selection');
    tg.querySelector('h1').innerText = 'Cümle Treni: Konunuzu Seçin';
    tg.querySelector('p').innerText = `${TITLE} · ${n} cümle. Kelime vagonlarını lokomotifin arkasına doğru sırayla dizin.`;
    const grid = tg.querySelector('.game-card').parentElement;
    const ornek = (id) => (G.sentences.find(s => id === 'all' || s.t === id)?.w || []).map(w => `[${esc(w)}]`).join(' ➔ ');
    grid.innerHTML = [...TOPICS, { id: 'all', label: 'Karma (Bütün Konular)', rule: '' }].map(t => `
      <div class="game-card" onclick="selectTrainGrammar('${t.id}')" style="text-align:left;padding:22px;cursor:pointer;border:3px solid ${t.id === 'all' ? '#FF9800' : '#00ACC1'};">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;"><span style="font-size:2em;">${t.id === 'all' ? '🚂' : '🧩'}</span>
          <div><h3 style="margin:0;color:#00838F;">${esc(t.label)}</h3><span style="color:#777;font-weight:bold;">${count(t.id)} cümle</span></div></div>
        <div style="background:#E0F7FA;border-radius:10px;padding:10px;font-size:.95em;">🚂 <b>Örnek:</b> ${ornek(t.id)}</div>
        <button class="${t.id === 'all' ? 'btn-warning' : 'btn-primary'}" style="margin:12px 0 0;width:100%;">Bu Konuyu Seç</button></div>`).join('');
    const bar = document.querySelector('.train-filter-bar');
    if (bar) {
      bar.querySelectorAll('.train-filter-btn').forEach(b => b.remove());
      for (const t of [...TOPICS, { id: 'all', label: '🚂 Karma' }]) {
        const b = document.createElement('button');
        b.className = 'train-filter-btn' + (t.id === 'all' ? ' active' : ''); b.dataset.t = t.id; b.innerText = t.label;
        b.onclick = () => setTrainGrammarFilter(t.id); bar.appendChild(b);
      }
    }

    // Eksik Parça / Hata Avcısı / Penaltı konu düğmeleri
    for (const [prefix, scr, title, fn] of [
      ['piece', '#screen-piece-topic-selection', 'Eksik Parça', 'selectPieceCategory'],
      ['detective', '#screen-detective-topic-selection', 'Hata Avcısı: Spot the Mistake', 'selectDetectiveCategory'],
      ['penalty', '#screen-penalty-topic-selection', 'Penaltı Ligi', 'selectPenaltyCategory']]) {
      const s = $(scr);
      s.querySelector('h1').innerText = title;
      s.querySelector('p').innerText = `${TITLE} · ${n} cümle. Konuyu ve oyun modunu seçin:`;
      const h3 = s.querySelector(`[id^="${prefix}-cat-btn-"]`)?.parentElement?.previousElementSibling;
      if (h3 && h3.tagName === 'H3') h3.innerText = '1. Konuyu Seçin';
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
