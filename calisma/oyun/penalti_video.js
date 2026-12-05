/* Eray Hocam · Games — Penaltı: gerçek video sahnesi. son.js'ten SONRA yüklenir.
   Klipler: _oyunlar/penalti/  (ana.jpg = bütün kliplerin başladığı kare)
     gelis.mp4            futbolcu topu diker, geri çekilir (soru başında bir kez)
     bekle.mp4            bekleyiş (döngü) — soru ekrandayken
     gol1.mp4 … gol5      şut + GOL      (cevap doğruysa rastgele biri; dosya eklenince say() sayısını artır)
     kurtaris1.mp4 … 4    şut + KURTARIŞ (cevap yanlışsa rastgele biri; olmayan dosya istenirse 404 olur)
   En az bir gol ve bir kurtarış klibi varsa video sahnesi açılır; yoksa eski fotoğraflı saha aynen çalışır.
   Akış: seçenek seçilir → yalnızca "kilitlenir" (doğru/yanlış gösterilmez) → şut klibi oynar →
         sonuç klipte görülür; AN saniyesinde skor, GOAL/KURTARDI yazısı ve doğru cevap gelir.
   Ayrıca: konu düğmelerine "🔤 Kelimeler" eklenir (temanın kelimeleri: İngilizce kelime → 4 Türkçe anlam). */
