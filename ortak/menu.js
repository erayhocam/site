/* Eray Hocam · ortak bölüm menüsü (05.12.2026; 13.12.2026'dan beri yan menü).
   YAN MENÜ (13.12.2026, "Öneri 1"): bilgisayarda (≥1100 px) solda sabit menü; telefonda/tablette altta 7 düğmelik şerit
   (Ana sayfa · Konular · Videolar · Alıştırma · Sınav · LGS · Menü) ve "Menü" ile soldan açılan aynı menü. Stili ve yeri
   /ortak/tema.css'te (ilk boyamada ayrılır). Yan menülü sayfalarda üstteki ☰ düğmesi yoktur; ana sayfa dışında, giriş
   yapılmamışsa üst çubuğa küçük "Giriş" gelir. Sınav kâğıtları (body.sinav-ici) eski ☰ menüyü kullanır (odak);
   LGS sınavı sürerken (.lg-sinav-ust) menü gizlenir (html.eh-odak). Bölüm eklenince BOLUMLER ve YAN'ı birlikte güncelle.
   ESKİ ☰ MENÜ (yalnız odak sayfalarında):
   Üst çubuğun (.eh-ust) sağına "☰ Menü" düğmesi ekler; açılınca bütün bölümler listelenir, bulunulan bölüm işaretlidir.
   Sayfanın kendi düğmeleri (giriş, ad düğmesi, Yazdır, Alıştırmalar…) olduğu gibi kalır; düğme onların sağına gelir.
   Telefonda (≤640 px) yalnız ☰ simgesi görünür.
   Yükleme: </body> öncesinde  <script src="/ortak/menu.js?v=1" defer></script>
     erayhocam-site: ana sayfa, calisma, lgs ve araclar/seo_sayfalar.py'nin ürettiği /ingilizce/ ve /kelimeler/ sayfaları
     sinav-hazirlik: index.html (deneme sayfaları bundan üretilir), odev/index.html
     veli-bilgilendirme-portal: index.html
   Öğretmen sayfası, oyun sayfası ve 404 sayfaları (bütün bölümler zaten sayfada düğme olarak var) bilerek yüklemez. Bölüm eklenince yalnız BOLUMLER'i değiştir, ?v= sürümünü artır. */
