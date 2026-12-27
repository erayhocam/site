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
  /* Bu cihazda öğrenci / veli girişi yapılmış mı? İzi /ortak/menu.js bırakır; açık oturuma da bakılır. Yalnız bilgi olarak gönderilir, engellemez. */
  function cihaz() {
    try {
      var o = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null'), iz = localStorage.getItem('eh-cihaz') || '';
      if (o && o.tur === 'ogrenci' && o.token && !o.gozlem) { if (iz !== 'ogrenci') iz = o.gorunum === 'veli' ? 'veli' : 'ogrenci'; }
      return iz === 'ogrenci' || iz === 'veli' ? iz : '';
    } catch (e) { return ''; }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var ben = null;
  var benSoz = istek('/ben').then(function (j) { ben = j.ok ? j : null; return ben; });
  benSoz.then(function (b) { if (!b) { try { localStorage.removeItem('eh-tc-uye'); } catch (e) {} return; } var c = document.createElement('script'); c.src = '/teacher/canli.js?v=1'; document.head.appendChild(c); });   // 🟢 Online Öğretmenler
  window.TC = { istek: istek, ben: function () { return benSoz; }, esc: esc, cihaz: cihaz, DOSYA: DOSYA };

  /* ---------- vitrin ---------- */
  var hesap = document.getElementById('tcHesap');
  if (hesap) {
    benSoz.then(function (b) {
      if (!b) return;
      hesap.innerHTML = '<span class="tc-merhaba">Hoş geldiniz, <b>' + esc(b.ad) + '</b></span>' +
        '<a class="tc-dugme tc-ikincil" href="/teacher/hesap/?islem=hesap">Hesabım</a><button type="button" class="tc-dugme tc-ikincil" id="tcCikis">Çıkış</button>';
      document.getElementById('tcCikis').onclick = function () { istek('/cikis', {}).then(function () { location.reload(); }); };
      document.body.classList.add('tc-uye');
      if (!b.onay) {   // onay bekliyor: neyin açık, neyin beklediği görünsün
        document.body.classList.add('tc-bekliyor');
        hesap.insertAdjacentHTML('afterend', '<div class="tc-onay-kutu" role="status"><b>⏳ Üyeliğiniz onay bekliyor</b><p>Planları ve ders materyallerini şimdi indirebilirsiniz. <b>Cevap anahtarları</b>, <b>dinleme sınavları</b> ve <b>yazılı hazırlayıcı</b>, öğrencilerin eline geçmesin diye Eray Hoca onaylayınca açılır. Onaylanınca size e-posta göndereceğiz.</p></div>');
        [].forEach.call(document.querySelectorAll('a.tc-indir[data-onayli]'), function (a) { a.classList.add('tc-bekle'); a.textContent = 'Onay bekliyor'; a.href = '/teacher/hesap/?islem=onay'; });
      }
    });
    // Girişten dönüş: kaldığı dosyayı indir (#indir=<adres>)
    var ind = /^#indir=(.+)$/.exec(location.hash);
    if (ind) benSoz.then(function (b) {
      var url = decodeURIComponent(ind[1]);
      history.replaceState(null, '', location.pathname + location.search);
      if (b && /^https:\/\/odev\.erayhocam\.com\/teacher\/d\/[a-z0-9-]+\.(pdf|docx|zip)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/teacher\/d\/[a-z0-9-]+\.(pdf|docx|zip)$/.test(url)) location.href = url;
    });
    // Yerelde dosya adresleri deneme sunucusuna
    if (yerel) [].forEach.call(document.querySelectorAll('a.tc-indir'), function (a) { a.href = a.href.replace('https://odev.erayhocam.com', DOSYA); });
    // Üye değilse: önce üyelik (sonra kaldığı dosyaya döner)
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a.tc-indir, a.tc-bak');   // İndir / PDF + Ekranda aç / Tahtada aç (22.12.2026: hepsi üyelikle)
      if (!a || ben) return;
      ev.preventDefault();
      benSoz.then(function (b) {   // giriş bilgisi henüz gelmediyse bekle; üye boşuna üyelik sayfasına gitmesin
        if (b) { if (a.hasAttribute('download')) a.click(); else location.href = a.href; return; }
        var t = a.closest('[id^="t"]'), s = a.closest('.tc-sinif');   // sitedeki dosya ve sayfalar: üyelikten sonra aynı temaya dönülür
        var geri = /\/teacher\/(d|yazili)\//.test(a.href) ? a.href : location.pathname + (s ? '?sinif=' + s.getAttribute('data-sinif') : '') + (t && /^t[5-8]-\d+$/.test(t.id) ? '#' + t.id : '');
        location.href = '/teacher/hesap/?islem=kayit&geri=' + encodeURIComponent(geri);
      });
    });
    // Sınıf kutuları: yalnız seçilen sınıfın temaları görünür; seçim bu cihazda hatırlanır. #t7-4 gibi adresler o temayı açar.
    var kutular = document.querySelector('.tc-kutular');
    function sinifSec(s) {
      var dugme = kutular.querySelector('[data-sinif="' + s + '"]'); if (!dugme) return;
      [].forEach.call(kutular.children, function (x) { x.classList.toggle('secili', x === dugme); x.setAttribute('aria-pressed', x === dugme ? 'true' : 'false'); });
      [].forEach.call(document.querySelectorAll('.tc-sinif'), function (t) { t.hidden = t.getAttribute('data-sinif') !== s; });
    }
    if (kutular) {
      kutular.addEventListener('click', function (ev) {
        var b = ev.target.closest('button'); if (!b) return;
        var s = b.getAttribute('data-sinif'); sinifSec(s);
        try { localStorage.setItem('tc-sinif', s); } catch (e) {}
      });
      var hedef = /^#t([5-8])-\d+$/.exec(location.hash), son = '';
      try { son = localStorage.getItem('tc-sinif') || ''; } catch (e) {}
      if (hedef) { sinifSec(hedef[1]); var h = document.getElementById(location.hash.slice(1)); if (h) h.scrollIntoView(); }
      else if (/[?&]sinif=[5-8]\b/.test(location.search)) sinifSec(/sinif=(\d)/.exec(location.search)[1]);   // vitrindeki 'Konuları gör'
      else if (/^[5-8]$/.test(son)) sinifSec(son);
    }
    // Önizlemeyi büyüt
    var dlg = document.getElementById('tcBuyut');
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('[data-buyuk]');
      if (!b || !dlg || !dlg.showModal) return;
      var img = dlg.querySelector('img'); img.src = b.getAttribute('data-buyuk'); img.alt = b.getAttribute('data-ad') || '';
      dlg.showModal();
    });
    if (dlg) dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); });
  }
})();