(function () {
  const G = window.THEME_GAMES; if (!G) return;
  const KLASOR = 'penalti/', SURUM = '20261112g';
  // AN: klipte sonucun belli olduğu saniye (top ağlarda / kalecinin elinde). Yazılmayan klipte sürenin %60'ı.
  const AN = { gol1: 2.6, gol2: 3.0, gol3: 3.2, gol4: 3.0, gol5: 2.7, kurtaris1: 2.9, kurtaris2: 3.5, kurtaris3: 3.4, kurtaris4: 3.0 };
  const KLIP_SESI = true;   // kliplerin kendi tribün sesi var: oyunun eski gol / "aww" sesleri çalınmaz
  const $ = (s) => document.querySelector(s);
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- klipleri yokla ----------
  const K = { gelis: [], bekle: [], gol: [], kurtaris: [] };
  const say = (ad, n) => Array.from({ length: n }, (_, i) => ad + (i + 1));
  const ADAY = { gelis: ['gelis'], bekle: ['bekle'], gol: say('gol', 5), kurtaris: say('kurtaris', 4) };
  // sırayla yoklanır: gol1 varsa gol2'ye bakılır; ilk eksikte durur (numaralar boşluksuz olmalı)
  function yokla(tur, n) {
    const ad = ADAY[tur][n]; if (!ad) return;
    const v = document.createElement('video');
    v.preload = 'auto'; v.playsInline = true; v.dataset.ad = ad; v.dataset.tur = tur;
    v.addEventListener('loadedmetadata', () => { K[tur].push(v); if (sahne) sahne.appendChild(v); yokla(tur, n + 1); }, { once: true });
    v.src = `${KLASOR}${ad}.mp4?v=${SURUM}`;
  }
  // Klipler (~27 MB) yalnız Penaltı seçilince yoklanır; öteki oyunlar video indirmez (05.12.2026).
  let yoklandi = false;
  const yoklaBasla = () => { if (yoklandi) return; yoklandi = true; for (const tur of Object.keys(ADAY)) yokla(tur, 0); };
  const hazir = () => K.gol.length > 0 && K.kurtaris.length > 0;

  // ---------- sahne ----------
  let acik = false, sahne, stad, kap, sessiz = false, kisik = false;
  const son = {};
  function kur() {
    if (acik || !hazir()) return acik;
    stad = $('#penalty-stadium'); kap = stad.closest('.penalty-container');
    stad.classList.add('pv'); kap.classList.add('pv');
    sahne = document.createElement('div'); sahne.className = 'pv-sahne';
    for (const tur of Object.keys(K)) for (const v of K[tur]) sahne.appendChild(v);
    stad.prepend(sahne);
    // soru şeridi videonun ALTINDA (videoyu kapatmaz): cümle (sonuçta yerine doğru cevap + Sonraki Şut çubuğu) + 4 seçenek
    const soru = document.createElement('div'); soru.className = 'pv-soru';
    const cumle = document.createElement('div'); cumle.className = 'pv-cumle';
    cumle.append($('#penalty-sentence-prompt'), $('#penalty-turkish-clue'));
    soru.append(cumle, $('#penalty-teacher-panel'), stad.querySelector('.penalty-goal'));
    stad.after(soru);
    const ses = document.createElement('button'); ses.id = 'pv-ses'; ses.className = 'pv-dugme'; ses.title = 'Ses'; ses.textContent = '🔊';
    ses.onclick = () => { kisik = !kisik; ses.textContent = kisik ? '🔇' : '🔊'; sahne.querySelectorAll('video').forEach(v => { v.muted = kisik; }); };
    stad.appendChild(ses);
    return (acik = true);
  }
  const ekranda = () => $('#screen-penalty-game')?.classList.contains('active');
  const sustur = () => sahne?.querySelectorAll('video').forEach(v => { v.onended = null; v.pause(); });

  function oynat(v, dongu, bitince) {
    v.loop = !!dongu; v.muted = kisik; v.onended = bitince || null;
    try { v.currentTime = 0; } catch { }
    const goster = () => sahne.querySelectorAll('video').forEach(x => { x.classList.toggle('on', x === v); if (x !== v) { x.onended = null; x.pause(); } });
    v.addEventListener('playing', goster, { once: true });
    const p = v.play();
    if (p) p.catch(() => { v.muted = true; v.play().catch(() => { }); });   // tarayıcı sesi engellerse sessiz oynat
  }
  const bekle = () => { if (!ekranda()) return; if (K.bekle[0]) oynat(K.bekle[0], true); else { sustur(); sahne.querySelectorAll('video').forEach(x => x.classList.remove('on')); } };
  function sec(tur) {   // rastgele klip; arka arkaya aynısı gelmez
    const hav = K[tur].length > 1 ? K[tur].filter(v => v !== son[tur]) : K[tur];
    return (son[tur] = hav[Math.floor(Math.random() * hav.length)]);
  }

  // ---------- oyun akışına bağlan ----------
  const _start = window.startPenaltyGame;
  window.startPenaltyGame = function () { yoklaBasla(); kur(); return _start.apply(this, arguments); };

  const _load = window.loadPenaltyQuestion;
  window.loadPenaltyQuestion = function (i) {
    _load(i);
    const bas = document.querySelector('.penalty-question-card > div');
    if (bas) bas.innerText = penaltyCategory === 'words' ? '🎯 Kelimenin anlamı hangisi? Doğru köşeye şut çek:' : '🎯 Boşlukları Doldurmak İçin Doğru Köşeye Şut Çek:';
    if (!acik || i >= penaltyQuestionPool.length) return;
    // uzun seçenek (ör. iki anlamlı Türkçe karşılık) şeridi büyütmesin: yazı uzunluğa göre küçülür
    for (let k = 0; k < 4; k++) { const o = document.getElementById('penalty-opt-text-' + k); if (o) { const n = o.innerText.length; o.dataset.boy = n > 34 ? 'xs' : n > 24 ? 's' : ''; } }
    stad.classList.remove('pv-sut'); kap.classList.remove('pv-sonuc');
    // üst şeridi yukarı al (ekranın üstündeki boşluk videoya kalsın) — ekran görünür olunca bir kez ölçülür
    if (!kap.dataset.yer && ekranda()) {
      const ust = kap.getBoundingClientRect().top + (window.scrollY || 0);
      kap.dataset.yer = '1'; if (ust > 20) kap.style.setProperty('--pv-yukari', -(ust - 12) + 'px');
    }
    if (K.gelis[0]) oynat(K.gelis[0], false, bekle); else bekle();
  };

  const _take = window.takePenaltyShot;
  window.takePenaltyShot = function (idx) {
    if (!acik) return _take(idx);
    if (penaltyIsLocked || !penaltyCurrentQuestion) return;
    penaltyIsLocked = true;
    for (let i = 0; i < 4; i++) { const t = document.getElementById('penalty-target-' + i); if (t) { t.classList.add('locked'); t.classList.toggle('pv-secili', i === idx); } }
    const dogru = idx === penaltyCurrentQuestion.correctIndex, soruNo = penaltyCurrentIndex;
    const klip = sec(dogru ? 'gol' : 'kurtaris');
    setTimeout(() => {   // seçim bir an görünür, sonra bant çekilir ve şut başlar
      if (!ekranda() || penaltyCurrentIndex !== soruNo) return;
      stad.classList.add('pv-sut');
      let bitti = false;
      const an = AN[klip.dataset.ad] ?? (klip.duration || 8) * 0.6;
      const izle = () => { if (klip.currentTime >= an) sonuc(); };
      const sonuc = () => {
        if (bitti) return; bitti = true; klip.removeEventListener('timeupdate', izle);
        if (!ekranda() || penaltyCurrentIndex !== soruNo) return;
        stad.classList.remove('pv-sut'); kap.classList.add('pv-sonuc');
        sessiz = KLIP_SESI && !kisik;
        try { handlePenaltyResult(dogru, idx); } finally { sessiz = false; }
      };
      klip.addEventListener('timeupdate', izle);
      oynat(klip, false, sonuc);   // klip bitince son karede kalır; "Sonraki Şut" ile devam
    }, 900);
  };

  // kliplerin kendi sesi varken oyunun eski gol / üzüntü sesleri üst üste binmesin
  const _snd = window.playSound;
  if (typeof _snd === 'function') window.playSound = function (ad) { if (sessiz && (ad === 'goalCheer' || ad === 'crowdGroan' || ad === 'ballKick')) return; return _snd.apply(this, arguments); };

  // stadyumdan çıkınca klipler dursun
  const _show = window.showScreen;
  window.showScreen = function (id) { if (acik && id !== 'screen-penalty-game') sustur(); return _show.apply(this, arguments); };

  // ---------- 🔤 Kelimeler konusu: İngilizce kelime → 4 Türkçe anlam ----------
  // öteki kelime oyunlarıyla aynı eleme: "→" içeren ya da 3 kelimeden uzun girişler alınmaz ("a / b" eş anlamlıları tek sayılır)
  const W = (G.words || []).filter(w => w && w[0] && w[1] && !/→/.test(w[0] + w[1]) && w[0].replace(/\s*\/\s*/g, '/').trim().split(/\s+/).length <= 3);
  const _gen = window.generatePenaltyQuestions;
  window.generatePenaltyQuestions = function () {
    if (penaltyCategory !== 'words' || W.length < 4) return _gen();
    return shuffle(W).slice(0, 15).map(([en, tr]) => {
      const opts = shuffle([tr, ...shuffle(W.filter(w => w[1] !== tr && w[0] !== en)).slice(0, 3).map(w => w[1])]);
      return { prompt: en, full: en, options: opts, correctIndex: opts.indexOf(tr), correctText: tr, turkish: '' };
    });
  };
  const _label = window.egTopicLabel;
  window.egTopicLabel = (id) => (id === 'words' ? 'Kelimeler' : _label(id));
  function kelimeDugmesi() {
    if (W.length < 4 || $('#penalty-cat-btn-words')) return;
    const kutu = document.querySelector('[id^="penalty-cat-btn-"]')?.parentElement; if (!kutu) return;
    kutu.insertAdjacentHTML('beforeend', `<button id="penalty-cat-btn-words" class="btn-primary small-btn" style="margin:4px;background:#78909C;" onclick="selectPenaltyCategory('words')">🔤 Kelimeler (${W.length})</button>`);
  }
  const _choose = window.chooseGameMode;
  window.chooseGameMode = function (m) { if (m === 'penalty') yoklaBasla(); const r = _choose.apply(this, arguments); if (m === 'penalty') kelimeDugmesi(); return r; };

  window.PenaltiVideo = { K, hazir, acikMi: () => acik };   // deneme / denetim için
})();
