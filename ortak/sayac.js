/* erayhocam.com — görünmeyen ziyaretçi sayacı. Çerez yok, kişi tanınmaz; sunucu yalnız günlük değişen bir özet tutar.
   Kaydedilen: sayfa (yol), nereden gelindiği (Google, WhatsApp, kâğıttaki QR…), cihaz türü. Öğretmen sayfasına giriş yapılan cihaz sayılmaz. */
(function () {
  try { if (localStorage.getItem('eh-sayma') === '1' || navigator.webdriver) return; } catch (e) {}
  var API = '/veli/rest/v1/rpc/ziyaret_kaydet';
  var K = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6ImVyYXlob2NhbSIsImlhdCI6MTc5NjA2NjU2MH0.zo8FpRf7swAfQ19V5SXvr9QWpNpVpmifSR4d9TmI5tM';
  var KAYNAK = [[/(^|\.)google\./, 'google'], [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)yandex\./, 'yandex'], [/duckduckgo\.com$/, 'duckduckgo'],
    [/whatsapp|wa\.me$/, 'whatsapp'], [/instagram\.com$/, 'instagram'], [/facebook\.com$|fb\.me$|fb\.com$/, 'facebook'],
    [/youtube\.com$|youtu\.be$/, 'youtube'], [/^t\.co$|twitter\.com$|(^|\.)x\.com$/, 'x'], [/telegram|^t\.me$/, 'telegram'],
    [/eba\.gov\.tr$/, 'eba'], [/vercel\.app$/, 'eski-veli-portali'], [/github\.io$/, 'eski-sinav-sitesi']];
  // 📱 basılı kâğıttaki QR (araclar/qr_kod.py, 20.12.2026): adres ?k=qr ile gelir; sayıldıktan sonra etiket adresten silinir (paylaşılınca yayılmasın)
  var qr = /[?&]k=qr(&|$)/.test(location.search);
  if (qr) try { history.replaceState(history.state, '', location.pathname + location.search.replace(/([?&])k=qr(&|$)/, '$1').replace(/[?&]$/, '') + location.hash); } catch (e) {}
  // Meta uygulamalarının içindeki tarayıcı kendini tanıtır (21.12.2026): Instagram'ın tıklamaları da çoğu zaman
  // l./lm.facebook.com geçidinden gelir ya da hiç geliş adresi taşımaz; uygulama adı asıl kaynağı söyler.
  var UA = navigator.userAgent || '';
  var META = /Instagram/.test(UA) ? 'instagram' : /FBAN|FBAV|FB_IAB|FBIOS/.test(UA) ? 'facebook' : '';
  function kaynak() {
    if (qr) return 'kagit-qr';
    var r = document.referrer; if (!r) return META || 'dogrudan';
    var h; try { h = new URL(r).hostname.replace(/^www\./, ''); } catch (e) { return 'diger'; }
    if (/(^|\.)erayhocam\.com$/.test(h)) return 'ic';
    for (var i = 0; i < KAYNAK.length; i++) if (KAYNAK[i][0].test(h)) {
      if (KAYNAK[i][1] !== 'facebook') return KAYNAK[i][1];
      if (META) return META;                                       // uygulama belli: Instagram ya da Facebook
      return /^lm?\.facebook\.com$/.test(h) ? 'facebook-gecit' : 'facebook';   // uygulama belli değil
    }
    return 'diger:' + h;
  }
  function cihaz() {
    var u = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(u) || (/Android/i.test(u) && !/Mobile/i.test(u))) return 'tablet';
    if (/Mobi|iPhone|Android/i.test(u)) return 'telefon';
    return 'bilgisayar';
  }
  var ilk = kaynak(), sonYol = '';
  function gonder() {
    var yol = (location.pathname + (location.hash || '').replace(/\?.*$/, '')).slice(0, 160);
    if (yol === sonYol) return; sonYol = yol;
    var govde = JSON.stringify({ p_yol: yol, p_kaynak: ilk, p_cihaz: cihaz() }); ilk = 'ic';
    try { fetch(API, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: K, Authorization: 'Bearer ' + K }, body: govde }).catch(function () {}); } catch (e) {}
  }
  var gelis = ilk;
  gonder();
  window.addEventListener('hashchange', gonder);

  // 🟢 Online Ziyaretçiler (27.12.2026; araclar/online_ziyaretci_sema.sql → öğretmen panelinde #/online-ziyaretci): giriş yapmadan gezen,
  // sayfa ekrandayken dakikada bir "buradayım", gizlenince / kapanınca "ayrıldım" der; 15 dakika hareket yoksa susar. Kimlik rastgeledir ve
  // yalnız bu sekmede durur (sessionStorage). Öğrenci girişi (ortak/oturum.js) ve üye öğretmen (teacher/canli.js) kendi listesindedir, burada sayılmaz.
  if (window.top !== window.self) return;
  var API2 = '/veli/rest/v1/rpc/ziyaretci_bildir', KZ = 'eh-ziyaretci', SUS = 900e3;
  var sayfa = Math.random().toString(36).slice(2, 14), kimlik = '', son = Date.now(), acik = false;
  try { kimlik = sessionStorage.getItem(KZ) || ''; } catch (e) {}
  function uye() {
    try {
      var o = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null');
      return !!(o && o.tur === 'ogrenci' && o.token) || !!window.TCCanli || localStorage.getItem('eh-tc-uye') === '1';
    } catch (e) { return !!window.TCCanli; }
  }
  function yeniKimlik() {
    var b = new Uint8Array(12), s = ''; crypto.getRandomValues(b);
    for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    try { sessionStorage.setItem(KZ, s); } catch (e) {}
    return s;
  }
  function canli(durum) {
    try {
      if (uye()) {
        if (!kimlik) return;
        durum = 'sil'; try { sessionStorage.removeItem(KZ); } catch (e) {}
      }
      var ae = document.activeElement;
      if (ae && ae.tagName === 'IFRAME' && /\/oyun\//.test(location.hash)) son = Date.now();   // oyun çerçevesinde: dokunuşlar bu sayfaya gelmez
      var bosta = Date.now() - son;
      if (durum === 'ayrildi' && !acik) return;
      if (durum === 'acik') { if (document.visibilityState !== 'visible' || bosta > SUS) return; if (!kimlik) kimlik = yeniKimlik(); }
      acik = durum === 'acik';
      var g = JSON.stringify({ p_kimlik: kimlik, p_sayfa: sayfa, p_yol: (location.pathname + (location.hash || '').replace(/\?.*$/, '')).slice(0, 160),
        p_kaynak: gelis, p_cihaz: cihaz(), p_bosta: Math.max(0, Math.round(bosta / 1000)), p_durum: durum });
      if (durum === 'sil') kimlik = '';
      fetch(API2, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: K, Authorization: 'Bearer ' + K }, body: g }).catch(function () {});
    } catch (e) {}
  }
  function etkin() { son = Date.now(); }
  ['mousedown', 'touchstart', 'keydown', 'wheel', 'scroll', 'mousemove'].forEach(function (o) { window.addEventListener(o, etkin, { capture: true, passive: true }); });
  window.EHZiyaretci = function () { canli('acik'); };   // teacher/canli.js üyeliği öğrenince çağırır: satır hemen silinir
  canli('acik');
  setInterval(function () { canli('acik'); }, 60e3);
  window.addEventListener('hashchange', function () { canli('acik'); });
  document.addEventListener('eh-oturum', function () { canli('acik'); });   // giriş yapınca satırı silinir, çıkınca yeniden ziyaretçi olur
  document.addEventListener('visibilitychange', function () { var g = document.visibilityState === 'hidden'; if (!g) etkin(); canli(g ? 'ayrildi' : 'acik'); });
  window.addEventListener('pagehide', function () { canli('ayrildi'); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { etkin(); canli('acik'); } });   // Geri tuşuyla dönüş
})();
