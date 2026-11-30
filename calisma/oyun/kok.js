/* erayhocam.com — Oyunlar, 2/2: son.js'ten SONRA çalışır. Sınıf oyununu tek oyunculu hâle getirir:
   - oyuncu = giriş yapan öğrencinin adı (yoksa "Misafir"); kura, sınıf listesi, takım/derbi bölümleri yok
   - hiçbir şey kaydedilmez (saveData boş); sonuç ekranında "Tekrar oyna" / "Oyunlara dön"
   - Hata Avcısı 10 vakadan sonra, Penaltı 5 atıştan sonra sonuç ekranına gider */
(function () {
  'use strict';
  var q = new URLSearchParams(location.search);
  var OYUN = String(q.get('g') || '').replace(/[^a-z]/g, '');
  var AD = String(q.get('ad') || 'Misafir').replace(/[<>]/g, '').slice(0, 30) || 'Misafir';
  var KOD = window.EG && EG.kod;
  var SINIF = 'İngilizce';
  var S = { id: 'solo', class: SINIF, name: AD, surname: '', no: 1, gender: '', score: { plus: 0, minus: 0 }, drawCount: 0 };

  function kur() {
    students = [S]; currentClass = SINIF; currentStudent = S;
    currentBook = String(EG.grade); selectedThemeIds = ['tema'];
  }
  window.saveData = function () {};

  function oyunlaraDon() {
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

  // Mod seçimleri doğrudan tek oyuncu
  window.startPieceModeSelection = function () { kur(); pieceGameMode = 'solo'; startPieceSoloGame(); };
  window.startDetectiveModeSelection = function () { kur(); detectiveGameMode = 'solo'; startDetectiveSoloGame(); vaka = 0; detYanlis = 0; };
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

  // Hata Avcısı: 10 vakadan sonra bitir; yanlışları da say
  var VAKA_SAYISI = 10, vaka = 0, detYanlis = 0;
  var _secim = window.handleDetectiveOptionChoice;
  if (_secim) window.handleDetectiveOptionChoice = function (opt, btn) {
    var once = detectiveSoloBadges;
    var r = _secim.apply(this, arguments);
    if (detectiveSoloBadges === once) detYanlis++;
    return r;
  };
  var _sonraki = window.nextDetectiveCase;
  if (_sonraki) window.nextDetectiveCase = function () {
    vaka++;
    if (vaka >= VAKA_SAYISI) {
      try { playSound('victory'); } catch (e) {}
      return sonucGoster(AD + ' ' + VAKA_SAYISI + ' vakada <br><span class="score-plus">' + detectiveSoloBadges + ' rozet</span> kazandı' +
        (detYanlis ? ', <span class="score-minus">' + detYanlis + ' yanlış</span> seçim yaptı.' : detectiveSoloBadges >= VAKA_SAYISI ? ' — hiç hata yapmadı! 🕵️' : '.'));
    }
    return _sonraki.apply(this, arguments);
  };

  // Sonuç ekranının düğmeleri
  function dugmeler() {
    var kap = document.querySelector('#screen-result > div:last-of-type');
    if (!kap) return;
    kap.innerHTML = '<button class="btn-primary" style="font-size:1.2em;padding:14px 28px;margin:0" onclick="location.reload()">🔄 Tekrar oyna</button>' +
      '<button class="btn-success" style="font-size:1.2em;padding:14px 28px;margin:0;background:#1c3563" onclick="goToHomeScreen()">🎮 Oyunlara dön</button>';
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
    var ACIKLAMA = { piece: 'Cümledeki eksik parçayı bul ve yerine yerleştir. 10 soru.',
                     detective: 'Cümledeki dil bilgisi hatasını bul, doğrusunu seç. 10 vaka.',
                     penalty: 'Doğru cevabın yazdığı köşeye şut çek! 5 atış.' };
    Array.prototype.filter.call(document.querySelectorAll('.game-card[onclick*="ModeSelection"]'), function (c) {
      return /ModeSelection\(.solo.\)/.test(c.getAttribute('onclick') || '');
    }).forEach(function (c) {
      var m = /start(\w+)ModeSelection/.exec(c.getAttribute('onclick') || ''), k = m ? m[1].toLowerCase() : '';
      // takım kartı gizlendiği için tek kart kalıyor: ortala
      var ust = c.parentElement;
      if (ust) { ust.style.display = 'flex'; ust.style.justifyContent = 'center'; ust.style.flexWrap = 'wrap'; }
      c.style.maxWidth = '520px'; c.style.width = '100%'; c.style.margin = '0 auto'; c.style.textAlign = 'center';
      c.innerHTML = '<div style="font-size:2.2em">🎯</div><h3 style="margin:6px 0">Tek Oyuncu</h3>' +
        '<p style="margin:0 0 12px;color:#555">' + (ACIKLAMA[k] || 'Tek başına oyna.') + '</p>' +
        '<button class="btn-success" style="width:100%;margin:0">▶ Başla</button>';
    });
    document.title = 'Oyunlar · Eray Hocam';
    if (!window.THEME_GAMES) { document.body.innerHTML = '<p style="padding:40px;text-align:center">Bu temanın oyunları bulunamadı.</p>'; return; }
    if (OYUN === 'box') { selectedGameMode = 'box'; startBoxGame(); }
    else if (OYUN === 'boss') { selectedGameMode = 'boss'; startBossFight(); }
    else if (['train', 'piece', 'detective', 'penalty'].indexOf(OYUN) >= 0) { selectedGameMode = OYUN; chooseGameMode(OYUN); }
    else oyunlaraDon();
  }
  var _yuk = window.onload;
  window.onload = function () { if (_yuk) _yuk.apply(this, arguments); basla(); };
})();