(function () {
  // Cihaz izi (22.12.2026): öğrenci / veli girişi yapılmış cihaz, çıkıştan sonra da bilinir; öğretmen üyeliğinde yalnız uyarı için kullanılır. Ad ya da numara yazılmaz.
  try { var cz = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null');
    if (cz && cz.tur === 'ogrenci' && cz.token && !cz.gozlem && localStorage.getItem('eh-cihaz') !== 'ogrenci') localStorage.setItem('eh-cihaz', cz.gorunum === 'veli' ? 'veli' : 'ogrenci'); } catch (e) {}
  var BOLUMLER = [
    ['/', '🏠', 'Ana sayfa'],
    ['/veli/', '📊', 'Sınav-Deneme Sonuçları'],
    ['/ingilizce/', '📘', 'Konu Anlatımları'],
    ['/kelimeler/', '📖', 'Kelime Listeleri'],
    ['/videolar/', '🎬', 'Video Dersler'],
    ['/sarkilar/', '🎵', 'Şarkılarla Öğren'],
    ['/calisma/', '📝', 'Alıştırmalar'],
    ['/sinav/', '✏️', 'Sınava Hazırlık'],
    ['/lgs/', '🧭', 'LGS Yolculuğu'],
    ['/sinav/odev/', '📷', 'Ödev Gönder'],
    ['/teacher/', '📁', 'Öğretmenler İçin Materyaller'],
    ['/teacher/konu-anlatimi/', '📘', 'Konu Anlatımı PDF’leri'],
    ['/teacher/calisma-kagitlari/', '📄', 'Çalışma Kâğıdı PDF’leri'],
    ['/teacher/planlar/', '🗓️', 'Yıllık ve Günlük Planlar'],
    ['/teacher/dinleme/', '🎧', 'Dinleme Sınavları (Ses Kayıtlı)'],
    ['/teacher/yazili/', '🧾', 'Açık Uçlu Yazılı Hazırlayıcı'],
    ['/tahta/', '📺', 'Tahta Modu (akıllı tahta)']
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
    if (yol.indexOf('/teacher/hesap/') === 0) return p.indexOf('/teacher/hesap') === 0;
    if (yol === '/teacher/' && /^\/teacher\/(hesap|yazili|planlar|dinleme|konu-anlatimi|calisma-kagitlari)/.test(p)) return false;   // bunların kendi satırı var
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
    m.innerHTML = sirala(BOLUMLER, ['/veli/', '👨‍👩‍👧', 'Veli Portalı']).map(function (b) {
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
  // ---------- yan menü ----------
  var IK = {
    ev: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    kitap: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    liste: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    video: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M10 9l5 3-5 3z"/>',
    kalem: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    sinav: '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M8 7h8M8 11h6"/>',
    pusula: '<circle cx="12" cy="12" r="10"/><path d="M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
    kamera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    grafik: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    nota: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    ekran: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
  };
  // 3B renkli simgeler (13.12.2026): tek resim /ortak/ikon/menu-ikon.webp, 9 simge yan yana bu sırayla; "menu" SVG kalır
  var IK3 = ['ev', 'kitap', 'liste', 'video', 'kalem', 'sinav', 'pusula', 'kamera', 'grafik'];
  // Tek resimlik 3B simgeler (21.12.2026, "Öğretmenler için" grubu): /ortak/ikon/<ad>.webp
  var IK1 = { tcdosya: 'ogretmen-materyal', tctahta: 'ogretmen-tahta', tckart: 'ogretmen-giris', tcyazili: 'ogretmen-yazili', tcplan: 'ogretmen-planlar', tcdinle: 'ogretmen-dinleme', tckonu: 'ogretmen-konu', tckagit: 'ogretmen-kagit' };
  function ik(n) { if (IK1[n]) return '<span class="eh-ik3" aria-hidden="true" style="background:url(/ortak/ikon/' + IK1[n] + '.webp?v=1) center/contain no-repeat"></span>'; var i = IK3.indexOf(n); return i < 0 ? svg(n) : '<span class="eh-ik3" aria-hidden="true" style="background-position:' + (i * 12.5) + '% 0"></span>'; }
  function svg(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + IK[n] + '</svg>'; }
  // [adres, ad, kısa ad (alt şerit), simge, renk, açık renk, grup]   (YENİ etiketleri 25.12.2026'da kaldırıldı; yeniden ekleme)
  var YAN = [
    ['/', 'Ana sayfa', 'Ana sayfa', 'ev', '#1c3563', '#e6ebf4', ''],
    ['/veli/', 'Sınav-Deneme Sonuçları', 'Sonuçlar', 'grafik', '#2b6f88', '#e3f1f5', ''],   // 30.12.2026: "Veli Portalı" adıyla 10. sıradaydı, öğrenci sonucunu bulamıyordu
    ['/ingilizce/', 'Konu Anlatımları', 'Konular', 'kitap', '#b8574c', '#fbe9e6', 'Öğren'],
    ['/kelimeler/', 'Kelime Listeleri', 'Kelimeler', 'liste', '#1f7f86', '#ddf1f2', 'Öğren'],
    ['/videolar/', 'Video Dersler', 'Videolar', 'video', '#2b6f88', '#e3f1f5', 'Öğren'],
    ['/sarkilar/', 'Şarkılarla Öğren', 'Şarkılar', 'nota', '#8a4fb0', '#f1e8f8', 'Öğren'],   // 18.12.2026; 3B simge yok, SVG nota
    ['/calisma/', 'Alıştırma ve Oyunlar', 'Alıştırma', 'kalem', '#2f7d57', '#e1f3e9', 'Çalış'],
    ['/sinav/', 'Sınava Hazırlık', 'Sınav', 'sinav', '#a8722f', '#fbf0e2', 'Çalış'],
    ['/lgs/', 'LGS Yolculuğu', 'LGS', 'pusula', '#a8722f', '#f8efdc', 'Çalış'],
    ['/sinav/odev/', 'Ödev Gönder', 'Ödev', 'kamera', '#5a63b0', '#eceefb', 'Gönder ve takip et'],
    ['/teacher/hesap/?islem=giris', 'Öğretmen Girişi', 'Giriş', 'tckart', '#5a63b0', '#eceefb', 'Öğretmenler için'],   // her zaman grubun en üstünde (22.12.2026); üye öğretmen girişi; Eray Hoca'nın paneli (/ogretmen/) menüye konmaz
    ['/teacher/', 'Ders Materyalleri', 'Materyal', 'tcdosya', '#1c3563', '#e6ebf4', 'Öğretmenler için'],   // 21.12.2026 öğretmen materyalleri vitrini
    ['/teacher/konu-anlatimi/', 'Konu Anlatımı', 'Konular', 'tckonu', '#b8574c', '#fbe9e6', 'Öğretmenler için'],   // 22.12.2026 235 konu: tahtada aç + PDF
    ['/teacher/calisma-kagitlari/', 'Çalışma Kâğıtları', 'Kâğıtlar', 'tckagit', '#2f7d57', '#e1f3e9', 'Öğretmenler için'],   // 22.12.2026 352 kâğıt, üyelikle
    ['/teacher/planlar/', 'Planlar', 'Planlar', 'tcplan', '#a8722f', '#f8efdc', 'Öğretmenler için'],   // 22.12.2026 yıllık + günlük planlar
    ['/teacher/dinleme/', 'Dinleme Sınavı', 'Dinleme', 'tcdinle', '#1f7f86', '#ddf1f2', 'Öğretmenler için'],   // 22.12.2026 kâğıt + ses kayıtları + cevap anahtarı
    ['/teacher/yazili/', 'Açık Uçlu Yazılı Hazırlayıcı', 'Yazılı', 'tcyazili', '#5a63b0', '#eceefb', 'Öğretmenler için'],
    ['/tahta/', 'Tahta Modu', 'Tahta', 'tctahta', '#14264a', '#e6ebf4', 'Öğretmenler için']   // 22.12.2026 akıllı tahta için öğretmen ekranı
  ];
  // Instagram (22.12.2026): menünün altında her yerde; üst çubukta yalnız giriş yapılmamışken (öğrencinin çalışması bölünmesin). Sınav kâğıtlarında yok.
  var IG = 'https://www.instagram.com/erayhocam/';
  var IG_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.3"/><path d="M17.4 6.6h.01"/></svg>';
  var ALT = ['/', '/ingilizce/', '/videolar/', '/calisma/', '/sinav/', '/lgs/'];
  function renk(b) { return ' style="--r:' + b[4] + ';--ra:' + b[5] + '"'; }
  function girisli() { try { var o = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null'); return !!(o && o.token); } catch (e) { return false; } }
  // 🌍 dışarıdan öğrencinin (şube Z) okul sınavı sonucu yok: onda /veli/ eski yerinde ve adıyla (Ödev Gönder'in altında) durur
  function disaridan() { try { var o = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null'); return !!(o && o.token && /^[5-8]Z$/.test(String(o.sinif || ''))); } catch (e) { return false; } }
  function sirala(L, ad) {   // ad: /veli/ satırının dışarıdan öğrencideki hâli
    if (!disaridan()) return L;
    var y = [];
    L.forEach(function (b) { if (b[0] !== '/veli/') y.push(b); if (b[0] === '/sinav/odev/') y.push(ad); });
    return y;
  }
  function yanSatirlar() {
    var grup = '', m = '';
    sirala(YAN, ['/veli/', 'Veli Portalı', 'Veli', 'grafik', '#2b6f88', '#e3f1f5', 'Gönder ve takip et']).forEach(function (b) {
      if (b[6] && b[6] !== grup) m += '<div class="eh-yan-grup">' + b[6] + '</div>';
      grup = b[6];
      m += '<a class="eh-yo" href="' + b[0] + '"' + renk(b) + (burada(b[0]) ? ' aria-current="page"' : '') + '><span class="eh-yo-ik">' + ik(b[3]) +
        '</span><span class="eh-yo-ad"' + (b[1].length > 22 ? ' style="white-space:normal;line-height:1.2"' : b[1].length > 20 ? ' style="letter-spacing:-.025em"' : '') + '>' + b[1] + '</span>' + '</a>';
    });
    return m;
  }
  function yanKur() {
    var h = document.documentElement;
    h.classList.add('eh-yanli');
    var yan = document.createElement('aside');
    yan.className = 'eh-yan'; yan.id = 'eh-yan'; yan.setAttribute('aria-label', 'Site menüsü');
    yan.innerHTML = '<a class="eh-yan-marka" href="/" aria-label="Eray Hocam ana sayfa"><img src="/ortak/logo/es-128.png" alt="" width="40" height="40"><span class="eh-marka-ad">Eray Hocam</span></a>' +
      '<nav class="eh-yan-menu" aria-label="Bölümler">' + yanSatirlar() + '</nav><a class="eh-yan-ig" href="' + IG + '" target="_blank" rel="noopener" aria-label="Instagram: @erayhocam (yeni sekmede açılır)"><span class="eh-ig-ik">' + IG_SVG + '</span><span>Instagram<b>@erayhocam</b></span></a><div class="eh-yan-alt">© ' + new Date().getFullYear() + ' Eray Hocam</div>';
    document.addEventListener('eh-oturum', function () { yan.querySelector('.eh-yan-menu').innerHTML = yanSatirlar(); });   // giriş / çıkış
    var alt = document.createElement('nav');
    alt.className = 'eh-altbar'; alt.setAttribute('aria-label', 'Hızlı geçiş');
    var digerde = true;
    alt.innerHTML = ALT.map(function (y) {
      var b = YAN.filter(function (x) { return x[0] === y; })[0], bu = burada(y);
      if (bu) digerde = false;
      return '<a href="' + y + '"' + renk(b) + (bu ? ' aria-current="page"' : '') + '><span class="i">' + ik(b[3]) + '</span>' + b[2] + '</a>';
    }).join('') + '<button type="button" class="eh-altbar-menu" style="--r:#1c3563;--ra:#e6ebf4"' + (digerde && !burada('/') ? ' aria-current="page"' : '') +
      ' aria-controls="eh-yan" aria-expanded="false"><span class="i">' + svg('menu') + '</span>Menü</button>';
    var perde = document.createElement('div'); perde.className = 'eh-perde';
    document.body.insertBefore(yan, document.body.firstChild);
    document.body.appendChild(perde); document.body.appendChild(alt);
    var md = alt.querySelector('.eh-altbar-menu');
    function cekmece(ac) {
      h.classList.toggle('eh-yan-acik', ac); md.setAttribute('aria-expanded', ac ? 'true' : 'false');
      if (ac) { var a = yan.querySelector('[aria-current]') || yan.querySelector('a'); if (a) a.focus({ preventScroll: true }); }
    }
    md.addEventListener('click', function () { cekmece(!h.classList.contains('eh-yan-acik')); });
    perde.addEventListener('click', function () { cekmece(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && h.classList.contains('eh-yan-acik')) { cekmece(false); md.focus(); } });
    // ana sayfa dışında, giriş yapılmamışsa üst çubukta küçük "Giriş" (giriş kutusu ana sayfada; kendi girişi olan sayfalarda yok)
    var p = location.pathname, kendiGirisi = /^\/(calisma|lgs|veli|sinav\/odev|teacher)(\/|$)/.test(p);
    var ust = document.querySelector('header.eh-ust');
    if (ust && !burada('/') && !kendiGirisi && !girisli()) {
      var g = document.createElement('a'); g.className = 'eh-ust-giris'; g.href = '/#karsilama'; g.title = 'Öğrenci / veli girişi';
      g.innerHTML = '<img src="/ortak/simge/giris-ogrenci.webp?v=2" alt="" width="28" height="28"><span>Giriş</span>';
      ust.appendChild(g);
    }
    // LGS: sınav sürerken menü yok (odak); :has() desteklemeyen tarayıcılar için de
    var lgs = document.getElementById('uygulama');
    if (lgs && p.indexOf('/lgs') === 0 && window.MutationObserver) {
      var bak = function () { h.classList.toggle('eh-odak', !!lgs.querySelector('.lg-sinav-ust')); };
      new MutationObserver(bak).observe(lgs, { childList: true }); bak();
    }
  }

  // ---------- 🔠 görünüm ayarı ("Aa", 20.12.2026) ----------
  // Üst çubukta "Aa" düğmesi: yazı boyutu (normal / büyük / çok büyük), rahat okuma (harf, kelime, satır aralığı), krem zemin.
  // Seçim bu cihazda (localStorage 'eh-gorunum'); <html>'e eh-g-b1/eh-g-b2, eh-g-aralik, eh-g-krem sınıfı. Yalnız ekranda:
  // yazdırmaya ve PDF'e yansımaz. Büyütme <main>'e zoom ile (menü, alt şerit, üst çubuk aynı kalır).
  // Disleksi yazı tipi bilerek yok (katkısı gösterilmedi); işe yarayan aralık. menu.js'i yüklemeyen sayfalarda (öğretmen, oyun) yok.
  var GK = 'eh-gorunum';
  function gOku() { try { return JSON.parse(localStorage.getItem(GK) || '{}') || {}; } catch (e) { return {}; } }
  function gUygula(g) {
    var c = document.documentElement.classList;
    c.toggle('eh-g-b1', g.b === 1); c.toggle('eh-g-b2', g.b === 2); c.toggle('eh-g-aralik', !!g.a); c.toggle('eh-g-krem', !!g.k);
    gSigdir();
  }
  // Büyük yazıda "minmax(310px, 1fr)" gibi sabit en küçük genişlikli ızgaralar dar ekranda taşar: taşanı tek sütuna indir (eh-g-tek).
  // Sayfa içeriği sonradan değişirse (Alıştırmalar, LGS) yeniden bakılır.
  var gBekle = false, gIzleniyor = false;
  function gSigdir() {
    if (gBekle) return; gBekle = true;
    requestAnimationFrame(function () {
      gBekle = false;
      var h = document.documentElement, buyuk = h.classList.contains('eh-g-b1') || h.classList.contains('eh-g-b2');
      var esk = document.querySelectorAll('.eh-g-tek'); for (var i = 0; i < esk.length; i++) esk[i].classList.remove('eh-g-tek');
      if (!buyuk || !document.body) return;
      var m = document.querySelectorAll('main'), tasan = [];
      for (var j = 0; j < m.length; j++) {
        var el = m[j].querySelectorAll('*');
        for (var k = 0; k < el.length; k++) {
          var x = el[k];
          if (x.scrollWidth > x.clientWidth + 1 && x.clientWidth && getComputedStyle(x).display.indexOf('grid') >= 0) tasan.push(x);
        }
      }
      tasan.forEach(function (x) { x.classList.add('eh-g-tek'); });
      if (!gIzleniyor && window.MutationObserver) {
        gIzleniyor = true;
        for (var n = 0; n < m.length; n++) new MutationObserver(function (r) {
          for (var q = 0; q < r.length; q++) if (r[q].type === 'childList') return gSigdir();
        }).observe(m[n], { childList: true, subtree: true });
        window.addEventListener('resize', gSigdir);
      }
    });
  }
  var G_STIL = '@media screen{' +
    'html.eh-g-b1 main{zoom:1.15}html.eh-g-b2 main{zoom:1.3}' +
    'html.eh-g-b1 .eh-g-tek,html.eh-g-b2 .eh-g-tek{grid-template-columns:minmax(0,1fr)!important}' +
    'html.eh-g-aralik main{letter-spacing:.035em;word-spacing:.14em}' +
    'html.eh-g-aralik main :is(p,li,td,th,dd,dt,blockquote,label,.gr-en,.gr-tr,.metin,.yonerge,.cl-secenek){line-height:1.8}' +
    'html.eh-g-krem{--eh-cam:rgba(255,250,236,.92);--eh-cam-kenar:rgba(255,248,230,.95);--eh-yazi:#1f2633;--eh-soluk:#4f5a6b}' +
    'html.eh-g-krem body{background-color:#f5eedb!important;background-image:none!important}' +
    '}' +
    '.eh-g-dugme+*{margin-left:0!important}.eh-g-dugme{flex:none;margin-left:auto;font:inherit;font-weight:800;font-size:15px;letter-spacing:-.02em;width:38px;height:38px;border-radius:999px;' +
      'border:1px solid var(--eh-cizgi,#dfe5ec);background:rgba(255,255,255,.8);color:var(--eh-lacivert,#1c3563);cursor:pointer;line-height:1;padding:0}' +
    '.eh-g-dugme:hover,.eh-g-dugme[aria-expanded="true"]{background:#fff;border-color:var(--eh-petrol,#3d8aa6)}' +
    '.eh-g-dugme:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(61,138,166,.45)}' +
    '.eh-g-pencere{position:fixed;z-index:90;right:12px;width:min(300px,calc(100vw - 24px));background:#fff;color:#1f2633;border-radius:18px;padding:14px 16px 12px;' +
      'box-shadow:0 14px 40px rgba(20,38,74,.22);font-family:var(--eh-yazitipi,system-ui);letter-spacing:normal;word-spacing:normal}' +
    '.eh-g-pencere[hidden]{display:none}.eh-g-pencere h2{margin:0 0 10px;font-size:16px;color:var(--eh-lacivert,#1c3563)}' +
    '.eh-g-satir{margin:0 0 12px}.eh-g-satir>span{display:block;font-size:13px;font-weight:700;color:#5f6b7d;margin-bottom:6px}' +
    '.eh-g-boy{display:flex;gap:6px}.eh-g-boy button,.eh-g-ac{font:inherit;cursor:pointer;border:1.5px solid rgba(28,53,99,.15);background:#f6f8fb;color:#1c3563;border-radius:12px}' +
    '.eh-g-boy button{flex:1;height:42px;font-weight:800}.eh-g-boy button[aria-pressed="true"],.eh-g-ac[aria-pressed="true"]{background:#e3f1f5;border-color:#3d8aa6;color:#2b6f88}' +
    '.eh-g-ac{display:flex;align-items:center;justify-content:space-between;width:100%;padding:10px 12px;font-size:15px;font-weight:650;text-align:left;margin-bottom:6px}' +
    '.eh-g-ac b{font-size:13px;min-width:3.2em;text-align:right}' +
    '.eh-g-sifir{font:inherit;font-size:13px;background:none;border:0;color:#2b6f88;text-decoration:underline;cursor:pointer;padding:4px 0}' +
    '@media print{.eh-g-dugme,.eh-g-pencere{display:none!important}}';
  (function () {   // ilk boyamadan önce: stil ve sınıflar
    var st = document.createElement('style'); st.id = 'eh-gorunum-stil'; st.textContent = G_STIL; document.head.appendChild(st);
    gUygula(gOku());
  })();
  function gorunumKur() {
    var ust = document.querySelector('header.eh-ust');
    if (!ust || ust.querySelector('.eh-g-dugme')) return;
    var d = document.createElement('button');
    d.type = 'button'; d.className = 'eh-g-dugme'; d.textContent = 'Aa'; d.title = 'Yazı ve görünüm';
    d.setAttribute('aria-label', 'Yazı ve görünüm ayarı'); d.setAttribute('aria-expanded', 'false'); d.setAttribute('aria-controls', 'eh-g-pencere');
    // sağdaki düğmelerin (Giriş, sayfanın kendi düğmeleri, ☰) hemen soluna; margin-left:auto ile sağa yaslanır
    var son = ust.lastElementChild;
    if (son && !son.classList.contains('eh-marka')) ust.insertBefore(d, son); else ust.appendChild(d);
    var p = document.createElement('div');
    p.className = 'eh-g-pencere'; p.id = 'eh-g-pencere'; p.hidden = true; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Yazı ve görünüm');
    document.body.appendChild(p);
    function ciz() {
      var g = gOku(), b = g.b || 0;
      p.innerHTML = '<h2>🔠 Yazı ve görünüm</h2>' +
        '<div class="eh-g-satir"><span>Yazı boyutu</span><div class="eh-g-boy">' +
        ['Normal', 'Büyük', 'Çok büyük'].map(function (ad, i) {
          return '<button type="button" data-b="' + i + '" aria-pressed="' + (b === i) + '" style="font-size:' + [14, 16, 18][i] + 'px">' + ['A', 'A+', 'A++'][i] +
            '<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">' + ad + '</span></button>';
        }).join('') + '</div></div>' +
        '<button type="button" class="eh-g-ac" data-ac="a" aria-pressed="' + !!g.a + '">↔️ Rahat okuma (geniş aralık)<b>' + (g.a ? 'Açık' : 'Kapalı') + '</b></button>' +
        '<button type="button" class="eh-g-ac" data-ac="k" aria-pressed="' + !!g.k + '">🟨 Krem zemin<b>' + (g.k ? 'Açık' : 'Kapalı') + '</b></button>' +
        '<button type="button" class="eh-g-sifir">Varsayılana dön</button>';
    }
    function kaydet(g) { try { localStorage.setItem(GK, JSON.stringify(g)); } catch (e) {} gUygula(g); ciz(); }
    function yer() { var r = d.getBoundingClientRect(); p.style.top = Math.round(r.bottom + 10) + 'px'; }
    function ac(v) {
      p.hidden = !v; d.setAttribute('aria-expanded', v ? 'true' : 'false');
      if (v) { ciz(); yer(); var b = p.querySelector('[aria-pressed="true"]') || p.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
    }
    d.addEventListener('click', function (e) { e.stopPropagation(); ac(p.hidden); });
    p.addEventListener('click', function (e) {
      e.stopPropagation();
      var t = e.target.closest('button'); if (!t) return;
      var g = gOku();
      if (t.dataset.b != null) g.b = +t.dataset.b;
      else if (t.dataset.ac) g[t.dataset.ac] = !g[t.dataset.ac];
      else if (t.classList.contains('eh-g-sifir')) g = {};
      kaydet(g);
      var y = t.dataset.b != null ? p.querySelector('[data-b="' + t.dataset.b + '"]') : t.dataset.ac ? p.querySelector('[data-ac="' + t.dataset.ac + '"]') : p.querySelector('.eh-g-sifir');
      if (y) y.focus({ preventScroll: true });
    });
    document.addEventListener('click', function () { if (!p.hidden) ac(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !p.hidden) { ac(false); d.focus(); } });
    window.addEventListener('resize', function () { if (!p.hidden) yer(); });
    window.addEventListener('scroll', function () { if (!p.hidden) yer(); }, { passive: true });
    // başka sekmede değişirse bu sekme de uysun
    window.addEventListener('storage', function (e) { if (e.key === GK) { gUygula(gOku()); if (!p.hidden) ciz(); } });
  }

  function igKur() {   // üst çubuk, "Aa"nın soluna: bilgisayarda simge + @erayhocam, telefonda yalnız simge
    var aa = document.querySelector('header.eh-ust .eh-g-dugme');
    if (!aa || girisli() || document.body.classList.contains('sinav-ici')) return;
    var a = document.createElement('a');
    a.className = 'eh-ust-ig'; a.href = IG; a.target = '_blank'; a.rel = 'noopener'; a.title = "Instagram'da @erayhocam";
    a.setAttribute('aria-label', 'Instagram: @erayhocam (yeni sekmede açılır)');
    a.innerHTML = '<span class="eh-ig-ik">' + IG_SVG + '</span><span class="eh-ig-ad">@erayhocam</span>';
    aa.parentNode.insertBefore(a, aa);
  }
  // Yan menülü sayfalarda da çubuk sığmazsa daraltılır (23.12.2026): giriş yapmış öğrencinin ad düğmesi telefonda taşıyor,
  // sayfa genişliyor ve alt şeridin son simgeleri de ekrandan çıkıyordu.
  function ustSigdir() {
    var u = document.querySelector('header.eh-ust');
    if (!u || document.body.classList.contains('sinav-ici')) return;
    izle(u, u);
  }
  function basla() {
    try { menuKur(); } finally { try { gorunumKur(); gSigdir(); igKur(); } catch (e) {} try { ustSigdir(); } catch (e) {} }
  }
  function menuKur() {
    if (!document.body.classList.contains('sinav-ici')) { yanKur(); return; }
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
