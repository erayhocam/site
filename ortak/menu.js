/* Eray Hocam · ortak bölüm menüsü (05.12.2026).
   Üst çubuğun (.eh-ust) sağına "☰ Menü" düğmesi ekler; açılınca bütün bölümler listelenir, bulunulan bölüm işaretlidir.
   Sayfanın kendi düğmeleri (giriş, ad düğmesi, Yazdır, Alıştırmalar…) olduğu gibi kalır; düğme onların sağına gelir.
   Telefonda (≤640 px) yalnız ☰ simgesi görünür.
   Yükleme: </body> öncesinde  <script src="/ortak/menu.js?v=1" defer></script>
     erayhocam-site: ana sayfa, calisma, lgs ve araclar/seo_sayfalar.py'nin ürettiği /ingilizce/ ve /kelimeler/ sayfaları
     sinav-hazirlik: index.html (deneme sayfaları bundan üretilir), odev/index.html
     veli-bilgilendirme-portal: index.html
   Öğretmen sayfası, oyun sayfası ve 404 sayfaları (bütün bölümler zaten sayfada düğme olarak var) bilerek yüklemez. Bölüm eklenince yalnız BOLUMLER'i değiştir, ?v= sürümünü artır. */
(function () {
  var BOLUMLER = [
    ['/', '🏠', 'Ana sayfa'],
    ['/ingilizce/', '📘', 'Konu Anlatımları'],
    ['/kelimeler/', '📖', 'Kelime Listeleri'],
    ['/videolar/', '🎬', 'Video Dersler'],
    ['/calisma/', '📝', 'Alıştırmalar'],
    ['/sinav/', '✏️', 'Sınava Hazırlık'],
    ['/lgs/', '🧭', 'LGS Yolculuğu'],
    ['/sinav/odev/', '📷', 'Ödev Gönder'],
    ['/veli/', '👨‍👩‍👧', 'Veli Portalı']
  ];
  var SIMGE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>';
  var STIL = '' +
    '.eh-ust-sag{display:flex;align-items:center;gap:6px;min-width:0}' +
    '.eh-ust-sag .eh-menu a{white-space:nowrap}' +
    '.eh-sik1 .eh-kim-dugme>span:not([aria-hidden]),.eh-sik2 .eh-marka-ad{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    '.eh-sik1 .eh-kim-dugme{padding-right:10px}' +
    '.eh-sik3{flex-wrap:wrap}.eh-sik3 .eh-ust-sag{flex-wrap:wrap;justify-content:flex-end;margin-left:auto}' +
    '.eh-bolum{position:relative;flex:none}' +
    '.eh-bolum-dugme{font:inherit;font-size:14px;font-weight:700;display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 14px 0 12px;' +
      'border-radius:999px;border:1px solid var(--eh-cizgi,#dfe5ec);background:rgba(255,255,255,.72);color:var(--eh-lacivert,#1c3563);cursor:pointer;line-height:1}' +
    '.eh-bolum-dugme svg{display:block;flex:none}' +
    '.eh-bolum-dugme:hover,.eh-bolum-dugme[aria-expanded="true"]{background:#fff;border-color:var(--eh-petrol,#3d8aa6)}' +
    '.eh-bolum-dugme:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(61,138,166,.45)}' +
    '.eh-bolum-menu{position:absolute;right:0;top:calc(100% + 10px);min-width:236px;background:#fff;border-radius:16px;' +
      'box-shadow:var(--eh-golge-ust,0 12px 32px rgba(28,53,99,.18));padding:8px;z-index:60;display:flex;flex-direction:column;gap:2px;text-align:left}' +
    '.eh-bolum-menu[hidden]{display:none}' +
    '.eh-bolum-menu a{display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:10px;font-size:15px;font-weight:650;' +
      'color:var(--eh-yazi,#1f2a37);text-decoration:none;white-space:nowrap}' +
    '.eh-bolum-menu a span{width:1.4em;text-align:center;flex:none}' +
    '.eh-bolum-menu a:hover,.eh-bolum-menu a:focus-visible{background:rgba(28,53,99,.07);outline:none}' +
    '.eh-bolum-menu a[aria-current="page"]{background:var(--eh-petrol-acik,#e3f0f4);color:var(--eh-petrol-koyu,#2a6378)}' +
    '@media (max-width:640px){.eh-bolum-dugme{width:38px;padding:0;justify-content:center}.eh-bolum-dugme b{display:none}}' +
    // çok dar telefonlarda (≤360 px) çubuktaki boşluklar biraz daralır ki marka, sayfanın düğmesi ve ☰ tek satıra sığsın
    '@media (max-width:360px){.eh-ust{gap:8px}.eh-ust-sag{gap:4px}.eh-marka{gap:7px}.eh-marka-ad{font-size:17px}.eh-menu a{padding:7px 8px}.eh-bolum-dugme{width:34px;height:34px}}' +
    '@media print{.eh-bolum{display:none}}';

  function burada(yol) {
    var p = location.pathname;
    if (yol === '/') return p === '/' || p === '/index.html';
    if (yol === '/sinav/' && p.indexOf('/sinav/odev') === 0) return false;   // Ödev Gönder ayrı bir sayfa
    return p.indexOf(yol) === 0;
  }
  var acik = [];
  function kapat(odak) {
    acik.forEach(function (k) {
      if (k.m.hidden) return;
      k.m.hidden = true; k.d.setAttribute('aria-expanded', 'false');
      if (odak) k.d.focus();
    });
  }
  function kur(ust, n) {
    if (ust.querySelector('.eh-bolum')) return;
    var kap = document.createElement('div'); kap.className = 'eh-bolum';
    var d = document.createElement('button');
    d.type = 'button'; d.className = 'eh-bolum-dugme'; d.title = 'Bölümler';
    d.setAttribute('aria-expanded', 'false'); d.setAttribute('aria-controls', 'eh-bolum-' + n); d.setAttribute('aria-label', 'Bölümler menüsü');
    d.innerHTML = SIMGE + '<b>Menü</b>';
    var m = document.createElement('nav');
    m.className = 'eh-bolum-menu'; m.id = 'eh-bolum-' + n; m.hidden = true; m.setAttribute('aria-label', 'Bölümler');
    m.innerHTML = BOLUMLER.map(function (b) {
      return '<a href="' + b[0] + '"' + (burada(b[0]) ? ' aria-current="page"' : '') + '><span aria-hidden="true">' + b[1] + '</span>' + b[2] + '</a>';
    }).join('');
    kap.appendChild(d); kap.appendChild(m);
    // sağdaki grup (sayfanın menüsü ya da oturum.js'in .eh-sag'ı) ile düğme yan yana dursun; çubuk "solda marka, sağda düğmeler" kalır
    var sag = ust.lastElementChild, g = null;
    if (sag && ust.children.length > 1) {
      g = document.createElement('div'); g.className = 'eh-ust-sag';
      ust.insertBefore(g, sag); g.appendChild(sag); g.appendChild(kap);
    } else ust.appendChild(kap);
    d.addEventListener('click', function () {
      var ac = m.hidden; kapat(); m.hidden = !ac; d.setAttribute('aria-expanded', ac ? 'true' : 'false');
      if (ac) { var a = m.querySelector('a'); try { if (a && d.matches(':focus-visible')) a.focus(); } catch (e) {} }
    });
    acik.push({ d: d, m: m, kap: kap });
    if (g) izle(ust, g);
  }
  // Çubuk sığmıyorsa (dar telefon, uzun öğrenci adı, sayfanın kendi düğmeleri) adım adım daraltılır:
  //   eh-sik1: ad düğmesinde yalnız simge (ad, hemen alttaki şeritte yazılı)  eh-sik2: markada yalnız logo  eh-sik3: iki satır
  // Çubuğun içi değişince (giriş/çıkış, sayfanın menüsü) ve boyut değişince yeniden ölçülür.
  function sigdir(ust, g) {
    ust.classList.remove('eh-sik1', 'eh-sik2', 'eh-sik3');
    if (!ust.offsetParent) return;   // görünmeyen çubuk (ör. Veli Portalı'nın öteki ekranı)
    for (var i = 1; i <= 3 && g.scrollWidth > g.clientWidth + 1; i++) ust.classList.add('eh-sik' + i);
  }
  function izle(ust, g) {
    var bekliyor = false;
    var olc = function () { if (bekliyor) return; bekliyor = true; requestAnimationFrame(function () { bekliyor = false; sigdir(ust, g); }); };
    olc();
    window.addEventListener('resize', olc);
    if (window.MutationObserver) new MutationObserver(olc).observe(ust, { childList: true, subtree: true, characterData: true });
    if (window.ResizeObserver) new ResizeObserver(olc).observe(ust);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(olc);
  }
  function basla() {
    var ustler = document.querySelectorAll('header.eh-ust');
    if (!ustler.length) return;
    if (!document.getElementById('eh-bolum-stil')) {
      var st = document.createElement('style'); st.id = 'eh-bolum-stil'; st.textContent = STIL; document.head.appendChild(st);
    }
    for (var i = 0; i < ustler.length; i++) kur(ustler[i], i + 1);
    document.addEventListener('click', function (e) {
      acik.forEach(function (k) { if (!k.kap.contains(e.target) && !k.m.hidden) { k.m.hidden = true; k.d.setAttribute('aria-expanded', 'false'); } });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') kapat(true); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla); else basla();
})();
