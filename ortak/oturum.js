/* erayhocam.com — ortak giriş (tek oturum) ve görünüm
   Oturum: localStorage 'eh-cl-oturum' {tur:'ogrenci', token, ad, sinif, gorunum:'ogrenci'|'veli'} — Çalışmalar ve LGS ile ortak.
   Veli ve öğrenci AYNI okul no + veli PIN'iyle girer; "görünüm" yalnız tercih, güvenlik ayrımı değil (velinin görüp öğrencinin
   görmemesi gereken bir şey yok). Misafir: yalnız bu ziyaret (sessionStorage 'eh-misafir'), ertesi açılışta seçenekler yine çıkar.
   Sayfaya ekledikleri (giriş yapılmışsa): üst menüde ad düğmesi (görünüm değiştir · çıkış), menünün altında görünüm şeridi,
   alt bilgide "Çıkış yap". Sayfa kendi işi için: window.EHOturum (oku, giris, cikis, gorunum, misafir) ve document'a 'eh-oturum' olayı.
   Sayfa kendi giriş formuyla oturum açar/kapatırsa EHOturum.yenile() çağırır.
   <html> sınıfları: eh-girisli + eh-g-ogrenci|eh-g-veli, eh-misafir ya da eh-yeni (sayfa CSS'i buna göre gösterir/gizler). */
