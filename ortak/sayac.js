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
  gonder();
  window.addEventListener('hashchange', gonder);
})();
