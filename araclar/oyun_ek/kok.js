/* erayhocam.com — Oyunlar, 2/2: son.js'ten SONRA çalışır. Sınıf oyununu tek oyunculu hâle getirir:
   - oyuncu = giriş yapan öğrencinin adı (yoksa "Misafir"); kura, sınıf listesi, takım/derbi bölümleri yok
   - sunucuya hiçbir şey gönderilmez; yalnız oyuncunun kendi rekorları (Kelime Kartı, Kutu Patlatma) bu cihazda kalır
   - oyunların kendi metin / davranış farkları: araclar/oyun_metin.py; Penaltı ve 3. sınıf Penaltı'nın ekleri burada */
(function () {
  'use strict';
  var q = new URLSearchParams(location.search);
  var OYUN = String(q.get('g') || '').replace(/[^a-z]/g, '');
  var AD = String(q.get('ad') || 'Misafir').replace(/[<>]/g, '').slice(0, 30) || 'Misafir';
  var KOD = window.EG && EG.kod;
  var SINIF = 'İngilizce';
  var S = { id: 'solo', class: SINIF, name: AD, surname: '', no: 1, gender: '', score: { plus: 0, minus: 0 }, drawCount: 0 };

  var OYUNLAR = ['quiz', 'box', 'boss', 'hazine', 'balon', 'sifre', 'kule', 'grup', 'train', 'piece', 'detective', 'penalty', 'merdiven', 'kacis'];

  function kur() {
    students = [S]; currentClass = SINIF; currentStudent = S;
    currentBook = String(EG.grade); selectedThemeIds = ['tema'];
  }
  // rekorlar: { <oyuncu adı>: { desteRekor, boxHighScore } } (vocab_game_ öneki on.js'te eh-oyun: altına alınır)
  var REKOR = 'vocab_game_rekor', rekorlar = {};
  try { rekorlar = JSON.parse(localStorage.getItem(REKOR)) || {}; } catch (e) {}
  if (rekorlar[AD]) { S.desteRekor = rekorlar[AD].desteRekor; S.boxHighScore = rekorlar[AD].boxHighScore; }
  window.saveData = function () {
    if (!S.desteRekor && !S.boxHighScore) return;
    rekorlar[AD] = { desteRekor: S.desteRekor, boxHighScore: S.boxHighScore };
    try { localStorage.setItem(REKOR, JSON.stringify(rekorlar)); } catch (e) {}
  };

  // 🔊 İngilizce kayıttan çalar (araclar/oyun_ses.py → window.OYUN_SES). Kayıt yoksa tarayıcının İNGİLİZCE sesi;
  // o da yoksa susar: cihazın Türkçe sesi İngilizce kelimeyi Türkçe gibi okuyordu (27.12.2026)
  var calan = null, sesSira = 0, SS = window.speechSynthesis;
  function ingSes() {
    var v = SS ? SS.getVoices() : [];
    return v.filter(function (x) { return /^en[-_]US/i.test(x.lang); })[0] || v.filter(function (x) { return /^en/i.test(x.lang); })[0] || null;
  }
  function sesAnahtar(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function kayitlar(metin) {   // bütünü ya da " / " ve ", " ile ayrılan parçaları; biri eksikse null
    var L = window.OYUN_SES || {}, m = String(metin).replace(/\(.*?\)/g, ''), b = L[sesAnahtar(m)]; if (b) return [b];
    var P = m.split(/\s*\/\s*|,\s*/).filter(Boolean).map(function (x) { return L[sesAnahtar(x)]; });
    return P.length && P.every(Boolean) ? P : null;
  }
  function sesSus() { sesSira++; if (calan) { calan.pause(); calan = null; } try { if (SS) SS.cancel(); } catch (e) {} }
  window.speakEnglish = function (metin) {
    if (!metin) return; sesSus();
    var no = sesSira, K = kayitlar(metin), yedek = function () {
      var v = ingSes(); if (!v || no !== sesSira) return;
      var u = new SpeechSynthesisUtterance(String(metin).replace(/\s*\/\s*/g, ', ')); u.voice = v; u.lang = v.lang; u.rate = .9; SS.speak(u);
    };
    if (!K) return yedek();
    (function cal(i) {
      if (no !== sesSira || i >= K.length) return;
      var a = calan = new Audio(K[i].charAt(0) === '/' ? '/sozluk-ses' + K[i] + '.mp3' : '/calisma/oyun-ses/' + K[i] + '.mp3');
      a.onended = function () { setTimeout(function () { cal(i + 1); }, 150); };
      a.onerror = function () { if (!i) yedek(); };
      var p = a.play(); if (p && p.catch) p.catch(function () {});
    })(0);
  };
  if (SS) {   // oyunların kendi okuttukları da ("Goal!") yalnız İngilizce sesle; oyun ekranı değişince kayıt da susar
    ingSes();
    var _speak = SS.speak, _cancel = SS.cancel;
    SS.speak = function (u) { if (!u.voice) { var v = ingSes(); if (!v) return; u.voice = v; } _speak.call(SS, u); };
    SS.cancel = function () { if (calan) { calan.pause(); calan = null; sesSira++; } _cancel.call(SS); };
  }

  // Kura yok: sıra hep aynı oyuncuda (oyunlar "sıradaki öğrenci" olarak hep onu alır)
  var bos = function () {};
  window.EGKura = { sirala: function () { return [S]; }, gelenler: function () { return [S]; }, kimseYok: function () { return false; }, kabulMu: function () { return true; }, bekliyorMu: function () { return false; },
    isaretle: bos, takim: bos, siradaki: bos, beklet: bos, basladi: bos, geriVer: bos };

  // Yalnız kelimeli, bölümlü veri (3. sınıf Penaltı, 26.12.2026): oyunun başında tema seçilir; cümle / dil bilgisi sorusu yoktur
  var BOLUM = window.THEME_GAMES && THEME_GAMES.bolumler;

  function oyunlaraDon() {
    if (BOLUM) {
      if (document.querySelector('.screen.active') && document.querySelector('.screen.active').id !== 'screen-penalty-topic-selection') { _show('screen-penalty-topic-selection'); return; }
      try { if (parent !== window) { parent.location.hash = '#/'; return; } } catch (e) {}
      location.href = '/calisma/'; return;
    }
    try { if (parent !== window) { parent.location.hash = '#/t/' + KOD + '/oyun'; return; } } catch (e) {}
    location.href = '/calisma/#/t/' + KOD + '/oyun';
  }
  window.goToHomeScreen = oyunlaraDon;

  // Sınıf seçimi, oyun menüsü, kura, öğrenci onayı ve başarı tabloları yok → bunlara gidilirse oyun listesine dön
  var DIS = { 'screen-class-selection': 1, 'screen-game-selection': 1, 'screen-draw': 1, 'screen-student-approval': 1, 'screen-leaderboard': 1, 'screen-class-list': 1 };
  var _show = window.showScreen;
  window.showScreen = function (id) {
    if (DIS[id]) return oyunlaraDon();
    return _show.apply(this, arguments);
  };

  // Penaltı: mod seçimi doğrudan tek oyuncu
  window.startPenaltyModeSelection = function () { kur(); penaltyMode = 'solo'; lastGameMode = 'penalty'; startPenaltyGame(); };

  // Ortak sonuç ekranı
  var ALINTI = [
    { en: 'Practice makes perfect.', tr: 'Pratik mükemmelleştirir.' },
    { en: 'Every day is a chance to learn something new.', tr: 'Her gün yeni bir şey öğrenmek için bir fırsattır.' },
    { en: 'Mistakes help us learn.', tr: 'Hatalar öğrenmemize yardım eder.' },
    { en: 'Little by little, one travels far.', tr: 'Azar azar, insan çok yol alır.' },
    { en: 'Keep going, you are doing great!', tr: 'Devam et, harika gidiyorsun!' },
    { en: 'Believe in yourself.', tr: 'Kendine inan.' },
    { en: 'Never stop learning.', tr: 'Öğrenmeyi asla bırakma.' },
    { en: 'Great things take time.', tr: 'Güzel şeyler zaman alır.' },
  ];
  window.renderRandomAlfQuote = function () {
    var a = ALINTI[Math.floor(Math.random() * ALINTI.length)];
    var m = ['laughing', 'jumping', 'dancing', 'thinking'][Math.floor(Math.random() * 4)];
    var el = function (id) { return document.getElementById(id); };
    if (el('alf-quote-en')) el('alf-quote-en').innerText = '"' + a.en + '"';
    if (el('alf-quote-tr')) el('alf-quote-tr').innerText = '"' + a.tr + '"';
    if (el('alf-quote-char')) el('alf-quote-char').innerText = '— Eray Hocam';
    if (el('alf-result-mascot')) el('alf-result-mascot').src = 'maskot/' + m + '.svg';
  };
  function sonucGoster(html) {
    var s = document.getElementById('result-summary'); if (s) s.innerHTML = html;
    var h = document.getElementById('result-hard-words'); if (h) h.style.display = 'none';
    window.renderRandomAlfQuote();
    _show('screen-result');
  }

  // Penaltı: videolar (Google Flow klipleri) yüklenene kadar "lütfen bekleyin" ekranı
  function penaltiBekle() {
    var st = document.querySelector('.penalty-stadium'); if (!st) return;
    var ov = document.getElementById('kok-yuk');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'kok-yuk';
      ov.innerHTML = '<div class="top">⚽</div><b>Stadyum hazırlanıyor…</b><span>Penaltı videoları yükleniyor, lütfen bekleyin.</span><i></i>';
      st.appendChild(ov);
    }
    ov.style.display = 'flex';
    var bas = Date.now();
    (function bak() {
      var vs = Array.prototype.slice.call(document.querySelectorAll('video'));
      var ilk = vs.filter(function (v) { return v.dataset.ad === 'gelis' || v.dataset.ad === 'bekle'; });
      var hazirSay = vs.filter(function (v) { return v.readyState >= 3; }).length;
      ov.querySelector('i').style.setProperty('--y', Math.min(100, 10 + hazirSay * 8) + '%');
      var hazir = ilk.length >= 2 && ilk.every(function (v) { return v.readyState >= 3; }) && vs.length >= 4;
      var videosuz = !st.classList.contains('pv') && Date.now() - bas > 5000;   // klip yoksa eski saha açılır
      if (hazir || videosuz || Date.now() - bas > 45000) { ov.style.display = 'none'; return; }
      setTimeout(bak, 300);
    })();
  }
  var _penBas = window.startPenaltyGame;
  if (_penBas) window.startPenaltyGame = function () { var r = _penBas.apply(this, arguments); penaltiBekle(); return r; };

  // Penaltı: uyarı kutusu yerine sonuç ekranı
  window.finishPenaltyGame = function () {
    try { playSound('victory'); } catch (e) {}
    sonucGoster(AD + ' 5 penaltı atışında <br><span class="score-plus">' + penaltyGoals + ' gol</span> attı!');
  };
  window.confirmExitPenaltyGame = function () { if (confirm('Oyundan çıkmak istiyor musun?')) oyunlaraDon(); };

  // 3. sınıf Penaltı: tema kartları (dokununca oyun başlar) + seçilen temanın kelimeleri
  function karistir(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  if (BOLUM) {
    var _etiket = window.egTopicLabel, _soru = window.loadPenaltyQuestion;
    window.egTopicLabel = function (id) { var b = BOLUM.filter(function (x) { return x.id === id; })[0]; return b ? 'Tema ' + b.no + ': ' + b.tr : id === 'karisik' ? 'Karışık' : _etiket(id); };
    window.generatePenaltyQuestions = function () {
      var L = THEME_GAMES.words.filter(function (w) { return penaltyCategory === 'karisik' || w[2] === penaltyCategory; });
      return karistir(L).slice(0, 15).map(function (w) {
        var yanlis = karistir(L.filter(function (x) { return x[1] !== w[1] && x[2] === w[2]; })).slice(0, 3).map(function (x) { return x[1]; });
        var o = karistir([w[1]].concat(yanlis));
        return { prompt: w[0], full: w[0], options: o, correctIndex: o.indexOf(w[1]), correctText: w[1], turkish: '' };
      });
    };
    window.loadPenaltyQuestion = function (i) {
      var r = _soru.apply(this, arguments), b = document.querySelector('.penalty-question-card > div');
      if (b) b.innerText = '🎯 Kelimenin anlamı hangisi? Doğru köşeye şut çek:';
      return r;
    };
    document.documentElement.classList.add('kok-bolumlu');
    window.kokBolum = function (id) {
      penaltyCategory = id; startPenaltyModeSelection('solo');
      window.scrollTo(0, 0);
      try { if (parent !== window && innerWidth <= 700) { frameElement.style.scrollMarginTop = '72px'; frameElement.scrollIntoView({ block: 'start' }); } } catch (e) {}   // telefonda oyun ekrana otursun
    };
    var _sonuc = window.handlePenaltyResult;   // cümle değil kelime: "write = yazmak"
    window.handlePenaltyResult = function (dogru) {
      var r = _sonuc.apply(this, arguments), q = penaltyCurrentQuestion, d = document.getElementById('penalty-feedback-desc'), t = document.getElementById('penalty-feedback-title');
      if (t) t.innerText = dogru ? '⚽ Gol!' : '🧤 Olmadı!';
      if (d) d.innerText = ' ' + q.prompt + ' = ' + q.correctText;
      var k = document.querySelector('#penalty-teacher-panel .speak-btn'); if (k) k.innerText = '🔊 Kelimeyi Dinle';
      return r;
    };
  }
  function bolumEkrani() {
    var s = document.getElementById('screen-penalty-topic-selection');
    s.innerHTML = '<div style="font-size:3.2em">⚽</div><h1 style="color:#2E7D32;margin:0 0 6px">3. Sınıf Penaltı</h1>' +
      '<p style="color:#555;font-size:1.15em;margin:0 auto 20px">Temanı seç, 5 şut çek!</p><div class="kok-bolum">' +
      BOLUM.concat([{ id: 'karisik', ikon: '🎲', tr: 'Karışık', ad: 'Üç tema birlikte' }]).map(function (b) {
        return '<button type="button" onclick="kokBolum(\'' + b.id + '\')"><span>' + b.ikon + '</span><b>' + (b.no ? 'Tema ' + b.no : 'Karışık') + '</b><i>' + (b.no ? b.tr : b.ad) + '</i>' + (b.no ? '<small lang="en">' + b.ad + '</small>' : '') + '</button>';
      }).join('') + '</div>';
  }

  // Sonuç ekranının düğmeleri
  function dugmeler() {
    var kap = document.querySelector('#screen-result > div:last-of-type');
    if (!kap) return;
    kap.innerHTML = '<button class="btn-primary" style="font-size:1.2em;padding:14px 28px;margin:0" onclick="location.reload()">🔄 Tekrar oyna</button>' +
      '<button class="btn-success" style="font-size:1.2em;padding:14px 28px;margin:0;background:#1c3563" onclick="goToHomeScreen()">🎮 Oyunlara dön</button>';
    if (BOLUM) {   // aynı temayla yeniden ya da tema seçimine
      kap.firstChild.setAttribute('onclick', 'kokBolum(penaltyCategory)');
      kap.lastChild.textContent = '⚽ Tema seç';
    }
  }

  function basla() {
    kur(); dugmeler();
    var g = document.getElementById('global-home-btn'); if (g) { g.title = 'Oyunlara dön'; g.innerHTML = '🎮 Oyunlar'; }
    // kura / ana ekran düğmeleri → oyun listesine döner; yazılarını da buna göre değiştir
    Array.prototype.forEach.call(document.querySelectorAll('button'), function (b) {
      if (b.children.length) return;
      var t = b.textContent;
      if (/Kura Ekranına Git/.test(t)) b.textContent = 'Oyunlara dön';
      else if (/Kura Ekranı|Ana Ekran/.test(t)) b.textContent = t.replace(/Kura Ekranı|Ana Ekrana? ?(Dön)?/, 'Oyunlar');
    });
    // tek oyuncu kartları: kura / tahta / başarı tablosu anlatımı yerine kısa açıklama
    Array.prototype.filter.call(document.querySelectorAll('.game-card[onclick*="ModeSelection"]'), function (c) {
      return /ModeSelection\(.solo.\)/.test(c.getAttribute('onclick') || '');
    }).forEach(function (c) {
      // takım kartı gizlendiği için tek kart kalıyor: ortala
      var ust = c.parentElement;
      if (ust) { ust.style.display = 'flex'; ust.style.justifyContent = 'center'; ust.style.flexWrap = 'wrap'; }
      c.style.maxWidth = '520px'; c.style.width = '100%'; c.style.margin = '0 auto'; c.style.textAlign = 'center';
      c.innerHTML = '<div style="font-size:2.2em">🎯</div><h3 style="margin:6px 0">Tek Oyuncu</h3>' +
        '<p style="margin:0 0 12px;color:#555">' + 'Doğru cevabın yazdığı köşeye şut çek! 5 atış.' + '</p>' +
        '<button class="btn-success" style="width:100%;margin:0">▶ Başla</button>';
    });
    document.title = 'Oyunlar · Eray Hocam';
    if (!window.THEME_GAMES) { document.body.innerHTML = '<p style="padding:40px;text-align:center">Bu temanın oyunları bulunamadı.</p>'; return; }
    if (BOLUM) { selectedGameMode = 'penalty'; chooseGameMode('penalty'); bolumEkrani(); return; }
    if (OYUNLAR.indexOf(OYUN) < 0) return oyunlaraDon();
    if (OYUN !== 'penalty') document.documentElement.classList.add('dik-ister');
    if (OYUN === 'box') { selectedGameMode = 'box'; startBoxGame(); } else chooseGameMode(OYUN);
  }
  var _yuk = window.onload;
  window.onload = function () { if (_yuk) _yuk.apply(this, arguments); basla(); };
})();