(function () {
  'use strict';
  var API = '/veli/rest/v1/rpc/';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6ImVyYXlob2NhbSIsImlhdCI6MTc5NjA2NjU2MH0.zo8FpRf7swAfQ19V5SXvr9QWpNpVpmifSR4d9TmI5tM';   // herkese açık anahtar (yalnız izin verilen fonksiyonlar)
  var K = 'eh-cl-oturum', KM = 'eh-misafir';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function oku() {
    try { var o = JSON.parse(localStorage.getItem(K) || 'null'); return o && o.tur === 'ogrenci' && o.token ? o : null; } catch (e) { return null; }
  }
  function yaz(o) { try { if (o) localStorage.setItem(K, JSON.stringify(o)); else localStorage.removeItem(K); } catch (e) {} }
  function misafirMi() { try { return !!sessionStorage.getItem(KM); } catch (e) { return false; } }
  function misafirYaz(v) { try { if (v) sessionStorage.setItem(KM, '1'); else sessionStorage.removeItem(KM); } catch (e) {} }
  // 👁 Öğretmen simülasyonu ("veli / öğrenci gözünden", öğretmen sayfasından açılır; araclar/gozlem_sema.sql):
  // oturumda gozlem:true, bas (ms), donus (öğretmen sayfası adresi). Giriş kaydına yazılmaz; sayfaların öğrenci işlevi
  // çağrıları gozlem_cagir üstünden gider: sonuç gelir, sunucuda hiçbir değişiklik kalmaz. Sunucu ayrıca doğrudan yazmayı reddeder.
  var KG = 'eh-gozlem-onceki', GOZLEM_SURE = 4 * 3600e3 - 60e3;
  function gozlemde(o) { o = o === undefined ? oku() : o; return !!(o && o.gozlem); }
  function gozlemTemizle() {   // simülasyon oturumunu kapat, öncesinde bu tarayıcıda açık olan gerçek oturumu geri koy
    var o = oku(), onceki = null;
    try { onceki = JSON.parse(localStorage.getItem(KG) || 'null'); localStorage.removeItem(KG); } catch (e) {}
    yaz(onceki && onceki.tur === 'ogrenci' && !onceki.gozlem ? onceki : null);
    return { o: o, bitti: o ? rpc('ogrenci_cikis', { p_token: o.token }).catch(function () {}) : Promise.resolve() };
  }
  function gozlemBitir(git) {
    var t = gozlemTemizle(), o = t.o, bitti = t.bitti;
    if (git === false) { duyur(); return bitti; }
    var don = function () { location.href = (o && o.donus) || '/ogretmen/'; };
    bitti.then(function () { try { if (window.opener && !window.opener.closed) { window.close(); } } catch (e) {} setTimeout(don, 150); });
    setTimeout(don, 1500);
    return bitti;
  }
  (function () {
    var o = oku();
    if (gozlemde(o)) {
      if (!(Date.now() - (o.bas || 0) < GOZLEM_SURE)) gozlemTemizle();   // süresi doldu: simülasyon kendiliğinden kapanır
      else try { sessionStorage.removeItem('eh-lgs-deneme'); } catch (e) {}
    }
    var f0 = window.fetch;
    if (!f0) return;
    window.fetch = function (adres, ayar) {
      try {
        var g = oku(), url = typeof adres === 'string' ? adres : (adres && adres.url) || '';
        var m = g && g.gozlem && /\/veli\/rest\/v1\/rpc\/([a-z0-9_]+)/i.exec(url);
        if (m && ayar && typeof ayar.body === 'string' && ['ogrenci_cikis', 'ogrenci_giris', 'gozlem_cagir'].indexOf(m[1]) < 0) {
          var a = JSON.parse(ayar.body);
          if (a && a.p_token === g.token) {
            if (m[1] === 'oturum_iz_kaydet') return Promise.resolve(new Response('', { status: 204 }));
            var yeni = {}; for (var k in ayar) yeni[k] = ayar[k];
            yeni.method = 'POST'; yeni.body = JSON.stringify({ p_fn: m[1], p_args: a });
            return f0.call(window, url.replace(/rpc\/[a-z0-9_]+.*$/i, 'rpc/gozlem_cagir'), yeni);
          }
        }
      } catch (e) {}
      return f0.apply(window, arguments);
    };
  })();
  function rpc(fn, govde) {
    return fetch(API + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON }, body: JSON.stringify(govde || {}) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { return t ? JSON.parse(t) : null; });
  }
  // 👨‍👩‍👧 Giriş takibi (öğretmen sayfasında "Veli girişleri"): girişli kişinin görünümü (veli/öğrenci) ve açtığı sayfa.
  // Misafir yazılmaz; öğretmen cihazı (eh-sayma) ve LGS deneme kipi yazılmaz. Sunucu aynı sayfayı 10 dakikada bir kez sayar.
  var sonIz = '';
  function cihaz() {
    var u = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(u) || (/Android/i.test(u) && !/Mobile/i.test(u))) return 'tablet';
    if (/Mobi|iPhone|Android/i.test(u)) return 'telefon';
    return 'bilgisayar';
  }
  function iz(olay) {
    try {
      var o = oku();
      if (!o || o.gozlem || denemeKipi() || localStorage.getItem('eh-sayma') === '1' || navigator.webdriver) return;
      var yol = (location.pathname + (location.hash || '').replace(/\?.*$/, '')).slice(0, 160), g = gorunumu(o), a = g + '|' + yol;
      if (olay === 'sayfa' && a === sonIz) return;
      sonIz = a;
      fetch(API + 'oturum_iz_kaydet', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON },
        body: JSON.stringify({ p_token: o.token, p_gorunum: g, p_olay: olay, p_yol: yol, p_cihaz: cihaz() }) }).catch(function () {});
    } catch (e) {}
  }

  // ⏱ Sayfada geçen ETKİN süre + sayfanın en fazla nereye kadar kaydırıldığı (araclar/sure_sema.sql → oturum_iz.sure_sn, kaydirma).
  // Sayım: sayfa ekrandayken ve son 3 dakikada dokunma / kaydırma / tuş / fare hareketi varken (açık bırakılan sayfa sayılmaz).
  // Gönderim: sayfadan çıkınca, sekme gizlenince, adres (#) değişince ve 5 dakikada bir; süre o sayfanın son açılış kaydına eklenir.
  // iz() ile aynı kişiler yazmaz (misafir, simülasyon, öğretmen cihazı, LGS deneme kipi, otomasyon).
  var SURE = { yol: '', ms: 0, kay: 0, son: Date.now(), tik: Date.now() }, BOSTA = 180e3;
  function sureYol() { return (location.pathname + (location.hash || '').replace(/\?.*$/, '')).slice(0, 160); }
  function sureSay() {
    var s = Date.now(), d = s - SURE.tik; SURE.tik = s;
    if (document.visibilityState === 'visible' && s - SURE.son < BOSTA) SURE.ms += Math.min(Math.max(d, 0), 60e3);
  }
  function sureKay() {
    try {
      var h = document.documentElement, t = Math.max(h.scrollHeight, document.body ? document.body.scrollHeight : 0);
      var p = t > 0 ? Math.round(100 * Math.min(1, ((window.scrollY || h.scrollTop || 0) + window.innerHeight) / t)) : 100;
      if (p > SURE.kay) SURE.kay = p;
    } catch (e) {}
  }
  function sureGonder() {
    try {
      sureSay(); sureKay();
      var sn = Math.round(SURE.ms / 1000), o = oku();
      if (sn < 2 || !SURE.yol) return;
      SURE.ms = 0;
      if (!o || o.gozlem || denemeKipi() || localStorage.getItem('eh-sayma') === '1' || navigator.webdriver) return;
      fetch(API + 'oturum_sure_kaydet', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON },
        body: JSON.stringify({ p_token: o.token, p_gorunum: gorunumu(o), p_yol: SURE.yol, p_sn: sn, p_kaydirma: SURE.kay }) }).catch(function () {});
    } catch (e) {}
  }
  function sureBasla() { SURE.yol = sureYol(); SURE.ms = 0; SURE.kay = 0; SURE.son = SURE.tik = Date.now(); sureKay(); }
  function sureEtkin() {
    var s = Date.now();
    if (s - SURE.son >= BOSTA) SURE.tik = s;   // uzun boşluktan dönüş: aradaki süre sayılmaz
    SURE.son = s;
  }
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'].forEach(function (e) { window.addEventListener(e, sureEtkin, { passive: true, capture: true }); });
  window.addEventListener('scroll', function () { sureEtkin(); sureKay(); }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') sureGonder();
    else { SURE.tik = SURE.son = Date.now(); }
  });
  window.addEventListener('pagehide', sureGonder);
  // 🎬 video izleme (araclar/video_sema.sql): ingilizce.js ölçer, buradan gönderilir (iz() ile aynı kişiler yazmaz)
  function videoKaydet(v) {
    try {
      var o = oku();
      if (!v || !o || o.gozlem || denemeKipi() || localStorage.getItem('eh-sayma') === '1' || navigator.webdriver) return;
      fetch(API + 'video_izleme_kaydet', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON },
        body: JSON.stringify({ p_token: o.token, p_gorunum: gorunumu(o), p_video: v.video, p_yol: (location.pathname || '').slice(0, 160),
          p_sure: v.sure, p_izlenen: v.izlenen, p_oynatma: v.oynatma, p_son: v.son }) }).catch(function () {});
    } catch (e) {}
  }
  setInterval(function () { sureSay(); if (SURE.ms >= 300e3) sureGonder(); }, 15e3);

  // 🟢 Şu an sitede (araclar/online_sema.sql → öğretmen sayfasında "Online Öğrenciler"): sayfa ekrandayken dakikada bir "buradayım",
  // sekme gizlenince / sayfadan çıkınca "ayrıldım". 15 dakika hiç hareket yoksa susar. iz() ile aynı kişiler yazmaz.
  var CANLI = { sayfa: Math.random().toString(36).slice(2, 14), acik: false }, CANLI_SUS = 900e3;
  function canliGonder(ayrildi) {
    try {
      if (ayrildi && !CANLI.acik) return;
      var o = oku(), ae = document.activeElement;
      if (ae && ae.tagName === 'IFRAME' && !ayrildi && /\/oyun\//.test(location.hash)) SURE.son = Date.now();   // oyun iframe'inde: dokunuşlar bu sayfaya gelmez
      var bosta = Date.now() - SURE.son;
      if (!o || o.gozlem || denemeKipi() || localStorage.getItem('eh-sayma') === '1' || navigator.webdriver) return;
      if (!ayrildi && (document.visibilityState !== 'visible' || bosta > CANLI_SUS)) return;
      CANLI.acik = !ayrildi;
      fetch(API + 'cevrimici_bildir', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON },
        body: JSON.stringify({ p_token: o.token, p_sayfa: CANLI.sayfa, p_gorunum: gorunumu(o), p_yol: sureYol(), p_cihaz: cihaz(),
          p_bosta: Math.max(0, Math.round(bosta / 1000)), p_ayrildi: !!ayrildi }) }).catch(function () {});
    } catch (e) {}
  }
  setInterval(canliGonder, 60e3);
  document.addEventListener('visibilitychange', function () { canliGonder(document.visibilityState === 'hidden'); });
  window.addEventListener('pagehide', function () { canliGonder(true); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { SURE.son = SURE.tik = Date.now(); canliGonder(); } });   // Geri tuşuyla dönüş

  // 🙋 Misafir adı ve kimliği (bu tarayıcıda kalıcı). Ad isteğe bağlı; kimlik rastgele (24 hex), kişiyi tanımlamaz.
  // misafirKaydet: Alıştırmalar'daki misafir çalışmasını öğretmen için sunucuya yazar (araclar/misafir_sema.sql). Öğretmen cihazı yazmaz.
  var KAD = 'eh-misafir-ad', KKIM = 'eh-misafir-kimlik';
  function misafirAd() { try { return (localStorage.getItem(KAD) || '').trim(); } catch (e) { return ''; } }
  function misafirAdYaz(a) {
    a = String(a || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);
    try { if (a) localStorage.setItem(KAD, a); else localStorage.removeItem(KAD); } catch (e) {}
    return a;
  }
  function misafirKimlik() {
    try {
      var k = localStorage.getItem(KKIM);
      if (!/^[0-9a-f]{24}$/.test(k || '')) {
        var b = new Uint8Array(12), s = ''; crypto.getRandomValues(b);
        for (var i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
        k = s; localStorage.setItem(KKIM, k);
      }
      return k;
    } catch (e) { return null; }
  }
  function misafirKaydet(tema, etk, oge, dogru, yanlis, toplam, sure) {
    try {
      if (localStorage.getItem('eh-sayma') === '1' || navigator.webdriver) return;
      var k = misafirKimlik(); if (!k) return;
      fetch(API + 'misafir_kaydet', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON },
        body: JSON.stringify({ p_kimlik: k, p_ad: misafirAd(), p_tema: String(tema || ''), p_etkinlik: etk, p_oge: String(oge == null ? '' : oge),
          p_dogru: dogru | 0, p_yanlis: yanlis | 0, p_toplam: toplam | 0, p_sure: Math.round(sure || 0), p_cihaz: cihaz() }) }).catch(function () {});
    } catch (e) {}
  }

  function simge(g, boy) { return '<img class="eh-simge" src="/ortak/simge/giris-' + (g === 'veli' ? 'veli' : 'ogrenci') + '.webp?v=2" alt="" width="' + boy + '" height="' + boy + '">'; }
  function gorunumu(o) { return o && o.gorunum === 'veli' ? 'veli' : 'ogrenci'; }
  // 👨‍🏫 Öğretmen hesabı (okul no 9000, araclar/ogretmen_hesabi_sema.sql): şubesi "<düzey>Ö"; sınıf düzeyi menüden değişir,
  // sayfa yenilenir ki her bölüm (kendi sınıfı, LGS, ödev) yeni düzeyle açılsın. Simülasyonda gösterilmez.
  function ogretmenHesabi(o) { return !!(o && !o.gozlem && /^[5-8]Ö$/.test(String(o.sinif || ''))); }
  function duzeyDegistir(n, b) {
    var o = oku();
    if (!ogretmenHesabi(o) || sinifNo(o) === n) return menuKapat();
    if (b) { b.disabled = true; b.textContent = '…'; }
    rpc('ogretmen_hesabi_sinif', { p_token: o.token, p_sinif: n }).then(function (s) {
      if (!s) throw new Error('olmadi');
      sureGonder(); o.sinif = s; yaz(o); location.reload();
    }).catch(function () { if (b) { b.disabled = false; b.textContent = n; } alert('Sınıf düzeyi değiştirilemedi. Bağlantını kontrol edip yeniden dene.'); });
  }
  // 🌍 dışarıdan öğrenci (başvuru: /takip/): şube "6Z". Ödev ve öğretmene mesaj kapalı; "6. sınıf" diye gösterilir.
  function disari(o) { return /^[5-8]Z$/.test(String(o && o.sinif || '')); }
  function sinifYaz(o) { return disari(o) ? o.sinif.charAt(0) + '. sınıf' : o.sinif || ''; }
  function sinifNo(o) { var m = /^([5-8])/.exec(String(o && o.sinif || '')); return m ? +m[1] : null; }

  // Türkçe ilgi eki: Ali'nin, Mert'in, Ayşe'nin, Onur'un, Göktürk'ün
  function ilgi(ad) {
    var s = String(ad || '').trim(), kucuk = s.toLocaleLowerCase('tr'), m = kucuk.match(/[aıoueiöü](?=[^aıoueiöü]*$)/);
    var u = m ? { a: 'ı', 'ı': 'ı', o: 'u', u: 'u', e: 'i', i: 'i', 'ö': 'ü', 'ü': 'ü' }[m[0]] : 'i';
    return s + "'" + (/[aıoueiöü]$/.test(kucuk) ? 'n' : '') + u + 'n';
  }

  // ---------------- işlemler ----------------
  function siniflar() {
    var h = document.documentElement, o = oku();
    h.classList.remove('eh-girisli', 'eh-g-ogrenci', 'eh-g-veli', 'eh-misafir', 'eh-yeni');
    if (o) h.classList.add('eh-girisli', 'eh-g-' + gorunumu(o));
    else h.classList.add(misafirMi() ? 'eh-misafir' : 'eh-yeni');
  }
  // 🚀 Öğretmenin görevi (/gorev/, araclar/gorev_sema.sql): son denemeye göre kişiye özel çalışma. Öğrenci görünümünde, yeni girişten sonra
  // (hangi sayfadan girilirse girilsin) ya da ana sayfa açılınca, görevi hiç görmediyse BİR KEZ oraya götürülür; sonra ana sayfadaki "Bugün" kartında kalır.
  var gorevSoruldu = '', sonToken = (oku() || {}).token || '';
  function gorevBak() {
    var o = oku();
    if (!o || gorunumu(o) !== 'ogrenci' || o.gozlem || denemeKipi() || disari(o) || /^\/gorev(\/|$)/.test(location.pathname) || gorevSoruldu === o.token) return;
    gorevSoruldu = o.token;
    rpc('gorev_durum', { p_token: o.token }).then(function (d) {
      var s = oku();
      if (d && d.kod && !d.gordu && s && s.token === o.token && gorunumu(s) === 'ogrenci') { sureGonder(); location.href = '/gorev/'; }
    }).catch(function () {});
  }
  function anaSayfada() { return /^\/(index\.html)?$/.test(location.pathname); }
  function duyur() {
    siniflar(); ciz();
    var o = oku();
    try { document.dispatchEvent(new CustomEvent('eh-oturum', { detail: o })); } catch (e) {}
    var t = o ? o.token : '', yeniGiris = t && t !== sonToken; sonToken = t;
    if (yeniGiris || anaSayfada()) gorevBak();
  }
  // Dönen: oturum nesnesi | null (numara/PIN hatalı); kilitte Error('kilit')
  function giris(no, pin, g) {
    no = String(no || '').replace(/\D/g, '').replace(/^0+(?=\d)/, ''); pin = String(pin || '').trim();
    return rpc('ogrenci_giris', { p_no: no, p_pin: pin }).then(function (r) {
      if (r && r.hata === 'kilit') throw new Error('kilit');
      if (!r || !r.token) return null;
      try { sessionStorage.removeItem('eh-lgs-deneme'); } catch (e) {}
      yaz({ tur: 'ogrenci', token: r.token, ad: r.ad, sinif: r.sinif, gorunum: g === 'veli' ? 'veli' : 'ogrenci' });
      misafirYaz(false); duyur(); iz('giris'); canliGonder(); mesajYokla(true);
      return oku();
    });
  }
  function cikis(git) {
    var o = oku();
    if (gozlemde(o)) return gozlemBitir(git); canliGonder(true);
    yaz(null); misafirYaz(false);
    var bitti = o ? rpc('ogrenci_cikis', { p_token: o.token }).catch(function () {}) : Promise.resolve();
    if (git === false) { duyur(); return bitti; }
    bitti.then(function () { location.href = '/'; });   // çıkış her yerden ana sayfaya (seçenekler) döner
    setTimeout(function () { location.href = '/'; }, 1500);
    return bitti;
  }
  function gorunum(g) { var o = oku(); if (!o) return; sureGonder(); var eski = gorunumu(o); o.gorunum = g === 'veli' ? 'veli' : 'ogrenci'; yaz(o); duyur(); if (o.gorunum !== eski) { iz('gorunum'); canliGonder(); } }
  function misafir(v) { misafirYaz(v !== false); duyur(); }

  // ---------------- görünüm: ad düğmesi, şerit, alt bilgi ----------------
  var STIL = '' +
    '.eh-simge{border-radius:24%;display:block;flex:none}' +
    '.eh-sag{display:flex;align-items:center;gap:6px}' +
    '.eh-kim{position:relative}' +
    '.eh-kim-dugme{font:inherit;font-size:14px;font-weight:700;border:0;cursor:pointer;border-radius:999px;padding:4px 14px 4px 4px;background:var(--eh-lacivert);color:#fff;display:inline-flex;align-items:center;gap:6px;max-width:44vw}' +
    '.eh-kim-dugme span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.eh-kim-dugme:hover,.eh-kim-dugme:focus-visible{background:var(--eh-lacivert-koyu);outline:none}' +
    '.eh-kim-dugme:focus-visible{box-shadow:0 0 0 3px rgba(61,138,166,.45)}' +
    '.eh-kim-menu{position:absolute;right:0;top:calc(100% + 8px);min-width:250px;background:#fff;border-radius:16px;box-shadow:var(--eh-golge-ust);padding:8px;z-index:60}' +
    '.eh-kim-menu[hidden]{display:none}' +
    '.eh-kim-menu .baslik{padding:8px 12px 10px;font-size:13px;color:var(--eh-soluk);border-bottom:1px solid var(--eh-cizgi);margin-bottom:6px}' +
    '.eh-kim-menu .baslik b{display:block;color:var(--eh-lacivert);font-size:15px}' +
    '.eh-kim-menu button{display:flex;width:100%;align-items:center;gap:10px;font:inherit;font-size:14px;font-weight:650;text-align:left;border:0;background:none;color:var(--eh-yazi);padding:10px 12px;border-radius:10px;cursor:pointer}' +
    '.eh-kim-menu button:hover,.eh-kim-menu button:focus-visible{background:rgba(28,53,99,.07);outline:none}' +
    '.eh-kim-menu button.cikis{color:#b8574c}' +
    '.eh-kim-menu .eh-duzey{display:flex;align-items:center;gap:6px;padding:6px 12px 10px;border-bottom:1px solid var(--eh-cizgi);margin-bottom:6px}' +
    '.eh-kim-menu .eh-duzey span{flex:1;white-space:nowrap;font-size:13px;font-weight:700;color:var(--eh-soluk)}' +
    '.eh-kim-menu .eh-duzey button{width:auto;flex:none;justify-content:center;min-width:32px;padding:6px 0;border:1.5px solid var(--eh-cizgi);border-radius:10px;font-weight:800}' +
    '.eh-kim-menu .eh-duzey button.on{background:var(--eh-lacivert);border-color:var(--eh-lacivert);color:#fff}' +
    '.eh-serit{max-width:1080px;margin:12px auto 0;padding:0 20px}' +
    '.eh-serit>div{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:10px 16px;border-radius:16px;font-size:14.5px;line-height:1.4}' +
    '.eh-serit .veli{background:#fdeee4;color:#a5481b;border:1px solid rgba(240,120,60,.30)}' +       /* veli turuncu, öğrenci mavi: giriş simgeleriyle aynı */
    '.eh-serit .ogrenci{background:#e5f1fb;color:#1b5c96;border:1px solid rgba(42,139,216,.28)}' +
    '.eh-serit .yazi{flex:1;min-width:12em}' +
    '.eh-serit button{font:inherit;font-size:13.5px;font-weight:750;border:0;cursor:pointer;border-radius:999px;padding:6px 12px;background:rgba(255,255,255,.75);color:inherit}' +
    '.eh-serit button:hover,.eh-serit button:focus-visible{background:#fff;outline:none;box-shadow:0 0 0 2px currentColor}' +
    '@media (max-width:580px){.eh-serit{padding:0 10px;margin-top:10px}.eh-serit>div{font-size:14px;padding:9px 12px}.eh-kim-dugme{padding:3px 11px 3px 3px;font-size:13px}}' +
    '.eh-gozlem{position:fixed;left:0;right:0;bottom:0;z-index:9990;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 14px;padding:9px 14px calc(9px + env(safe-area-inset-bottom));background:#3b2a63;color:#fff;font-size:14px;line-height:1.35;box-shadow:0 -4px 18px rgba(0,0,0,.22)}' +
    '.eh-gozlem b{color:#ffd98a}' +
    '.eh-gozlem .not{opacity:.85;font-size:13px}' +
    '.eh-gozlem button{font:inherit;font-size:13.5px;font-weight:750;border:0;cursor:pointer;border-radius:999px;padding:6px 14px;background:#fff;color:#3b2a63}' +
    '.eh-gozlem button.ikinci{background:rgba(255,255,255,.16);color:#fff}' +
    '.eh-gozlem button:hover,.eh-gozlem button:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(255,217,138,.7)}' +
    'html.eh-gozlemde body{padding-bottom:64px}' +
    '@media (max-width:580px){.eh-gozlem{font-size:13px;gap:6px 10px}.eh-gozlem .not{display:none}html.eh-gozlemde body{padding-bottom:96px}}' +
    '.eh-kim-dugme .eh-mnokta{width:10px;height:10px;border-radius:50%;background:#e11d48;box-shadow:0 0 0 2px #fff;flex:none}' +
    '.eh-kim-menu button .eh-msay{margin-left:auto;background:#e11d48;color:#fff;border-radius:99px;font-size:12px;padding:1px 8px}' +
    '.eh-mp{position:fixed;inset:0;z-index:9995;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(20,30,60,.45);animation:ehMpA .2s ease-out}' +
    '.eh-mp-kutu{width:100%;max-width:460px;max-height:calc(100vh - 32px);overflow:auto;background:#fff;border-radius:24px;box-shadow:0 24px 60px rgba(0,0,0,.3);animation:ehMpK .35s cubic-bezier(.2,1.4,.4,1)}' +
    '.eh-mp-bas{position:relative;padding:22px 22px 18px;background:linear-gradient(135deg,#5a63b0,#8a5cb8);color:#fff;border-radius:24px 24px 0 0;text-align:center}' +
    '.eh-mp-bas .zarf{font-size:46px;line-height:1;display:block;animation:ehMpZ 1.2s ease-in-out 2}' +
    '.eh-mp-bas h2{margin:8px 0 0;font-size:20px;line-height:1.3;color:#fff}.eh-mp-bas p{margin:4px 0 0;font-size:14px;opacity:.9}' +
    '.eh-mp-kapat{position:absolute;top:10px;right:12px;border:0;background:rgba(255,255,255,.18);color:#fff;width:34px;height:34px;border-radius:50%;font-size:18px;cursor:pointer}' +
    '.eh-mp-liste{padding:14px 18px 4px}' +
    '.eh-mp-m{padding:14px 16px;border-radius:16px;background:#f5f4fc;border:1px solid rgba(90,99,176,.18);margin-bottom:12px}' +
    '.eh-mp-m.eski{background:#f8fafc;border-color:rgba(28,53,99,.08)}' +
    '.eh-mp-m .z{font-size:12.5px;color:#64748b;font-weight:700}.eh-mp-m .z b{color:#5a63b0}' +
    '.eh-mp-m p{margin:6px 0 0;font-size:16px;line-height:1.5;color:#1e293b;white-space:pre-line;overflow-wrap:anywhere}' +
    '.eh-mp-t{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px}.eh-mp-t span{font-size:12.5px;color:#64748b;font-weight:700;margin-right:2px}' +
    '.eh-mp-t button{font-size:20px;line-height:1;border:1.5px solid rgba(28,53,99,.12);background:#fff;border-radius:99px;padding:6px 10px;cursor:pointer;transition:transform .15s}' +
    '.eh-mp-t button:hover{transform:scale(1.12)}.eh-mp-t button.on{border-color:#5a63b0;background:#ebe9fb;transform:scale(1.1)}' +
    '.eh-mp-t .iletildi{font-size:12.5px;color:#166534;font-weight:750}' +
    '.eh-mp-c{margin-top:10px}.eh-mp-c textarea{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:15px;line-height:1.45;padding:10px 12px;border-radius:12px;border:1.5px solid rgba(90,99,176,.3);background:#fff;resize:vertical;min-height:46px}' +
    '.eh-mp-c textarea:focus{outline:none;border-color:#5a63b0;box-shadow:0 0 0 3px rgba(90,99,176,.18)}' +
    '.eh-mp-c .sat{display:flex;align-items:center;gap:8px;margin-top:6px}.eh-mp-c .sat small{flex:1;color:#64748b;font-size:12px}' +
    '.eh-mp-c button{font:inherit;font-size:14px;font-weight:800;border:0;cursor:pointer;border-radius:999px;padding:7px 16px;background:#5a63b0;color:#fff}.eh-mp-c button:disabled{opacity:.45;cursor:default}' +
    '.eh-mp-c .ac{background:none;color:#5a63b0;padding:4px 2px;font-size:14px;text-decoration:underline}' +
    '.eh-mp-cv{margin-top:10px;padding:9px 12px;border-radius:12px;background:#fff;border:1px dashed rgba(90,99,176,.35);font-size:14.5px;color:#334155;white-space:pre-line;overflow-wrap:anywhere}.eh-mp-cv b{display:block;font-size:12px;color:#5a63b0}' +
    '.eh-mp-ht{display:flex;align-items:center;gap:8px;margin-top:8px;padding:7px 12px;border-radius:12px;background:#fef9c3;border:1px solid #fde68a;font-size:13.5px;font-weight:700;color:#713f12}' +
    '.eh-emo{height:3.4em;width:auto;vertical-align:-1.25em;display:inline-block;margin:-.1em .05em}.eh-mp-t button .eh-emo{height:1.9em;vertical-align:-.55em;margin:-.3em -.1em}.eh-mp-bas .zarf .eh-emo{height:1.6em;margin:0}.eh-mp-ht .e .eh-emo{height:2em;vertical-align:-.6em}.eh-mp-bas h2 .eh-emo,.eh-mp-ht .e+span .eh-emo{height:1.9em;vertical-align:-.55em;margin:-.3em 0}' +
    '.eh-mp-ht .e{font-size:26px;line-height:1}.eh-mp-ht.yeni .e{animation:ehMpZ .9s ease 2}' +
    '.eh-mp-alt{padding:4px 18px 18px;text-align:center}.eh-mp-alt button{font:inherit;font-size:16px;font-weight:800;border:0;cursor:pointer;border-radius:999px;padding:12px 28px;background:#5a63b0;color:#fff}' +
    '.eh-mp-alt button:hover,.eh-mp-alt button:focus-visible{background:#474f99;outline:none}' +
    '.eh-mp-m.ben{background:#f0fdf4;border-color:rgba(22,101,52,.2)}.eh-mp-m.ben .z b{color:#166534}' +
    '.eh-mp-alt .ikinci{background:#fff;color:#5a63b0;border:1.5px solid rgba(90,99,176,.35);margin:0 6px 8px}.eh-mp-alt .ikinci:hover,.eh-mp-alt .ikinci:focus-visible{background:#f5f4fc}' +
    '.eh-mp-yaz{padding:16px 18px 6px}.eh-mp-yaz textarea{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;line-height:1.5;padding:12px 14px;border-radius:14px;border:1.5px solid rgba(90,99,176,.3);resize:vertical;min-height:110px}' +
    '.eh-mp-yaz textarea:focus{outline:none;border-color:#5a63b0;box-shadow:0 0 0 3px rgba(90,99,176,.18)}.eh-mp-yaz small{display:block;margin-top:6px;color:#64748b;font-size:12.5px}' +
    '.eh-mp-yaz .tamam{margin:6px 0 10px;padding:14px;border-radius:14px;background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;font-weight:750;text-align:center;font-size:15px}' +
    '@keyframes ehMpA{from{opacity:0}}@keyframes ehMpK{from{opacity:0;transform:translateY(24px) scale(.92)}}@keyframes ehMpZ{0%,100%{transform:rotate(0)}25%{transform:rotate(-12deg)}75%{transform:rotate(12deg)}}' +
    '@media (max-width:420px){.eh-mp-t button{font-size:18px;padding:5px 8px}.eh-mp-t span{width:100%}.eh-mp-bas h2{font-size:18px}}' +
    '@media (prefers-reduced-motion:reduce){.eh-mp,.eh-mp-kutu,.eh-mp-bas .zarf{animation:none}}' +
    '@media print{.eh-serit,.eh-kim,.eh-gozlem,.eh-mp{display:none}}';

  var $menu = null, $sag = null, $giris = [], $serit = null, $kim = null, $altCikis = null, $gozlem = null;
  function hazirla() {
    if (!document.getElementById('eh-oturum-stil')) {
      var st = document.createElement('style'); st.id = 'eh-oturum-stil'; st.textContent = STIL; document.head.appendChild(st);
    }
    $menu = document.querySelector('.eh-menu[data-eh-oturum]') || document.querySelector('.eh-menu');   // birden çok çubuk varsa işaretli olan
    if ($menu && !$menu.parentNode.classList.contains('eh-sag')) {   // [menü][ad düğmesi] yan yana; menü sayfanın kendi işi
      var sag = document.createElement('div'); sag.className = 'eh-sag';
      $menu.parentNode.insertBefore(sag, $menu); sag.appendChild($menu); $sag = sag;
    } else if ($menu) $sag = $menu.parentNode;
    // giriş yapılınca gizlenecek bağlantılar: "Veli Girişi" / "Giriş yap" (data-eh-giris ya da /veli/ vurgulu bağlantı)
    if ($menu) $giris = Array.prototype.slice.call($menu.querySelectorAll('[data-eh-giris], a.eh-vurgu[href="/veli/"]'));
    document.addEventListener('click', function (e) {
      if ($kim && !$kim.contains(e.target)) menuKapat();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menuKapat(true); });
    window.addEventListener('storage', function (e) { if (e.key === K) { siniflar(); ciz(); } });   // başka sekmede giriş/çıkış
  }
  function menuKapat(odak) {
    if (!$kim) return;
    var m = $kim.querySelector('.eh-kim-menu'), d = $kim.querySelector('.eh-kim-dugme');
    if (m.hidden) return;
    m.hidden = true; d.setAttribute('aria-expanded', 'false');
    if (odak) d.focus();
  }
  function denemeKipi() { try { return !!(sessionStorage.getItem('eh-lgs-deneme') && sessionStorage.getItem('eh-og-token')); } catch (e) { return false; } }
  function ciz() {
    var o = denemeKipi() ? null : oku(), g = gorunumu(o);
    $giris.forEach(function (a) { a.hidden = !!o; });
    // ad düğmesi + menü
    if ($kim) { $kim.remove(); $kim = null; }
    if (o && $menu) {
      var diger = g === 'veli' ? 'ogrenci' : 'veli';
      $kim = document.createElement('div'); $kim.className = 'eh-kim';
      $kim.innerHTML = '<button type="button" class="eh-kim-dugme" aria-haspopup="true" aria-expanded="false">' +
        simge(g, 24) + '<span>' + esc(o.ad || 'Hesabım') + '</span>' + (okunmamis().length ? '<i class="eh-mnokta" title="Okunmamış mesaj"></i>' : '') + '<span aria-hidden="true">▾</span></button>' +
        '<div class="eh-kim-menu" hidden><div class="baslik"><b>' + esc(o.ad || '') + (o.sinif ? ' · ' + esc(sinifYaz(o)) : '') + '</b>' +
        (g === 'veli' ? 'Veli görünümündesiniz' : 'Öğrenci görünümündesin') + '</div>' +
        (ogretmenHesabi(o) ? '<div class="eh-duzey"><span>👨‍🏫 Sınıf düzeyi</span>' + [5, 6, 7, 8].map(function (n) {
          return '<button type="button" data-duzey="' + n + '"' + (sinifNo(o) === n ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + n + '</button>'; }).join('') + '</div>' : '') +
        '<button type="button" data-g="' + diger + '">' + simge(diger, 26) + (diger === 'veli' ? 'Veli görünümüne geç' : 'Öğrenci görünümüne geç') + '</button>' +
        (disari(o) ? '' : '<button type="button" data-mesajlar>💌 Eray Hocam\'dan mesajlar' + (okunmamis().length ? '<span class="eh-msay">' + okunmamis().length + '</span>' : '') + '</button>' +
        '<button type="button" data-hocayaz>✍️ Eray Hocam\'a yaz</button>') +
        '<button type="button" class="cikis" data-cikis>↩ Çıkış yap</button></div>';
      $sag.appendChild($kim);
      var d = $kim.querySelector('.eh-kim-dugme'), m = $kim.querySelector('.eh-kim-menu');
      d.onclick = function () { var ac = m.hidden; m.hidden = !ac; d.setAttribute('aria-expanded', String(ac)); if (ac) m.querySelector('button').focus(); };
      m.querySelector('[data-g]').onclick = function () { gorunum(diger); };
      m.querySelector('[data-cikis]').onclick = function () { cikis(); };
      if (!disari(o)) m.querySelector('[data-mesajlar]').onclick = function () { menuKapat(); mesajPencere(null); };
      if (!disari(o)) m.querySelector('[data-hocayaz]').onclick = function () { menuKapat(); yazPencere(); };
      Array.prototype.forEach.call(m.querySelectorAll('[data-duzey]'), function (b) { b.onclick = function () { duzeyDegistir(+b.getAttribute('data-duzey'), b); }; });
    }
    // görünüm şeridi (üst menünün hemen altında)
    if ($serit) { $serit.remove(); $serit = null; }
    if (o) {
      var ust = ($menu && $menu.closest('.eh-ust-sar')) || document.querySelector('.eh-ust-sar');
      $serit = document.createElement('div'); $serit.className = 'eh-serit';
      var sinif = o.sinif ? ' (' + esc(sinifYaz(o)) + ')' : '';
      $serit.innerHTML = g === 'veli'
        ? '<div class="veli" role="status">' + simge('veli', 30) + '<span class="yazi"><b>' + esc(ilgi(o.ad || 'Öğrenci')) + '</b>' + sinif + ' velisi olarak görüntülüyorsunuz.</span><button type="button" data-g="ogrenci">Öğrenci görünümüne geç</button></div>'
        : '<div class="ogrenci" role="status">' + simge('ogrenci', 30) + '<span class="yazi"><b>' + esc(o.ad || 'Öğrenci') + '</b>' + sinif + ' olarak girdin.</span><button type="button" data-g="veli">Veli görünümüne geç</button></div>';
      $serit.querySelector('[data-g]').onclick = function () { gorunum(this.getAttribute('data-g')); };
      if (ust && ust.parentNode) ust.parentNode.insertBefore($serit, ust.nextSibling);
      else document.body.insertBefore($serit, document.body.firstChild);
    }
    // 👁 simülasyon çubuğu (sayfanın altında sabit; her sayfada aynı)
    if ($gozlem) { $gozlem.remove(); $gozlem = null; }
    document.documentElement.classList.toggle('eh-gozlemde', gozlemde(o));
    if (gozlemde(o) && document.body) {
      var digerG = g === 'veli' ? 'ogrenci' : 'veli';
      $gozlem = document.createElement('div'); $gozlem.className = 'eh-gozlem'; $gozlem.setAttribute('role', 'status');
      $gozlem.innerHTML = '<span>👁 <b>Simülasyon</b> · ' + esc(o.ad_soyad || o.ad || '') + (o.sinif ? ' (' + esc(sinifYaz(o)) + ')' : '') + ' · ' +
        (g === 'veli' ? '👨‍👩‍👧 veli gözünden' : '🎒 öğrenci gözünden') + '</span><span class="not">Hiçbir şey kaydedilmez, giriş kaydına yazılmaz.</span>' +
        '<button type="button" class="ikinci" data-g="' + digerG + '">' + (digerG === 'veli' ? '👨‍👩‍👧 Veli gözüne geç' : '🎒 Öğrenci gözüne geç') + '</button>' +
        '<button type="button" data-cikis>Simülasyondan çık</button>';
      $gozlem.querySelector('[data-g]').onclick = function () { gorunum(this.getAttribute('data-g')); };
      $gozlem.querySelector('[data-cikis]').onclick = function () { cikis(); };
      document.body.appendChild($gozlem);
    }
    // alt bilgide çıkış
    if ($altCikis) { $altCikis.remove(); $altCikis = null; }
    var alt = document.querySelector('.eh-alt span');
    if (o && alt) {
      $altCikis = document.createElement('span');
      $altCikis.innerHTML = ' · <a href="/" data-cikis>Çıkış yap</a>';
      $altCikis.querySelector('a').onclick = function (e) { e.preventDefault(); cikis(); };
      alt.appendChild($altCikis);
    }
  }

  // ---------------- 💌 Eray Hocam'dan mesaj (araclar/mesaj_sema.sql; öğretmen sayfası › Mesajlar) ----------------
  // Girişli kişi her sayfada: okunmamış mesaj varsa pencere açılır. Kapatınca / tepki verince "okundu" yazılır.
  // Okunmamış yoksa 3 dakikada bir sorulur (sessionStorage). Simülasyonda okundu kaydedilmez; aynı oturumda yeniden açılmasın diye gösterilenler saklanır.
  var MESAJ = null, KMY = 'eh-mesaj-yokla', KMG = 'eh-mesaj-gosterilen', TEPKI = ['👍', '❤️', '💪', '🙏', '😊', ':turkkalbi:'];
  // Türk kalbi (14.12.2026): metinde ve tepkide ':turkkalbi:' diye saklanır, resim olarak gösterilir
  var TK = ':turkkalbi:', TK_IMG = '<img class="eh-emo" src="/ortak/emoji/turk-kalbi.png?v=2" alt="Türk kalbi" title="Türk kalbi">';
  function emo(s) { return esc(s).split(TK).join(TK_IMG); }
  function emoAd(t) { return t === TK ? 'Türk kalbi' : t; }
  function gosterilen() { try { return JSON.parse(sessionStorage.getItem(KMG) || '[]'); } catch (e) { return []; } }
  function okunmamis() { var g = gozlemde() ? gosterilen() : []; return (MESAJ || []).filter(function (m) { return (!m.okundu || m.hoca_yeni) && g.indexOf(m.id) < 0; }); }
  function mesajYokla(zorla) {
    var o = oku();
    if (!o || denemeKipi()) { MESAJ = null; return; }
    try {
      var c = JSON.parse(sessionStorage.getItem(KMY) || 'null');
      if (!zorla && c && c.tok === o.token.slice(0, 8) && c.n === 0 && Date.now() - c.t < 180000) return;
    } catch (e) {}
    rpc('ogrenci_mesajlar', { p_token: o.token }).then(function (l) {
      if (!l || !oku() || oku().token !== o.token) return;
      MESAJ = l;
      var y = okunmamis();
      try { sessionStorage.setItem(KMY, JSON.stringify({ t: Date.now(), tok: o.token.slice(0, 8), n: y.length })); } catch (e) {}
      ciz();
      if (y.length) mesajPencere(y);
    }).catch(function () {});
  }
  function mesajTarih(z) {
    var d = new Date(z), g = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(z).setHours(0, 0, 0, 0)) / 864e5);
    var saat = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    return g <= 0 ? 'Bugün ' + saat : g === 1 ? 'Dün ' + saat : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + ' ' + saat;
  }
  // Yazılı cevap: her mesaja bir kez, en çok 300 karakter (sunucu da denetler); önce "Cevap yaz" bağlantısı, dokununca kutu açılır
  function cevapHtml(m, veli) {
    if (m.cevaplandi) return m.cevap ? '<div class="eh-mp-cv"><b>' + (veli ? 'Cevabınız' : 'Cevabın') + '</b>' + emo(m.cevap) + '</div>' +
      (m.hoca_tepki ? '<div class="eh-mp-ht' + (m.hoca_yeni ? ' yeni' : '') + '"><span class="e" aria-hidden="true">' + emo(m.hoca_tepki) + '</span><span>Eray Hocam ' + (veli ? 'cevabınıza' : 'cevabına') + ' ' + emo(m.hoca_tepki) + ' ile karşılık verdi</span></div>' : '') : '';
    return '<div class="eh-mp-c"><button type="button" class="ac" data-cac>✏️ ' + (veli ? 'Eray Hocam\'a cevap yazın' : 'Eray Hocam\'a cevap yaz') + '</button>' +
      '<div data-ckutu hidden><textarea maxlength="300" rows="2" placeholder="' + (veli ? 'Cevabınızı yazın…' : 'Cevabını yaz…') + '"></textarea>' +
      '<div class="sat"><small>Her mesaja bir kez cevap yazılabilir · <span data-csay>0</span>/300</small><button type="button" data-cgonder disabled>Gönder</button></div></div></div>';
  }
  // ✍️ Eray Hocam'a yaz (19.12.2026): öğrencinin kendiliğinden mesajı (yon 'ogrenci'; ≤300, günlük sınır yok — 21.12.2026). Listede yeşil "Sen" kartı.
  function benimKart(m, veli) {
    return '<div class="eh-mp-m ben" data-id="' + m.id + '"><div class="z"><b>' + (veli ? 'Siz → Eray Hocam' : 'Sen → Eray Hocam') + '</b> · ' + esc(mesajTarih(m.gonderildi)) + '</div><p>' + emo(m.cevap || '') + '</p>' +
      (m.hoca_tepki ? '<div class="eh-mp-ht' + (m.hoca_yeni ? ' yeni' : '') + '"><span class="e" aria-hidden="true">' + emo(m.hoca_tepki) + '</span><span>Eray Hocam ' + (veli ? 'mesajınıza' : 'mesajına') + ' ' + emo(m.hoca_tepki) + ' ile karşılık verdi</span></div>' : '') + '</div>';
  }
  function yazPencere() {
    var o = oku(); if (!o) return;
    if ($mp) { $mp.remove(); $mp = null; }
    var veli = gorunumu(o) === 'veli';
    $mp = document.createElement('div'); $mp.className = 'eh-mp'; $mp.setAttribute('role', 'dialog'); $mp.setAttribute('aria-modal', 'true'); $mp.setAttribute('aria-label', 'Eray Hocam\'a yaz');
    $mp.innerHTML = '<div class="eh-mp-kutu"><div class="eh-mp-bas"><button type="button" class="eh-mp-kapat" aria-label="Kapat">✕</button><span class="zarf" aria-hidden="true">✍️</span><h2>Eray Hocam\'a ' + (veli ? 'yazın' : 'yaz') + '</h2>' +
      '<p>' + (veli ? 'Mesajınızı yalnız Eray Hocam görür.' : 'Mesajını yalnız Eray Hocam görür.') + '</p></div>' +
      '<div class="eh-mp-yaz"><textarea maxlength="300" placeholder="' + (veli ? 'Mesajınızı yazın…' : 'Sorunu, isteğini ya da aklındakini yaz…') + '"></textarea>' +
      '<small><span data-say>0</span>/300</small></div>' +
      '<div class="eh-mp-alt"><button type="button" class="ikinci" data-vazgec>Vazgeç</button><button type="button" data-gonder disabled>Gönder</button></div></div>';
    document.body.appendChild($mp);
    var onceki = document.activeElement, $ta = $mp.querySelector('textarea'), $g = $mp.querySelector('[data-gonder]'), $say = $mp.querySelector('[data-say]'), gitti = false;
    var kapat = function () {
      if (!$mp) return;
      if (!gitti && $ta.value.trim() && !confirm(veli ? 'Mesajınızı göndermediniz. Yine de kapatılsın mı?' : 'Mesajını göndermedin. Yine de kapatılsın mı?')) return;
      $mp.remove(); $mp = null; document.removeEventListener('keydown', tus);
      try { if (onceki && onceki.focus) onceki.focus(); } catch (e) {}
    };
    var tus = function (e) { if (e.key === 'Escape') kapat(); };
    document.addEventListener('keydown', tus);
    $mp.querySelector('.eh-mp-kapat').onclick = kapat;
    $mp.querySelector('[data-vazgec]').onclick = kapat;
    $mp.onclick = function (e) { if (e.target === $mp) kapat(); };
    $ta.oninput = function () { $say.textContent = $ta.value.length; $g.disabled = !$ta.value.trim(); };
    $g.onclick = function () {
      var metin = $ta.value.trim(); if (!metin) return;
      $g.disabled = true; $ta.disabled = true; $g.textContent = 'Gönderiliyor…';
      rpc('ogrenci_hocaya_yaz', { p_token: o.token, p_metin: metin, p_gorunum: gorunumu(o) }).then(function (s) {
        if (s === 'tamam') {
          gitti = true; MESAJ = null;   // menüden açılınca yeniden yüklensin (kendi mesajı da listede)
          $mp.querySelector('.eh-mp-yaz').innerHTML = '<div class="tamam">✓ Eray Hocam\'a iletildi!<br><span style="font-weight:600;font-size:13.5px">' + (veli ? 'Hocamız görünce size dönecek.' : 'Hocan görünce sana dönecek.') + '</span></div>';
          $mp.querySelector('.eh-mp-alt').innerHTML = '<button type="button" data-tamam>Tamam</button>';
          $mp.querySelector('[data-tamam]').onclick = kapat; $mp.querySelector('[data-tamam]').focus();
        } else {
          $g.disabled = false; $ta.disabled = false; $g.textContent = 'Gönder';
          alert(s === null ? 'Oturumun bitmiş; yeniden giriş yap.' : 'Gönderilemedi.');
        }
      }).catch(function () { $g.disabled = false; $ta.disabled = false; $g.textContent = 'Gönder'; alert('Gönderilemedi. Bağlantını kontrol edip yeniden dene.'); });
    };
    $ta.focus();
  }
  var $mp = null;
  function mesajPencere(yeni) {   // yeni: okunmamışlar (kendiliğinden açılış) | null (menüden: hepsi)
    var o = oku(); if (!o) return;
    if ($mp) { $mp.remove(); $mp = null; }
    if (!yeni && MESAJ === null) { rpc('ogrenci_mesajlar', { p_token: o.token }).then(function (l) { MESAJ = l || []; mesajPencere(null); }).catch(function () {}); return; }
    var L = yeni || MESAJ || [], veli = gorunumu(o) === 'veli', ad = String(o.ad || '').split(' ')[0];
    var yalnizTepki = yeni && L.every(function (m) { return m.okundu && m.hoca_yeni; });   // yeni mesaj yok, yalnız hocanın emojisi
    var neye = yalnizTepki && L[0].yon === 'ogrenci' ? 'mesajına' : 'cevabına';
    var baslik = yalnizTepki ? (L.length === 1 ? 'Eray Hocam ' + (veli ? esc(ad) + '\'nın ' + neye : neye) + ' ' + emo(L[0].hoca_tepki) + ' dedi!' : 'Eray Hocam cevaplarına karşılık verdi!')
      : yeni ? (veli ? 'Eray Hocam\'dan ' + esc(ad) + ' için mesaj var!' : 'Eray Hocam\'dan mesajın var!') : 'Eray Hocam\'dan mesajlar';
    var alt = yalnizTepki ? '' : yeni ? (L.length > 1 ? L.length + ' yeni mesaj' : (veli ? 'Öğretmeninin mesajı' : 'Sana özel bir mesaj')) : (L.length ? 'Son mesajlar' : '');
    $mp = document.createElement('div'); $mp.className = 'eh-mp'; $mp.setAttribute('role', 'dialog'); $mp.setAttribute('aria-modal', 'true'); $mp.setAttribute('aria-label', 'Eray Hocam\'dan mesaj');
    $mp.innerHTML = '<div class="eh-mp-kutu"><div class="eh-mp-bas"><button type="button" class="eh-mp-kapat" aria-label="Kapat">✕</button><span class="zarf" aria-hidden="true">' + (yalnizTepki && L.length === 1 ? emo(L[0].hoca_tepki) : '💌') + '</span><h2>' + baslik + '</h2>' + (alt ? '<p>' + alt + '</p>' : '') + '</div>' +
      '<div class="eh-mp-liste">' + (L.length ? L.map(function (m) {
        if (m.yon === 'ogrenci') return benimKart(m, veli);
        return '<div class="eh-mp-m' + (!yeni && m.okundu ? ' eski' : '') + '" data-id="' + m.id + '"><div class="z"><b>Eray Hocam</b> · ' + esc(mesajTarih(m.gonderildi)) + '</div><p>' + emo(m.metin) + '</p>' +
          '<div class="eh-mp-t"><span>' + (veli ? 'Tepki:' : 'Hocana tepki ver:') + '</span>' + TEPKI.map(function (t) { return '<button type="button" data-t="' + t + '" class="' + (m.tepki === t ? 'on' : '') + '" aria-label="' + emoAd(t) + '">' + emo(t) + '</button>'; }).join('') + '<em class="iletildi"></em></div>' +
          cevapHtml(m, veli) + '</div>';
      }).join('') : '<p style="text-align:center;color:#64748b;margin:10px 0 18px">Henüz mesaj yok.</p>') + '</div>' +
      '<div class="eh-mp-alt">' + (yeni ? '' : '<button type="button" class="ikinci" data-hocayaz>✍️ Eray Hocam\'a ' + (veli ? 'yazın' : 'yaz') + '</button>') + '<button type="button" data-tamam>' + (yalnizTepki ? 'Gördüm ✓' : yeni ? 'Okudum, teşekkürler ✓' : 'Kapat') + '</button></div></div>';
    document.body.appendChild($mp);
    var onceki = document.activeElement;
    var kapat = function () {
      if (!$mp) return;
      var yarim = Array.prototype.some.call($mp.querySelectorAll('.eh-mp-c textarea'), function (t) { return !t.disabled && t.value.trim(); });
      if (yarim && !confirm('Yazdığın cevabı göndermedin. Yine de kapatılsın mı?')) return;
      $mp.remove(); $mp = null; document.removeEventListener('keydown', tus);
      if (yeni) {
        var idler = L.map(function (m) { return m.id; });
        L.forEach(function (m) { m.okundu = m.okundu || new Date().toISOString(); m.hoca_yeni = false; });
        if (gozlemde()) { try { sessionStorage.setItem(KMG, JSON.stringify(gosterilen().concat(idler))); } catch (e) {} }
        rpc('ogrenci_mesaj_okundu', { p_token: o.token, p_ids: idler, p_gorunum: gorunumu(o) }).catch(function () {});
        try { sessionStorage.setItem(KMY, JSON.stringify({ t: Date.now(), tok: o.token.slice(0, 8), n: 0 })); } catch (e) {}
      }
      ciz();
      try { if (onceki && onceki.focus) onceki.focus(); } catch (e) {}
    };
    var tus = function (e) { if (e.key === 'Escape') kapat(); };
    document.addEventListener('keydown', tus);
    $mp.querySelector('.eh-mp-kapat').onclick = kapat;
    $mp.querySelector('[data-tamam]').onclick = kapat;
    var $hy = $mp.querySelector('[data-hocayaz]'); if ($hy) $hy.onclick = function () { kapat(); if (!$mp) yazPencere(); };
    $mp.onclick = function (e) { if (e.target === $mp) kapat(); };
    $mp.querySelectorAll('.eh-mp-m:not(.ben)').forEach(function (k) {
      var id = +k.dataset.id, m = L.filter(function (x) { return x.id === id; })[0];
      k.querySelectorAll('[data-t]').forEach(function (b) {
        b.onclick = function () {
          var t = m.tepki === b.dataset.t ? '' : b.dataset.t;
          m.tepki = t || null;
          k.querySelectorAll('[data-t]').forEach(function (x) { x.classList.toggle('on', x.dataset.t === t); });
          var bilgi = k.querySelector('.iletildi'); bilgi.textContent = '';
          rpc('ogrenci_mesaj_tepki', { p_token: o.token, p_id: id, p_tepki: t, p_gorunum: gorunumu(o) })
            .then(function () { bilgi.textContent = t ? 'Eray Hocam\'a iletildi ✓' : ''; }).catch(function () { bilgi.textContent = 'İletilemedi'; });
        };
      });
      var $c = k.querySelector('.eh-mp-c');
      if ($c) {
        var $ta = $c.querySelector('textarea'), $g = $c.querySelector('[data-cgonder]'), $say = $c.querySelector('[data-csay]');
        $c.querySelector('[data-cac]').onclick = function () { this.hidden = true; $c.querySelector('[data-ckutu]').hidden = false; $ta.focus(); };
        $ta.oninput = function () { $say.textContent = $ta.value.length; $g.disabled = !$ta.value.trim(); };
        $g.onclick = function () {
          var metin = $ta.value.trim(); if (!metin) return;
          $g.disabled = true; $ta.disabled = true; $g.textContent = 'Gönderiliyor…';
          rpc('ogrenci_mesaj_cevap', { p_token: o.token, p_id: id, p_metin: metin, p_gorunum: gorunumu(o) }).then(function (s) {
            if (s === 'tamam' || s === 'var') {
              if (s === 'tamam') { m.cevap = metin; } m.cevaplandi = true;
              var veli = gorunumu(o) === 'veli', yer = document.createElement('div');
              yer.innerHTML = cevapHtml(m, veli) + (s === 'tamam' ? '<div class="iletildi" style="margin-top:6px;font-size:12.5px;color:#166534;font-weight:750">Eray Hocam\'a iletildi ✓</div>' : '');
              $c.replaceWith.apply($c, Array.prototype.slice.call(yer.childNodes));
            } else {
              $g.disabled = false; $ta.disabled = false; $g.textContent = 'Gönder';
              alert('Gönderilemedi.');
            }
          }).catch(function () { $g.disabled = false; $ta.disabled = false; $g.textContent = 'Gönder'; alert('Gönderilemedi. Bağlantını kontrol edip yeniden dene.'); });
        };
      }
    });
    $mp.querySelector('[data-tamam]').focus();
  }

  window.EHOturum = { yenile: duyur, oku: oku, giris: giris, cikis: cikis, gorunum: gorunum, misafir: misafir, misafirMi: misafirMi,
                      gorunumu: function () { return gorunumu(oku()); }, sinifNo: function () { return sinifNo(oku()); }, disari: function () { return disari(oku()); }, sinifYaz: function () { var o = oku(); return o ? sinifYaz(o) : ''; }, ilgi: ilgi, rpc: rpc,
                      misafirAd: misafirAd, misafirAdYaz: misafirAdYaz, misafirKaydet: misafirKaydet, gozlemde: function () { return gozlemde(); },
                      etkin: sureEtkin, videoKaydet: videoKaydet };   // etkin(): video oynarken süre sayımı durmasın
  siniflar();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { hazirla(); ciz(); iz('sayfa'); sureBasla(); canliGonder(); mesajYokla(); if (anaSayfada()) gorevBak(); });
  else { hazirla(); ciz(); iz('sayfa'); sureBasla(); canliGonder(); mesajYokla(); if (anaSayfada()) gorevBak(); }
  window.addEventListener('hashchange', function () { sureGonder(); iz('sayfa'); sureBasla(); canliGonder(); });
})();
