/* /ingilizce/, /kelimeler/ ve /videolar/ sayfaları: 🔊 sesli okuma, 🖨 yazdır, "Hızlı kontrol" soruları (sonuç kaydedilmez) ve video bölümleri. */
// Ortak giriş (/ortak/oturum.js: ad düğmesi, görünüm şeridi, sayfa ve süre kaydı, video izleme gönderimi) yalnız giriş yapmışta yüklenir.
// 04.12.2026'da (40493f2) yanlışlıkla kalkmıştı; 15.12.2026'da geri geldi. /ingilizce/ → kendi sınıfı yönlendirmesi GERİ GELMEDİ.
(function () {
  try {
    var o = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null');
    if (o && o.tur === 'ogrenci' && o.token && !window.EHOturum && !document.querySelector('script[src*="/ortak/oturum.js"]')) {
      var sc = document.createElement('script'); sc.src = '/ortak/oturum.js?v=6'; document.head.appendChild(sc);
    }
  } catch (e) {}
})();
(function () {
  'use strict';
  var ses = null;
  function sesSec() {
    if (!window.speechSynthesis) return null;
    var v = speechSynthesis.getVoices().filter(function (x) { return /^en[-_](GB|US)/i.test(x.lang); });
    return v.filter(function (x) { return /google|natural|online/i.test(x.name); })[0] || v[0] || null;
  }
  if (window.speechSynthesis) { ses = sesSec(); speechSynthesis.onvoiceschanged = function () { ses = sesSec(); }; }
  function soyle(metin) {
    if (!window.speechSynthesis) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(metin);
      u.lang = ses ? ses.lang : 'en-GB'; if (ses) u.voice = ses; u.rate = 0.9;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  // 🎬 video izleme sayfası: bölüm bağlantıları (?t=saniye) oynatıcıyı o saniyeden başlatır; sayfa ?t= ile açılırsa da oradan başlar
  var yt = document.getElementById('vd-yt');
  var ytParam = yt ? (yt.src.split('?')[1] || 'rel=0') : '';   // hl=tr, cc_load_policy=0, enablejsapi=1 (seo_sayfalar.YT_PARAM)
  function videoGit(t, oynat) {
    if (!yt) return;
    yt.src = yt.src.split('?')[0] + '?' + ytParam + '&start=' + t + (oynat ? '&autoplay=1' : '');
  }
  // Altyazı varsayılan kapalı: oynatıcı hazır olunca ve videonun ilk oynatılışında altyazı modülü kaldırılır
  // (izleyici CC düğmesiyle yine açabilir; ilk oynatmadan sonra dokunulmaz).
  var ytOynadi = false;
  // 📊 izleme ölçümü (yalnız giriş yapmış öğrenci/veli; gönderimi ortak/oturum.js EHOturum.videoKaydet yapar → video_izleme).
  // Oynatıcının infoDelivery iletilerindeki currentTime ile izlenen saniyeler işaretlenir: ileri sarma (3 sn'den büyük sıçrama)
  // izlenmiş sayılmaz, tekrar izlenen saniye bir kez sayılır. İşaretler bu cihazda saklanır ('eh-vi-<video>': [[baş, son], …]),
  // böylece sonraki izlemeler birleşir. Duraklatınca, bitince, sayfadan çıkınca ve oynarken dakikada bir gönderilir.
  var VI = { video: (yt && /\/embed\/([A-Za-z0-9_-]{11})/.exec(yt.src) || [])[1] || null, sure: 0, bit: null, oyn: 0, son: null,
             sonT: null, sonDuvar: 0, durum: -1, degisti: false };
  function viBit(sure) {
    VI.sure = Math.round(sure); VI.bit = new Uint8Array(VI.sure + 1);
    try {
      (JSON.parse(localStorage.getItem('eh-vi-' + VI.video) || '[]') || []).forEach(function (r) {
        for (var i = Math.max(0, r[0] | 0); i <= Math.min(VI.sure, r[1] | 0); i++) VI.bit[i] = 1;
      });
    } catch (x) {}
  }
  function viSay() { var n = 0; if (VI.bit) for (var i = 0; i < VI.bit.length; i++) n += VI.bit[i]; return n; }
  function viSakla() {
    if (!VI.bit) return;
    var R = [], b = -1;
    for (var i = 0; i <= VI.bit.length; i++) {
      if (i < VI.bit.length && VI.bit[i]) { if (b < 0) b = i; } else if (b >= 0) { R.push([b, i - 1]); b = -1; }
    }
    try { localStorage.setItem('eh-vi-' + VI.video, JSON.stringify(R)); } catch (x) {}
  }
  function viGonder() {
    if (!VI.video || !VI.bit || (VI.oyn < 1 && !VI.degisti)) return;
    viSakla();
    if (window.EHOturum && EHOturum.videoKaydet) {
      EHOturum.videoKaydet({ video: VI.video, sure: VI.sure, izlenen: viSay(), oynatma: Math.round(VI.oyn), son: VI.son == null ? null : Math.floor(VI.son) });
    }
    VI.oyn = 0; VI.degisti = false;
  }
  function viBilgi(info) {
    if (!VI.video || !info) return;
    if (info.duration > 0 && !VI.bit) viBit(info.duration);
    if (typeof info.playerState === 'number') {
      var once = VI.durum; VI.durum = info.playerState;
      if (VI.durum !== 1) VI.sonDuvar = 0;
      if (once === 1 && (VI.durum === 2 || VI.durum === 0)) viGonder();   // duraklattı / bitti
    }
    if (VI.durum !== 1) { if (typeof info.currentTime === 'number') VI.sonT = info.currentTime; return; }
    var s = Date.now();
    if (VI.sonDuvar && s - VI.sonDuvar <= 3000) VI.oyn += (s - VI.sonDuvar) / 1000;
    VI.sonDuvar = s;
    if (window.EHOturum && EHOturum.etkin) EHOturum.etkin();   // video oynarken sayfa "etkin" sayılır
    if (typeof info.currentTime === 'number') {
      var t = info.currentTime;
      if (VI.bit && VI.sonT != null && t >= VI.sonT && t - VI.sonT <= 3) {
        for (var i = Math.floor(VI.sonT); i <= Math.min(Math.floor(t), VI.sure); i++) if (!VI.bit[i]) { VI.bit[i] = 1; VI.degisti = true; }
      }
      VI.sonT = t; VI.son = t;
    }
    if (VI.oyn >= 60) viGonder();
  }
  if (yt && VI.video) {
    window.addEventListener('pagehide', viGonder);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') viGonder(); });
  }
  function ytKomut(f, a) { try { yt.contentWindow.postMessage(JSON.stringify({ event: 'command', func: f, args: a || [] }), '*'); } catch (x) {} }
  function altyaziKapat() { ytKomut('unloadModule', ['captions']); ytKomut('unloadModule', ['cc']); }
  if (yt) {
    yt.addEventListener('load', function () {
      ytOynadi = false; VI.sonT = null; VI.durum = -1; VI.sonDuvar = 0;   // bölüm bağlantısı oynatıcıyı yeniden yükler
      try { yt.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'vd-yt', channel: 'widget' }), '*'); } catch (x) {}
      altyaziKapat(); setTimeout(altyaziKapat, 1200);
    });
    window.addEventListener('message', function (m) {
      if (m.source !== yt.contentWindow || typeof m.data !== 'string') return;
      var d; try { d = JSON.parse(m.data); } catch (x) { return; }
      var durum = d.event === 'onStateChange' ? d.info : (d.event === 'infoDelivery' && d.info ? d.info.playerState : null);
      if (d.event === 'onReady') altyaziKapat();
      if (d.event === 'infoDelivery') viBilgi(d.info);
      else if (d.event === 'onStateChange') viBilgi({ playerState: d.info });
      if (durum === 1 && !ytOynadi) { ytOynadi = true; altyaziKapat(); setTimeout(altyaziKapat, 800); }
    });
    var t0 = parseInt((location.search.match(/[?&]t=(\d+)/) || [])[1], 10);
    if (t0 > 0) videoGit(t0, false);
  }
  document.addEventListener('click', function (e) {
    var vb = yt && e.target.closest('[data-t]');
    if (vb) {
      e.preventDefault();
      videoGit(parseInt(vb.getAttribute('data-t'), 10) || 0, true);
      try { history.replaceState(null, '', vb.getAttribute('href')); } catch (x) {}
      yt.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (e.target.closest('[data-yazdir]')) { window.print(); return; }   // 📖 kelime listesi: 🖨 Yazdır (sıkı düzen: ingilizce.css @media print)
    var b = e.target.closest('[data-soyle]');
    if (b) { soyle(b.getAttribute('data-soyle')); return; }
    var s = e.target.closest('.gr-soru .cl-secenek');
    if (!s || s.disabled) return;
    var sd = s.closest('.gr-soru'), ok = s.hasAttribute('data-d'), neden = sd.querySelector('.gr-neden');
    sd.querySelectorAll('.cl-secenek').forEach(function (x) { x.classList.remove('dogru', 'yanlis'); });
    s.classList.add(ok ? 'dogru' : 'yanlis');
    if (ok) sd.querySelectorAll('.cl-secenek').forEach(function (x) { x.disabled = true; });
    if (neden) { neden.hidden = false; neden.className = 'gr-neden ' + (ok ? 'dogru' : 'yanlis'); neden.firstChild.textContent = ok ? '✓ ' : '✗ '; }
  });
})();
