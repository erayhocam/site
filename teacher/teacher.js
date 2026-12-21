/* 👩‍🏫 erayhocam.com/teacher/ — vitrin ve hesap sayfalarının ortak betiği (21.12.2026).
   Üyelik sunucusu: odev.erayhocam.com (/api/teacher/…), oturum orada HttpOnly çerezde; burada yalnız "giriş yapılmış mı" sorulur. */
(function () {
  'use strict';
  var yerel = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = (yerel ? (localStorage.getItem('tc-api') || 'http://localhost:3000') : 'https://odev.erayhocam.com') + '/api/teacher';
  var DOSYA = yerel ? (localStorage.getItem('tc-api') || 'http://localhost:3000') : 'https://odev.erayhocam.com';

  /* Üye nereden geldi (yönetim listesinde görünür): ilk girişte bir kez belirlenir */
  try {
    var q = new URLSearchParams(location.search), k = (q.get('k') || q.get('utm_source') || '').toLowerCase(), r = document.referrer || '';
    // bağlantıdaki işaret (?k=ig) ya da dışarıdan gelinen site her zaman öncelikli; site içi gezinme eskisini bozmaz
    if (!sessionStorage.getItem('tc-kaynak') || k || (r && !/erayhocam\.com|localhost/.test(r))) {
      var kaynak = /^(ig|instagram)$/.test(k) || /instagram\.com/.test(r) ? 'instagram'
        : /google|bing|yandex|duckduckgo/.test(r) ? 'google'
        : !r || /erayhocam\.com|localhost/.test(r) ? 'dogrudan' : 'diger';
      sessionStorage.setItem('tc-kaynak', kaynak);
    }
  } catch (e) {}

  function istek(yol, govde) {
    return fetch(API + yol, {
      method: govde ? 'POST' : 'GET', credentials: 'include',
      headers: govde ? { 'Content-Type': 'application/json' } : {}, body: govde ? JSON.stringify(govde) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { j._s = r.status; return j; });
    }, function () { return { _s: 0, msg: 'Bağlantı kurulamadı. İnternetinizi denetleyip yeniden deneyin.' }; });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var ben = null;
  var benSoz = istek('/ben').then(function (j) { ben = j.ok ? j : null; return ben; });
  window.TC = { istek: istek, ben: function () { return benSoz; }, esc: esc, DOSYA: DOSYA };

  /* ---------- vitrin ---------- */
  var hesap = document.getElementById('tcHesap');
  if (hesap) {
    benSoz.then(function (b) {
      if (!b) return;
      hesap.innerHTML = '<span class="tc-merhaba">Hoş geldiniz, <b>' + esc(b.ad) + '</b></span>' +
        '<a class="tc-dugme tc-ikincil" href="/teacher/hesap/?islem=hesap">Hesabım</a><button type="button" class="tc-dugme tc-ikincil" id="tcCikis">Çıkış</button>';
      document.getElementById('tcCikis').onclick = function () { istek('/cikis', {}).then(function () { location.reload(); }); };
      document.body.classList.add('tc-uye');
    });
    // Girişten dönüş: kaldığı dosyayı indir (#indir=<adres>)
    var ind = /^#indir=(.+)$/.exec(location.hash);
    if (ind) benSoz.then(function (b) {
      var url = decodeURIComponent(ind[1]);
      history.replaceState(null, '', location.pathname + location.search);
      if (b && /^https:\/\/odev\.erayhocam\.com\/teacher\/d\/[a-z0-9-]+\.pdf$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/teacher\/d\/[a-z0-9-]+\.pdf$/.test(url)) location.href = url;
    });
    // Yerelde dosya adresleri deneme sunucusuna
    if (yerel) [].forEach.call(document.querySelectorAll('a.tc-indir'), function (a) { a.href = a.href.replace('https://odev.erayhocam.com', DOSYA); });
    // Üye değilse: önce üyelik (sonra kaldığı dosyaya döner)
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a.tc-indir');
      if (!a || ben) return;
      ev.preventDefault();
      location.href = '/teacher/hesap/?islem=kayit&geri=' + encodeURIComponent(a.href);
    });
    // Sınıf seçici
    var secici = document.querySelector('.tc-secici');
    if (secici) secici.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b) return;
      [].forEach.call(secici.children, function (x) { x.classList.toggle('secili', x === b); });
      var s = b.getAttribute('data-sinif');
      [].forEach.call(document.querySelectorAll('.tc-tema'), function (t) { t.hidden = !!s && t.getAttribute('data-sinif') !== s; });
    });
    // Önizlemeyi büyüt
    var dlg = document.getElementById('tcBuyut');
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('.tc-oniz');
      if (!b || !dlg || !dlg.showModal) return;
      var img = dlg.querySelector('img'); img.src = b.getAttribute('data-buyuk'); img.alt = b.querySelector('img').alt;
      dlg.showModal();
    });
    if (dlg) dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); });
  }
})();
