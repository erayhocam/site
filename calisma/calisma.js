/* erayhocam.com/calisma — Çalışma Kâğıtları, Kelime Alıştırmaları ve Oyunlar (PRATİK bölümü)
   Dil bilgisi anlatımı ve kelime listeleri burada DEĞİL, /ingilizce/ sayfalarında (araclar/seo_sayfalar.py); iki bölüm birbirine bağlanır.
   Misafir: ilerleme yalnız bu tarayıcıda (localStorage). Öğrenci (okul no + veli PIN): kayıtlar sunucuya (PostgREST RPC).
   Veri: /calisma/veri/temalar.json, <tema>/kelime.json, <tema>/ks/<id>.json (araclar/calisma_aktar.py üretir). */
(function () {
  'use strict';
  var API = '/veli/rest/v1/rpc/';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6ImVyYXlob2NhbSIsImlhdCI6MTc5NjA2NjU2MH0.zo8FpRf7swAfQ19V5SXvr9QWpNpVpmifSR4d9TmI5tM';   // herkese açık anahtar (yalnız izin verilen fonksiyonlar)
  var VERI = '/calisma/veri/';
  var VERI_SURUM = '8';  // calisma/veri altındaki dosyalar (temalar.json, kâğıtlar…) değişince artır; yoksa tarayıcı eskisini gösterir
  var SORU_SAYISI = 10;
  var $app = document.getElementById('uygulama');
  var $menu = document.getElementById('menu');

  // ---------------- yardımcılar ----------------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Test sorularında (soru metni ve seçenekler) cevabı ele veren parantezleri gizler; kelime kartı ve listelerde parantezler kalır.
  // Gizlenen: rakam ("fifty (50)", "first (1st)", "yüz (100)", "(13–19 yaş)"; yüzdeler "(%100)" kalır),
  // karşı dildeki kelimenin kendisi ("ağ (web)", "(I'm afraid)", "kano (kayak)") ya da baş harfleri ("dünya çapında ağ (www)").
  function ipucusuz(s, karsi) {
    var harf = /[a-zçğıöşüâîû]{3,}/g;
    var k = String(karsi || '').toLowerCase().replace(/\(.*?\)/g, ' ');
    var kel = k.match(harf) || [];
    var bas = (k.match(/[a-zçğıöşüâîû]+/g) || []).map(function (x) { return x[0]; }).join('');
    var asil = String(s == null ? '' : s);
    var r = asil.replace(/\s*\(([^)]*)\)/g, function (m, ic) {
      var l = ic.toLowerCase(), harfler = l.replace(/[^a-zçğıöşüâîû]/g, '');
      if (/\d/.test(l) && l.indexOf('%') < 0) return '';
      if ((l.match(harf) || []).some(function (x) { return kel.indexOf(x) >= 0; })) return '';
      if (harfler.length >= 2 && harfler === bas) return '';
      return m;
    }).trim();
    return r || asil;   // bütünü parantez olan öğe boş kalmasın
  }
  function karistir(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function oku(k, v) { try { var x = localStorage.getItem(k); return x ? JSON.parse(x) : v; } catch (e) { return v; } }
  function yaz(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function sil(k) { try { localStorage.removeItem(k); } catch (e) {} }
  var onbellek = {};
  function getir(yol) {
    if (!onbellek[yol]) onbellek[yol] = fetch(VERI + yol + '?v=' + VERI_SURUM, { cache: 'default' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function (e) { delete onbellek[yol]; throw e; });
    return onbellek[yol];
  }
  function rpc(fn, govde) {
    return fetch(API + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON }, body: JSON.stringify(govde || {}) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { return t ? JSON.parse(t) : null; });
  }
  function yuzde(d, t) { return t > 0 ? Math.round(100 * d / t) : 0; }
  function rozet(p) {
    if (p == null) return '';
    var c = p >= 80 ? 'iyi' : p >= 50 ? 'orta' : '';
    return '<span class="cl-rozet ' + c + '">✓ %' + p + '</span>';
  }

  // ---------------- ses ----------------
  function soyle(metin) { if (window.ehSoyle) ehSoyle(metin); }   // hazır İngilizce kayıt (/ortak/ses.js); Türkçe sese düşmez (27.12.2026)
  var actx = null;
  function bip(dogru) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = 'sine'; o.connect(g); g.connect(actx.destination);
      if (dogru) { o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(880, t + 0.09); }
      else { o.frequency.setValueAtTime(220, t); o.frequency.setValueAtTime(180, t + 0.12); }
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.start(t); o.stop(t + 0.3);
    } catch (e) {}
  }

  // ---------------- oturum ve ilerleme ----------------
  var oturum = oku('eh-cl-oturum', null);          // {tur:'misafir'} | {tur:'ogrenci', token, ad, sinif}
  var ilerleme = {};                               // "tema|etkinlik|oge" → {en_iyi, kez}
  // 👩‍🏫 Öğretmen kipi (22.12.2026): /teacher/ sayfalarındaki "Ekranda aç" ?ogretmen=1 ile gelir. Üyelik oturumu sunucuya sorulur;
  // üye öğretmene giriş ekranı çıkmaz, hiçbir çalışma kaydı tutulmaz (cihazdaki öğrenci / misafir oturumuna da dokunulmaz). Üye değilse üyelik sayfasına gider.
  var ogretmenKipi = /[?&]ogretmen=1(&|$)/.test(location.search);
  function ogretmenDenetle() {
    var yerel = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    return fetch((yerel ? 'http://localhost:3000' : 'https://odev.erayhocam.com') + '/api/teacher/ben', { credentials: 'include' }).then(function (r) {
      if (r.ok) return r.json().then(function (j) { oturum = { tur: 'misafir', ogretmen: true, onay: !!j.onay, ad: j.ad || '' }; var c = document.createElement('script'); c.src = '/teacher/canli.js?v=1'; document.head.appendChild(c); return true; });   // canli.js: 🟢 Online Öğretmenler
      if (r.status !== 401) throw new Error('sunucu');
      location.replace('/teacher/hesap/?islem=giris&geri=' + encodeURIComponent('/teacher/calisma-kagitlari/'));
      return false;
    });
  }
  function ilerlemeAnahtar(tema, etk, oge) { return tema + '|' + etk + '|' + oge; }
  function ilerlemeYukle() {
    ilerleme = {};
    if (!oturum || oturum.ogretmen) return Promise.resolve();
    if (oturum.tur === 'misafir') { ilerleme = oku('eh-cl-misafir', {}); return Promise.resolve(); }
    return rpc('ogrenci_ilerleme', { p_token: oturum.token }).then(function (l) {
      if (l === null) { oturumKapat(true); return; }
      (l || []).forEach(function (x) { ilerleme[ilerlemeAnahtar(x.tema, x.etkinlik, x.oge)] = { en_iyi: x.en_iyi, kez: x.kez }; });
    }).catch(function () {});
  }
  function kaydet(tema, etk, oge, dogru, yanlis, toplam, sure, ayrinti) {
    if (oturum && oturum.ogretmen) return Promise.resolve(true);
    var k = ilerlemeAnahtar(tema, etk, oge), p = yuzde(dogru, toplam), e = ilerleme[k] || { en_iyi: 0, kez: 0 };
    ilerleme[k] = { en_iyi: Math.max(e.en_iyi || 0, p), kez: (e.kez || 0) + 1 };
    if (!oturum || oturum.tur === 'misafir') {
      yaz('eh-cl-misafir', ilerleme);
      var mg = oku('eh-cl-misafir-gun', []), bg = bugunTr();   // 🏅 seri ve rozetler için çalışılan günler (yalnız bu cihazda)
      if (mg.indexOf(bg) < 0) { mg.push(bg); yaz('eh-cl-misafir-gun', mg.slice(-400)); }
      setTimeout(rozetDenetle, 900);
      if (oturum && window.EHOturum && EHOturum.misafirKaydet) EHOturum.misafirKaydet(tema, etk, oge, dogru, yanlis, toplam, sure);   // öğretmen: misafir analizi
      return Promise.resolve(true);
    }
    return rpc('calisma_kaydet', { p_token: oturum.token, p_tema: tema, p_etkinlik: etk, p_oge: oge, p_dogru: dogru, p_yanlis: yanlis,
      p_toplam: toplam, p_sure: Math.round(sure || 0), p_ayrinti: ayrinti || null }).then(function (ok) {
        if (ok) { if (gunOnbellek && gunOnbellek.indexOf(bugunTr()) < 0) gunOnbellek.push(bugunTr()); setTimeout(rozetDenetle, 900); }
        return ok;
      }).catch(function () { return false; });
  }
  // ---------------- 🏅 seri ve rozetler (/ortak/rozet.js; 13.12.2026) ----------------
  var gunOnbellek = null;   // girişli öğrencinin çalıştığı günler (ogrenci_gunler)
  function bugunTr() { try { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function rozetAnahtar() { return oturum && oturum.tur === 'ogrenci' ? 'o-' + (oturum.ad || '') + '-' + (oturum.sinif || '') : 'misafir'; }
  function calisilanGunler() {
    if (!oturum) return Promise.resolve([]);
    if (oturum.tur === 'misafir') return Promise.resolve(oku('eh-cl-misafir-gun', []));
    if (gunOnbellek) return Promise.resolve(gunOnbellek);
    return rpc('ogrenci_gunler', { p_token: oturum.token }).then(function (G) {
      gunOnbellek = G && G.gunler ? G.gunler.map(function (g) { return g.gun; }) : [];
      return gunOnbellek;
    }).catch(function () { return []; });
  }
  function rozetDenetle() {   // kayıttan sonra: yeni rozet kazanıldıysa kısa bildirim (veli görünümünde değil)
    if (!window.EHRozet || !oturum || veliGor()) return;
    Promise.all([temalar(), calisilanGunler()]).then(function (r) {
      var l = EHRozet.hesapla({ ilerleme: ilerleme, temalar: r[0], gunler: r[1] }), y = EHRozet.yeniler(rozetAnahtar(), l);
      if (y.ilk) EHRozet.tost('🏅', 'Rozetlerin hazır: ' + y.sayi + ' rozet kazandın!', 'Hepsini İlerlemem sayfasında gör →');
      else if (y.yeni.length) EHRozet.tost(y.yeni[0].ikon, 'Yeni rozet: ' + y.yeni[0].ad + (y.yeni.length > 1 ? ' (+' + (y.yeni.length - 1) + ')' : ''), y.yeni[0].ogrendin || y.yeni[0].aciklama);
    }).catch(function () {});
  }
  function misafirAdi() { return (window.EHOturum && EHOturum.misafirAd && EHOturum.misafirAd()) || ''; }
  function enIyi(tema, etk, oge) { var x = ilerleme[ilerlemeAnahtar(tema, etk, oge)]; return x ? x.en_iyi : null; }
  function ogeEnIyi(tema, oge) {
    var m = null; ['kart', 'en-tr', 'tr-en', 'dinle', 'yaz', 'kagit'].forEach(function (e) { var p = enIyi(tema, e, oge); if (p != null) m = Math.max(m || 0, p); });
    return m;
  }
  function oturumKapat(sessiz) {
    if (oturum && oturum.ogretmen) { location.href = '/teacher/'; return; }
    if (oturum && oturum.tur === 'ogrenci') rpc('ogrenci_cikis', { p_token: oturum.token }).catch(function () {});
    oturum = null; sil('eh-cl-oturum'); ilerleme = {}; gunOnbellek = null;
    if (window.EHOturum && EHOturum.misafirMi && EHOturum.misafirMi()) EHOturum.misafir(false);   // "Giriş yap": ana sayfadaki misafir seçimi de biter
    ortakBildir(); menuCiz();
    if (!sessiz) location.hash = '#/';
  }
  // Giriş yapmış öğrenci yalnız KENDİ sınıfını görür (sınıf seçimi yok; kullanıcı kararı 03.12.2026).
  // Tek tek tema adresleri açık kalır: Veli Portalı "önceki yıl konusu" için alt sınıfın temasına bağlantı verir.
  function benimSinif() { var n = oturum && oturum.tur === 'ogrenci' ? parseInt(oturum.sinif, 10) : 0; return n >= 5 && n <= 8 ? n : 0; }
  function ortakBildir() { if (window.EHOturum) window.EHOturum.yenile(); }
  // Veli görünümü (ortak oturumda gorunum:'veli'): "İlerlemem" → "Çalışma takibi", metinler çocuğu anlatır (03.12.2026)
  function veliGor() { var o = oku('eh-cl-oturum', null); return !!(oturum && oturum.tur === 'ogrenci' && o && o.gorunum === 'veli'); }
  function S(sen, veli) { return veliGor() ? veli : sen; }
  function menuCiz() {
    if (ogretmenKipi) { $menu.innerHTML = '<a href="/teacher/calisma-kagitlari/" class="eh-vurgu">👩‍🏫 Öğretmen materyalleri</a>'; return; }
    if (oturum && oturum.tur === 'ogrenci' && window.EHOturum) {   // ad + çıkış: ortak ad düğmesinde (/ortak/oturum.js)
      $menu.innerHTML = '<a href="/ingilizce/' + (benimSinif() ? benimSinif() + '-sinif/' : '') + '" class="eh-gizle-dar">Konu Anlatımları</a><a href="#/ilerleme">📈 ' + S('İlerlemem', 'Çalışma takibi') + '</a>';
      return;
    }
    if (!oturum) { $menu.innerHTML = '<a href="/ingilizce/" class="eh-gizle-dar">Konu Anlatımları</a>'; return; }
    var ad = oturum.tur === 'ogrenci' ? '👤 ' + esc(oturum.ad || 'Öğrenci') : '👤 ' + esc(misafirAdi() || 'Misafir');
    $menu.innerHTML = '<a href="/ingilizce/" class="eh-gizle-dar">Konu Anlatımları</a><a href="#/ilerleme">📈 İlerlemem</a><a href="#/" class="eh-gizle-dar">' + ad + '</a>' + (oturum.tur === 'ogrenci' ? '<a href="#/cikis" class="eh-vurgu">Çıkış</a>' : '<a href="#/giris" class="eh-vurgu">Giriş Yap</a>');
  }

  // ---------------- veri ----------------
  var TEMALAR = null;
  function temalar() { return TEMALAR ? Promise.resolve(TEMALAR) : getir('temalar.json').then(function (t) { TEMALAR = t; return t; }); }
  function tema(kod) { return temalar().then(function (t) { return t.filter(function (x) { return x.kod === kod; })[0]; }); }
  // /ingilizce/ (konu anlatımı + kelime listesi) adresleri: { kod: { tema, g: [konu adresleri], gr: { gr3: konu adresi } } }
  function yollar() { return getir('ingilizce_yollar.json').catch(function () { return {}; }); }

  // ---------------- görünümler ----------------
  function ciz(html) { $app.innerHTML = html; window.scrollTo(0, 0); }
  // Ekran sırası (29.12.2026): her sayfa geçişinde artar. Verisi ya da zamanlayıcısı geç gelen eski ekran, yeni açılanın üstüne yazmasın:
  // ekran açan işlev verisini bekle(...) ile bekler (sayfa değiştiyse gerisi hiç çalışmaz); zamanlayıcıdan çizen ekran buEkran(g) diye bakar.
  var EKRAN = 0;
  function buEkran(g) { return g === EKRAN; }
  function bekle(soz) {
    var g = EKRAN, dur = new Promise(function () {});
    return soz.then(function (v) { return buEkran(g) ? v : dur; }, function (e) { if (buEkran(g)) throw e; return dur; });
  }
  function yol(parcalar) {
    if (benimSinif()) parcalar = parcalar.filter(function (p) { return p[1] !== '#/s'; });   // "Sınıflar" adımı yok
    if (parcalar.length < 2) return '';   // tek adım (ör. yalnız "6. Sınıf"): konum satırı gereksiz
    return '<nav class="cl-yol" aria-label="Konum">' + parcalar.map(function (p, i) {
      return (i ? '<span aria-hidden="true">›</span>' : '') + (p[1] ? '<a href="' + p[1] + '">' + esc(p[0]) + '</a>' : '<span>' + esc(p[0]) + '</span>');
    }).join('') + '</nav>';
  }
  var SINIF_RENK = { 5: '#d39a55', 6: '#3d8aa6', 7: '#5a63b0', 8: '#1c3563' };
  // kart rengi + hafif zemin (ana sayfa kartları gibi renkten beyaza geçiş; .cl-renkli)
  function renkStil(hex, a) {
    var h = String(hex || '#3d8aa6').replace('#', ''), n = parseInt(h, 16);
    return '--renk:#' + h + ';--renk-zemin:rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  // Girişten sonra: başka sayfadan (ör. /ingilizce/) belirli bir etkinliğe gelindiyse oraya devam et
  function girisSonrasi() { if (/^#\/(t|s)\/./.test(location.hash)) yonlendir(); else location.hash = '#/s'; }
  function girisGoster() {
    ciz('<div class="cl-baslik"><h1>Çalışma Kâğıtları, Kelime Alıştırmaları ve Oyunlar</h1><p>5, 6, 7 ve 8. sınıf İngilizce çalışma kâğıtları (worksheet), dil bilgisi çalışma yaprakları ve çalışma kitabı alıştırmaları: ekranda çöz ya da PDF olarak yazdır. Her temada kelime alıştırmaları ve oyunlar da var.</p><p>Sınıfını ve temanı seç; kelime alıştırmaları yap, etkileşimli çalışma kâğıtlarını çöz ve oyunlarla tekrar et. Konu anlatımları için <a href="/ingilizce/">Konu Anlatımları</a>, kelimelerin listesi için <a href="/kelimeler/">Kelime Listeleri</a> bölümüne bak.</p></div>' +
      '<div class="cl-giris">' +
      '<form class="cl-panel eh-cam" id="ogr-form" novalidate><h2>Öğrenci girişi</h2>' +
      '<p>Okul numaran ve PIN kodunla gir; neye çalıştığını ve sonuçlarını öğretmenin görebilsin.</p>' +
      '<label class="cl-alan"><span>Okul numarası</span><input id="ogr-no" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="Örn. 128"></label>' +
      '<label class="cl-alan"><span>PIN kodu</span><input id="ogr-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="6 haneli kod"></label>' +
      '<div id="ogr-hata" class="cl-hata" hidden></div>' +
      '<div class="cl-dugmeler"><button class="cl-dugme" id="ogr-gir" type="submit">Giriş Yap</button></div>' +
      '<p class="cl-not">PIN kodu, Veli Portalı\'na girerken kullanılan koddur. Bilmiyorsan öğretmenine sor.</p></form>' +
      '<form class="cl-panel eh-cam" id="misafir-form" novalidate><h2>Misafir olarak çalış</h2>' +
      '<p>Giriş yapmadan bütün alıştırmaları, çalışma kâğıtlarını ve oyunları kullanabilirsin. İlerlemen yalnız bu cihazda görünür.</p>' +
      '<label class="cl-alan"><span>Adın (isteğe bağlı)</span><input id="misafir-ad" maxlength="30" autocomplete="nickname" placeholder="Örn. Elif" value="' + esc(misafirAdi()) + '"></label>' +
      '<div class="cl-dugmeler"><button class="cl-dugme ikincil" id="misafir" type="submit">Misafir Olarak Devam Et →</button></div>' +
      '<p class="cl-not">Oyunlarda bu adla oynarsın; ad bu tarayıcıda saklanır. Öğretmen, sitenin nasıl kullanıldığını görebilmek için misafir çalışmalarını bu adla görür. Okul numarası ya da başka bir bilgi istenmez.</p></form>' +
      '</div>');
    document.getElementById('misafir-form').onsubmit = function (e) {
      e.preventDefault();
      if (window.EHOturum && EHOturum.misafirAdYaz) EHOturum.misafirAdYaz(document.getElementById('misafir-ad').value);
      oturum = { tur: 'misafir' }; yaz('eh-cl-oturum', oturum); ilerlemeYukle().then(function () { menuCiz(); girisSonrasi(); });
    };
    var f = document.getElementById('ogr-form'), hata = document.getElementById('ogr-hata');
    ['ogr-no', 'ogr-pin'].forEach(function (id) { document.getElementById(id).addEventListener('input', function (e) { e.target.value = e.target.value.replace(/\D/g, ''); hata.hidden = true; }); });
    f.onsubmit = function (e) {
      e.preventDefault();
      var no = document.getElementById('ogr-no').value.trim().replace(/^0+(?=\d)/, ''), pin = document.getElementById('ogr-pin').value.trim();
      if (!no || !pin) { hata.textContent = 'Okul numaranı ve PIN kodunu yaz.'; hata.hidden = false; return; }
      var b = document.getElementById('ogr-gir'); b.disabled = true; b.textContent = 'Kontrol ediliyor…';
      rpc('ogrenci_giris', { p_no: no, p_pin: pin }).then(function (r) {
        if (r && r.token) {
          oturum = { tur: 'ogrenci', token: r.token, ad: r.ad, sinif: r.sinif }; yaz('eh-cl-oturum', oturum); ortakBildir();
          return ilerlemeYukle().then(function () { menuCiz(); girisSonrasi(); });
        }
        hata.textContent = r && r.hata === 'kilit' ? 'Çok fazla hatalı deneme yapıldı. Biraz sonra yeniden dene.' : 'Okul numarası ya da PIN hatalı.';
        hata.hidden = false;
      }).catch(function () { hata.textContent = 'Bağlantı kurulamadı. İnternetini kontrol edip yeniden dene.'; hata.hidden = false; })
        .then(function () { b.disabled = false; b.textContent = 'Giriş Yap'; });
    };
  }

  function siniflarGoster() {
    return bekle(temalar()).then(function (T) {
      var benim = oturum && oturum.sinif ? parseInt(oturum.sinif, 10) : 0;
      ciz('<div class="cl-baslik"><h1>' + (oturum && oturum.tur === 'ogrenci' ? 'Merhaba ' + esc(oturum.ad) + '!' : 'Sınıfını seç') + '</h1>' +
        '<p>' + (oturum && oturum.tur === 'ogrenci' ? 'Hangi sınıfın temalarına çalışmak istersin?' : 'Hangi sınıfın temalarına çalışmak istersin?') + '</p></div>' +
        '<div class="cl-izgara">' + [5, 6, 7, 8].map(function (s) {
          var n = T.filter(function (x) { return x.sinif === s; }).length;
          return '<a class="cl-kart cl-sinif eh-cam cl-renkli' + (s === benim ? ' benim' : '') + '" style="' + renkStil(SINIF_RENK[s], 0.24) + '" href="#/s/' + s + '">' +
            '<span class="rakam">' + s + '</span><h2>' + s + '. Sınıf</h2><small>' + n + ' tema' + (s === benim ? ' · senin sınıfın' : '') + '</small></a>';
        }).join('') + '</div>');
      tekrarSeridi();   // 🔔 sırası gelen kelime varsa
    });
  }

  function temalarGoster(s) {
    return bekle(temalar()).then(function (T) {
      var l = T.filter(function (x) { return x.sinif === s; }).sort(function (a, b) { return a.no - b.no; });
      ciz(yol([['Sınıflar', '#/s'], [s + '. Sınıf']]) +
        '<div class="cl-baslik"><h1>' + s + '. Sınıf temaları</h1><p>Çalışmak istediğin temayı seç.</p></div>' + krGiris(s) +
        '<div class="cl-izgara cl-iki-sabit">' + l.map(function (t) {
          var bitti = t.kategoriler.filter(function (k) { return ogeEnIyi(t.kod, 'k' + k.i) != null; }).length +
                      t.kagitlar.filter(function (k) { return enIyi(t.kod, 'kagit', k.id) != null; }).length;
          var top = t.kategoriler.length + t.kagitlar.length;
          return '<a class="cl-kart eh-cam cl-renkli" style="' + renkStil(t.color, 0.2) + '" href="#/t/' + t.kod + '">' +
            '<div class="ust"><small style="font-weight:800;color:' + esc(t.color) + '">TEMA ' + t.no + '</small>' + (bitti ? '<span class="cl-rozet">' + bitti + ' / ' + top + '</span>' : '') + '</div>' +
            '<h2>' + esc(t.title) + '</h2><p>' + esc(t.titleTr) + '</p>' +
            '<p style="font-size:13px">' + t.kategoriler.length + ' kelime grubu · ' + t.kagitlar.length + ' çalışma kâğıdı · ' + OYUNLAR.length + ' oyun</p></a>';
        }).join('') + '</div>');
      ekKart();
    });
  }

  // ---------------- 3B simgeler (27.12.2026): /calisma/simge/<ad>.webp; kaynak ve kesim Erayhocam/calisma-simgeleri ----------------
  // Kelime grubunun adı (kelime.json → cat) → simge. 'tema:Ad' yalnız o temada. Listede olmayan yeni grup eski emojisiyle görünür.
  var SIMGE = {
    'Nouns': 'isim', 'Verbs': 'fiil', 'Adjectives': 'sifat', 'Adverbs & Others': 'zarf', 'Phrases': 'obek',
    'Task Words': 'yonerge', 'Useful Expressions': 'kalip', 'Frequency Adverbs': 'siklik', 'Frequency': 'siklik', 'Telling the Time': 'saat',
    'Days of the Week': 'gunler', 'Routines & Time': 'rutin-zaman', 'Numbers': 'sayilar', 'Quantity': 'miktar', 'Quantity & Possession': 'miktar',
    'Sequence Words': 'siralama', 'Object Pronouns': 'nesne-zamiri', 'Possessive Pronouns': 'iyelik-zamiri', 'Possessive Adjectives': 'iyelik-sifati', 'Reflexive Pronouns': 'donuslu',
    'Comparisons': 'karsilastirma', 'Adjectives & Comparisons': 'karsilastirma', 'Past Simple Verbs': 'gecmis', 'Irregular Past Verbs': 'gecmis', 'Future Plans': 'gelecek-plan',
    'Places at School': 'okul', 'School Life': 'okul', 'School Places & Events': 'okul', 'People at School': 'okul-insan', 'School Clubs': 'kulup',
    'Activities': 'etkinlik', 'School Subjects': 'dersler', 'Classroom Objects': 'sinif-esya', 'Classroom Rules & Language': 'sinif-kural', 'Rules': 'kural',
    'Obligation': 'zorunluluk', 'Blogs & E-mails': 'eposta', 'The Internet': 'internet', 'Countries': 'ulkeler', 'Countries & Nationalities': 'ulkeler',
    'National & Religious Days': 'bayram', 'Celebrations': 'kutlama', 'Body Parts': 'vucut', 'Physical Features': 'fiziksel', 'Appearance and Personality': 'kisilik',
    'Clothes': 'kiyafet', 'Accessories': 'aksesuar', 'Clothes & Accessories': 'aksesuar', 'Fashion & Style': 'moda', 'Daily Routines & Activities': 'gunluk-rutin',
    'Family Members': 'aile', 'Friendship': 'arkadaslik', 'Opinions': 'gorus', 'Dreams': 'hayal', 'Responsibility': 'sorumluluk',
    'Teen Life': 'genc', 'Hobbies & Activities': 'hobi', 'Sports': 'spor', 'Biographies': 'biyografi', 'Places & Events': 'festival',
    'Festivals & Events': 'festival', 'Things': 'esyalar', 'Places in the City': 'sehir', 'Parts of the House': 'ev-bolum', 'Furniture & Objects': 'mobilya',
    'Home & Furniture': 'mobilya', 'Types of Houses': 'ev-tur', 'Jobs': 'meslek', 'Working Places': 'is-yeri', 'Transportation': 'ulasim',
    'Prepositions of Place': 'yer-edat', 'Public Buildings': 'kamu-bina', 'Chores': 'ev-isi', 'Television': 'televizyon', 'Types of Music': 'muzik',
    'On the Phone': 'telefon', 'Science': 'bilim', 'Food': 'yiyecek', 'Desserts & Sweets': 'tatli', 'Drinks': 'icecek',
    'At the Restaurant': 'restoran', 'Cooking Verbs': 'pisirme', 'In the Kitchen': 'mutfak', 'Kitchen Tools': 'mutfak-alet', 'Food & Cuisine': 'mutfak-kultur',
    'Wild Animals': 'aslan', '7-4:Wild Animals': 'kaplan', 'Types of Animals': 'hayvan-tur', 'Habitats': 'yasam-alan', 'Body Parts & Abilities': 'hayvan-vucut',
    'Planet Earth': 'dunya', 'Global Problems': 'kuresel-sorun', 'Environment': 'cevre', 'Seasons & Weather': 'mevsim', 'Weather': 'hava',
    'Natural Forces': 'afet', 'Holidays & Places': 'tatil', 'Tourism': 'tatil', 'Holiday Activities': 'tatil-etkinlik', 'Things for Holidays': 'tatil-esya',
    'Nature Activities': 'doga-etkinlik', 'Adventures': 'macera', 'Extreme Sports': 'ekstrem', 'Space & Planets': 'gezegen', 'Planets': 'gezegen',
    'Future & Technology': 'gelecek-tekno'
  };
  function simge(ad) { return '<img class="cl-simge" src="/calisma/simge/' + ad + '.webp" alt="" width="160" height="160">'; }
  function grupSimge(kod, cat, emoji) { var a = SIMGE[kod + ':' + cat] || SIMGE[cat]; return a ? simge(a) : esc(emoji || '📘'); }

  // Tema sayfasındaki bölüm kartları (27.12.2026; eski ince sekme şeridi bölüm gibi durmuyordu). Simgeler /calisma/bolum/, Tahta Modu simgeleriyle aynı.
  function bolumler(t, sekme, dk) {
    var kelime = t.kategoriler.reduce(function (a, k) { return a + (k.n || 0); }, 0);
    var B = [['kelime', 'Kelimeler', kelime + ' kelime', '#1a7279'], ['kagit', 'Çalışma Kâğıtları', t.kagitlar.length + ' kâğıt', '#b04a3f'], ['oyun', 'Oyunlar', OYUNLAR.length + ' oyun', '#6b4fb3']];
    if (dk) B.push(['dinleme', 'Dinleme', 'Dinle, cevapla', '#2461a6'], ['konusma', 'Konuşma', 'Sesli pratik', '#94601c']);
    return '<nav class="cl-bolumler' + (dk ? ' bes' : '') + '" aria-label="Temanın bölümleri">' + B.map(function (b) {
      return '<a href="#/t/' + t.kod + (b[0] === 'kelime' ? '' : '/' + b[0]) + '" style="' + renkStil(b[3], 0.13) + '"' + (sekme === b[0] ? ' class="on" aria-current="page"' : '') + '>' +
        '<span class="cl-bolum-ik"><img src="/calisma/bolum/' + b[0] + '.webp" alt="" width="128" height="128"></span><b>' + b[1] + '</b><small>' + b[2] + '</small></a>';
    }).join('') + '</nav>';
  }

  function temaGoster(kod, sekme) {
    return bekle(Promise.all([tema(kod), yollar(), dkTemalar()])).then(function (r) {
      var t = r[0], Y = r[1][kod], dk = r[2].indexOf(kod) >= 0;
      if (!t) return bulunamadi();
      sekme = sekme === 'kagit' || sekme === 'oyun' || (dk && (sekme === 'dinleme' || sekme === 'konusma')) ? sekme : 'kelime';
      var ust = yol([['Sınıflar', '#/s'], [t.sinif + '. Sınıf', '#/s/' + t.sinif], ['Tema ' + t.no]]) +
        '<div class="cl-baslik"><h1>' + esc(t.title) + '</h1><p>' + esc(t.titleTr) + ' · ' + t.sinif + '. Sınıf, Tema ' + t.no + '</p>' +
        (Y ? '<a class="cl-konu-bag" href="' + esc(Y.tema) + '">📘 Konu anlatımı →</a>' + (Y.k ? ' <a class="cl-konu-bag" href="' + esc(Y.k) + '">📖 Kelime listesi →</a>' : '') +
          (Y.oz ? ' <a class="cl-konu-bag" href="' + esc(Y.oz) + '">📄 Tema özeti (tek sayfa) →</a>' : '') : '') + '</div>' +
        bolumler(t, sekme, dk);
      if (sekme === 'dinleme') return dinlemeListesi(kod, ust);
      if (sekme === 'konusma') return konusmaListesi(kod, ust);
      if (sekme === 'kelime') {
        ciz(ust + '<div class="cl-izgara">' +
          '<a class="cl-kart eh-cam" style="--renk:var(--eh-bronz)" href="#/t/' + kod + '/k/hepsi"><div class="ust"><span class="ikon">' + simge('karisik') + '</span>' + rozet(ogeEnIyi(kod, 'hepsi')) + '</div>' +
          '<h2>Karışık tekrar</h2><p>Temanın bütün kelimelerinden rastgele</p></a>' +
          (veliGor() ? '' : '<a class="cl-kart eh-cam" style="--renk:var(--eh-petrol)" href="#/t/' + kod + '/bb"><div class="ust"><span class="ikon">' + simge('beyin') + '</span></div>' +
          '<h2>Beyin boşaltma</h2><p>2 dakikada bir gruptan aklına gelen bütün kelimeleri yaz</p></a>') +
          t.kategoriler.map(function (k) {
            return '<a class="cl-kart eh-cam" style="--renk:' + esc(t.color) + '" href="#/t/' + kod + '/k/' + k.i + '"><div class="ust"><span class="ikon">' + grupSimge(kod, k.cat, k.icon) + '</span>' + rozet(ogeEnIyi(kod, 'k' + k.i)) + '</div>' +
              '<h2>' + esc(k.cat) + '</h2><p>' + esc(k.tr) + ' · ' + k.n + ' kelime</p></a>';
          }).join('') + '</div>');
      } else if (sekme === 'oyun') {
        ciz(ust + '<p class="cl-not" style="margin:14px 4px 0">Temanın kelimeleri ve cümleleriyle oyna. Oyun sonuçları kaydedilmez; ' +
          (oturum && oturum.tur === 'ogrenci' ? 'oyunda adın görünür.' : 'giriş yaparsan oyunda adın görünür.') + '</p>' +
          [['k', 'Kelime oyunları'], ['c', 'Cümle ve karışık oyunlar']].map(function (b) {
            return '<section class="ck-bolum"><h2 class="cl-grup">' + b[1] + '</h2><div class="cl-izgara oy-izgara">' + OYUNLAR.filter(function (o) { return o[1] === b[0]; }).map(function (o) {
              return '<a class="cl-kart eh-cam ck oy" style="--renk:' + o[4] + '" href="#/t/' + kod + '/oyun/' + o[0] + '"><div class="oy-kapak"><img src="/calisma/oyun-kart/' + o[0] + '.webp" alt="" width="640" height="360" loading="lazy"></div>' +
                '<div class="ck-govde"><h3>' + o[2] + '</h3><p>' + o[3] + '</p></div></a>';
            }).join('') + '</div></section>';
          }).join(''));
      } else {
        kagitListesi(t, ust);
      }
    });
  }

  // ---------- Çalışma Kâğıtları listesi (07.12.2026 yeni tasarım) ----------
  // Kâğıt türü (temalar.json → cesit, araclar/kagit_adlari.py): [ad, simge, renk, süzgeç ailesi]
  var CESIT = {
    kelime: ['Kelimeler', '🔤', '#179265', 'kelime'],
    resimli: ['Resimli Kelimeler', '🖼️', '#0d8f86', 'kelime'],
    dilbilgisi: ['Dil Bilgisi', '🧩', '#4f5bd5', 'dilbilgisi'],
    okuma: ['Okuma', '📖', '#2b86c5', 'okuma'],
    hikaye: ['Resimli Hikâyeler', '💬', '#d9466f', 'okuma'],
    gercek: ['Gerçek Hayat Metinleri', '🗺️', '#c47d12', 'okuma'],
    yazma: ['Yazma', '✍️', '#d8643a', 'yazma'],
    oyun: ['Düşün ve Oyna', '🎲', '#a845b5', 'oyun'],
    karma: ['Karma Tekrar', '🔁', '#9a7342', 'karma']
  };
  var AILE = [['kelime', 'Kelime'], ['dilbilgisi', 'Dil bilgisi'], ['okuma', 'Okuma'], ['yazma', 'Yazma'], ['oyun', 'Oyunlu'], ['karma', 'Tekrar']];
  var ksSuzgec = 'hepsi';                // seçili süzgeç sayfalar arasında korunur (kâğıttan geri dönünce)
  function cesit(k) { return CESIT[k.cesit] || (k.tur === 'gr' ? CESIT.dilbilgisi : CESIT.karma); }
  function kapakYolu(kod, k) { return k.kapak ? VERI + kod + '/kapak/' + k.id + '.jpg?v=' + VERI_SURUM : ''; }
  function kagitNo(k) { var m = /(\d+)\s*$/.exec(k.baslik || ''); return m ? m[1] : ''; }
  function ozetMetni(k) {
    if (k.n == null) return esc(k.alt || '');
    return (k.ozet ? 'Konu özeti + ' : '') + k.n + ' alıştırma';
  }

  function kagitKarti(kod, k) {
    var c = cesit(k), p = enIyi(kod, 'kagit', k.id), kp = kapakYolu(kod, k), b = k.bolum || [];
    var cips = b.slice(0, 3).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + (b.length > 3 ? '<span class="fazla">+' + (b.length - 3) + '</span>' : '');
    return '<a class="cl-kart ck eh-cam" data-aile="' + c[3] + '"' + (p != null ? ' data-bitti="1"' : '') + ' style="' + renkStil(c[2], 0.13) + '" href="#/t/' + kod + '/ks/' + k.id + '">' +
      (kp ? '<div class="ck-kapak"><img src="' + kp + '" alt="" loading="lazy" width="492" height="160"></div>'
        : '<div class="ck-kapak bos" aria-hidden="true"><span>' + c[1] + '</span></div>') +
      '<div class="ck-govde"><div class="ck-ust"><span class="ck-tur">' + c[1] + ' ' + esc(c[0]) + '</span>' + rozet(p) + '</div>' +
      '<h3>' + esc(k.ad || k.baslik) + '</h3>' + (cips ? '<div class="ck-cips">' + cips + '</div>' : '') +
      '<div class="ck-alt">' + esc(k.baslik) + ' · ' + ozetMetni(k) + '</div></div>' +
      (p != null ? '<i class="ck-bar" style="width:' + Math.max(p, 4) + '%"></i>' : '') + '</a>';
  }
  function kagitSatiri(kod, k) {
    var c = cesit(k), p = enIyi(kod, 'kagit', k.id);
    return '<a class="ck-satir" data-aile="' + c[3] + '"' + (p != null ? ' data-bitti="1"' : '') + ' style="--renk:' + c[2] + '" href="#/t/' + kod + '/ks/' + k.id + '">' +
      '<span class="ck-no">' + esc(kagitNo(k)) + '</span><span class="ck-satir-ad"><b>' + esc(k.ad || k.baslik) + '</b><small>' + ozetMetni(k) +
      (k.bolum && k.bolum.length ? ': ' + esc(k.bolum.join(', ')) : '') + '</small></span>' + (p != null ? rozet(p) : '<span class="ck-ok" aria-hidden="true">›</span>') + '</a>';
  }

  // Üstteki "sıradaki kâğıt" kartı: hiç çözülmemişse ilk kâğıt, sonra sıradaki çözülmemiş kâğıt,
  // hepsi çözüldüyse puanı en düşük (%80 altı) kâğıt; o da yoksa tebrik.
  function devamKarti(kod, l) {
    var cozulen = l.filter(function (k) { return enIyi(kod, 'kagit', k.id) != null; }).length;
    var sira = l.filter(function (k) { return k.tur !== 'gr'; }).concat(l.filter(function (k) { return k.tur === 'gr'; }));
    var k = sira.filter(function (x) { return enIyi(kod, 'kagit', x.id) == null; })[0], etiket, dugme;
    if (k) { etiket = cozulen ? S('Sıradaki kâğıdın', 'Sıradaki kâğıt') : S('Buradan başla', 'İlk kâğıt'); dugme = cozulen ? 'Devam et' : 'Başla'; }
    else {
      k = sira.slice().sort(function (a, b) { return enIyi(kod, 'kagit', a.id) - enIyi(kod, 'kagit', b.id); })[0];
      if (k && enIyi(kod, 'kagit', k.id) < 80) { etiket = S('Puanını yükselt', 'Puanı en düşük kâğıt'); dugme = 'Yeniden çöz'; } else k = null;
    }
    var ilerle = '<div class="ck-genel"><div class="ck-genel-cubuk"><i style="width:' + yuzde(cozulen, l.length) + '%"></i></div><small>' +
      (cozulen ? l.length + ' kâğıttan ' + cozulen + '\'' + ekKesme(cozulen) + ' çözüldü' : l.length + (oturum && oturum.ogretmen ? ' kâğıt var' : ' kâğıt seni bekliyor')) + '</small></div>';
    if (!k) return '<div class="ck-devam eh-cam bitti"><div class="ck-devam-resim bos" aria-hidden="true"><span>🏆</span></div><div class="ck-devam-orta">' +
      '<small>' + S('Tebrikler!', 'Tema tamamlandı') + '</small><b>' + S('Bu temanın bütün kâğıtlarını çözdün.', 'Bu temanın bütün kâğıtları çözüldü.') + '</b>' + ilerle + '</div></div>';
    var c = cesit(k), kp = kapakYolu(kod, k);
    return '<a class="ck-devam eh-cam" style="' + renkStil(c[2], 0.16) + '" href="#/t/' + kod + '/ks/' + k.id + '">' +
      (kp ? '<div class="ck-devam-resim"><img src="' + kp + '" alt="" width="492" height="160"></div>' : '<div class="ck-devam-resim bos" aria-hidden="true"><span>' + c[1] + '</span></div>') +
      '<div class="ck-devam-orta"><small>' + etiket + '</small><b>' + esc(k.ad || k.baslik) + '</b><span class="ck-devam-alt">' + c[1] + ' ' + esc(k.baslik) + ' · ' + ozetMetni(k) + '</span>' + ilerle + '</div>' +
      '<span class="cl-dugme">' + dugme + ' →</span></a>';
  }
  // "3'ü", "4'ü", "5'i", "6'sı" … (sayının okunuşuna göre iyelik eki)
  function ekKesme(n) {
    var s = n % 10, o = n % 100 - s;
    var son = s ? ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][s] : o ? { 10: 'u', 20: 'si', 30: 'u', 40: 'ı', 50: 'si', 60: 'ı', 70: 'i', 80: 'i', 90: 'ı' }[o] : 'ü';
    return son;
  }

  function kagitListesi(t, ust) {
    var kod = t.kod, l = t.kagitlar;
    var bolumler = [
      ['Konuyu öğren', 'Kelimeler, dil bilgisi ve okuma', l.filter(function (k) { return k.tur === 'ws' && !k.yeni; })],
      ['Oyna ve uygula', 'Bulmaca, çizgi roman, şifre çözme, gerçek hayattan metinler', l.filter(function (k) { return k.yeni; })],
      ['Çalışma kitabı', 'Ders kitabının çalışma kitabından kâğıtlar', l.filter(function (k) { return k.tur === 'wb'; })]
    ];
    var gr = l.filter(function (k) { return k.tur === 'gr'; });
    var say = {}; l.forEach(function (k) { var a = cesit(k)[3]; say[a] = (say[a] || 0) + 1; });
    var cozulen = l.filter(function (k) { return enIyi(kod, 'kagit', k.id) != null; }).length;
    var cipler = [['hepsi', 'Tümü', l.length]].concat(AILE.filter(function (a) { return say[a[0]]; }).map(function (a) { return [a[0], a[1], say[a[0]]]; }));
    if (cozulen && cozulen < l.length) cipler.push(['cozulmeyen', 'Çözmediklerim', l.length - cozulen]);
    if (!cipler.some(function (c) { return c[0] === ksSuzgec; })) ksSuzgec = 'hepsi';
    var grAcik = oku('eh-cl-gr-acik', true);
    ciz(ust + devamKarti(kod, l) +
      '<div class="ck-suzgec" role="group" aria-label="Kâğıtları süz">' + cipler.map(function (c) {
        return '<button type="button" data-s="' + c[0] + '" aria-pressed="' + (c[0] === ksSuzgec) + '">' + c[1] + ' <small>' + c[2] + '</small></button>';
      }).join('') + '</div>' +
      bolumler.map(function (b) {
        if (!b[2].length) return '';
        return '<section class="ck-bolum"><h2 class="cl-grup">' + b[0] + '</h2><p class="ck-bolum-alt">' + b[1] + '</p>' +
          '<div class="cl-izgara ck-izgara">' + b[2].map(function (k) { return kagitKarti(kod, k); }).join('') + '</div></section>';
      }).join('') +
      (gr.length ? '<section class="ck-bolum"><details class="ck-liste eh-cam"' + (grAcik ? ' open' : '') + '><summary><span class="ck-liste-ikon" aria-hidden="true">🧩</span>' +
        '<span class="ck-liste-bas"><b>Dil bilgisi kâğıtları</b><small>' + gr.length + ' kâğıt · her biri tek bir konuyu anlatır ve alıştırır</small></span><span class="ck-ok" aria-hidden="true">⌄</span></summary>' +
        gr.map(function (k) { return kagitSatiri(kod, k); }).join('') + '</details></section>' : '') +
      '<p class="ck-bos" hidden>Bu süzgece uyan kâğıt yok.</p>');
    var det = $app.querySelector('.ck-liste');
    if (det) det.addEventListener('toggle', function () { if (!det._oto) yaz('eh-cl-gr-acik', det.open); det._oto = false; });
    function uygula() {
      $app.querySelectorAll('.ck-suzgec button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.s === ksSuzgec)); });
      $app.querySelectorAll('[data-aile]').forEach(function (x) {
        x.hidden = !(ksSuzgec === 'hepsi' || x.dataset.aile === ksSuzgec || (ksSuzgec === 'cozulmeyen' && !x.dataset.bitti));
      });
      var gorunen = 0;
      $app.querySelectorAll('.ck-bolum').forEach(function (s) {
        var n = s.querySelectorAll('[data-aile]:not([hidden])').length; s.hidden = !n; gorunen += n;
      });
      if (det && ksSuzgec !== 'hepsi' && !det.open && det.querySelector('[data-aile]:not([hidden])')) { det._oto = true; det.open = true; }
      $app.querySelector('.ck-bos').hidden = gorunen > 0;
    }
    $app.querySelectorAll('.ck-suzgec button').forEach(function (b) { b.onclick = function () { ksSuzgec = b.dataset.s; uygula(); }; });
    uygula();
  }

  function kategoriVerisi(kod, ki) {
    return Promise.all([tema(kod), getir(kod + '/kelime.json')]).then(function (r) {
      var t = r[0], v = r[1], hepsi = [];
      v.forEach(function (c) { c.words.forEach(function (w) { hepsi.push(w); }); });
      if (ki === 'hepsi') return { t: t, ad: 'Karışık tekrar', tr: 'Bütün kelimeler', ik: simge('karisik'), kelimeler: hepsi, havuz: hepsi, oge: 'hepsi' };
      var c = v[+ki]; if (!c) return null;
      return { t: t, ad: c.cat, tr: c.tr, ik: grupSimge(kod, c.cat, c.icon), kelimeler: c.words, havuz: hepsi, oge: 'k' + ki };
    });
  }

  var ETKINLIKLER = [
    ['kart', simge('kart'), 'Kelime kartları', 'Kartı çevir, anlamını gör, dinle'],
    // bayraklar emoji değil SVG: Windows'taki Chrome/Edge bayrak emojisi yerine "GB" / "TR" harfleri gösteriyor
    ['en-tr', '<svg class="cl-bayrak" viewBox="0 0 60 30" width="34" height="17" aria-hidden="true"><rect width="60" height="30" fill="#012169"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" stroke-width="2"/><path d="M30,0 V30 M0,15 H60" stroke="#fff" stroke-width="10"/><path d="M30,0 V30 M0,15 H60" stroke="#C8102E" stroke-width="6"/></svg>', 'İngilizce → Türkçe', 'Kelimenin Türkçesini seç'],
    ['tr-en', '<svg class="cl-bayrak" viewBox="0 0 30 20" width="30" height="20" aria-hidden="true"><rect width="30" height="20" fill="#E30A17"/><circle cx="11" cy="10" r="5" fill="#fff"/><circle cx="12.25" cy="10" r="4" fill="#E30A17"/><polygon points="13.80,10.00 15.49,9.41 15.53,7.62 16.61,9.05 18.32,8.53 17.30,10.00 18.32,11.47 16.61,10.95 15.53,12.38 15.49,10.59" fill="#fff"/></svg>', 'Türkçe → İngilizce', 'Türkçesi verilen kelimeyi bul'],
    ['dinle', simge('dinle'), 'Dinle ve seç', 'Duyduğun kelimeyi seç'],
    ['yaz', simge('yazarak'), 'Yazarak öğren', 'Türkçesini gör, İngilizcesini yaz'],
  ];

  function kategoriGoster(kod, ki) {
    return bekle(kategoriVerisi(kod, ki)).then(function (K) {
      if (!K) return bulunamadi();
      var t = K.t;
      ciz(yol([['Sınıflar', '#/s'], [t.sinif + '. Sınıf', '#/s/' + t.sinif], ['Tema ' + t.no, '#/t/' + kod], [K.ad]]) +
        '<div class="cl-baslik"><h1>' + K.ik + ' ' + esc(K.ad) + '</h1><p>' + esc(K.tr) + ' · ' + K.kelimeler.length + ' kelime</p></div>' +
        '<div class="cl-etkinlikler">' + ETKINLIKLER.map(function (e) {
          return '<a class="cl-kart cl-etkinlik eh-cam" href="#/t/' + kod + '/k/' + ki + '/' + e[0] + '"><div class="ust"><span class="ikon">' + e[1] + '</span>' + rozet(enIyi(kod, e[0], K.oge)) + '</div>' +
            '<h2>' + e[2] + '</h2><p>' + e[3] + '</p></a>';
        }).join('') + '</div>');
    });
  }

  // ---------- test etkinlikleri (en-tr, tr-en, dinle) ----------
  function testGoster(kod, ki, etk, sadece) {
    return bekle(kategoriVerisi(kod, ki)).then(function (K) {
      if (!K) return bulunamadi();
      var t = K.t, kaynak = sadece && sadece.length ? sadece : K.kelimeler;
      var sorular = karistir(kaynak).slice(0, Math.min(SORU_SAYISI, kaynak.length));
      var i = 0, dogru = 0, yanlislar = [], bas = Date.now(), g = EKRAN;
      var ad = ETKINLIKLER.filter(function (e) { return e[0] === etk; })[0];
      var geriYol = '#/t/' + kod + '/k/' + ki;
      function secenekler(w) {
        var alan = etk === 'en-tr' ? 1 : 0;
        var havuz = (K.kelimeler.length >= 6 ? K.kelimeler : K.havuz).filter(function (x) { return x[alan] !== w[alan] && x[0] !== w[0]; });
        var anah = function (x) { return ipucusuz(x[alan], w[1 - alan]).toLowerCase(); };   // seçenekler ekranda göründükleri biçimle ayrı olmalı
        var goruldu = {}; goruldu[anah(w)] = 1;
        var sec = [w];
        karistir(havuz).some(function (x) { var k = anah(x); if (!goruldu[k]) { goruldu[k] = 1; sec.push(x); } return sec.length >= 4; });
        return karistir(sec);
      }
      function soru() {
        if (i >= sorular.length) return bitir();
        if (!buEkran(g)) return;
        var w = sorular[i], ops = secenekler(w), alan = etk === 'en-tr' ? 1 : 0;
        var ust = etk === 'en-tr' ? '<div class="yonerge">Bu kelimenin Türkçesi hangisi?</div><div class="metin">' + esc(ipucusuz(w[0], w[1])) + '</div><button class="cl-ses" id="dinle-k" aria-label="Dinle" style="margin:10px auto 0">🔊</button>'
          : etk === 'tr-en' ? '<div class="yonerge">Bu kelimenin İngilizcesi hangisi?</div><div class="metin">' + esc(ipucusuz(w[1], w[0])) + '</div>'
          : '<div class="yonerge">Dinle ve duyduğun kelimeyi seç</div><button class="cl-ses buyuk-ses" id="dinle-k" aria-label="Yeniden dinle">🔊</button>';
        $app.querySelector('.cl-oyun').innerHTML = ilerlemeCubugu(i, sorular.length, dogru) +
          '<div class="cl-soru">' + ust + '</div><div class="cl-secenekler">' + ops.map(function (o, j) {
            return '<button class="cl-secenek" data-j="' + j + '">' + esc(ipucusuz(o[alan], w[1 - alan])) + '</button>';
          }).join('') + '</div>';
        var d = document.getElementById('dinle-k'); if (d) d.onclick = function () { soyle(w[0]); };
        if (etk === 'dinle') setTimeout(function () { soyle(w[0]); }, 250);
        $app.querySelectorAll('.cl-secenek').forEach(function (b) {
          b.onclick = function () {
            var o = ops[+b.dataset.j], ok = o === w;
            $app.querySelectorAll('.cl-secenek').forEach(function (x) { x.disabled = true; if (ops[+x.dataset.j] === w) x.classList.add('dogru'); });
            if (!ok) { b.classList.add('yanlis'); yanlislar.push(w); } else dogru++;
            bip(ok); if (etk !== 'dinle' && ok) soyle(w[0]);
            i++; setTimeout(soru, ok ? 850 : 1700);
          };
        });
      }
      function bitir() { sonucGoster(kod, ki, etk, K, dogru, sorular.length, yanlislar, (Date.now() - bas) / 1000, g); }
      ciz(yol([['Tema ' + t.no, '#/t/' + kod], [K.ad, geriYol], [ad[2]]]) + '<div class="cl-oyun eh-cam"></div>');
      soru();
    });
  }
  function ilerlemeCubugu(i, n, d) {
    return '<div class="cl-ilerleme"><i style="width:' + Math.round(100 * i / n) + '%"></i></div>' +
      '<div class="cl-sayac"><span>Soru ' + Math.min(i + 1, n) + ' / ' + n + '</span><span>✓ ' + d + '</span></div>';
  }

  // ---------- yazma ----------
  // ✍️ Yazma kontrolü (Yazarak öğren + kelime tekrarının yazma soruları ortak kullanır).
  // "How often …?" → "how often": üç nokta (…), ok (→), tire (– — -) ve noktalama yazılmaz; Türkçe/aksanlı harf (Türkiye, café,
  // İstanbul) düz harfle de kabul. Öğrenci klavyeden yazamayacağı işarete takılmasın (17.12.2026: 6.1 "How often" hatalı sayılıyordu).
  function yzNorm(s) {
    return String(s).replace(/İ/g, 'i').replace(/ı/g, 'i').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[’‘`´]/g, "'").replace(/\(.*?\)/g, '').replace(/…|\.\.\./g, ' ').replace(/[→—–-]/g, ' ')
      .replace(/[.!?,;:"“”]+/g, '').replace(/\s+/g, ' ').trim();
  }
  function yzTanimsiz(s) { return yzNorm(s).replace(/^(a|an|the|to) /, ''); }   // "a library" ↔ "library", "to run" ↔ "run"
  function yzVaryant(s) {   // "don't" = "do not" = "dont"
    var n = yzTanimsiz(s), v = {};
    [n, gAc(n, false), gAc(n, true)].forEach(function (x) { v[x] = 1; v[x.replace(/'/g, '')] = 1; });
    return v;
  }
  // "/" çoğu kelimede iki ayrı cevaptır ("rubbish / garbage"). Aşağıdakilerde ise yalnız {…} içi değişir, gerisi ortaktır:
  // "We should / must / have to recycle." → "We should recycle", "We must recycle", "We have to recycle" (28.12.2026: ipucu "2 kelime"
  // diyordu, "We should" doğru, "We should recycle" yanlış sayılıyordu). Listeye böyle bir kalıp eklenirse buraya da yaz.
  var YZ_ORTAK = {};
  ['read {books / a magazine}', 'get up {late / early}', 'tidying up {the house / the tent}', 'taking {photos / photographs}', '{hire / rent} a house',
    'pay {by card / in cash}', 'the Sun {rises / sets}', 'go {snorkelling / scuba diving}', '{air / water / soil} pollution', '{light / noise} pollution',
    '{once / twice} a week', 'TV {programme / show}', 'It was very {funny / boring}.', '{I think / I believe / I guess} I will …',
    'Do you think …? — {I hope so. / I hope not.}', '{game/music} store', 'We {should / must / have to} recycle.', 'We {shouldn’t / mustn’t} cut down the trees.',
    'It sounds {good / great / awesome}.', 'No, thanks. I’m {full / stuffed}.', 'What do you {like / dislike} doing?', 'I {like / love / enjoy} swimming.',
    'I {hate / dislike} running.', 'I’m {keen on / fond of} hiking.', 'What’s the cooking {time / temperature}?', '{get / keep} in touch',
    'Hello, this is Ali {speaking / calling}.', '{Hold on / Hang on} a minute, please.', 'The line is {bad / engaged}.', 'log {in / on}',
    'take out the {garbage / trash}', '{wash / dry} the dishes', '{keep / break} a promise', 'I {must / have to} take out the garbage.'
  ].forEach(function (k) {
    var m = k.match(/^(.*)\{(.*)\}(.*)$/);
    YZ_ORTAK[k.replace(/[{}]/g, '')] = m[2].split('/').map(function (x) { return m[1] + x.trim() + m[3]; });
  });
  function yzParcalar(cevap) {   // yazılabilecek cevaplar; ilki ipucunda anlatılan. Parantez içindeki "/" bölünmez: "sleeves (long / loose / tight)"
    return YZ_ORTAK[cevap.trim()] || cevap.replace(/\(.*?\)/g, '').split('/');
  }
  function yzSecenekler(cevap) {   // parantezin içi de yazılabilir: "hold (on)" → "hold" ya da "hold on"
    return yzParcalar(cevap).concat([cevap, cevap.replace(/[()]/g, '')]);
  }
  function yzKabul(cevap, girdi) {
    var g = Object.keys(yzVaryant(girdi));
    return yzSecenekler(cevap).some(function (x) { var v = yzVaryant(x); return g.some(function (y) { return v[y]; }); });
  }
  function yzIpucu(e) {   // ilk seçeneğin harf sayısı (boşluk, işaret sayılmaz); birden çok kelimeyse kelime sayısı da
    var k = yzNorm(yzParcalar(e)[0]).split(' ').filter(Boolean), h = k.join('').replace(/[^a-z]/g, '').length;
    return (k.length > 1 ? k.length + ' kelime · ' : '') + h + ' harf';
  }
  // Türkçesi, ilk harfi ve ipucu birebir aynı olan başka kelime ("sevmek", l…, 4 harf → like / love): öğrenci hangisinin istendiğini
  // bilemez, ikisi de doğru sayılır (29.12.2026). Dönen: yazdığı kelime | null.
  function yzEs(w, girdi, havuz) {
    var tr = function (x) { return String(x[1] || '').toLocaleLowerCase('tr').trim(); }, bas = function (x) { return (x[0].trim()[0] || '').toLowerCase(); };
    return (havuz || []).filter(function (x) {
      return x[0] !== w[0] && tr(x) && tr(x) === tr(w) && bas(x) === bas(w) && yzIpucu(x[0]) === yzIpucu(w[0]) && yzKabul(x[0], girdi);
    })[0] || null;
  }
  function yzMesafe(a, b) {   // harf ekleme/silme/değiştirme ve yan yana iki harfin yer değiştirmesi (freind) birer hata
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  // Neredeyse doğru: en az 4 harflik cevapta tek harf hatası (beautifull, freind). Kelime tekrarında kutu ne ilerler ne geri düşer.
  function yzYakin(cevap, girdi) {
    var g = yzTanimsiz(girdi).replace(/'/g, '');
    return yzSecenekler(cevap).some(function (x) {
      var c = yzTanimsiz(x).replace(/'/g, '');
      return c.replace(/[^a-z]/g, '').length >= 4 && yzMesafe(c, g) === 1;
    });
  }
  function yazGoster(kod, ki, sadece) {
    return bekle(kategoriVerisi(kod, ki)).then(function (K) {
      if (!K) return bulunamadi();
      var t = K.t, kaynak = sadece && sadece.length ? sadece : K.kelimeler;
      var sorular = karistir(kaynak).slice(0, Math.min(SORU_SAYISI, kaynak.length));
      var i = 0, dogru = 0, yanlislar = [], bas = Date.now(), g = EKRAN;
      function kabul(w, girdi) { return yzKabul(w[0], girdi) || !!yzEs(w, girdi, K.havuz); }
      var ipucu = yzIpucu;
      function soru() {
        if (i >= sorular.length) return sonucGoster(kod, ki, 'yaz', K, dogru, sorular.length, yanlislar, (Date.now() - bas) / 1000, g);
        if (!buEkran(g)) return;
        var w = sorular[i], ilk = w[0].trim()[0] || '';
        $app.querySelector('.cl-oyun').innerHTML = ilerlemeCubugu(i, sorular.length, dogru) +
          '<div class="cl-soru"><div class="yonerge">İngilizcesini yaz</div><div class="metin">' + esc(ipucusuz(w[1], w[0])) + '</div>' +
          '<div class="yonerge" style="margin-top:8px">İpucu: “' + esc(ilk) + '” ile başlıyor · ' + ipucu(w[0]) + '</div></div>' +
          '<form class="cl-yaz" id="yaz-f" autocomplete="off"><input id="yaz-i" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Cevabın">' +
          '<button class="cl-dugme" type="submit">Kontrol</button></form><div class="cl-cevap" id="yaz-c"></div>' +
          '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme ikincil kucuk" id="yaz-bil">Bilmiyorum, Göster</button></div>';
        var inp = document.getElementById('yaz-i'), c = document.getElementById('yaz-c'), cevaplandi = false;
        inp.focus();
        function sonuc(ok) {
          if (cevaplandi) return; cevaplandi = true;
          inp.disabled = true; inp.classList.add(ok ? 'dogru' : 'yanlis');
          c.className = 'cl-cevap ' + (ok ? 'dogru' : 'yanlis'); c.textContent = ok ? '✓ Doğru!' : 'Doğrusu: ' + w[0];
          if (ok) dogru++; else yanlislar.push(w);
          bip(ok); soyle(w[0]); i++; setTimeout(soru, ok ? 1000 : 2200);
        }
        document.getElementById('yaz-f').onsubmit = function (e) { e.preventDefault(); if (!inp.value.trim()) return; sonuc(kabul(w, inp.value)); };
        document.getElementById('yaz-bil').onclick = function () { sonuc(false); };
      }
      ciz(yol([['Tema ' + t.no, '#/t/' + kod], [K.ad, '#/t/' + kod + '/k/' + ki], ['Yazarak öğren']]) + '<div class="cl-oyun eh-cam"></div>');
      soru();
    });
  }

  // ---------- kartlar ----------
  function kartGoster(kod, ki) {
    return bekle(kategoriVerisi(kod, ki)).then(function (K) {
      if (!K) return bulunamadi();
      var t = K.t, kartlar = karistir(ki === 'hepsi' ? karistir(K.kelimeler).slice(0, 30) : K.kelimeler), i = 0, bilinen = 0, tekrar = [], bas = Date.now();
      function goster() {
        if (i >= kartlar.length) return sonucGoster(kod, ki, 'kart', K, bilinen, kartlar.length, tekrar, (Date.now() - bas) / 1000, EKRAN);
        var w = kartlar[i];
        $app.querySelector('.cl-oyun').innerHTML = ilerlemeCubugu(i, kartlar.length, bilinen) +
          '<div class="cl-flash" id="fl"><div class="cl-flash-ic"><div class="cl-flash-yuz eh-cam"><div>' + esc(ipucusuz(w[0], w[1])) + '<small>Anlamını görmek için dokun</small></div></div>' +
          '<div class="cl-flash-yuz arka eh-cam"><div>' + esc(w[1]) + '<small>' + esc(w[0]) + '</small></div></div></div></div>' +
          '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-ses" id="fl-s" aria-label="Dinle">🔊</button>' +
          '<button class="cl-dugme ikincil" id="fl-h">Tekrar Çalışayım</button><button class="cl-dugme petrol" id="fl-e">Biliyorum ✓</button></div>' +
          '<div class="cl-dugmeler" style="justify-content:center;margin-top:8px"><button class="cl-dugme ikincil kucuk" id="fl-b">Burada Bitir</button></div>';
        var fl = document.getElementById('fl');
        fl.onclick = function () { fl.classList.toggle('cevrik'); };
        document.getElementById('fl-s').onclick = function () { soyle(w[0]); };
        document.getElementById('fl-e').onclick = function () { bilinen++; i++; goster(); };
        document.getElementById('fl-h').onclick = function () { tekrar.push(w); i++; goster(); };
        document.getElementById('fl-b').onclick = function () { kartlar = kartlar.slice(0, i); goster(); };
        soyle(w[0]);
      }
      ciz(yol([['Tema ' + t.no, '#/t/' + kod], [K.ad, '#/t/' + kod + '/k/' + ki], ['Kelime kartları']]) + '<div class="cl-oyun eh-cam"></div>');
      goster();
    });
  }

  // ---------- sonuç ----------
  var sonYanlislar = null;
  function sonucGoster(kod, ki, etk, K, dogru, toplam, yanlislar, sure, g) {   // g: soruların açıldığı ekran
    if (!toplam) { location.hash = '#/t/' + kod + '/k/' + ki; return; }
    var p = yuzde(dogru, toplam), yil = p >= 90 ? '⭐⭐⭐' : p >= 70 ? '⭐⭐' : p >= 40 ? '⭐' : '';
    var durum = '<p id="kayit-d">' + (oturum && oturum.tur === 'ogrenci' ? 'Kaydediliyor…' : (oturum && oturum.ogretmen ? '' : 'Bu cihaza kaydedildi.')) + '</p>';
    kaydet(kod, etk, K.oge, dogru, toplam - dogru, toplam, sure, yanlislar.length ? { yanlis: yanlislar.slice(0, 40).map(function (w) { return w[0]; }) } : null)
      .then(function (ok) { var d = document.getElementById('kayit-d'); if (d && buEkran(g) && oturum && oturum.tur === 'ogrenci') d.textContent = ok ? 'Çalışman kaydedildi ✓' : 'Kaydedilemedi (bağlantı); sonuç yalnız ekranda.'; });
    sonYanlislar = { kod: kod, ki: ki, etk: etk, liste: yanlislar.slice() };
    if (yanlislar.length) tekrarEkle(kod, yanlislar);   // 🧠 yanlış yapılan kelimeler tekrar kutusuna: yarın sorulur
    if (!buEkran(g)) return;
    $app.querySelector('.cl-oyun').innerHTML = '<div class="cl-sonuc"><div class="yuzde">%' + p + '</div><div class="yildiz">' + yil + '</div>' +
      '<p>' + (etk === 'kart' ? toplam + ' karttan ' + dogru + ' tanesini biliyorsun.' : toplam + ' sorudan ' + dogru + ' doğru.') + '</p>' + durum +
      (yanlislar.length && !(oturum && oturum.ogretmen) ? '<p style="font-size:14px">🧠 ' + (etk === 'kart' ? 'Tekrar çalışacağın' : 'Yanlış yaptığın') + ' kelimeler <a href="#/tekrar">tekrar kutuna</a> eklendi; yarın yeniden sorulacak.</p>' : '') + '</div>' +
      (yanlislar.length ? '<div class="cl-yanlislar"><h3>' + (etk === 'kart' ? 'Tekrar çalışacakların' : 'Yanlış yaptıkların') + '</h3><div class="cl-kelimeler eh-cam">' +
        yanlislar.map(function (w, i) { return '<div class="cl-kelime"><button class="cl-ses" data-i="' + i + '">🔊</button><span class="en">' + esc(w[0]) + '</span><span class="tr">' + esc(w[1]) + '</span></div>'; }).join('') + '</div></div>' : '') +
      '<div class="cl-dugmeler" style="justify-content:center">' +
      (yanlislar.length && etk !== 'kart' ? '<button class="cl-dugme petrol" id="s-y">Yanlışları Çalış</button>' : '') +
      '<button class="cl-dugme" id="s-t">Yeniden</button><a class="cl-dugme ikincil" href="#/t/' + kod + '/k/' + ki + '">Kategoriye Dön</a></div>';
    $app.querySelectorAll('.cl-yanlislar .cl-ses').forEach(function (b) { b.onclick = function () { soyle(yanlislar[+b.dataset.i][0]); }; });
    document.getElementById('s-t').onclick = function () { yonlendir(true); };
    var y = document.getElementById('s-y');
    if (y) y.onclick = function () { (etk === 'yaz' ? yazGoster(kod, ki, sonYanlislar.liste) : testGoster(kod, ki, etk, sonYanlislar.liste)); };
  }

  // ---------- çalışma kâğıdı ----------
  function kagitGoster(kod, id) {
    return bekle(Promise.all([tema(kod), getir(kod + '/ks/' + id + '.json'), yollar()])).then(function (r) {
      var t = r[0], W = r[1], Y = r[2][kod], konu = Y && Y.gr && Y.gr[id];
      if (!t || !W) return bulunamadi();
      var K = (t.kagitlar || []).filter(function (x) { return x.id === id; })[0] || {};
      var yeniTarz = /class="wfocus">\s*Focus:\s*New style/.test(W.html);   // Worksheet 5–8 yeni tarz bölümler
      var dosyaAdi = ('Eray Hocam - ' + t.sinif + '. Sınıf ' + t.title + ' - ' + W.baslik + (K.ad ? ' - ' + K.ad : '')).replace(/[\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').slice(0, 150).trim() + '.pdf';
      ciz(yol([['Sınıflar', '#/s'], [t.sinif + '. Sınıf', '#/s/' + t.sinif], ['Tema ' + t.no, '#/t/' + kod + '/kagit'], [W.baslik]]) +
        '<div class="cl-ks-cubuk eh-cam"><h2' + (K.ad ? ' class="cl-ks-ad">' + esc(K.ad) + '<small>' + esc(K.etiket || W.baslik) + ' · ' + esc(t.title) + '</small>' + (K.aciklama ? '<small class="cl-ks-aciklama">' + esc(K.aciklama) + '</small>' : '')
          : '>' + esc(W.baslik) + '<small>' + esc(t.title) + (W.alt ? ' · ' + esc(W.alt) : '') + '</small>') + '</h2>' +
        '<span class="cl-ks-skor" id="ks-skor"></span>' +
        '<span class="cl-ks-buyut" aria-label="Yakınlaştır"><button id="ks-kucult" aria-label="Küçült">−</button><span id="ks-olcek"></span><button id="ks-buyut" aria-label="Büyüt">+</button></span>' +
        (konu ? '<a class="cl-dugme ikincil kucuk" href="' + esc(konu) + '"><span class="i" aria-hidden="true">📘</span>Konuyu Oku</a>' : '') +
        '<a class="cl-dugme ikincil kucuk" id="ks-pdf" href="/calisma/pdf/' + kod + '/' + id + '.pdf" download="' +
          esc(dosyaAdi) + '" title="Yazdırıp kâğıt üzerinde çalışmak için (cevap anahtarı yok)"><span class="i" aria-hidden="true"><img src="/ortak/simge/pdf.svg" alt="" width="24" height="24"></span>PDF Olarak Kaydet</a>' +
        // 💬 Sınıfına gönder (Y14, 20.12.2026): WhatsApp'ta hazır mesaj, numara gerekmez; grubu kullanıcı seçer
        '<a class="cl-dugme ikincil kucuk" target="_blank" rel="noopener" title="WhatsApp\'ta sınıf grubuna gönder" href="https://wa.me/?text=' +
          encodeURIComponent('📝 ' + t.sinif + '. Sınıf İngilizce · Tema ' + t.no + ' ' + t.title.toLowerCase().replace(/(^|[\s&])([a-z])/g, function (m, b, c) { return b + c.toUpperCase(); }).replace(/ (And|In|The|Of) /g, function (w) { return w.toLowerCase(); }) + ': ' + (K.ad || W.baslik) + '\n' + location.origin + '/calisma/#/t/' + kod + '/ks/' + id) + '"><span class="i" aria-hidden="true">💬</span>Sınıfına Gönder</a>' +
        '<button class="cl-dugme ikincil kucuk" id="ks-cevap"><span class="i" aria-hidden="true">💡</span>Cevapları Göster</button>' +
        '<button class="cl-dugme ikincil kucuk" id="ks-temiz"><span class="i" aria-hidden="true">↺</span>Temizle</button>' +
        '<button class="cl-dugme petrol kucuk" id="ks-bitir">Bitirdim ✓</button></div>' +
        (yeniTarz
          ? '<p class="cl-not"style="margin:10px 4px 0">Boşluklara ve harf kutularına dokunup yaz. Bulmacada bir kareye ya da resme dokun, sonra harfleri yaz. Cümleyi sürükleyip balona ya da kutuya bırak (ya da önce cümleye, sonra kutuya dokun). Resimlere hikâye sırasıyla dokun. Yanlış kelimeye dokun, sonra doğrusunu yaz. Yazı küçükse <b>+</b> ile büyüt.' + (oturum && oturum.onay ? '' : ' 🔒 Cevaplar, bütün soruları cevapladıktan sonra açılır.') + '</p>'
          : '<p class="cl-not" style="margin:10px 4px 0">Kelimeyi sürükleyip boşluğa bırak — ya da önce kelimeye, sonra boşluğa dokun (telefonda en kolayı bu). Şıklara dokun; D/Y kutularına dokundukça değişir. Cümle kurmak için kelimelere sırayla dokun. Yazı küçükse <b>+</b> ile büyüt.' + (oturum && oturum.onay ? '' : ' 🔒 Cevaplar, bütün soruları cevapladıktan sonra açılır.') + '</p>') +
        // lang="en": büyük harfe çevrilen yazılarda (bulmaca, şifre) "i" → "İ" olmasın · .yeni: Worksheet 5–8 (calisma.css'te border-box, motordaki gibi)
        '<div class="cl-ks-sar"><div class="ws live' + (yeniTarz ? ' yeni' : '') + '" id="ks" lang="en"></div></div>');
      var st = document.getElementById('ks-css'); if (st) st.remove();
      st = document.createElement('style'); st.id = 'ks-css'; st.textContent = W.css; document.head.appendChild(st);
      // 📄 PDF: öğrenci kâğıdı yazdırıp kâğıt üzerinde çalışabilsin (calisma/pdf, araclar/kagit_pdf.py üretir). Girişli öğrencide öğretmene "PDF olarak kaydetti" kaydı düşer.
      document.getElementById('ks-pdf').addEventListener('click', function () {
        if (oturum && oturum.tur === 'ogrenci') rpc('calisma_kaydet', { p_token: oturum.token, p_tema: kod, p_etkinlik: 'pdf', p_oge: id, p_dogru: 0, p_yanlis: 0, p_toplam: 0, p_sure: 0, p_ayrinti: null }).catch(function () {});
        else if (oturum && oturum.tur === 'misafir' && !oturum.ogretmen && window.EHOturum && EHOturum.misafirKaydet) EHOturum.misafirKaydet(kod, 'pdf', id, 0, 0, 0, 0);
      });
      kagitEtkilesim(document.getElementById('ks'), W, kod, id);
    });
  }

  // ✍️ boşluk cevabı karşılaştırma: büyük/küçük harf, fazla boşluk, sondaki nokta önemsiz; kısaltmalar eşit ("isn't" = "is not",
  // "can't" = "cannot", "he's got" = "he has got"); kesmesiz yazım da kabul ("isnt"). Yazım hatası yanlış sayılır.
  // Türkçe klavyede çıkan ı / İ ve aksanlı harf de kabul ("lıbrary", "LİBRARY", "cafe"; 29.12.2026: kâğıtlarda ve dinlemede yanlış sayılıyordu).
  function gHarf(s) { return String(s || '').replace(/[ıİ]/g, 'i').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function gNorm(s) {
    return gHarf(s).replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').replace(/\s+([?!.,])/g, '$1').replace(/[.!?]+$/, '').trim();
  }
  function gAc(s, has) {
    return s.replace(/\bcan't\b/g, 'cannot').replace(/\bwon't\b/g, 'will not').replace(/\bshan't\b/g, 'shall not').replace(/n't\b/g, ' not')
      .replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/'d\b/g, ' would')
      .replace(/\b(he|she|it|that|what|where|who|there|here|how|this)'s\b/g, '$1 ' + (has ? 'has' : 'is'))
      .replace(/\bcan not\b/g, 'cannot').replace(/\s+/g, ' ').trim();
  }
  function gVaryant(s) {
    var n = gNorm(s), v = {};
    [n, gAc(n, false), gAc(n, true)].forEach(function (x) { v[x] = 1; v[x.replace(/'/g, '')] = 1; });
    return v;
  }
  function gDogru(girdi, cevaplar) {
    var g = gVaryant(girdi);
    return cevaplar.some(function (c) { var v = gVaryant(c); for (var k in g) if (v[k]) return true; return false; });
  }

  // 🏷️ Bölümün becerisi (öğretmen sayfasındaki analiz için): Okuma, Cümle kurma, İletişim, Dil bilgisi, Kelime.
  // Kâğıt türü id'den: gr = Dil bilgisi kâğıdı, ws = Çalışma kâğıdı, wb = Alıştırma. Seçenekli bölümlerde seçeneklere bakılır:
  // aynı kelimenin biçimleri (sing / sings), ortak kelime (There is / There are) ya da işlev kelimeleri (is / are, in / on) → Dil bilgisi; ayrı kelimeler → Kelime.
  var ISLEV = ('am is are was were be been being do does did don\'t doesn\'t didn\'t have has had haven\'t hasn\'t got can can\'t cannot could couldn\'t ' +
    'must mustn\'t should shouldn\'t will won\'t would may might shall let\'s let isn\'t aren\'t wasn\'t weren\'t a an the some any no much many more most less ' +
    'than as so too very enough in on at to of for from by with about into onto out off up down over under near next behind between opposite across through among ' +
    'past my your his her its our their mine yours hers ours theirs me him us them i you he she it we they this that these those there here ' +
    'always usually often sometimes rarely seldom never ever already yet just still once twice who whom whose what where when why how which because or and but if ' +
    'not one ones each every all both either neither other another first then next finally after before while until ' +
    'myself yourself himself herself itself ourselves yourselves themselves going').split(' ');
  var ISLEV_K = {}; ISLEV.forEach(function (w) { ISLEV_K[w] = 1; });
  var DUZENSIZ = {};   // düzensiz biçimler aynı köke: went / go, better / good
  ('go went gone|see saw seen|take took taken|ride rode ridden|eat ate eaten|have had|do did done|make made|buy bought|get got|come came|give gave given|' +
   'write wrote written|run ran|swim swam swum|sing sang sung|win won|find found|think thought|teach taught|bring brought|catch caught|fly flew flown|' +
   'drink drank drunk|drive drove driven|fall fell fallen|feel felt|fight fought|forget forgot forgotten|grow grew grown|hear heard|hold held|keep kept|' +
   'know knew known|leave left|lose lost|meet met|pay paid|put|say said|sell sold|send sent|sit sat|sleep slept|speak spoke spoken|spend spent|stand stood|' +
   'tell told|understand understood|wear wore worn|break broke broken|choose chose chosen|begin began begun|build built|wake woke woken|throw threw thrown|' +
   'good better best|bad worse worst|well|many much more most|little less least|far further farther furthest').split('|').forEach(function (g) {
    var w = g.split(' '); w.forEach(function (x) { DUZENSIZ[x] = w[0]; });
  });
  function kNorm(x) { return String(x || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z' -]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function bicim(a, b) {   // play / playing / plays, fish / fishes / fishing, big / bigger, go / went (uydurma biçimler de: goed, gooder)
    if (a === b) return true;
    if (DUZENSIZ[a] && (DUZENSIZ[a] === DUZENSIZ[b] || DUZENSIZ[a] === b.replace(/(er|ed|est)$/, ''))) return true;
    if (DUZENSIZ[b] && DUZENSIZ[b] === a.replace(/(er|ed|est)$/, '')) return true;
    var o = 0; while (o < a.length && a[o] === b[o]) o++;
    return o >= 3 && o >= Math.max(a.length, b.length) - 4;
  }
  function gramerGrup(sec) {   // seçenekler dil bilgisi mi?
    var s = sec.map(kNorm).filter(Boolean); if (s.length < 2) return false;
    var tk = s.map(function (x) { return x.split(' '); });
    var fark = tk.map(function (t) { return t.filter(function (w) { return !tk.every(function (u) { return u.indexOf(w) >= 0; }); }); });   // seçenekleri ayıran kelimeler
    if (fark.every(function (f) { return !f.length; })) return true;                                          // always wears / wears always
    var ic = fark.map(function (f) { return f.filter(function (w) { return !ISLEV_K[w]; }); });            // işlev kelimeleri atılınca kalanlar
    if (ic.every(function (f) { return !f.length; })) return true;                                             // There is / There are, in / on, taller / more tall
    return ic.every(function (f, i) {                                                                          // sing / sings, is fishing / fishes, went / goed
      return f.every(function (w) { return ic.some(function (g, j) { return j !== i && g.some(function (x) { return bicim(w, x); }); }); });
    });
  }
  function kagitBeceri(sec, id) {
    var tur = String(id || '').replace(/\d+/g, ''), h3 = sec.querySelector('h3'), metin = sec.textContent, h = '';
    if (h3) { var k = h3.cloneNode(true), i = k.querySelector('i'); if (i) i.remove(); h = ' ' + kNorm(k.textContent); }   // harf (A, B…) yönergeye yapışmasın
    var pg = sec.closest('.wpage'), fo = pg && pg.querySelector('.wfocus');
    if (fo && /New style/.test(fo.textContent)) {   // Worksheet 5–8 yeni tarz bölümler (eski kâğıtların sınıflaması değişmesin diye yalnız bunlarda)
      if (/comic|read the messages/.test(h)) return 'İletişim';
      if (/find and fix/.test(h)) return 'Dil bilgisi';
      if (/crossword|look and write the words|odd one out|write the words for the pictures|correct group|mind map|code breaker|tap the picture/.test(h)) return 'Kelime';
      if (/detective|in order|chart|who is who|look and read and write|(^| )read /.test(h)) return 'Okuma';
    }
    if (sec.querySelector('.tfg, .tfb') || /(^| )read /.test(h)) return 'Okuma';
    if (sec.querySelector('.ordi') || /order/.test(h)) return 'Cümle kurma';
    if (tur === 'gr') return 'Dil bilgisi';
    if (/meaning|turkish|drag the correct word|odd one out/.test(h)) return 'Kelime';
    if (/match the (questions|sentence|problems|requests|rules)|accepting|answers/.test(h) || (/(^|\s)A:\s/.test(metin) && /(^|\s)B:\s/.test(metin))) return 'İletişim';
    if (sec.classList.contains('gaps') || /form of|pronoun|question word|adverb/.test(h)) return 'Dil bilgisi';
    var oy = [0, 0];   // [dil bilgisi, kelime]
    sec.querySelectorAll('.optg, .ops').forEach(function (g) {
      var s = Array.prototype.map.call(g.querySelectorAll('.opt, .op'), function (o) { var k = o.cloneNode(true), i = k.querySelector('i'); if (i) i.remove(); return k.textContent; });
      oy[gramerGrup(s) ? 0 : 1]++;
    });
    var banka = Array.prototype.map.call(sec.querySelectorAll('.bank .drg'), function (d) { return kNorm(d.dataset.v || d.textContent); });
    if (banka.length) {
      var gr = banka.filter(function (w) { return w.split(' ').every(function (x) { return ISLEV_K[x]; }) || /ing$/.test(w); }).length;
      oy[gr * 2 >= banka.length ? 0 : 1] += 2;
    }
    return oy[0] >= oy[1] && oy[0] ? 'Dil bilgisi' : 'Kelime';
  }

  function kagitEtkilesim(paper, W, kod, id) {
    // .gapq: boşluk doldurma kutusu (gaps bölümleri) · 2. satır: Worksheet 5–8 yeni tarz bölümler (İDK motorundaki QSEL ile aynı, 07.12.2026)
    var QSEL = '.ops, .optg, .tfg, .drop:not(.gbox), .tfb, .ordi, .gapq, ' +
      '.typ, .psc, .mis, .cwcl, .gsc .gcard, .ftq li';
    var GIRDI = 'input.gin, input.tin';   // yazma kutuları (Group Sort kutusunun içi de "div.gin": o sayılmaz)
    var got, ilk, ilkYanlis, yanlisSay, kaydedildi, bas = Date.now(), cevapAcik = false, sel = null, drag = null, hedef = null, oncedenGordu = false;
    var skor = document.getElementById('ks-skor'), cevapBtn = document.getElementById('ks-cevap');
    var olcek = oku('eh-cl-ks-olcek', null);   // null = ekrana sığdır
    // 💡 Cevaplar ancak her soru en az bir kez cevaplanınca açılır (istatistik ilk cevaba göre; ondan sonra bakmak kaydı değiştirmez).
    // Cevaplara bakılan kâğıt bu cihazda işaretlenir; "Temizle" ile yeniden çözülürse kayıtta cevap_goruldu: true olur (öğretmen sayfası belirtir).
    var GORULEN = 'eh-cl-cevap-goruldu', anahtarK = kod + '|' + id;
    function cevapDurumu() {
      var n = hepsi().length, acik = n > 0 && (ilk.size >= n || !!(oturum && oturum.onay));   // onaylı öğretmende cevaplar baştan açık (22.12.2026); onay bekleyende öğrencideki gibi kilitli
      cevapBtn.disabled = !acik;
      cevapBtn.title = acik ? '' : 'Önce bütün soruları cevapla';
      if (!acik) { cevapAcik = false; paper.classList.remove('show'); }
      cevapBtn.innerHTML = !acik ? '<span class="i" aria-hidden="true">🔒</span>Cevaplar (' + ilk.size + '/' + n + ')' : cevapAcik ? '<span class="i" aria-hidden="true">🙈</span>Cevapları Gizle' : '<span class="i" aria-hidden="true">💡</span>Cevapları Göster';
    }
    // Puan: her sorunun İLK denemesi esas (ilk: soru sırası → ilk deneme doğru mu). Deneyerek bulunan soru "tamamlandı" sayılır, puana girmez.
    function kur() {
      if (act) { act._bl.classList.remove('yb-aktif'); act = null; }
      if (bar) { bar.hidden = true; document.body.classList.remove('yb-acik'); }
      paper.innerHTML = W.html; got = new Set(); ilk = new Map(); ilkYanlis = new Map(); yanlisSay = 0; kaydedildi = ''; bas = Date.now();
      oncedenGordu = oku(GORULEN, []).indexOf(anahtarK) >= 0;
      cw = null;
      bosluklariKur();
      yazmalariKur();
      // ✏️ ekranda cevaplanamayan bölümler (boşluk doldurma "gaps", serbest yazma): öğrenci neden yazamadığını anlasın
      Array.prototype.forEach.call(paper.querySelectorAll('.wsec'), function (s) {
        if (s.closest('.key') || s.querySelector(QSEL)) return;
        if (!s.querySelector('.blank, .wline')) return;
        var h = s.querySelector('h3'); if (!h) return;
        h.insertAdjacentHTML('afterend', '<p class="ks-yaz-not" style="margin:2px 0 8px;font-size:13px;font-weight:700;color:#8a5a00;background:#fff6e0;border-radius:8px;padding:4px 10px;display:inline-block">' +
          '✏️ Bu bölüm ekranda cevaplanmaz: defterine ya da PDF\'e yaz.</p>');
      });
      secimBirak(); sigdir(); guncelle();
    }
    // ✍️ Boşluk doldurma ("gaps") bölümlerine yazma kutusu: Enter'a basınca ya da kutudan çıkınca kontrol (doğruysa kilitlenir, yanlışsa yeniden dener).
    // Bir cümlede aynı "A / B" cevaplı iki boşluk varsa 1. kutu A'yı, 2. kutu B'yi bekler; tek boşlukta "A / B" iki doğru cevap demektir.
    function bosluklariKur() {
      Array.prototype.forEach.call(paper.querySelectorAll('.wsec.gaps'), function (sec) {
        if (sec.closest('.key')) return;
        var satirlar = sec.querySelectorAll('li'); if (!satirlar.length) satirlar = [sec];
        Array.prototype.forEach.call(satirlar, function (li) {
          var B = Array.prototype.filter.call(li.querySelectorAll('.blank'), function (b) { return b.querySelector('.wa') && !b.querySelector('.drop, .fill') && !b.closest('.typ'); });
          var sira = {};
          B.forEach(function (bl) {
            var ham = bl.querySelector('.wa').textContent.trim(), parca = ham.split(/\s+\/\s+/), ayni = B.filter(function (x) { return x.querySelector('.wa').textContent.trim() === ham; }).length;
            var cevap = parca.length > 1 && ayni === parca.length ? [parca[(sira[ham] = (sira[ham] || 0) + 1) - 1]] : parca.length > 1 ? parca : [ham];
            bl.classList.add('gapq');
            var inp = document.createElement('input');
            inp.className = 'gin'; inp.type = 'text'; inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('autocorrect', 'off');
            inp.spellcheck = false; inp.setAttribute('aria-label', 'Boşluğa yaz');
            var uz = Math.max.apply(null, cevap.map(function (c) { return c.length; }));
            inp.style.width = uz > 32 ? '100%' : Math.max(5, uz + 2) + 'ch';
            if (uz > 32) bl.style.display = 'block';
            bl.appendChild(inp);
            inp._bl = bl; inp._li = li;   // telefondaki yazma çubuğu için
            function kontrol() {
              var v = inp.value.trim(); if (!v || inp.disabled) return;
              inp._son = inp.value;
              var ok = gDogru(v, cevap);
              bl.classList.remove('ok', 'no'); bl.classList.add(ok ? 'ok' : 'no');
              if (ok) inp.disabled = true;
              isaretle(ok, bl, v, cevap[0]);
              return ok;
            }
            inp.addEventListener('keydown', function (e) {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              if (kontrol()) sonrakiOdak(inp);   // doğruysa sıradaki boş kutuya geç
            });
            inp._kontrol = kontrol;
            inp.addEventListener('blur', function () { if (inp.value.trim() && inp.value !== inp._son) kontrol(); });
            inp.addEventListener('input', function () { if (bl.classList.contains('no')) bl.classList.remove('no'); });
          });
        });
      });
    }
    // ekranda görünen, cevaplanmamış yazma kutuları (kâğıt sırasıyla). Picture Detective'in düzeltme kutusu yanlış kelime bulunana dek gizli.
    function girdiler() {
      return Array.prototype.filter.call(paper.querySelectorAll(GIRDI), function (x) { return !x.closest('.key') && !x.disabled && x.getClientRects().length; });
    }
    function sonrakiOdak(inp) {
      var tum = girdiler(), s = tum.filter(function (x) { return x !== inp && (inp.compareDocumentPosition(x) & 4); })[0];
      if (s) { if (telefon) ybAc(s); else s.focus(); }
    }
    // ✍️ Yazarak cevaplanan kutular (.typ: Look and read and write, Real-Life Text, form, Find and Fix…; .typ.lb: harf kutuları —
    // Look and Write, Code Breaker). data-acc = kabul edilen cevaplar. Yazarken doğru cevaba ulaşınca hemen yeşil + kilit;
    // yanlış ancak Enter / kutudan çıkınca (harf kutularında kutular dolunca) kırmızı. Büyük-küçük harf, noktalama, baştaki a / an / the,
    // ı/İ farkı sayılmaz; kısaltmalar da eşit (gDogru). Kutu kâğıt açılınca kurulur (telefondaki yazma çubuğu sıradakine geçebilsin).
    function tNorm(x) {
      return String(x).toLocaleLowerCase('tr').replace(/[ıİ]/g, 'i').replace(/[’‘`´]/g, "'").replace(/[.,!?;:"]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(a|an|the) /, '');
    }
    function yazmalariKur() {
      Array.prototype.forEach.call(paper.querySelectorAll('.typ'), function (typ) {
        if (typ.closest('.key')) return;
        var acc = []; try { acc = JSON.parse(typ.dataset.acc || '[]'); } catch (e) {}
        var accN = acc.map(tNorm), son = null;
        var lb = typ.classList.contains('lb') ? Array.prototype.slice.call(typ.querySelectorAll('.lbx')) : null;
        var bos = lb ? lb.filter(function (x) { return !x.classList.contains('giv'); }) : null;
        var inp = document.createElement('input');
        inp.className = 'tin'; inp.type = 'text'; inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('autocorrect', 'off');
        inp.spellcheck = false; inp.setAttribute('aria-label', lb ? 'Kelimeyi yaz' : 'Cevabı yaz');
        if (lb) inp.maxLength = bos.length;
        function harfler() { return inp.value.replace(/\s/g, '').split(''); }
        function kutula() {   // harf kutularına yaz; kutulardaki tam kelimeyi döndür
          if (!lb) return inp.value;
          var ch = harfler();
          bos.forEach(function (x, i) {
            if (x.firstChild && x.firstChild.nodeType === 3) x.firstChild.textContent = ch[i] || ''; else x.insertBefore(document.createTextNode(ch[i] || ''), x.firstChild);
            x.classList.toggle('tp', !!ch[i]); x.classList.toggle('nx', i === ch.length);
          });
          return Array.prototype.map.call(typ.children, function (x) {
            return x.classList.contains('lsp') ? ' ' : x.classList.contains('lbx') ? (x.firstChild && x.firstChild.nodeType === 3 ? x.firstChild.textContent : '') : '';
          }).join('');
        }
        function dene(bitti) {
          if (inp.disabled) return true;
          var tam = kutula();
          if (lb && !bitti) { if (harfler().length < bos.length) { typ.classList.remove('no'); return false; } bitti = true; }   // kutular dolunca hemen
          var v = tNorm(tam);
          if (!v) { typ.classList.remove('no'); son = null; return false; }
          var ok = accN.indexOf(v) >= 0 || (lb && accN.map(function (x) { return x.replace(/ /g, ''); }).indexOf(v.replace(/ /g, '')) >= 0) || (!lb && gDogru(tam, acc));
          typ.classList.remove('no');
          if (ok) {
            typ.classList.add('ok'); inp.disabled = true; isaretle(true, typ);
            if (typ.dataset.code) {   // 🔐 şifrenin harfi açılır
              var sl = typ.closest('.wsec').querySelector('.cslot[data-i="' + typ.dataset.code + '"]');
              if (sl) { sl.querySelector('em').textContent = sl.querySelector('.wa').textContent; sl.classList.add('ok'); }
            }
            return true;
          }
          if (bitti) {
            void typ.offsetWidth; typ.classList.add('no');
            if (v !== son) { son = v; isaretle(false, typ, tam.trim(), acc[0] || ''); }
          }
          return false;
        }
        inp.addEventListener('input', function () { dene(false); });
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (dene(true)) sonrakiOdak(inp); } });
        inp.addEventListener('blur', function () { if (!telefon) dene(true); });
        inp._bl = typ; inp._li = typ.closest('li, .lwc, .fr, .whoc, .rebus, .dtext') || typ;   // telefondaki yazma çubuğunda görünen bağlam
        inp._kontrol = function () { inp._son = inp.value; return dene(true); };
        inp._tam = !lb ? kutula : function () {   // çubukta harf kutuları: boş kutu "_" (d o o _)
          kutula();
          return Array.prototype.map.call(typ.children, function (x) {
            return x.classList.contains('lsp') ? '  ' : x.classList.contains('lbx') ? ((x.firstChild && x.firstChild.nodeType === 3 && x.firstChild.textContent) || '_') + ' ' : '';
          }).join('').trim();
        };
        typ.appendChild(inp);
      });
    }
    // 🧩 Picture Crossword: kareye dokun → o kelime seçilir (aynı kareye yine dokununca öbür yöndeki kelime); resim kartına dokununca da o kelime.
    // Harfler bölümdeki gizli kutuya (.cwin) yazılır; kelimenin bütün kareleri dolunca doğruysa yeşil + kilit, yanlışsa kırmızı.
    var cw = null;
    function sallan(el, cls, ms) { cls = cls || 'no'; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(function () { el.classList.remove(cls); }, ms || 650); }
    function cwKareler(sec, k) { return Array.prototype.filter.call(sec.querySelectorAll('.cwc'), function (c) { return c.dataset.w.split(' ').indexOf(k) >= 0; }); }
    function cwBos(c) { return !c.classList.contains('giv') && !c.classList.contains('ok'); }
    function cwCiz() {
      Array.prototype.forEach.call(paper.querySelectorAll('.cwc.inw, .cwc.cur'), function (c) { c.classList.remove('inw', 'cur'); });
      if (!cw) return;
      cw.cells.forEach(function (c) { c.classList.add('inw'); });
      if (cw.cells[cw.i]) cw.cells[cw.i].classList.add('cur');
    }
    function cwHarf(c) { return c.classList.contains('giv') ? c.dataset.l : c.querySelector('.cf').textContent; }
    function cwKontrol() {
      var sec = cw.sec, k = cw.k, cells = cw.cells;
      if (cells.some(function (c) { return !cwHarf(c); })) return;
      var kelime = cells.map(cwHarf).join(''), dogru = cells.map(function (c) { return c.dataset.l; }).join('');
      var kart = sec.querySelector('.cwcl[data-k="' + k + '"]');
      if (kelime.toLowerCase() === dogru) {
        cells.forEach(function (c) { c.classList.add('ok'); }); if (kart) kart.classList.add('ok');
        isaretle(true, kart || cells[0]);
        var sonraki = sec.querySelector('.cwcl:not(.ok)');
        if (sonraki) cwSec(sec, sonraki.dataset.k); else { cw = null; cwCiz(); var g = sec.querySelector('.cwin'); if (g) g.blur(); }
      } else {
        cells.forEach(function (c) { if (cwBos(c)) sallan(c, 'no', 900); });
        isaretle(false, kart || cells[0], kelime, dogru);
      }
    }
    function cwGirdi(sec) {
      var inp = sec.querySelector('.cwin'); if (inp) return inp;
      inp = document.createElement('input');
      inp.className = 'cwin'; inp.type = 'text'; inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('autocorrect', 'off');
      inp.spellcheck = false; inp.setAttribute('aria-label', 'Bulmacaya harf yaz');
      sec.appendChild(inp);
      inp.addEventListener('input', function () {
        var v = inp.value.replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ]/g, ''); inp.value = '';
        if (!v || !cw) return;
        var c = cw.cells[cw.i]; if (!c || !cwBos(c)) return;
        c.querySelector('.cf').textContent = gHarf(v.slice(-1));   // ı / İ → i
        var j = cw.i + 1; while (j < cw.cells.length && !cwBos(cw.cells[j])) j++;
        cw.i = Math.min(j, cw.cells.length - 1); cwCiz(); cwKontrol();
      });
      inp.addEventListener('keydown', function (e) {
        if (!cw || e.key !== 'Backspace') return;
        e.preventDefault();
        var c = cw.cells[cw.i];
        if (c && cwBos(c) && c.querySelector('.cf').textContent) c.querySelector('.cf').textContent = '';
        else {
          var j = cw.i - 1; while (j > 0 && !cwBos(cw.cells[j])) j--;
          if (j >= 0 && cwBos(cw.cells[j])) { cw.i = j; cw.cells[j].querySelector('.cf').textContent = ''; }
        }
        cw.cells.forEach(function (x) { x.classList.remove('no'); }); cwCiz();
      });
      inp.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== inp) { cw = null; cwCiz(); } }, 150); });
      return inp;
    }
    function cwSec(sec, k, cell) {
      var cells = cwKareler(sec, k);
      var i = cell ? cells.indexOf(cell) : -1;
      if (i < 0) for (var j = 0; j < cells.length; j++) if (cwBos(cells[j]) && !cells[j].querySelector('.cf').textContent) { i = j; break; }
      if (i < 0) for (j = 0; j < cells.length; j++) if (cwBos(cells[j])) { i = j; break; }
      cw = { sec: sec, k: k, cells: cells, i: Math.max(0, i) }; cwCiz();
      if (telefon && !bar.hidden) ybKapat();
      cwGirdi(sec).focus({ preventScroll: true });
    }
    // ---- Worksheet 5–8 dokunarak çalışan bölümler. Sürükle-bırakanlar (Comic, Chat, Who Is Who, Map, Mind Map, Group Sort) koy() ile. ----
    var dokX = 0, dokY = 0;   // son dokunuşun yeri (Find and Tap yanlış işareti)
    paper.addEventListener('pointerdown', function (e) { dokX = e.clientX; dokY = e.clientY; }, true);
    function yeniTur(t) {
      var acik = paper.classList.contains('show');
      var cc = t.closest('.cwc');
      if (cc) {
        if (acik) return true;
        var sec = cc.closest('.wsec'), ks = cc.dataset.w.split(' '), k;
        if (cw && cw.sec === sec && cw.cells[cw.i] === cc && ks.length > 1) k = ks.filter(function (x) { return x !== cw.k; })[0];
        else k = cw && cw.sec === sec && ks.indexOf(cw.k) >= 0 ? cw.k : ks[0];
        if (cwBos(cc)) cwSec(sec, k, cc); else cwSec(sec, k);
        return true;
      }
      var cl = t.closest('.cwcl');
      if (cl) { if (!cl.classList.contains('ok') && !acik) cwSec(cl.closest('.wsec'), cl.dataset.k); return true; }
      // 🔢 Picture Story: resimlere hikâye sırasıyla dokun (1, 2, 3 …)
      var ps = t.closest('.psc');
      if (ps) {
        if (ps.classList.contains('ok') || acik) return true;
        var sira = ps.parentElement.querySelectorAll('.psc.ok').length + 1;
        if (+ps.dataset.n === sira) { ps.classList.add('ok'); ps.querySelector('.pf').textContent = sira; isaretle(true, ps); }
        else { sallan(ps); isaretle(false, ps); }
        return true;
      }
      // 🕵️ Picture Detective / 🐞 Find and Fix: yanlış kelimeye dokun → işaretlenir, yanında düzeltme kutusu açılır
      var tw = t.closest('.tw');
      if (tw) {
        if (acik || tw.classList.contains('found')) return true;
        if (tw.classList.contains('mis')) {
          tw.classList.add('found'); isaretle(true, tw);
          var fx = tw.nextElementSibling && tw.nextElementSibling.querySelector('input.tin');
          if (fx && !fx.disabled) setTimeout(function () { if (telefon) ybAc(fx); else fx.focus(); }, 50);
        } else { sallan(tw, 'nope', 700); bip(false); }
        return true;
      }
      // 👆 Find and Tap: görevi seç (ya da sıradakini), resimde yerine dokun
      var fq = t.closest('.ftq li');
      if (fq) {
        if (!fq.classList.contains('ok')) { Array.prototype.forEach.call(fq.parentElement.querySelectorAll('li'), function (x) { x.classList.remove('sel'); }); fq.classList.add('sel'); }
        return true;
      }
      var fi = t.closest('.ftimg');
      if (fi) {
        if (acik) return true;
        var ol = fi.parentElement.querySelector('.ftq'), q = ol && (ol.querySelector('li.sel') || ol.querySelector('li:not(.ok)'));
        if (!q) return true;
        var hs = t.closest('.hsp');
        if (hs && hs.dataset.k === q.dataset.k) {
          q.classList.remove('sel'); q.classList.add('ok');
          var b = document.createElement('b'); b.className = 'hb'; b.textContent = q.dataset.k; hs.appendChild(b);
          isaretle(true, q);
          var sq = ol.querySelector('li:not(.ok)'); if (sq) sq.classList.add('sel');
        } else {
          var r = fi.getBoundingClientRect(), x = document.createElement('span');
          x.className = 'ftx'; x.textContent = '✗';
          x.style.left = ((dokX - r.left) / r.width * 100) + '%'; x.style.top = ((dokY - r.top) / r.height * 100) + '%';
          fi.appendChild(x); setTimeout(function () { x.remove(); }, 700);
          isaretle(false, q);
        }
        return true;
      }
      return false;
    }
    // 📱 Telefonda (kâğıt %75'ten küçük gösterilirken) boşluk kutuları çok küçük kalır: kutuya dokununca ekranın altında
    // büyük bir yazma çubuğu açılır (cümle okunaklı + büyük kutu + Sonraki). Yazılan kâğıttaki kutuya aynen geçer;
    // kontrol ve puanlama kutunun kendi kontrol() işleviyle yapılır (masaüstündeki Enter / kutudan çıkma ile aynı).
    var telefon = false, act = null;
    var bar = document.createElement('div');
    bar.className = 'ks-yazbar'; bar.hidden = true;
    bar.innerHTML = '<div class="ks-yb-cumle" aria-live="polite"></div><div class="ks-yb-satir">' +
      '<input class="ks-yb-inp" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next" aria-label="Boşluğa yaz">' +
      '<button type="button" class="cl-dugme petrol kucuk ks-yb-sonraki">Sonraki ›</button>' +
      '<button type="button" class="ks-yb-kapat" aria-label="Kapat">✕</button></div>';
    paper.parentNode.insertAdjacentElement('afterend', bar);
    var big = bar.querySelector('.ks-yb-inp'), cumle = bar.querySelector('.ks-yb-cumle');
    bar.addEventListener('mousedown', function (e) { if (e.target !== big) e.preventDefault(); });   // düğmeye basınca klavye kapanmasın
    function ybCumle() {
      if (!act) return;
      var kok = act._li || act._bl, tek = kok === act._bl, SEC = '.blank, .typ';
      var kopya = kok.cloneNode(true);
      var B = tek ? [kopya] : Array.prototype.slice.call(kopya.querySelectorAll(SEC)), asil = tek ? [kok] : Array.prototype.slice.call(kok.querySelectorAll(SEC));
      Array.prototype.forEach.call(kopya.querySelectorAll('.wa, .ks-yaz-not'), function (x) { x.remove(); });   // cevap metni asla gösterilmez
      B.forEach(function (b, i) {
        var a = asil[i], g = a && a.querySelector(GIRDI), f = a && a.querySelector('.fill');
        var v = g ? (g._tam ? g._tam() : g.value).trim() : f ? f.textContent.trim() : '';
        b.textContent = a === act._bl ? '\u0001' : (v || '＿＿');
      });
      var t = kopya.textContent.replace(/\s+/g, ' ').trim(), i = t.indexOf('\u0001');
      if (t.length > 170 && i >= 0) { var b0 = Math.max(0, i - 80); t = (b0 ? '… ' : '') + t.slice(b0, i + 80) + (i + 80 < t.length ? ' …' : ''); }
      var v = (act._tam ? act._tam() : big.value).trim();   // harf kutularında verilen harf de görünsün
      cumle.innerHTML = esc(t).replace('\u0001', '<mark>' + (v ? esc(v) : '＿＿＿') + '</mark>');
    }
    function ybKonum() {
      var vv = window.visualViewport; if (!vv || bar.hidden) return;
      bar.style.bottom = Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px';
    }
    function ybGoster() {   // seçili boşluk çubuğun ve klavyenin arkasında kalmasın
      if (!act || bar.hidden) return;
      var vv = window.visualViewport, ust = vv ? vv.offsetTop : 0, alt = (vv ? vv.offsetTop + vv.height : window.innerHeight) - bar.offsetHeight;
      var r = act._bl.getBoundingClientRect();
      if (r.top < ust + 70 || r.bottom > alt - 12) window.scrollBy(0, r.top - (ust + (alt - ust) / 2));
    }
    function ybAc(inp) {
      if (act && act !== inp) ybBirak();
      act = inp; act._bl.classList.add('yb-aktif');
      big.value = inp.value; big.classList.remove('ok', 'no');
      if (inp.maxLength > 0) big.maxLength = inp.maxLength; else big.removeAttribute('maxlength');   // harf kutusu sayısı kadar
      bar.hidden = false; document.body.classList.add('yb-acik');
      ybCumle(); ybKonum(); big.focus();
      setTimeout(function () { ybKonum(); ybGoster(); }, 350);
    }
    function ybBirak() {   // bu kutudan ayrılırken: yazılmış ama kontrol edilmemişse kontrol et (masaüstündeki "kutudan çıkınca" gibi)
      if (!act) return true;
      var ok = true;
      if (!act.disabled && act.value.trim() && act.value !== act._son) ok = act._kontrol();
      act._bl.classList.remove('yb-aktif'); act = null;
      return ok;
    }
    function ybKapat() { ybBirak(); bar.hidden = true; document.body.classList.remove('yb-acik'); if (document.activeElement === big) big.blur(); }
    function ybSonraki() {
      if (!act) return;
      var simdiki = act, ok = ybBirak();
      if (!ok) { act = simdiki; act._bl.classList.add('yb-aktif'); big.classList.remove('ok'); big.classList.add('no'); ybCumle(); return; }   // yanlış: burada kal, yeniden dene
      var tum = girdiler().filter(function (x) { return x !== simdiki; });
      var s = tum.filter(function (x) { return simdiki.compareDocumentPosition(x) & 4; })[0] || tum[0];   // sıradaki, yoksa baştan
      if (s) ybAc(s); else ybKapat();
    }
    big.addEventListener('input', function () {
      if (!act) return;
      var a = act;
      a.value = big.value; big.classList.remove('no'); a._bl.classList.remove('no');
      a.dispatchEvent(new Event('input'));   // .tin: yazarken doğru cevaba ulaşınca hemen kabul (harf kutuları da dolar)
      ybCumle();
      if (a.disabled) { big.classList.add('ok'); setTimeout(function () { if (act === a) ybSonraki(); }, 450); }
    });
    big.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ybSonraki(); } });
    big.addEventListener('blur', function () { setTimeout(function () { if (!bar.hidden && document.activeElement !== big) ybKapat(); }, 200); });
    bar.querySelector('.ks-yb-sonraki').onclick = ybSonraki;
    bar.querySelector('.ks-yb-kapat').onclick = ybKapat;
    paper.addEventListener('click', function (e) {
      if (!telefon) return;
      var g = e.target.closest && (e.target.closest(GIRDI) || (e.target.closest('.typ') && e.target.closest('.typ').querySelector('input.tin')));
      if (g && !g.disabled) ybAc(g);
      else if (!bar.hidden && !e.target.closest('.blank, .typ, .tw')) ybKapat();
    });
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', ybKonum); window.visualViewport.addEventListener('scroll', ybKonum); }
    window.addEventListener('hashchange', function () { document.body.classList.remove('yb-acik'); });
    function telefonAyarla(z) {
      telefon = z < 0.75;
      Array.prototype.forEach.call(paper.querySelectorAll(GIRDI), function (g) { g.readOnly = telefon; g.setAttribute('inputmode', telefon ? 'none' : 'text'); });
      if (!telefon && !bar.hidden) ybKapat();
    }
    function hepsi() { return Array.prototype.slice.call(paper.querySelectorAll(QSEL)).filter(function (e) { return !e.closest('.key'); }); }
    function secMetin(o) { if (!o) return ''; var k = o.cloneNode(true), i = k.querySelector('i'); if (i) i.remove(); return k.textContent.replace(/\s+/g, ' ').trim(); }
    // 📊 Bölüm analizi (03.12.2026): her bölümün (A, B, C…) ilk denemedeki sonucu + becerisi, ilk denemede yanlış verilen cevaplar.
    // ayrinti.bolum = [{h:'A', b:'Kelime', y:'Look at the pictures…', d:ilk denemede doğru, c:cevaplanan, n:soru}]
    // ayrinti.hatalar = [[bölüm harfi, verilen, doğrusu], …]   (sunucu 6000 karakterden uzun ayrıntıyı atar; 5500'de kesilir)
    function bolumAyrinti(ayr) {
      var all = hepsi(), B = [], bul = {};
      all.forEach(function (el, i) {
        var sec = el.closest('.wsec'); if (!sec) return;
        var b = sec._bol;
        if (!b) {
          var h3 = sec.querySelector('h3'), harf = h3 && h3.querySelector('i') ? h3.querySelector('i').textContent.trim() : String.fromCharCode(65 + B.length);
          var yon = h3 ? secMetin(h3).replace(/^[^A-Za-z]+/, '') : '';
          b = sec._bol = { h: harf, b: kagitBeceri(sec, id), y: yon.length > 70 ? yon.slice(0, 68) + '…' : yon, d: 0, c: 0, n: 0 };
        }
        if (!bul[b.h]) { bul[b.h] = 1; B.push(b); }
        b.n++;
        if (ilk.has(i)) { b.c++; if (ilk.get(i)) b.d++; }
      });
      paper.querySelectorAll('.wsec').forEach(function (s) { delete s._bol; });
      if (!B.length) return;
      ayr.bolum = B;
      var kis = function (x) { x = String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); return x.length > 40 ? x.slice(0, 38) + '…' : x; };
      var H = [];
      Array.from(ilkYanlis.keys()).sort(function (a, b) { return a - b; }).forEach(function (i) {
        var sec = all[i] && all[i].closest('.wsec'), h = sec && sec.querySelector('h3 i') ? sec.querySelector('h3 i').textContent.trim() : '';
        H.push([h, kis(ilkYanlis.get(i)[0]), kis(ilkYanlis.get(i)[1])]);
      });
      if (H.length) ayr.hatalar = H.slice(0, 40);
      while (ayr.hatalar && ayr.hatalar.length && JSON.stringify(ayr).length > 5500) ayr.hatalar.pop();
      if (JSON.stringify(ayr).length > 5500) B.forEach(function (b) { b.y = b.y.slice(0, 30); });
    }
    function ilkDogru() { var s = 0; ilk.forEach(function (v) { if (v) s++; }); return s; }
    function ozet(n) {
      var d = ilkDogru(), p = yuzde(d, n);
      return got.size >= n ? 'Bitti! İlk denemede ' + d + ' / ' + n + ' (%' + p + ')' + (got.size - d > 0 ? ' · ' + (got.size - d) + ' soruyu deneyerek buldun' : ' · hepsi ilk seferde 🎉')
        : got.size + ' / ' + n + ' tamamlandı · ilk denemede ' + d + ' doğru';
    }
    function guncelle() {
      var n = hepsi().length; skor.textContent = n ? ozet(n) : '';
      cevapDurumu();
      if (n && got.size >= n && kaydedildi !== 'tam') bitir(true);
    }
    // verilen / dogrusu: ilk denemesi yanlış olan sorunun cevabı öğretmene gider (ör. "sing" yerine "sings"); T/F'de gönderilmez
    function isaretle(ok, el, verilen, dogrusu) {
      bip(ok);
      var all = hepsi(), i = all.indexOf(el.closest(QSEL) || el);
      if (i >= 0 && !ilk.has(i)) { ilk.set(i, ok); if (!ok && verilen != null) ilkYanlis.set(i, [verilen, dogrusu]); }
      if (!ok) { yanlisSay++; guncelle(); return; }
      if (i >= 0) got.add(i);
      guncelle();
    }
    function bitir(oto) {
      var n = hepsi().length; if (!n) return;
      var tam = got.size >= n;
      if (!oto && kaydedildi) { skor.textContent = ozet(n) + ' · kaydedildi ✓'; return; }
      kaydedildi = tam ? 'tam' : 'kismi';
      var ayr = { tamamlanan: got.size, hatali: yanlisSay }; if (oncedenGordu) ayr.cevap_goruldu = true;
      bolumAyrinti(ayr);
      kaydet(kod, 'kagit', id, ilkDogru(), yanlisSay, n, (Date.now() - bas) / 1000, ayr).then(function (ok) {
        skor.textContent = ozet(n) + (oturum && oturum.ogretmen ? '' : ' · ' + (oturum && oturum.tur === 'ogrenci' ? (ok ? 'kaydedildi ✓' : 'kaydedilemedi') : 'bu cihaza kaydedildi'));
      });
    }
    function secimBirak() { if (sel) sel.classList.remove('sel'); sel = null; paper.classList.remove('secimli'); }
    function sec(d) { secimBirak(); sel = d; d.classList.add('sel'); paper.classList.add('secimli'); }
    function hedefYap(d) { if (hedef === d) return; if (hedef) hedef.classList.remove('hedef'); hedef = d; if (d) d.classList.add('hedef'); }
    function uygunHedef(x, y, drg) {
      var el = document.elementFromPoint(x, y), d = el && el.closest('.drop');
      if (!d || !paper.contains(d) || d.classList.contains('ok') || d.closest('.wsec') !== drg.closest('.wsec')) return null;
      return d;
    }
    function koy(drg, drop) {
      if (drg && drop && drop.classList.contains('gbox')) {   // 🗂️ Group Sort: kart doğru gruba → kutuya yerleşir; yanlışsa kutu kırmızı yanar
        if (drg.closest('.wsec') !== drop.closest('.wsec') || drg.classList.contains('used')) return;
        var gok = drg.dataset.g === drop.dataset.g;
        if (gok) {
          var kart = drg.cloneNode(true); kart.classList.remove('sel', 'drg');
          drop.querySelector('.gin').appendChild(kart); drg.classList.add('used', 'ok');
        } else sallan(drop, 'no', 700);
        var dg = drg.closest('.wsec').querySelector('.gbox[data-g="' + drg.dataset.g + '"] h5');
        isaretle(gok, drg, drg.dataset.v, dg ? dg.textContent.trim() : '');
        secimBirak(); return;
      }
      if (!drg || !drop || drop.classList.contains('ok')) return;
      if (drg.closest('.wsec') !== drop.closest('.wsec')) return;
      var ok = drg.dataset.v === drop.dataset.ans || (!!drg.dataset.keep && drg.dataset.v.toLowerCase() === drop.dataset.ans.toLowerCase());
      drop.querySelector('.fill').textContent = ok ? drop.dataset.ans : drg.dataset.v;
      drop.classList.remove('no'); void drop.offsetWidth; drop.classList.add(ok ? 'ok' : 'no');
      if (ok && !drg.dataset.keep) drg.classList.add('used');
      else if (!ok) setTimeout(function () { if (drop.classList.contains('no')) { drop.classList.remove('no'); drop.querySelector('.fill').textContent = ''; } }, 900);
      isaretle(ok, drop, drg.dataset.v, drop.dataset.ans);
      secimBirak();
    }
    function hayalet(x, y) {
      var vv = window.visualViewport, s = vv && vv.scale ? 1 / vv.scale : 1;   // parmakla büyütülmüşse kelime büyümesin
      drag.ghost.style.left = x + 'px'; drag.ghost.style.top = y + 'px';
      drag.ghost.style.transform = 'translate(-50%, calc(-100% - ' + (drag.dokunma ? 26 : 10) + 'px)) scale(' + s + ')';
    }
    paper.addEventListener('pointerdown', function (e) {
      var d = e.target.closest('.drg'); if (!d || d.classList.contains('used')) return;
      if (e.pointerType === 'mouse') e.preventDefault();   // fareyle sürüklerken yazılar seçilmesin
      drag = { d: d, x: e.clientX, y: e.clientY, ghost: null, id: e.pointerId, dokunma: e.pointerType !== 'mouse' };
    });
    document.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
        drag.ghost = document.createElement('div'); drag.ghost.className = 'wsghost'; drag.ghost.textContent = drag.d.dataset.v; document.body.appendChild(drag.ghost);
        document.body.classList.add('cl-surukle');
        try { paper.setPointerCapture(e.pointerId); } catch (x) {}
        var w = window.getSelection && window.getSelection(); if (w && w.removeAllRanges) w.removeAllRanges();
      }
      if (drag.ghost) { hayalet(e.clientX, e.clientY); hedefYap(uygunHedef(e.clientX, e.clientY, drag.d)); e.preventDefault(); }
    }, { passive: false });
    function birak(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag.d, g = drag.ghost; drag = null;
      document.body.classList.remove('cl-surukle');
      if (g) {
        g.remove();
        var drop = hedef || uygunHedef(e.clientX, e.clientY, d); hedefYap(null);
        if (drop) koy(d, drop);
        paper.dataset.dragged = '1'; setTimeout(function () { delete paper.dataset.dragged; }, 0);
      }
    }
    document.addEventListener('pointerup', birak);
    document.addEventListener('pointercancel', function () { if (drag && drag.ghost) drag.ghost.remove(); drag = null; hedefYap(null); document.body.classList.remove('cl-surukle'); });
    paper.addEventListener('click', function (e) {
      if (paper.dataset.dragged) return;
      if (e.target.matches && e.target.matches(GIRDI + ', .cwin')) return;   // yazma kutusu: kendi olayları var
      var t = e.target;
      if (yeniTur(t)) return;
      var op = t.closest('.op, .opt, .tfo');
      if (op) {
        var grp = op.closest('.ops, .optg, .tfg');
        grp.querySelectorAll('.op, .opt, .tfo').forEach(function (o) { o.classList.remove('pick-ok', 'pick-no'); });
        var ok = op.hasAttribute('data-ok') || op.classList.contains('cv');
        op.classList.add(ok ? 'pick-ok' : 'pick-no');
        if (grp.classList.contains('tfg')) isaretle(ok, grp);
        else isaretle(ok, grp, secMetin(op), secMetin(grp.querySelector('[data-ok], .cv')));
        return;
      }
      var d = t.closest('.drg');
      if (d) { if (d.classList.contains('used')) return; if (sel === d) secimBirak(); else sec(d); return; }
      var gb = t.closest('.wsec.gaps .blank'); if (gb) { gb.classList.toggle('rev'); return; }
      var drop = t.closest('.drop'); if (drop && sel) { koy(sel, drop); return; }
      var tf = t.closest('.tfb');
      if (tf) {
        var f = tf.querySelector('.fill'), nxt = { '': 'T', T: 'F', F: '' }[f.textContent] || '';
        f.textContent = nxt; tf.classList.remove('ok', 'no');
        if (nxt) { var okk = nxt === tf.dataset.ans; tf.classList.add(okk ? 'ok' : 'no'); isaretle(okk, tf); }
        return;
      }
      var chip = t.closest('.wchip');
      if (chip) {
        var li = chip.closest('.ordi'), built = li.querySelector('.built');
        if (li.classList.contains('ok')) return;
        chip.classList.add('used');
        var tok = document.createElement('span'); tok.textContent = chip.textContent; tok._chip = chip; built.appendChild(tok);
        if (built.children.length === li.querySelectorAll('.wchip').length) {
          var norm = function (x) { return x.toLowerCase().replace(/\s+([?!.,])/g, '$1').replace(/[.!?]$/, '').replace(/\s+/g, ' ').trim(); };
          var dz = Array.prototype.map.call(built.children, function (x) { return x.textContent; }).join(' ');
          var ok2 = norm(dz) === norm(li.dataset.ans); li.classList.add(ok2 ? 'ok' : 'no'); isaretle(ok2, li, dz, li.dataset.ans);
        }
        return;
      }
      var btok = t.closest('.built > span');
      if (btok) { var li2 = btok.closest('.ordi'); if (li2.classList.contains('ok')) return; btok._chip.classList.remove('used'); btok.remove(); li2.classList.remove('no'); return; }
      if (sel && !t.closest('.drop')) secimBirak();
    });
    function sigdirOlcek() { var gen = paper.parentNode.clientWidth; return Math.max(0.35, Math.min(1, (gen - 4) / 794)); }
    function sigdir() {
      var z = olcek ? Math.max(0.35, Math.min(1.8, olcek)) : sigdirOlcek();
      paper.style.zoom = z;
      document.getElementById('ks-olcek').textContent = '%' + Math.round(z * 100);
      telefonAyarla(z);
      return z;
    }
    document.getElementById('ks-buyut').onclick = function () { var z = sigdir(); olcek = Math.min(1.8, Math.round(z * 1.2 * 100) / 100); yaz('eh-cl-ks-olcek', olcek); sigdir(); };
    document.getElementById('ks-kucult').onclick = function () {
      var z = sigdir(), sig = sigdirOlcek();
      olcek = z / 1.2 <= sig * 1.02 ? null : Math.round(z / 1.2 * 100) / 100;   // sığdırma boyutuna inince yeniden "sığdır"
      if (olcek === null) sil('eh-cl-ks-olcek'); else yaz('eh-cl-ks-olcek', olcek);
      sigdir();
    };
    window.addEventListener('resize', function () { if (document.body.contains(paper)) sigdir(); });
    cevapBtn.onclick = function () {
      var n = hepsi().length, ogrt = !!(oturum && oturum.onay); if (!n || ilk.size < n && !ogrt) return;   // kilitli
      cevapAcik = !cevapAcik; paper.classList.toggle('show', cevapAcik);
      if (cevapAcik && !ogrt) { var g = oku(GORULEN, []); if (g.indexOf(anahtarK) < 0) { g.push(anahtarK); yaz(GORULEN, g.slice(-500)); } }
      cevapDurumu();
    };
    document.getElementById('ks-temiz').onclick = function () { kur(); };
    document.getElementById('ks-bitir').onclick = function () { bitir(false); };
    kur();
  }

  // ---------- dil bilgisi ----------
  // Dil bilgisi anlatımı /ingilizce/ sayfalarına taşındı (öğrenme bölümü); eski bağlantılar (#/t/<kod>/g/<i>) oraya gider.
  function gramerGoster(kod, i) {
    return bekle(yollar()).then(function (Y) {
      var y = Y[kod];
      if (y && y.g && y.g[i]) location.replace(y.g[i]); else if (y) location.replace(y.tema + '#dil-bilgisi'); else bulunamadi();
    });
  }

  // ---------- oyunlar (İDK Games; tek oyunculu, sonuç kaydedilmez) ----------
  // kapaklar: /calisma/oyun-kart/<kimlik>.webp · oyun dosyaları araclar/oyun_aktar.py ile İDK'den gelir (tek kişilik)
  var OYUNLAR = [
    ['quiz', 'k', 'Kelime Kartı', 'Anlamını söyle, kartı çevir. 60 saniyede kaç kart bilirsin?', '#15803d'],
    ['box', 'k', 'Kutu Patlatma', 'İngilizcesini Türkçesiyle eşleştir, yan yana aynı renkleri birlikte patlat.', '#7e22ce'],
    ['boss', 'k', 'Patron Savaşı', 'Kelimeleri bil, canavarı yen. Art arda üç doğru süper vuruş!', '#991b1b'],
    ['hazine', 'k', 'Hazine Sandığı', 'Kelimeyi bil, bir sandık seç. İçinden altın da çıkabilir, sürpriz de.', '#0369a1'],
    ['balon', 'k', 'Patlayan Balon', 'Balon patlamadan soruyu bil. Üç balonun var.', '#be185d'],
    ['sifre', 'k', 'Şifreli Kelime', 'Harfleri bul, İngilizce kelimeyi çöz, kasayı aç.', '#0e7490'],
    ['kule', 'k', 'Kule Dik', 'Bil, katı tam ortaya bırak, kuleni yükselt.', '#c2410c'],
    ['grup', 'k', 'Dört Grup', '16 kelimenin içinde saklı dört grubu bul.', '#6d28d9'],
    ['penalty', 'c', 'Penaltı Ligi', 'Soruyu bil, golü at! 5 atış. Videolu olduğu için birkaç saniyede açılır.', '#14532d'],
    ['train', 'c', 'Cümle Treni', 'Vagonları doğru sıraya diz, cümleyi kur.', '#0e7490'],
    ['piece', 'c', 'Eksik Parça', 'Boşluğa doğru parçayı koy, gizli resmi aç.', '#0f766e'],
    ['detective', 'c', 'Hata Avcısı', 'Cümledeki hatayı yakala, doğrusunu seç, rütbe atla.', '#334155'],
    ['merdiven', 'c', 'Büyük Merdiven', 'Kelimeden cümleye tırman. Üç yardımın var.', '#4338ca'],
    ['kacis', 'c', 'Kaçış Odası', 'Bulmacaları çöz, dört rakamı bul, kapıyı aç.', '#134e4a'],
  ];
  function oyunGoster(kod, g) {
    return bekle(tema(kod)).then(function (t) {
      var o = OYUNLAR.filter(function (x) { return x[0] === g; })[0];
      if (!t || !o) return bulunamadi();
      var ad = oturum && oturum.tur === 'ogrenci' && oturum.ad ? oturum.ad : oturum && oturum.ogretmen ? 'Sınıf' : (misafirAdi() || 'Misafir');
      if (oturum && oturum.tur === 'misafir' && !oturum.ogretmen && window.EHOturum && EHOturum.misafirKaydet) EHOturum.misafirKaydet(kod, 'oyun', g, 0, 0, 0, 0);   // öğretmen: hangi oyunu açtı
      ciz(yol([['Sınıflar', '#/s'], [t.sinif + '. Sınıf', '#/s/' + t.sinif], ['Tema ' + t.no, '#/t/' + kod + '/oyun'], [o[2]]]) +
        '<div class="cl-oyun-sar eh-cam"><iframe class="cl-oyun-cerceve" title="' + esc(o[2]) + '" src="/calisma/oyun/oyun.html?v=9&t=' + encodeURIComponent(kod) +
        '&g=' + g + '&ad=' + encodeURIComponent(ad) + '" allow="autoplay; fullscreen" allowfullscreen></iframe></div>');
    });
  }

  // ---------------- 🧠 kelime tekrarı (aralıklı tekrar) ----------------
  // Yanlış yapılan kelime kutu 1'e girer, ertesi gün sorulur; doğru bildikçe kutu ilerler: 2 → 3 gün, 3 → 7, 4 → 14, 5 → 30, 6 = öğrenildi.
  // Yanlışta kutu 1'e döner. Öğrencide sunucuda (tekrar_ekle / tekrar_listesi / tekrar_sonuc; araclar/tekrar_sema.sql), misafirde bu cihazda.
  var TK_ARALIK = { 2: 3, 3: 7, 4: 14, 5: 30, 6: 3650 }, TK_AD = { 1: '1. kutu (her gün)', 2: '2. kutu (3 günde bir)', 3: '3. kutu (haftada bir)', 4: '4. kutu (2 haftada bir)', 5: '5. kutu (ayda bir)', 6: 'Öğrenildi' };
  var TK_STIL = '<style id="tk-css">.tk-serit{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;padding:14px 18px;text-decoration:none;color:var(--eh-lacivert);' +
    'border-left:5px solid #e5a43b}.tk-serit b{color:#b45309}.tk-serit span.git{font-weight:800;white-space:nowrap;color:var(--eh-petrol-koyu)}' +
    '.tk-kutular{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}.tk-kutular div{padding:10px 12px;border-radius:12px;background:rgba(28,53,99,.05)}' +
    '.tk-kutular b{display:block;font-size:22px;color:var(--eh-lacivert)}.tk-kutular span{font-size:12px;color:var(--eh-soluk);font-weight:700}.tk-kutular .ogr{background:#e1f3e9}</style>';
  function tkStil() { if (!document.getElementById('tk-css')) document.head.insertAdjacentHTML('beforeend', TK_STIL); }
  function gunStr(ek) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + (ek || 0)); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function gunYaz(s) { var d = new Date(String(s).slice(0, 10) + 'T12:00:00'); return isNaN(d) ? s : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }); }
  function tekrarEkle(kod, kelimeler) {
    if (oturum && oturum.ogretmen) return;
    var L = [], g = {};
    kelimeler.forEach(function (w) { if (w && w[0] && !g[w[0]]) { g[w[0]] = 1; L.push([w[0], w[1] || '']); } });
    L = L.slice(0, 40);
    if (!L.length || !oturum) return Promise.resolve(0);
    if (oturum.tur === 'misafir') {
      var m = oku('eh-cl-tekrar', {});
      L.forEach(function (w) { m[kod + '|' + w[0]] = { tema: kod, kelime: w[0], anlam: w[1], kutu: 1, sonraki: gunStr(1) }; });
      yaz('eh-cl-tekrar', m); return Promise.resolve(L.length);
    }
    return rpc('tekrar_ekle', { p_token: oturum.token, p_tema: kod, p_kelimeler: L }).catch(function () { return 0; });
  }
  function tekrarListesi() {
    if (!oturum) return Promise.resolve(null);
    if (oturum.tur === 'misafir') {
      var m = oku('eh-cl-tekrar', {}), b = gunStr(0), sira = [], kutular = {}, yakin = null;
      Object.keys(m).forEach(function (k) {
        var x = m[k]; kutular[x.kutu] = (kutular[x.kutu] || 0) + 1;
        if (x.kutu <= 5) { if (x.sonraki <= b) sira.push(x); else if (!yakin || x.sonraki < yakin) yakin = x.sonraki; }
      });
      sira.sort(function (a, c) { return a.sonraki < c.sonraki ? -1 : a.sonraki > c.sonraki ? 1 : a.kutu - c.kutu; });
      return Promise.resolve({ bugun: b, sira: sira.slice(0, 30), bekleyen: sira.length, kutular: kutular, yakin: yakin });
    }
    return rpc('tekrar_listesi', { p_token: oturum.token }).catch(function () { return null; });
  }
  function tekrarSonuc(sonuclar) {
    if (oturum.tur === 'misafir') {
      var m = oku('eh-cl-tekrar', {}), b = gunStr(0), s = { ilerledi: 0, geri: 0, ogrenildi: 0, yakin: 0 };
      sonuclar.forEach(function (r) {
        var x = m[r.tema + '|' + r.kelime]; if (!x || x.kutu > 5 || x.sonraki > b) return;
        if (r.dogru) { x.kutu = Math.min(x.kutu + 1, 6); x.sonraki = gunStr(TK_ARALIK[x.kutu]); if (x.kutu === 6) s.ogrenildi++; else s.ilerledi++; }
        else if (r.yakin) { x.sonraki = gunStr(1); s.yakin++; }   // neredeyse doğru: kutuda kalır, yarın yeniden
        else { x.kutu = 1; x.sonraki = gunStr(1); s.geri++; }
      });
      yaz('eh-cl-tekrar', m); return Promise.resolve(s);
    }
    return rpc('tekrar_sonuc', { p_token: oturum.token, p_sonuclar: sonuclar });
  }
  // 🔔 hatırlatma şeridi: sırası gelen kelime varsa sayfa başlığının altına
  function tekrarSeridi() {
    var hash = location.hash;
    return Promise.all([tekrarListesi(), dbListesi()]).then(function (rr) {
      var nk = rr[0] && rr[0].bekleyen || 0, nd = rr[1] && rr[1].bekleyen || 0;
      if (!(nk + nd) || location.hash !== hash) return;
      var bas = $app.querySelector('.cl-baslik'); if (!bas || $app.querySelector('.tk-serit')) return;
      tkStil();
      var ne = [nk ? '<b>' + nk + ' kelime</b>' : '', nd ? '<b>' + nd + ' dil bilgisi sorusu</b>' : ''].filter(Boolean).join(' ve ');
      bas.insertAdjacentHTML('afterend', '<a class="tk-serit eh-cam" href="#/tekrar' + (nk ? '' : '/dilbilgisi') + '"><span>🔔 Bugün tekrar etmen gereken ' + ne + ' var. 2–3 dakika sürer.</span><span class="git">Başla →</span></a>');
    });
  }
  function tekrarKutusuHtml(r) {
    var k = r.kutular || {}, top = 0; [1, 2, 3, 4, 5, 6].forEach(function (i) { top += +k[i] || 0; });
    if (!top) return '<p style="margin:0">' + S('Kutun boş. Alıştırmalarda yanlış yaptığın', 'Kutu boş. Alıştırmalarda yanlış yaptığı') + ' kelimeler buraya gelir ve unutmadan önce yeniden sorulur.</p>';
    return '<div class="tk-kutular">' + [1, 2, 3, 4, 5, 6].map(function (i) { return '<div class="' + (i === 6 ? 'ogr' : '') + '"><b>' + (+k[i] || 0) + '</b><span>' + TK_AD[i] + '</span></div>'; }).join('') + '</div>' +
      '<div class="cl-dugmeler" style="margin-top:12px">' + (r.bekleyen ? (veliGor() ? '<span class="cl-not" style="margin:0">Bugün tekrar sırası gelen ' + r.bekleyen + ' kelime var.</span>' : '<a class="cl-dugme petrol" href="#/tekrar"><span class="i" aria-hidden="true">🔔</span>Bugünün Tekrarı (' + r.bekleyen + ' Kelime)</a>')
        : '<span class="cl-not" style="margin:0">Bugün sırası gelen kelime yok.' + (r.yakin ? ' Sıradaki tekrar: ' + gunYaz(r.yakin) + '.' : '') + '</span>') + '</div>';
  }
  // 📌 ana sayfadaki Bugün kartı için: bugün bu cihazda kaç kelime tekrar edildi (index.html bgOku ile aynı biçim)
  function bugunIz(n) {
    if (!oturum || oturum.tur !== 'ogrenci' || oturum.gozlem) return;
    var kim = (oturum.ad || '') + '|' + (oturum.sinif || ''), b = oku('eh-bugun', null);
    if (!b || b.gun !== gunStr(0) || b.kim !== kim) b = { gun: gunStr(0), kim: kim };
    b.tekrar = (b.tekrar || 0) + n; yaz('eh-bugun', b);
  }
  function tekrarGoster(kisa) {   // kisa: ana sayfadaki Bugün kartından, 10 kelime
    tkStil();
    var ust = yol([['Sınıflar', '#/s'], ['Kelime tekrarı']]) + '<div class="cl-baslik"><h1>🧠 Kelime tekrarı</h1><p>Yanlış yaptığın kelimeler, unutmadan hemen önce yeniden sorulur. Bildikçe daha seyrek gelir ve sorular zorlaşır: önce tanırsın, sonra dinleyip anlarsın, en sonunda kendin yazarsın.</p></div>';
    return bekle(tekrarListesi()).then(function (r) {
      if (!r) { if (oturum && oturum.tur === 'ogrenci') { oturumKapat(true); location.hash = '#/'; } else ciz(ust + '<div class="cl-panel eh-cam">Yüklenemedi. Sayfayı yenile.</div>'); return; }
      if (!r.sira.length) {
        ciz(ust + '<div class="cl-panel eh-cam" style="margin-top:16px"><h2>🎉 Bugün tekrar edecek kelimen yok</h2>' + tekrarKutusuHtml(r) +
          '<div class="cl-dugmeler" style="margin-top:12px"><a class="cl-dugme ikincil" href="#/s">Alıştırmalara Dön</a></div></div>' + DB_YER);
        dbPanel();
        return;
      }
      var temalarL = []; r.sira.forEach(function (x) { if (temalarL.indexOf(x.tema) < 0) temalarL.push(x.tema); });
      return bekle(Promise.all(temalarL.map(function (k) { return getir(k + '/kelime.json').catch(function () { return []; }); }))).then(function (V) {
        var havuz = {}, hepsi = [];
        temalarL.forEach(function (k, i) { havuz[k] = []; (V[i] || []).forEach(function (c) { c.words.forEach(function (w) { havuz[k].push(w); hepsi.push(w); }); }); });
        var sorular = (kisa ? karistir(r.sira.slice(0, 10)) : karistir(r.sira).slice(0, 20)).map(function (x) {   // anlamı boşsa temadan bul
          if (!x.anlam) { var w = (havuz[x.tema] || []).filter(function (y) { return y[0] === x.kelime; })[0]; x.anlam = w ? w[1] : ''; }
          return x;
        }).filter(function (x) { return x.anlam; });
        var i = 0, dogru = 0, sonuclar = [], g = EKRAN;
        // Seçenekler: Türkçe (yon 'tr') ya da İngilizce (yon 'en'); aynı görünen iki seçenek olmaz.
        function secenekler(x, yon) {
          var dogrusu = yon === 'en' ? x.kelime : x.anlam, gos = function (w) { return yon === 'en' ? ipucusuz(w[0], w[1]) : ipucusuz(w[1], x.kelime); };
          var gor = {}, sec = [dogrusu]; gor[gos([x.kelime, x.anlam]).toLowerCase()] = 1;
          karistir((havuz[x.tema] || []).concat(hepsi)).some(function (w) {
            var a = yon === 'en' ? w[0] : w[1], k = a && gos(w).toLowerCase();
            if (a && !gor[k] && w[0] !== x.kelime) { gor[k] = 1; sec.push(a); }
            return sec.length >= 4;
          });
          return karistir(sec);
        }
        // 🪜 Kutu ilerledikçe soru zorlaşır (19.12.2026): 1 İngilizce → Türkçe seç · 2 yalnız dinle → Türkçe seç ·
        // 3 Türkçe → İngilizce seç · 4 Türkçe → İngilizce yaz · 5 dinle → yaz. Tarayıcıda ses yoksa 2 → 1, 5 → 4.
        var SES_VAR = !!window.ehSoyle;
        function bicim(x) { var b = x.kutu; if (!SES_VAR && (b === 2 || b === 5)) b = b === 2 ? 1 : 4; return b; }
        var YONERGE = { 1: 'Bu kelimenin Türkçesi hangisi?', 2: '🎧 Dinle: bu kelimenin Türkçesi hangisi?', 3: 'Bu kelimenin İngilizcesi hangisi?',
          4: '✍️ İngilizcesini yaz', 5: '🎧 Dinle ve İngilizcesini yaz' };
        function kaydet(x, ok, yakin) {
          if (ok) dogru++;
          sonuclar.push({ tema: x.tema, kelime: x.kelime, dogru: ok, yakin: !!yakin });
        }
        function soru() {
          if (i >= sorular.length) return bitir();
          if (!buEkran(g)) return;
          var x = sorular[i], b = bicim(x), dinlet = b === 2 || b === 5, tr = esc(ipucusuz(x.anlam, x.kelime));
          var metin = b === 1 ? esc(ipucusuz(x.kelime, x.anlam)) : b === 3 || b === 4 ? tr : '<span id="tk-gizli" style="opacity:.35">? ? ?</span>';
          var ust = ilerlemeCubugu(i, sorular.length, dogru) +
            '<div class="cl-soru"><div class="yonerge">' + YONERGE[b] + ' <span style="opacity:.7">· ' + TK_AD[x.kutu] + '</span></div><div class="metin">' + metin + '</div>' +
            (b === 1 || dinlet ? '<button class="cl-ses" id="dinle-k" aria-label="Dinle" style="margin:10px auto 0">🔊</button>' : '') +
            (b === 4 ? '<div class="yonerge" style="margin-top:8px">İpucu: “' + esc(x.kelime.trim()[0] || '') + '” ile başlıyor · ' + yzIpucu(x.kelime) + '</div>' : '') +
            (b === 5 ? '<div class="yonerge" style="margin-top:8px">İpucu: ' + yzIpucu(x.kelime) + '</div>' : '') + '</div>';
          var dk = function () { var d = document.getElementById('dinle-k'); if (d) d.onclick = function () { soyle(x.kelime); }; };
          var acik = function () { var g = document.getElementById('tk-gizli'); if (g) g.outerHTML = esc(ipucusuz(x.kelime, x.anlam)) + '<div style="font-size:16px;opacity:.75;margin-top:4px">' + tr + '</div>'; };
          if (b <= 3) {   // seçmeli
            var yon = b === 3 ? 'en' : 'tr', ops = secenekler(x, yon), dogrusu = yon === 'en' ? x.kelime : x.anlam;
            $app.querySelector('.cl-oyun').innerHTML = ust + '<div class="cl-secenekler">' +
              ops.map(function (o, j) { return '<button class="cl-secenek" data-j="' + j + '"' + (yon === 'en' ? ' lang="en"' : '') + '>' + esc(yon === 'en' ? ipucusuz(o, '') : ipucusuz(o, x.kelime)) + '</button>'; }).join('') + '</div>';
            dk();
            if (b !== 3) setTimeout(function () { soyle(x.kelime); }, 250);   // 3'te ses cevabı ele verir: cevaptan sonra
            $app.querySelectorAll('.cl-secenek').forEach(function (bt) {
              bt.onclick = function () {
                var ok = ops[+bt.dataset.j] === dogrusu;
                $app.querySelectorAll('.cl-secenek').forEach(function (y) { y.disabled = true; if (ops[+y.dataset.j] === dogrusu) y.classList.add('dogru'); });
                if (!ok) bt.classList.add('yanlis');
                kaydet(x, ok); acik(); if (b === 3) soyle(x.kelime);
                bip(ok); i++; setTimeout(soru, ok ? 850 : 1800);
              };
            });
            return;
          }
          // yazmalı (4, 5)
          $app.querySelector('.cl-oyun').innerHTML = ust +
            '<form class="cl-yaz" id="yaz-f" autocomplete="off"><input id="yaz-i" lang="en" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Cevabın">' +
            '<button class="cl-dugme" type="submit">Kontrol</button></form><div class="cl-cevap" id="yaz-c"></div>' +
            '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme ikincil kucuk" id="yaz-bil">Bilmiyorum, Göster</button></div>';
          dk();
          var inp = document.getElementById('yaz-i'), c = document.getElementById('yaz-c'), bitti = false;
          inp.focus();
          if (dinlet) setTimeout(function () { soyle(x.kelime); }, 250);
          function sonuc(ok, yakin) {
            if (bitti) return; bitti = true;
            inp.disabled = true; inp.classList.add(ok ? 'dogru' : 'yanlis');
            c.className = 'cl-cevap ' + (ok ? 'dogru' : 'yanlis');
            if (yakin) { c.style.color = '#b45309'; c.innerHTML = '≈ Neredeyse! Doğrusu: <b lang="en">' + esc(x.kelime) + '</b><br><small>Kelime kutusunda kalıyor, yarın yeniden sorulacak.</small>'; }
            else c.innerHTML = ok ? '✓ Doğru!' : 'Doğrusu: <b lang="en">' + esc(x.kelime) + '</b>';
            kaydet(x, ok, yakin); acik();
            bip(ok); soyle(x.kelime); i++; setTimeout(soru, ok ? 1000 : yakin ? 2800 : 2200);
          }
          document.getElementById('yaz-f').onsubmit = function (e) {
            e.preventDefault(); if (!inp.value.trim()) return;
            var ok = yzKabul(x.kelime, inp.value) || (b === 4 && !!yzEs([x.kelime, x.anlam], inp.value, havuz[x.tema])); sonuc(ok, !ok && yzYakin(x.kelime, inp.value));
          };
          document.getElementById('yaz-bil').onclick = function () { sonuc(false, false); };
        }
        function bitir() {
          if (buEkran(g)) $app.querySelector('.cl-oyun').innerHTML = '<div class="cl-sonuc"><div class="yuzde">' + dogru + ' / ' + sorular.length + '</div><p id="tk-d">Kaydediliyor…</p></div>';
          tekrarSonuc(sonuclar).then(function (s) {
            if (s === null) { oturumKapat(true); location.hash = '#/'; return; }
            var kalan = r.bekleyen - sorular.length;
            bugunIz(sonuclar.length);
            if (!buEkran(g)) return;
            document.getElementById('tk-d').innerHTML = (s.ilerledi ? '⬆️ <b>' + s.ilerledi + '</b> kelime bir sonraki kutuya geçti, daha seyrek sorulacak.<br>' : '') +
              (s.ogrenildi ? '🎓 <b>' + s.ogrenildi + '</b> kelimeyi artık öğrendin!<br>' : '') +
              (s.yakin ? '≈ <b>' + s.yakin + '</b> kelimeyi neredeyse doğru yazdın; kutusunda kaldı, yarın yeniden sorulacak.<br>' : '') +
              (s.geri ? '🔁 <b>' + s.geri + '</b> kelime yarın yeniden sorulacak.' : '') ;
            $app.querySelector('.cl-oyun').insertAdjacentHTML('beforeend', '<div class="cl-dugmeler" style="justify-content:center">' +
              (kalan > 0 ? '<button class="cl-dugme petrol" id="tk-devam">Devam Et (' + kalan + ' Kelime Daha)</button>' : '') +
              (kisa ? '<a class="cl-dugme" href="/"><span class="i" aria-hidden="true">📌</span>Bugün Listesine Dön</a>' : '<a class="cl-dugme ikincil" href="#/ilerleme"><span class="i" aria-hidden="true">📈</span>İlerlemem</a>') + '<a class="cl-dugme ikincil" href="#/s">Alıştırmalara Dön</a></div>' + DB_YER);
            var dv = document.getElementById('tk-devam'); if (dv) dv.onclick = function () { tekrarGoster(kisa); };
            if (kalan <= 0) dbPanel();
          }).catch(function () { if (buEkran(g)) document.getElementById('tk-d').textContent = 'Kaydedilemedi (bağlantı). Biraz sonra yeniden dene.'; });
        }
        ciz(ust + '<div class="cl-oyun eh-cam"></div>');
        soru();
      });
    });
  }

  // ---------------- 🧠 dil bilgisi tekrarı ("Yanlışlarım" kutusu, Y6, 20.12.2026) ----------------
  // Konu sayfasındaki "Hızlı kontrol"de ilk denemede yanlış yapılan soru (araclar/seo_ek/ingilizce.js) kutu 1'e girer, ertesi gün
  // burada sorulur: doğru → kutu 2 (3 gün) → kutu 3 (7 gün) → kutu 4 = öğrenildi; yanlış → kutu 1 (yarın).
  // Öğrencide sunucuda (araclar/dilbilgisi_tekrar_sema.sql), misafirde bu cihazda (eh-cl-gtekrar). Soru metniyle gramer.json'dan bulunur.
  var DB_ARALIK = { 2: 3, 3: 7, 4: 3650 }, DB_AD = { 1: '1. kutu (her gün)', 2: '2. kutu (3 günde bir)', 3: '3. kutu (haftada bir)', 4: 'Öğrenildi' };
  var DB_YER = '<div id="db-yer"></div>';
  function dbListesi() {
    if (!oturum) return Promise.resolve(null);
    if (oturum.tur === 'misafir') {
      var m = oku('eh-cl-gtekrar', {}), b = gunStr(0), sira = [], kutular = {}, yakin = null;
      Object.keys(m).forEach(function (k) {
        var x = m[k]; kutular[x.kutu] = (kutular[x.kutu] || 0) + 1;
        if (x.kutu <= 3) { if (x.sonraki <= b) sira.push(x); else if (!yakin || x.sonraki < yakin) yakin = x.sonraki; }
      });
      sira.sort(function (a, c) { return a.sonraki < c.sonraki ? -1 : a.sonraki > c.sonraki ? 1 : a.kutu - c.kutu; });
      return Promise.resolve({ bugun: b, sira: sira.slice(0, 20), bekleyen: sira.length, kutular: kutular, yakin: yakin });
    }
    return rpc('dilbilgisi_tekrar_listesi', { p_token: oturum.token }).catch(function () { return null; });
  }
  function dbSonuc(sonuclar) {
    if (oturum.tur === 'misafir') {
      var m = oku('eh-cl-gtekrar', {}), b = gunStr(0), s = { ilerledi: 0, geri: 0, ogrenildi: 0 };
      sonuclar.forEach(function (r) {
        var x = m[r.tema + '|' + r.soru]; if (!x) return;
        if (r.sil) { delete m[r.tema + '|' + r.soru]; return; }
        if (x.kutu > 3 || x.sonraki > b) return;
        if (r.dogru) { x.kutu = Math.min(x.kutu + 1, 4); x.sonraki = gunStr(DB_ARALIK[x.kutu]); if (x.kutu === 4) s.ogrenildi++; else s.ilerledi++; }
        else { x.kutu = 1; x.sonraki = gunStr(1); s.geri++; }
      });
      yaz('eh-cl-gtekrar', m); return Promise.resolve(s);
    }
    return rpc('dilbilgisi_tekrar_sonuc', { p_token: oturum.token, p_sonuclar: sonuclar });
  }
  // kelime tekrarı sayfasının altına: dil bilgisi kutusu (boşsa ne işe yaradığını söyler)
  function dbPanel() {
    return dbListesi().then(function (r) {
      var yer = document.getElementById('db-yer'); if (!yer || !r) return;
      var k = r.kutular || {}, top = (+k[1] || 0) + (+k[2] || 0) + (+k[3] || 0) + (+k[4] || 0);
      yer.innerHTML = '<div class="cl-panel eh-cam" style="margin-top:16px"><h2>📝 Dil bilgisi tekrarı</h2>' +
        (!top ? '<p style="margin:0">' + S('Kutun boş. Konu anlatımlarının sonundaki “Hızlı kontrol” sorularında ilk denemede yanlış yaptığın', 'Kutu boş. Konu anlatımlarının sonundaki “Hızlı kontrol” sorularında ilk denemede yanlış yaptığı') + ' sorular buraya gelir ve birkaç gün sonra yeniden sorulur.</p>'
          : '<div class="tk-kutular">' + [1, 2, 3, 4].map(function (i) { return '<div class="' + (i === 4 ? 'ogr' : '') + '"><b>' + (+k[i] || 0) + '</b><span>' + DB_AD[i] + '</span></div>'; }).join('') + '</div>' +
            '<div class="cl-dugmeler" style="margin-top:12px">' + (r.bekleyen ? (veliGor() ? '<span class="cl-not" style="margin:0">Bugün tekrar sırası gelen ' + r.bekleyen + ' dil bilgisi sorusu var.</span>'
              : '<a class="cl-dugme petrol" href="#/tekrar/dilbilgisi"><span class="i" aria-hidden="true">🔔</span>Dil Bilgisi Tekrarı (' + r.bekleyen + ' Soru)</a>')
              : '<span class="cl-not" style="margin:0">Bugün sırası gelen dil bilgisi sorusu yok.' + (r.yakin ? ' Sıradaki: ' + gunYaz(r.yakin) + '.' : '') + '</span>') + '</div>') + '</div>';
    });
  }
  function dbMd(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function dbGoster() {
    tkStil();
    var ust = yol([['Sınıflar', '#/s'], ['Tekrar', '#/tekrar'], ['Dil bilgisi']]) + '<div class="cl-baslik"><h1>📝 Dil bilgisi tekrarı</h1><p>Konu anlatımlarındaki “Hızlı kontrol”de yanlış yaptığın sorular, birkaç gün sonra yeniden sorulur. Üç kez üst üste doğru bilince kutudan çıkar.</p></div>';
    return bekle(dbListesi()).then(function (r) {
      if (!r) { if (oturum && oturum.tur === 'ogrenci') { oturumKapat(true); location.hash = '#/'; } else ciz(ust + '<div class="cl-panel eh-cam">Yüklenemedi. Sayfayı yenile.</div>'); return; }
      if (!r.sira.length || veliGor()) { ciz(ust + DB_YER + '<div class="cl-dugmeler" style="margin-top:12px"><a class="cl-dugme ikincil" href="#/tekrar"><span class="i" aria-hidden="true">🧠</span>Kelime Tekrarı</a><a class="cl-dugme ikincil" href="#/s">Alıştırmalara Dön</a></div>'); return dbPanel(); }
      var temalarL = []; r.sira.forEach(function (x) { if (temalarL.indexOf(x.tema) < 0) temalarL.push(x.tema); });
      return bekle(Promise.all([yollar()].concat(temalarL.map(function (k) { return getir(k + '/gramer.json').catch(function () { return null; }); })))).then(function (V) {
        var Y = V[0] || {}, sorular = [], kayip = [];
        r.sira.forEach(function (x) {
          var G = V[1 + temalarL.indexOf(x.tema)], bul = null;
          ((G && G.topics) || []).some(function (tp, ti) {
            return (tp.quick || []).some(function (q) {
              if (q.q !== x.soru) return false;
              bul = { x: x, q: q, konu: tp.tr || tp.en || '', yol: (Y[x.tema] && Y[x.tema].g && Y[x.tema].g[ti]) || '' }; return true;
            });
          });
          if (bul) sorular.push(bul); else kayip.push({ tema: x.tema, soru: x.soru, sil: true });   // soru siteden kalktı / değişti: kutudan sessizce silinir
        });
        sorular = karistir(sorular);
        var i = 0, dogru = 0, sonuclar = kayip.slice(), g = EKRAN;
        function soru() {
          if (i >= sorular.length) return bitir();
          var o = sorular[i], sira = karistir(o.q.ops.map(function (_, j) { return j; }));
          $app.querySelector('.cl-oyun').innerHTML = ilerlemeCubugu(i, sorular.length, dogru) +
            '<div class="cl-soru"><div class="yonerge">' + (o.q.q.indexOf('__') >= 0 ? 'Boşluğa uyan seçeneği bul' : 'Doğru seçeneği bul') + ' <span style="opacity:.7">· ' + esc(o.konu) + ' · ' + DB_AD[o.x.kutu] + '</span></div>' +
            '<div class="metin" lang="en" style="font-size:22px">' + dbMd(o.q.q) + '</div></div>' +
            '<div class="cl-secenekler">' + sira.map(function (j) { return '<button class="cl-secenek" lang="en" data-j="' + j + '">' + esc(o.q.ops[j]) + '</button>'; }).join('') + '</div><div id="db-alt"></div>';
          $app.querySelectorAll('.cl-secenek').forEach(function (bt) {
            bt.onclick = function () {
              var ok = +bt.dataset.j === o.q.a;
              $app.querySelectorAll('.cl-secenek').forEach(function (y) { y.disabled = true; if (+y.dataset.j === o.q.a) y.classList.add('dogru'); });
              if (!ok) bt.classList.add('yanlis');
              if (ok) dogru++;
              sonuclar.push({ tema: o.x.tema, soru: o.x.soru, dogru: ok });
              bip(ok);
              // yalnız doğrunun kısa gerekçesi; yanlış şıklar anlatılmaz
              document.getElementById('db-alt').innerHTML = '<div class="cl-cevap ' + (ok ? 'dogru' : 'yanlis') + '" style="text-align:left">' + (ok ? '✓ Doğru! ' : '✗ Doğrusu yeşil olan. ') +
                (o.q.why ? '<span style="font-weight:600">' + dbMd(o.q.why) + '</span>' : '') + '</div>' +
                '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme petrol" id="db-ileri">' + (i + 1 < sorular.length ? 'Sonraki Soru →' : 'Bitir') + '</button>' +
                (!ok && o.yol ? '<a class="cl-dugme ikincil" href="' + esc(o.yol) + '" target="_blank" rel="noopener"><span class="i" aria-hidden="true">📘</span>Konuyu Yeniden Oku</a>' : '') + '</div>';
              var il = document.getElementById('db-ileri'); il.focus(); il.onclick = function () { i++; soru(); };
            };
          });
        }
        function bitir() {
          if (buEkran(g)) $app.querySelector('.cl-oyun').innerHTML = '<div class="cl-sonuc"><div class="yuzde">' + dogru + ' / ' + sorular.length + '</div><p id="tk-d">Kaydediliyor…</p></div>';
          dbSonuc(sonuclar).then(function (s) {
            if (s === null) { oturumKapat(true); location.hash = '#/'; return; }
            if (!buEkran(g)) return;
            document.getElementById('tk-d').innerHTML = (s.ilerledi ? '⬆️ <b>' + s.ilerledi + '</b> soru bir sonraki kutuya geçti, daha seyrek sorulacak.<br>' : '') +
              (s.ogrenildi ? '🎓 <b>' + s.ogrenildi + '</b> soruyu üç kez üst üste bildin; kutudan çıktı!<br>' : '') +
              (s.geri ? '🔁 <b>' + s.geri + '</b> soru yarın yeniden sorulacak.' : '');
            var kalan = r.bekleyen - r.sira.length;
            $app.querySelector('.cl-oyun').insertAdjacentHTML('beforeend', '<div class="cl-dugmeler" style="justify-content:center">' +
              (kalan > 0 ? '<button class="cl-dugme petrol" id="db-devam">Devam Et (' + kalan + ' Soru Daha)</button>' : '') +
              '<a class="cl-dugme ikincil" href="#/tekrar"><span class="i" aria-hidden="true">🧠</span>Kelime Tekrarı</a><a class="cl-dugme ikincil" href="#/s">Alıştırmalara Dön</a></div>');
            var dv = document.getElementById('db-devam'); if (dv) dv.onclick = function () { dbGoster(); };
          }).catch(function () { if (buEkran(g)) document.getElementById('tk-d').textContent = 'Kaydedilemedi (bağlantı). Biraz sonra yeniden dene.'; });
        }
        if (!sorular.length) { dbSonuc(sonuclar); ciz(ust + DB_YER); return dbPanel(); }
        ciz(ust + '<div class="cl-oyun eh-cam"></div>');
        soru();
      });
    });
  }

  // ---------------- 🧠 beyin boşaltma (Y8, 20.12.2026) ----------------
  // Kelime grubunun yalnız başlığı görünür; öğrenci 2 dakikada aklına gelen İngilizce kelimeleri yazar (ipucu, şık yok).
  // Yazım kontrolü Yazarak öğren ile aynı (yzKabul; tek harf hatası yzYakin ile kabul). Hatırlanmayanlardan en çok 15'i
  // 🧠 kelime tekrar kutusuna girer. Puan kaydedilmez: calisma_kaydet(tema, 'beyin', 'k<i>', 0, 0, 0) yalnız "yaptı" bilgisi.
  var BB_SURE = 120;
  var BB_STIL = '<style id="bb-css">.bb-ust{display:flex;gap:10px;align-items:center;justify-content:space-between;margin-bottom:10px;font-weight:800;color:var(--eh-lacivert)}' +
    '.bb-saat{font-size:26px;font-variant-numeric:tabular-nums}.bb-saat.az{color:#c0392b}.bb-f{display:flex;gap:8px}.bb-f input{flex:1;font-size:18px;padding:10px 12px;border-radius:12px;border:2px solid rgba(28,53,99,.2)}' +
    '.bb-liste{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.bb-liste span{padding:6px 10px;border-radius:10px;font-weight:700;font-size:15px}' +
    '.bb-liste .var{background:#e1f3e9;color:#1d6b40}.bb-liste .yakin{background:#fff3d6;color:#8a5a00}.bb-liste .baska{background:#e6eefb;color:#1c3563}.bb-liste .baska small{font-weight:600;opacity:.8}.bb-liste .yok{background:rgba(28,53,99,.07);color:var(--eh-soluk)}' +
    '.bb-sonuc h3{margin:16px 0 6px;color:var(--eh-lacivert)}.bb-kelime{display:flex;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid rgba(28,53,99,.07)}' +
    '.bb-kelime b{min-width:40%}.bb-kelime small{color:var(--eh-soluk)}.bb-kelime button{border:0;background:none;cursor:pointer;font-size:16px}</style>';
  function bbGoster(kod, ki) {
    if (!document.getElementById('bb-css')) document.head.insertAdjacentHTML('beforeend', BB_STIL);
    if (ki == null || ki === '') {
      return bekle(Promise.all([tema(kod), getir(kod + '/kelime.json')])).then(function (r) {
        var t = r[0], v = r[1]; if (!t) return bulunamadi();
        ciz(yol([['Sınıflar', '#/s'], [t.sinif + '. Sınıf', '#/s/' + t.sinif], ['Tema ' + t.no, '#/t/' + kod], ['Beyin boşaltma']]) +
          '<div class="cl-baslik"><h1>' + simge('beyin') + ' Beyin boşaltma</h1><p>Bir kelime grubu seç. Ekranda yalnız grubun adı olacak; 2 dakikada aklına gelen bütün İngilizce kelimeleri yaz. ' +
          'Şık ya da Türkçe ipucu yok: kendi kendine hatırlamak en kalıcı çalışmadır. Puan kaydedilmez.</p></div><div class="cl-izgara">' +
          t.kategoriler.map(function (k) {
            return '<a class="cl-kart eh-cam" style="--renk:' + esc(t.color) + '" href="#/t/' + kod + '/bb/' + k.i + '"><div class="ust"><span class="ikon">' + grupSimge(kod, k.cat, k.icon) + '</span></div>' +
              '<h2>' + esc(k.cat) + '</h2><p>' + esc(k.tr) + ' · ' + k.n + ' kelime</p></a>';
          }).join('') + '</div>');
      });
    }
    return bekle(kategoriVerisi(kod, ki)).then(function (K) {
      if (!K || K.oge === 'hepsi') return bulunamadi();
      var t = K.t, liste = K.kelimeler, bulundu = {}, yazilan = [], kalan = BB_SURE, saat = null, bitti = false, bas = Date.now();
      var ust = yol([['Sınıflar', '#/s'], [t.sinif + '. Sınıf', '#/s/' + t.sinif], ['Tema ' + t.no, '#/t/' + kod], ['Beyin boşaltma', '#/t/' + kod + '/bb'], [K.ad]]);
      ciz(ust + '<div class="cl-baslik"><h1>' + K.ik + ' ' + esc(K.ad) + '</h1><p>' + esc(K.tr) + ' · Bu gruptan aklına gelen İngilizce kelimeleri yaz, her birinden sonra Enter.</p></div>' +
        '<div class="cl-oyun eh-cam"><div class="bb-ust"><span id="bb-say">0 / ' + liste.length + ' kelime</span><span class="bb-saat" id="bb-saat">2:00</span></div>' +
        '<form class="bb-f" id="bb-f" autocomplete="off"><input id="bb-i" lang="en" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Kelimeyi yaz, Enter" aria-label="Kelime">' +
        '<button class="cl-dugme" type="submit">Ekle</button></form><div class="bb-liste" id="bb-l"></div>' +
        '<div class="cl-dugmeler" style="justify-content:center;margin-top:14px"><button class="cl-dugme ikincil kucuk" id="bb-bitir">Bitirdim</button></div></div>');
      var inp = document.getElementById('bb-i'); inp.focus();
      function esle(g) {   // → {w, hepsi, yakin} | null. Listede iki kez geçen kelimenin hepsi bulunmuş sayılır ("music store" ve "game/music store")
        var L = liste.filter(function (w) { return yzKabul(w[0], g); });
        if (L.length) return { w: L.filter(function (w) { return !bulundu[w[0]]; })[0] || L[0], hepsi: L };
        var y = liste.filter(function (w) { return yzYakin(w[0], g); })[0];
        return y ? { w: y, hepsi: [y], yakin: true } : null;
      }
      function baskaGrup(g) { return K.havuz.filter(function (h) { return yzKabul(h[0], g); })[0] || null; }   // temanın başka grubundaki kelime
      function sayac() { document.getElementById('bb-say').textContent = Object.keys(bulundu).length + ' / ' + liste.length + ' kelime'; }
      function ekle() {
        var g = inp.value.trim(); inp.value = ''; if (!g) return;
        var x = esle(g), b = x ? null : baskaGrup(g), l = document.getElementById('bb-l'), sinif = 'yok', metin = esc(g);
        if (x && bulundu[x.w[0]]) { sinif = 'var'; metin = esc(x.w[0]) + ' (zaten yazdın)'; }
        else if (x) { x.hepsi.forEach(function (w) { bulundu[w[0]] = 1; }); sinif = x.yakin ? 'yakin' : 'var'; metin = x.yakin ? '≈ ' + esc(x.w[0]) : '✓ ' + esc(x.w[0]); bip(true); }
        else if (b) { sinif = 'baska'; metin = '👍 ' + esc(g) + ' <small lang="tr">doğru kelime, başka grupta</small>'; }
        yazilan.push({ g: g, x: x, b: b });
        l.insertAdjacentHTML('afterbegin', '<span class="' + sinif + '" lang="en">' + metin + '</span>');
        sayac();
      }
      document.getElementById('bb-f').onsubmit = function (e) { e.preventDefault(); if (bitti) return; ekle(); inp.focus(); };
      function tik() {
        kalan = BB_SURE - Math.floor((Date.now() - bas) / 1000);
        var e = document.getElementById('bb-saat'); if (!e) { clearInterval(saat); return; }
        if (kalan <= 0) return bitir();
        e.textContent = Math.floor(kalan / 60) + ':' + ('0' + kalan % 60).slice(-2); e.classList.toggle('az', kalan <= 15);
      }
      saat = setInterval(tik, 500);
      document.getElementById('bb-bitir').onclick = bitir;
      function bitir() {
        if (bitti) return;
        if (inp.value.trim() && esle(inp.value.trim())) ekle();   // yazılıp Enter'a basılmamış son kelime de sayılır (yarım kalan sayılmaz)
        bitti = true; clearInterval(saat);
        var bul = liste.filter(function (w) { return bulundu[w[0]]; }), yok = liste.filter(function (w) { return !bulundu[w[0]]; });
        var baska = yazilan.filter(function (y) { return !y.x; }).map(function (y) { return { g: y.g, w: y.b }; });
        var kutuya = yazilan.length ? karistir(yok).slice(0, 15) : [];   // hiç yazmadan bitirdiyse bilmediği anlamına gelmez: kutuya eklenmez
        if (kutuya.length) tekrarEkle(kod, kutuya.map(function (w) { return [w[0], w[1]]; }));
        kaydet(kod, 'beyin', K.oge, 0, 0, 0, (Date.now() - bas) / 1000);
        var n = bul.length, top = liste.length;
        function satir(w) { return '<div class="bb-kelime"><button type="button" data-s="' + esc(w[0]) + '" aria-label="Dinle">🔊</button><b lang="en">' + esc(ipucusuz(w[0], w[1])) + '</b><small>' + esc(ipucusuz(w[1], w[0])) + '</small></div>'; }
        $app.querySelector('.cl-oyun').innerHTML = '<div class="cl-sonuc"><div class="yuzde">' + n + ' / ' + top + '</div><p>' +
          (!yazilan.length ? 'Hiç kelime yazmadın; o yüzden tekrar kutuna bir şey eklenmedi. Hazır olunca yeniden dene.'
            : n === 0 ? 'Bu sefer aklına gelmedi; sorun değil. Aşağıdaki kelimelere bir göz at, yarın kutundan yeniden sorulacaklar.'
            : n >= top * 0.7 ? '🎉 Harika! Bu grubun kelimelerinin çoğunu ipucusuz hatırladın.'
            : '👍 ' + n + ' kelimeyi hiçbir ipucu olmadan hatırladın. Yazmadıklarını kutuna ekledim; yarın onlarla devam.') + '</p></div>' +
          '<div class="bb-sonuc">' +
          (n ? '<h3>✅ Hatırladıkların (' + n + ')</h3>' + bul.map(satir).join('') : '') +
          (yok.length ? '<h3>🔁 Yazmadıkların (' + yok.length + ')</h3>' + (!kutuya.length ? '' : '<p class="cl-not" style="margin:0 0 6px">' +
            (kutuya.length < yok.length ? 'Bunlardan ' + kutuya.length + ' tanesi' : 'Hepsi') + ' 🧠 kelime tekrar kutuna eklendi; yarından itibaren sorulacak.</p>') + yok.map(satir).join('') : '') +
          (baska.length ? '<h3>✍️ Listede olmayanlar</h3>' + baska.map(function (b) {
            return '<div class="bb-kelime"><b lang="en">' + esc(b.g) + '</b><small>' + (b.w ? 'Temanın başka bir grubunda var 👍 (' + esc(b.w[1]) + ')' : 'Bu grupta yok; yazımına da bir bak.') + '</small></div>';
          }).join('') : '') + '</div>' +
          '<div class="cl-dugmeler" style="justify-content:center;margin-top:14px"><a class="cl-dugme petrol" href="#/t/' + kod + '/k/' + ki + '"><span class="i" aria-hidden="true">📚</span>Bu Grubu Çalış</a>' +
          '<button class="cl-dugme ikincil" id="bb-yine"><span class="i" aria-hidden="true">🔁</span>Yeniden Dene</button><a class="cl-dugme ikincil" href="#/t/' + kod + '/bb">Başka Grup</a></div>';
        $app.querySelectorAll('.bb-kelime button').forEach(function (b) { b.onclick = function () { soyle(b.dataset.s); }; });
        document.getElementById('bb-yine').onclick = function () { bbGoster(kod, ki); };
      }
    });
  }

  // ---------------- 🎲 karışık dil bilgisi (Y7, 20.12.2026) ----------------
  // Konu sayfalarındaki "Hızlı kontrol" soruları (gramer.json quick) karışık sırayla: Karışık 10 = sınıfın işlenen temalarından,
  // Zaman karıştırma = bu ve önceki sınıfların zaman konularından (geniş / şimdiki / geçmiş / gelecek, eşit dağılım).
  // Sonuç: her tema için calisma_kaydet(tema, 'karisik', 'k10' | 'zaman'); son sonuçlar bu cihazda (eh-cl-karisik, İlerlemem'de ayrı).
  // Yanlış yapılan soru 📝 dil bilgisi tekrar kutusuna girer (Y6).
  var KR_ISLENEN = { 5: 4, 6: 4, 7: 5, 8: 5 };   // 1. dönemde işlenen tema sayısı; 2. dönem başından (8 Şubat 2027) bütün temalar
  function krIslenen(s) { return gunStr(0) >= '2027-02-08' ? 99 : KR_ISLENEN[s] || 99; }
  var KR_ZAMAN = [['genis', 'Geniş zaman', /Geniş Zaman|Simple Present|Rutin|Alışkanlık/], ['simdiki', 'Şimdiki zaman', /Şimdiki Zaman|Present Continuous|Bu Aralar/],
    ['gecmis', 'Geçmiş zaman', /Geçmiş Zaman|was \/ were|Biyografi Dili|Simple Past|did/], ['gelecek', 'Gelecek (will / going to)', /going to|will/]];
  var KR_STIL = '<style id="kr-css">.kr-serit{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px;margin:14px 0 4px}' +
    '.kr-serit a{display:flex;gap:12px;align-items:center;padding:14px 16px;text-decoration:none;color:var(--eh-lacivert);border-left:5px solid var(--eh-petrol)}' +
    '.kr-serit a span.i{font-size:28px}.kr-serit b{display:block;font-size:16.5px}.kr-serit small{color:var(--eh-soluk);font-weight:600}' +
    '.kr-uyari{margin:0 0 12px;padding:10px 14px;border-radius:12px;background:#fff6e0;color:#7a5410;font-weight:600;font-size:14px}' +
    '.kr-gecmis{display:flex;flex-wrap:wrap;gap:8px}.kr-gecmis span{padding:6px 10px;border-radius:10px;background:rgba(28,53,99,.06);font-size:13px;font-weight:700}</style>';
  function krStil() { if (!document.getElementById('kr-css')) document.head.insertAdjacentHTML('beforeend', KR_STIL); }
  // 🎁 Hesaba özel ek içerik (26.12.2026; araclar/ek_icerik_sema.sql): izni olmayan hesapta ve misafirde kart da sayfa da yoktur
  var ekSozu = null, ekKim = null;
  function ekIcerik() {
    if (!oturum || oturum.tur !== 'ogrenci') return Promise.resolve([]);
    if (!ekSozu || ekKim !== oturum.token) { ekKim = oturum.token; ekSozu = rpc('ogrenci_ek_icerik', { p_token: oturum.token }).then(function (l) { return l || []; }).catch(function () { ekSozu = null; return []; }); }
    return ekSozu;
  }
  function ekKart() {   // tema listesi çizildikten sonra başlığın altına eklenir
    var hash = location.hash;
    ekIcerik().then(function (l) {
      var b = document.querySelector('.cl-baslik');
      if (l.indexOf('penalti3') < 0 || !b || location.hash !== hash || document.getElementById('ek-penalti3')) return;
      b.insertAdjacentHTML('afterend', '<a id="ek-penalti3" class="cl-kart eh-cam cl-renkli" style="' + renkStil('#2E7D32', 0.24) + ';margin:0 0 14px" href="#/penalti3"><div class="ust"><span class="ikon">⚽</span></div>' +
        '<h2>3. Sınıf Penaltı</h2><p>3. sınıf kelimeleriyle penaltı at! Tema 1, 2 ve 3</p></a>');
    });
  }
  function penalti3Goster() {
    return bekle(ekIcerik()).then(function (l) {
      if (l.indexOf('penalti3') < 0) return bulunamadi();
      ciz(yol([['Temalar', '#/'], ['3. Sınıf Penaltı']]) + '<div class="cl-oyun-sar eh-cam"><iframe class="cl-oyun-cerceve" title="3. Sınıf Penaltı" src="/calisma/oyun/oyun.html?v=9&t=3-1&g=penalty&ad=' +
        encodeURIComponent(oturum.ad || 'Forvet') + '" allow="autoplay; fullscreen" allowfullscreen></iframe></div>');
    });
  }
  function krGiris(s) {
    if (veliGor()) return '';
    krStil();
    return '<div class="kr-serit"><a class="eh-cam" href="#/karisik/' + s + '"><span class="i">🎲</span><span><b>Karışık 10 · dil bilgisi</b><small>Temalardan karışık 10 soru: önce hangi yapı gerektiğine karar ver</small></span></a>' +
      '<a class="eh-cam" href="#/karisik/' + s + '/zaman"><span class="i">⏳</span><span><b>Zaman karıştırma</b><small>Geniş, şimdiki, geçmiş, gelecek: hangi zaman gerekiyor?</small></span></a></div>';
  }
  function krSiraSorusu(q) {
    var k = q.ops.map(function (o) { return String(o).toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' '); });
    return k.every(function (x) { return x === k[0]; });
  }
  function krGecmis() { return oku('eh-cl-karisik', []); }
  function dbEkle(tema, soru) {   // 📝 dil bilgisi tekrar kutusuna (Y6; konu sayfasındaki ingilizce.js ile aynı kayıt)
    if (!oturum || veliGor()) return;
    if (oturum.tur === 'misafir') { var m = oku('eh-cl-gtekrar', {}); m[tema + '|' + soru] = { tema: tema, soru: soru, kutu: 1, sonraki: gunStr(1) }; yaz('eh-cl-gtekrar', m); return; }
    rpc('dilbilgisi_tekrar_ekle', { p_token: oturum.token, p_tema: tema, p_soru: soru }).catch(function () {});
  }
  function karisikGoster(s, mod) {
    krStil();
    var zaman = mod === 'zaman', ad = zaman ? 'Zaman karıştırma' : 'Karışık 10';
    if (!(s >= 5 && s <= 8)) {
      ciz(yol([['Sınıflar', '#/s'], [ad]]) + '<div class="cl-baslik"><h1>' + (zaman ? '⏳ ' : '🎲 ') + ad + '</h1><p>Sınıfını seç.</p></div><div class="cl-dugmeler">' +
        [5, 6, 7, 8].map(function (n) { return '<a class="cl-dugme ikincil" href="#/karisik/' + n + (zaman ? '/zaman' : '') + '">' + n + '. Sınıf</a>'; }).join('') + '</div>');
      return Promise.resolve();
    }
    var ust = yol([['Sınıflar', '#/s'], [s + '. Sınıf', '#/s/' + s], [ad]]) + '<div class="cl-baslik"><h1>' + (zaman ? '⏳ ' : '🎲 ') + ad + '</h1><p>' +
      (zaman ? 'Bu ve önceki sınıfların zaman konularından karışık 10 soru. Her soruda önce hangi zamanın gerektiğine karar ver.'
        : s + '. sınıfta şimdiye kadar işlenen temaların dil bilgisi sorularından karışık 10 soru. Hangi konudan geldiği soruda yazmaz; yapıyı sen bulursun.') + '</p></div>';
    return bekle(Promise.all([temalar(), yollar()])).then(function (R) {
      var T = R[0], Y = R[1] || {}, sinir = krIslenen(s);
      var secili = T.filter(function (t) { return zaman ? (t.sinif < s || t.sinif === s && t.no <= sinir) : t.sinif === s && t.no <= sinir; });
      return bekle(Promise.all(secili.map(function (t) { return getir(t.kod + '/gramer.json').catch(function () { return null; }); }))).then(function (G) {
        var gruplar = {};   // tema (karışık 10) ya da zaman türü → sorular
        secili.forEach(function (t, ti) {
          ((G[ti] && G[ti].topics) || []).forEach(function (tp, i) {
            var kat = null;
            if (zaman) { if (/Edilgen/.test(tp.tr)) return; KR_ZAMAN.some(function (z) { if (z[2].test(tp.tr)) { kat = z[0]; return true; } }); if (!kat) return; }
            else kat = t.kod;
            (tp.quick || []).forEach(function (q) {
              if (!q || !q.ops || q.a == null) return;
              if (zaman && krSiraSorusu(q)) return;   // "often watches / watches often": zaman değil kelime sırası
              (gruplar[kat] = gruplar[kat] || []).push({ tema: t.kod, q: q, konu: tp.tr, yol: (Y[t.kod] && Y[t.kod].g && Y[t.kod].g[i]) || '', tno: t.no, tsinif: t.sinif });
            });
          });
        });
        var anahtar = Object.keys(gruplar).filter(function (k) { return gruplar[k].length >= (zaman ? 3 : 1); });
        anahtar.forEach(function (k) { gruplar[k] = karistir(gruplar[k]); });
        var sorular = [], gor = {};
        for (var tur = 0; sorular.length < 10 && tur < 40; tur++) {   // gruplara eşit dağıt
          karistir(anahtar).forEach(function (k) { var x = gruplar[k][tur]; if (x && sorular.length < 10 && !gor[x.q.q]) { gor[x.q.q] = 1; sorular.push(x); } });
        }
        sorular = karistir(sorular);
        if (sorular.length < 4) { ciz(ust + '<div class="cl-panel eh-cam">Bu sınıf için yeterli soru bulunamadı.</div>'); return; }
        var i = 0, dogru = 0, sonuc = [], bas = Date.now();
        function soru() {
          if (i >= sorular.length) return bitir();
          var o = sorular[i], sira = karistir(o.q.ops.map(function (_, j) { return j; }));
          $app.querySelector('.cl-oyun').innerHTML = ilerlemeCubugu(i, sorular.length, dogru) +
            '<div class="cl-soru"><div class="yonerge">' + (o.q.q.indexOf('__') >= 0 ? 'Boşluğa uyan seçeneği bul' : 'Doğru seçeneği bul') + '</div>' +
            '<div class="metin" lang="en" style="font-size:22px">' + dbMd(o.q.q) + '</div></div>' +
            '<div class="cl-secenekler">' + sira.map(function (j) { return '<button class="cl-secenek" lang="en" data-j="' + j + '">' + esc(o.q.ops[j]) + '</button>'; }).join('') + '</div><div id="kr-alt"></div>';
          $app.querySelectorAll('.cl-secenek').forEach(function (bt) {
            bt.onclick = function () {
              var ok = +bt.dataset.j === o.q.a;
              $app.querySelectorAll('.cl-secenek').forEach(function (y) { y.disabled = true; if (+y.dataset.j === o.q.a) y.classList.add('dogru'); });
              if (!ok) { bt.classList.add('yanlis'); dbEkle(o.tema, o.q.q); }
              if (ok) dogru++;
              sonuc.push({ tema: o.tema, ok: ok });
              bip(ok);
              // yalnız doğrunun gerekçesi; konu adı cevaptan sonra açılır (önce yazsa yapıyı ele verirdi)
              document.getElementById('kr-alt').innerHTML = '<div class="cl-cevap ' + (ok ? 'dogru' : 'yanlis') + '" style="text-align:left">' + (ok ? '✓ Doğru! ' : '✗ Doğrusu yeşil olan. ') +
                (o.q.why ? '<span style="font-weight:600">' + dbMd(o.q.why) + '</span>' : '') +
                '<br><small style="opacity:.8">Konu: ' + esc(o.konu) + ' · ' + o.tsinif + '. sınıf, Tema ' + o.tno + (ok ? '' : ' · 📝 Dil bilgisi tekrar kutuna eklendi') + '</small></div>' +
                '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme petrol" id="kr-ileri">' + (i + 1 < sorular.length ? 'Sonraki Soru →' : 'Bitir') + '</button>' +
                (!ok && o.yol ? '<a class="cl-dugme ikincil" href="' + esc(o.yol) + '" target="_blank" rel="noopener"><span class="i" aria-hidden="true">📘</span>Konuyu Yeniden Oku</a>' : '') + '</div>';
              var il = document.getElementById('kr-ileri'); il.focus(); il.onclick = function () { i++; soru(); };
            };
          });
        }
        function bitir() {
          var n = sorular.length, temaSay = {}, sure = (Date.now() - bas) / 1000;
          sonuc.forEach(function (r) { var x = temaSay[r.tema] = temaSay[r.tema] || { d: 0, n: 0 }; x.n++; if (r.ok) x.d++; });
          Object.keys(temaSay).forEach(function (k) { var x = temaSay[k]; kaydet(k, 'karisik', zaman ? 'zaman' : 'k10', x.d, x.n - x.d, x.n, sure * x.n / n); });
          var g = krGecmis(); g.push({ g: gunStr(0), m: zaman ? 'zaman' : 'k10', s: s, d: dogru, n: n }); yaz('eh-cl-karisik', g.slice(-20));
          var yanlis = n - dogru;
          $app.querySelector('.cl-oyun').innerHTML = '<div class="cl-sonuc"><div class="yuzde">' + dogru + ' / ' + n + '</div>' +
            '<p>' + (dogru >= 8 ? '👏 Harika! Yapıları karışık gelince de ayırt edebiliyorsun.' : dogru >= 5 ? '👍 İyi gidiyor. Karışık alıştırma başta zor gelir ama daha kalıcıdır.' :
              'Karışık alıştırma başta zor gelir ama daha kalıcıdır; konu konu çalışmaktan düşük çıkması normal.') + '</p>' +
            (yanlis ? '<p>📝 Yanlış yaptığın ' + yanlis + ' soru dil bilgisi tekrar kutuna eklendi; birkaç gün sonra yeniden sorulacak.</p>' : '') + '</div>' +
            '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme petrol" id="kr-yeni"><span class="i" aria-hidden="true">🔁</span>Yeni 10 Soru</button>' +
            '<a class="cl-dugme ikincil" href="#/karisik/' + s + (zaman ? '' : '/zaman') + '">' + (zaman ? '<span class="i" aria-hidden="true">🎲</span>Karışık 10' : '<span class="i" aria-hidden="true">⏳</span>Zaman Karıştırma') + '</a>' +
            '<a class="cl-dugme ikincil" href="#/s/' + s + '">Temalara Dön</a></div>';
          document.getElementById('kr-yeni').onclick = function () { karisikGoster(s, mod); };
        }
        ciz(ust + '<div class="kr-uyari">💡 Karışık alıştırmada puan, konu konu çalışmaktan biraz düşük çıkar; bu normal. Ama böyle öğrendiğin daha kalıcı olur.</div><div class="cl-oyun eh-cam"></div>');
        soru();
      });
    });
  }
  function krIlerlemeHtml() {
    var g = krGecmis().slice(-8).reverse();
    return '<section class="il-kutu eh-cam"><h2>🎲 Karışık alıştırmalar</h2><p>Konuların karışık sorulduğu alıştırmalar. Puan, konu konu çalışmaktan biraz düşük çıkar; bu gerileme değil, daha zor ve daha kalıcı bir çalışma.' +
      (oturum && oturum.tur === 'ogrenci' ? ' (Son sonuçlar bu cihazdakilerdir.)' : '') + '</p>' +
      (g.length ? '<div class="kr-gecmis">' + g.map(function (x) { return '<span>' + (x.m === 'zaman' ? '⏳' : '🎲') + ' ' + x.d + '/' + x.n + ' · ' + esc(gunYaz(x.g).split(' ').slice(0, 2).join(' ')) + '</span>'; }).join('') + '</div>' : '') +
      (veliGor() ? '' : '<div class="cl-dugmeler" style="margin-top:10px"><a class="cl-dugme ikincil" href="#/karisik/' + (benimSinif() || '') + '"><span class="i" aria-hidden="true">🎲</span>Karışık 10</a>' +
        '<a class="cl-dugme ikincil" href="#/karisik/' + (benimSinif() ? benimSinif() + '/' : '0/') + 'zaman"><span class="i" aria-hidden="true">⏳</span>Zaman Karıştırma</a></div>') + '</section>';
  }

  // ---------------- 📈 İlerlemem ----------------
  // Kaynak: ilerleme (tema|etkinlik|öğe → en iyi puan, kaç kez) + öğrencide çalıştığı günler (ogrenci_gunler; misafirde yok)
  var IL_STIL = '<style id="il-css">.il-ozet{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;margin-top:16px}' +
    '.il-ozet div{padding:14px 16px}.il-ozet b{display:block;font-size:26px;color:var(--eh-lacivert);line-height:1.15;white-space:nowrap}.il-ozet span{font-size:13px;color:var(--eh-soluk);font-weight:700}' +
    '.il-kutu{margin-top:16px;padding:16px 18px}.il-kutu h2{margin:0 0 4px;font-size:18px;color:var(--eh-lacivert)}.il-kutu>p{margin:0 0 12px;color:var(--eh-soluk);font-size:14px}' +
    '.il-takvim{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;max-width:420px}.il-takvim i{aspect-ratio:1;border-radius:7px;background:rgba(28,53,99,.07);display:grid;place-items:center;font-style:normal;font-size:11px;color:var(--eh-soluk)}' +
    '.il-takvim i.g1{background:#bfe3cf;color:#14532d}.il-takvim i.g2{background:#6cc596;color:#fff}.il-takvim i.g3{background:#2f7d57;color:#fff}.il-takvim i.bugun{box-shadow:0 0 0 2px var(--eh-lacivert)}' +
    '.il-takvim b{font-size:11px;color:var(--eh-soluk);text-align:center}' +
    '.il-tema{display:block;padding:10px 0;border-top:1px solid var(--eh-cizgi);text-decoration:none;color:inherit}.il-tema:first-of-type{border-top:0}' +
    '.il-tema .ust{display:flex;justify-content:space-between;gap:10px;font-size:15px}.il-tema small{color:var(--eh-soluk);font-size:13px}' +
    '.il-cubuk{height:8px;border-radius:99px;background:rgba(28,53,99,.08);overflow:hidden;margin-top:6px}.il-cubuk i{display:block;height:100%;border-radius:99px}' +
    '.il-tekrar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid var(--eh-cizgi)}.il-tekrar:first-of-type{border-top:0}</style>';
  function ilerlemeGoster(secSinif) {
    var ogr = oturum && oturum.tur === 'ogrenci';
    return bekle(Promise.all([temalar(), ogr ? rpc('ogrenci_gunler', { p_token: oturum.token }).catch(function () { return undefined; }) : Promise.resolve(undefined)])).then(function (r) {
      var T = r[0], G = r[1];
      if (G === null) { oturumKapat(true); location.hash = '#/'; return; }
      // hangi sınıf: seçilen > öğrencinin sınıfı > en çok çalışılan sınıf
      var calisilan = {}, toplamKez = 0;
      Object.keys(ilerleme).forEach(function (k) { var p = k.split('|'); calisilan[p[0]] = 1; toplamKez += ilerleme[k].kez || 0; });
      var sinifSay = {}; Object.keys(calisilan).forEach(function (kod) { var s = parseInt(kod, 10); sinifSay[s] = (sinifSay[s] || 0) + 1; });
      var enCok = Object.keys(sinifSay).sort(function (a, b) { return sinifSay[b] - sinifSay[a]; })[0];
      var sinif = benimSinif() || secSinif || (ogr && parseInt(oturum.sinif, 10)) || parseInt(enCok, 10) || 5;
      var L = T.filter(function (t) { return t.sinif === sinif; }).sort(function (a, b) { return a.no - b.no; });

      // özet kutuları
      var buHafta = '—', seri = '—', takvim = '';
      if (G && G.gunler) {
        var gunSay = {}; G.gunler.forEach(function (g) { gunSay[g.gun] = g.n; });
        var bugun = new Date(G.bugun + 'T12:00:00Z'), gunStr = function (d) { return d.toISOString().slice(0, 10); };
        var haftaGun = (bugun.getUTCDay() + 6) % 7, h = 0;   // pazartesi = 0
        for (var i = 0; i <= haftaGun; i++) { if (gunSay[gunStr(new Date(bugun.getTime() - i * 864e5))]) h++; }
        buHafta = h + ' gün';
        gunOnbellek = G.gunler.map(function (g) { return g.gun; });
        var s = window.EHRozet ? EHRozet.seri(gunOnbellek, G.bugun).simdi : 0;   // bugün çalışmadıysa dünden; hafta sonu boş geçerse bozulmaz
        seri = s ? '🔥 ' + s + ' gün' : '0 gün';
        // son 4 hafta + bu hafta: pazartesiden başlayan satırlar
        var ilk = new Date(bugun.getTime() - (haftaGun + 28) * 864e5);
        takvim = '<div class="il-takvim">' + ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map(function (g) { return '<b>' + g + '</b>'; }).join('');
        for (var d = 0; d < 35; d++) {
          var gun = new Date(ilk.getTime() + d * 864e5), k = gunStr(gun), n = gunSay[k] || 0, gelecek = gun > bugun;
          takvim += '<i class="' + (n >= 8 ? 'g3' : n >= 3 ? 'g2' : n ? 'g1' : '') + (k === G.bugun ? ' bugun' : '') + '" title="' + gun.getUTCDate() + '.' + (gun.getUTCMonth() + 1) + ': ' + n + ' etkinlik"' +
            (gelecek ? ' style="opacity:.25"' : '') + '>' + gun.getUTCDate() + '</i>';
        }
        takvim += '</div><p class="cl-not" style="margin-top:8px">Koyu yeşil: o gün çok ' + S('çalıştın', 'çalıştı') + '. Çerçeveli kutu bugün.</p>';
      }
      var V = ogr && veliGor(), ilgi = function (a) { return window.EHOturum ? EHOturum.ilgi(a) : a; };
      var ozet = '<div class="il-ozet">' +
        (ogr ? '<div class="eh-cam"><b>' + buHafta + '</b><span>bu hafta ' + S('çalıştın', 'çalıştı') + '</span></div><div class="eh-cam"><b>' + seri + '</b><span>üst üste çalışma</span></div>' : '') +
        '<div class="eh-cam"><b>' + toplamKez + '</b><span>toplam etkinlik</span></div><div class="eh-cam"><b>' + Object.keys(calisilan).length + '</b><span>' + S('çalıştığın', 'çalıştığı') + ' tema</span></div></div>';

      // 🏅 rozetler: bütün sınıfların çalışmalarından (öğrenci: sunucudaki günler; misafir: bu cihazdaki günler)
      var rozetHtml = '';
      if (window.EHRozet) {
        var RL = EHRozet.hesapla({ ilerleme: ilerleme, temalar: T, gunler: ogr ? (gunOnbellek || []) : oku('eh-cl-misafir-gun', []) }), rk = RL.filter(function (x) { return x.kazandi; }).length;
        if (!V) EHRozet.yeniler(rozetAnahtar(), RL);   // sayfada görüldü: ayrıca bildirim çıkmasın
        rozetHtml = '<section class="il-kutu eh-cam" id="rozetler"><h2>🏅 Rozet' + S('lerin', 'leri') + ' <span class="rz-sayi">' + rk + '/' + RL.length + '</span></h2><p>' +
          S('Düzenli çalıştıkça ve alıştırmaları bitirdikçe yeni rozetler açılır. Gri olanlar sırada; altında ne kadar kaldığı yazar.',
            'Düzenli çalıştıkça ve alıştırmaları bitirdikçe yeni rozetler açılır. Gri olanlar henüz kazanılmadı.') +
          (ogr ? '' : ' Misafir rozetleri yalnız bu cihazdaki çalışmalardan hesaplanır.') + '</p>' + EHRozet.html(RL) + '</section>';
      }
      // tema tema ilerleme + tekrar edilecekler
      var tekrar = [];
      var temaHtml = L.map(function (t) {
        var kb = 0, kg = 0;
        t.kategoriler.forEach(function (k) { var p = ogeEnIyi(t.kod, 'k' + k.i); if (p != null) { kb++; if (p < 70) tekrar.push({ p: p, ad: k.cat, alt: t.title + ' · kelime grubu', yol: '#/t/' + t.kod + '/k/' + k.i }); } });
        t.kagitlar.forEach(function (k) { var p = enIyi(t.kod, 'kagit', k.id); if (p != null) { kg++; if (p < 70) tekrar.push({ p: p, ad: k.ad || k.baslik, alt: t.title + ' · ' + (k.ad ? k.baslik : 'çalışma kâğıdı'), yol: '#/t/' + t.kod + '/ks/' + k.id }); } });
        var top = t.kategoriler.length + t.kagitlar.length, y = top ? Math.round(100 * (kb + kg) / top) : 0;
        return '<a class="il-tema" href="#/t/' + t.kod + '"><div class="ust"><span><b>' + t.no + '. ' + esc(t.title) + '</b> <small>' + esc(t.titleTr) + '</small></span><b>%' + y + '</b></div>' +
          '<small>' + kb + '/' + t.kategoriler.length + ' kelime grubu · ' + kg + '/' + t.kagitlar.length + ' çalışma kâğıdı</small>' +
          '<div class="il-cubuk"><i style="width:' + y + '%;background:' + esc(t.color) + '"></i></div></a>';
      }).join('');
      tekrar.sort(function (a, b) { return a.p - b.p; });
      var tekrarHtml = tekrar.length ? tekrar.slice(0, 12).map(function (x) {
        return '<div class="il-tekrar"><span><b>' + esc(x.ad) + '</b><br><small style="color:var(--eh-soluk)">' + esc(x.alt) + ' · en iyi %' + x.p + '</small></span>' +
          '<a class="cl-dugme kucuk" href="' + x.yol + '">Tekrar Et</a></div>';
      }).join('') : '<p style="margin:0">' + (toplamKez ? 'Harika! Bu sınıfta %70\'in altında kalan bir ' + S('çalışman', 'çalışması') + ' yok.' : 'Henüz bu sınıfta çalışma yok.' + S(' Bir tema seçip başlayabilirsin.', '')) + '</p>';

      ciz(IL_STIL + yol([['Sınıflar', '#/s'], [S('İlerlemem', 'Çalışma takibi')]]) +
        '<div class="cl-baslik"><h1>📈 ' + (V ? esc(ilgi(oturum.ad || 'Öğrenci')) + ' çalışmaları' : 'İlerlemem') + '</h1><p>' +
        (V ? 'Çalışmalar bölümünde yaptığı alıştırmalar, çalıştığı günler ve temalardaki ilerlemesi. Her çalışmadan sonra hemen güncellenir.'
          : ogr ? esc(oturum.ad) + ', çalışmaların burada.' : (misafirAdi() ? esc(misafirAdi()) + ', bu cihazda' : 'Bu cihazda') + ' misafir olarak yaptığın çalışmalar.') + '</p></div>' +
        ozet + rozetHtml +
        (ogr ? '<section class="il-kutu eh-cam"><h2>🗓️ Son 5 hafta</h2><p>Her gün biraz çalışmak, bir günde çok çalışmaktan daha etkilidir.</p>' + (takvim || '<p>' + S('Çalıştığın', 'Çalıştığı') + ' günler yüklenemedi.</p>') + '</section>' : '') +
        (krStil(), krIlerlemeHtml()) +
        '<section class="il-kutu eh-cam" id="tk-bolum"><h2>🧠 Kelime tekrar ' + S('kutun', 'kutusu') + '</h2><p>' + S('Yanlış yaptığın', 'Yanlış yaptığı') + ' kelimeler burada; bildikçe bir sonraki kutuya geçer ve daha seyrek sorulur.</p><p class="cl-not" style="margin:0">Yükleniyor…</p></section>' +
        '<section class="il-kutu eh-cam"><h2>🔁 Tekrar ' + S('etmen', 'etmesi') + ' gerekenler</h2><p>En iyi sonucu %70\'in altında kalan kelime grupları ve çalışma kâğıtları.</p>' + tekrarHtml + '</section>' +
        '<section class="il-kutu eh-cam"><h2>🗂️ Temalarda ilerleme</h2><p>' + S('Bir temaya dokun, kaldığın yerden devam et.', 'Her temada en az bir kez çalışılan kelime grubu ve çalışma kâğıdı oranı.') + '</p>' +
        (benimSinif() ? '' : '<div class="cl-sekme" style="margin:0 0 8px">' + [5, 6, 7, 8].map(function (s) { return '<a href="#/ilerleme/' + s + '" class="' + (s === sinif ? 'on' : '') + '">' + s + '. Sınıf</a>'; }).join('') + '</div>') +
        temaHtml + '</section>' +
        (V ? '<section class="il-kutu eh-cam"><h2>🔗 Diğer sonuçları</h2><p>Sınav sonuçları ve dönem raporu Veli Portalı\'nda.</p><div class="cl-dugmeler">' +
          '<a class="cl-dugme ikincil" href="/veli/"><span class="i" aria-hidden="true">📊</span>Sınav Sonuçları (Veli Portalı)</a></div></section>'
          : ogr ? '<section class="il-kutu eh-cam"><h2>🔗 Diğer sonuçların</h2><p>Sınav sonuçların ve ödevlerin başka bölümlerde.</p><div class="cl-dugmeler">' +
          '<a class="cl-dugme ikincil" href="/veli/"><span class="i" aria-hidden="true">📊</span>Sınav Sonuçlarım (Veli Portalı)</a><a class="cl-dugme ikincil" href="/sinav/odev/"><span class="i" aria-hidden="true">📸</span>Ödevlerim</a></div></section>' : ''));
      tkStil();
      tekrarSeridi();
      tekrarListesi().then(function (t) {
        var b = document.getElementById('tk-bolum'); if (!b) return;
        var p = b.querySelector('.cl-not'); if (p) p.outerHTML = t ? tekrarKutusuHtml(t) : '<p class="cl-not" style="margin:0">Yüklenemedi.</p>';
      });
    });
  }

  // ---------------- 🎧 Dinleme ve 🗣️ Konuşma (13.12.2026; araclar/dinleme/dinleme_uret.py üretir) ----------------
  // Metinler kitap kuralıyla yazıldı, sesler öğretmenin (ElevenLabs) ve kadın/kız sesleriyle; kitap kaydı ve kitap resmi YOK (telif).
  // Konuşmada konuşma tanıma YOK (kullanıcı kararı): öğrenci yüksek sesle söyler, örneği dinler, kendini değerlendirir.
  // İsteğe bağlı "🎙 Kendini kaydet" yalnız tarayıcıda çalışır; kayıt hiçbir yere gönderilmez.
  var DK = null;
  function dkTemalar() { return DK ? Promise.resolve(DK) : getir('dinleme_temalar.json').then(function (l) { DK = l || []; return DK; }).catch(function () { return []; }); }
  function sesYolu(kod, ad) { return VERI + kod + '/ses/' + ad + '?v=' + VERI_SURUM; }
  var dkSes = null, dkYavas = oku('eh-dk-yavas', false);
  function dkCal(kod, ad, bitince) {   // kısa sesler (soru, örnek cevap): tek ortak oynatıcı
    if (!dkSes) dkSes = new Audio();
    try { dkSes.pause(); } catch (e) {}
    dkSes.src = sesYolu(kod, ad); dkSes.playbackRate = dkYavas ? 0.75 : 1; dkSes.onended = bitince || null;
    var p = dkSes.play(); if (p && p.catch) p.catch(function () {});
  }
  function dkDur() { if (dkSes) try { dkSes.onplay = dkSes.onpause = null; dkSes.pause(); dkSes.onended = null; } catch (e) {} }   // onplay/onpause: çizgi roman bağlar
  var DK_ETK = { d1: 'Dinle, kutudan seç', d2: 'Dinle, eksik kelimeyi yaz', d3: 'Dinle, doğru cevabı seç' };
  var DK_SIMGE = { kutu: 'dinle-kutu', yaz: 'dinle-yaz', secim: 'dinle-sec' };
  var KN_BOL = [['a', simge('kendini-anlat'), 'Kendini anlat', 'Soruyu dinle, kendi cevabını söyle'], ['b', simge('resme-bak'), 'Resme bak, söyle', 'Resimle ilgili soruları cevapla'],
    ['c', simge('sec-soyle'), 'Seç ve söyle', 'Doğru kelimeyi seç, cümleyi söyle'], ['d', simge('konusma-tamamla'), 'Konuşmayı tamamla', 'Sırası gelince sen konuş']];
  function dkVeri(kod, ad) { return Promise.all([tema(kod), getir(kod + '/' + ad + '.json')]); }

  function dinlemeListesi(kod, ust) {
    return bekle(Promise.all([getir(kod + '/dinleme.json'), getir('cizgi_temalar.json').catch(function () { return []; })])).then(function (r) {
      var D = r[0], cz = (r[1] || []).indexOf(kod) >= 0;
      ciz(ust + '<p class="cl-not" style="margin:14px 4px 0">Kaydı istediğin kadar dinleyebilirsin; 🐢 düğmesiyle yavaşlatabilirsin. Cevaplarını kontrol edince konuşmanın metni Türkçesiyle açılır.</p>' +
        '<div class="cl-izgara">' + D.map(function (d, i) {
          return '<a class="cl-kart eh-cam" style="--renk:var(--eh-petrol)" href="#/t/' + kod + '/dinleme/' + d.id + '"><div class="ust"><span class="ikon">' + simge(DK_SIMGE[d.tur] || 'dinle') + '</span>' + rozet(enIyi(kod, 'dinleme', d.id)) + '</div>' +
            '<h2>' + (i + 1) + '. ' + esc(d.ad) + '</h2><p>' + esc(DK_ETK[d.id] || '') + '</p></a>';
        }).join('') +
        (cz ? '<a class="cl-kart eh-cam" style="--renk:var(--eh-bronz)" href="#/t/' + kod + '/dinleme/cizgi"><div class="ust"><span class="ikon">' + simge('cizgi-roman') + '</span></div>' +
          '<h2>Çizgi roman: ' + esc(D[0].ad) + '</h2><p>1. dinlemenin konuşmasını resimli oku, balonları dinle</p></a>' : '') + '</div>');
    });
  }

  // ---------------- 📖 Çizgi roman (20.12.2026 pilot; resimler Gemini Notebook, metin ve ses dinleme d1'in kendisi) ----------------
  // araclar/cizgi/cizgi_aktar.py üretir: calisma/veri/<kod>/cizgi.json + cizgi/<n>.webp, liste cizgi_temalar.json.
  // Her sayfanın altında o sayfadaki replikler: dokununca yalnız o replik çalar; "Hepsini dinle" baştan sona okur, sırası gelen sayfaya kaydırır.
  function cizgiGoster(kod) {
    return bekle(Promise.all([tema(kod), getir(kod + '/cizgi.json'), getir(kod + '/dinleme.json')])).then(function (r) {
      var t = r[0], C = r[1], d = (r[2] || []).filter(function (x) { return x.id === C.kaynak; })[0];
      if (!t || !C || !d) return bulunamadi();
      var L = d.metin, Z = L.map(function (s) { return s.z || 0; }), tr = oku('eh-cz-tr', false), N = C.sayfalar.length;
      ciz(yol([['Tema ' + t.no, '#/t/' + kod], ['Dinleme', '#/t/' + kod + '/dinleme'], ['Çizgi roman']]) +
        '<div class="cl-oyun dk cz eh-cam' + (tr ? ' tr' : '') + '"><h1 class="dk-baslik">📖 ' + esc(d.ad) + '</h1>' +
        '<p class="dk-yon">Read and listen.<br><span>Resimlere bak, konuşmayı dinle. Bir cümleye dokunursan yalnız o cümle okunur. Önce 1. dinlemeyi çözersen daha iyi olur, çünkü cevaplar burada yazıyor.</span></p>' +
        '<div class="dk-oynat cz-dugmeler"><button class="cl-dugme" id="cz-hep"><span class="i" aria-hidden="true">▶</span>Hepsini Dinle</button>' +
        '<button class="cl-dugme ikincil kucuk" id="dk-y" aria-pressed="' + dkYavas + '"><span class="i" aria-hidden="true">🐢</span>Yavaş: ' + (dkYavas ? 'Açık' : 'Kapalı') + '</button>' +
        '<button class="cl-dugme ikincil kucuk" id="cz-tr" aria-pressed="' + tr + '">Türkçesi: ' + (tr ? 'Açık' : 'Kapalı') + '</button></div>' +
        C.sayfalar.map(function (p, n) {
          return '<section class="cz-sayfa" data-n="' + n + '"><img src="' + VERI + kod + '/cizgi/' + p.r + '?v=' + VERI_SURUM + '" width="' + p.w + '" height="' + p.h + '"' +
            (n ? ' loading="lazy"' : '') + ' alt="Çizgi roman, sayfa ' + (n + 1) + ' / ' + N + '">' +
            '<div class="dk-metin">' + p.s.map(function (i) {
              var s = L[i]; return s ? '<button type="button" class="dk-satir" data-i="' + i + '"><b>' + esc(s.k) + ':</b> ' + esc(s.t) + '<span>' + esc(s.tr) + '</span></button>' : '';
            }).join('') + '</div></section>';
        }).join('') +
        '<p class="cz-not">Resimler yapay zekâ ile (Gemini Notebook) çizildi; konuşma ve ses bu temanın 1. dinlemesiyle aynıdır.</p>' +
        '<div class="cl-dugmeler" style="justify-content:center"><a class="cl-dugme" href="#/t/' + kod + '/dinleme/' + d.id + '"><span class="i" aria-hidden="true">🧩</span>1. Dinlemeyi Çöz</a><a class="cl-dugme ikincil" href="#/t/' + kod + '/dinleme">Dinlemeye Dön</a></div></div>');
      dkDur();
      if (!dkSes) dkSes = new Audio();
      var A = dkSes, bitis = Infinity, hep = false, simdi = -1, sonSayfa = -1, dongu = 0, H = document.getElementById('cz-hep');
      A.src = sesYolu(kod, d.ses); A.onended = function () { durdu(); isaretle(-1); };
      function sayfaNo(i) { var e = $app.querySelector('.dk-satir[data-i="' + i + '"]'); return e ? +e.closest('.cz-sayfa').dataset.n : -1; }
      function isaretle(i) {
        if (i === simdi) return; simdi = i;
        $app.querySelectorAll('.dk-satir.calan').forEach(function (e) { e.classList.remove('calan'); });
        var e = i >= 0 && $app.querySelector('.dk-satir[data-i="' + i + '"]'); if (e) e.classList.add('calan');
        var n = i >= 0 ? sayfaNo(i) : -1;
        if (hep && n >= 0 && n !== sonSayfa) { sonSayfa = n; var s = $app.querySelector('.cz-sayfa[data-n="' + n + '"]'); if (s && s.scrollIntoView) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      }
      function izle() {   // timeupdate 250 ms'de bir gelir; tek cümlede sonraki cümlenin başı duyulmasın diye kare kare izlenir
        cancelAnimationFrame(dongu);
        (function adim() {
          if (!$app.contains(H) || A.paused) return;
          var tt = A.currentTime, i = 0; while (i + 1 < Z.length && Z[i + 1] <= tt + 0.05) i++;
          if (tt >= bitis) { A.pause(); return; }
          isaretle(i); dongu = requestAnimationFrame(adim);
        })();
      }
      function durdu() { cancelAnimationFrame(dongu); H.innerHTML = '<span class="i" aria-hidden="true">▶</span>Hepsini Dinle'; if (!hep) isaretle(-1); }
      function cal(i, hepsi) {
        hep = hepsi; sonSayfa = hepsi ? sayfaNo(i) : -1; bitis = hepsi || i + 1 >= Z.length ? Infinity : Z[i + 1] - 0.08;
        try { A.currentTime = Math.max(0, Z[i] - 0.1); } catch (e) {}
        A.playbackRate = dkYavas ? 0.75 : 1; var p = A.play(); if (p && p.catch) p.catch(function () {});
      }
      A.onplay = function () { A.playbackRate = dkYavas ? 0.75 : 1; if (hep) H.innerHTML = '<span class="i" aria-hidden="true">⏸</span>Durdur'; izle(); };
      A.onpause = durdu;
      H.onclick = function () { if (!A.paused && hep) { A.pause(); return; } cal(hep && simdi > 0 && simdi < Z.length - 1 ? simdi : 0, true); };
      $app.querySelectorAll('.cz .dk-satir').forEach(function (b) { b.onclick = function () { cal(+b.dataset.i, false); }; });
      document.getElementById('dk-y').onclick = function () {
        dkYavas = !dkYavas; yaz('eh-dk-yavas', dkYavas); A.playbackRate = dkYavas ? 0.75 : 1;
        this.innerHTML = '<span class="i" aria-hidden="true">🐢</span>Yavaş: ' + (dkYavas ? 'Açık' : 'Kapalı'); this.setAttribute('aria-pressed', dkYavas);
      };
      document.getElementById('cz-tr').onclick = function () {
        tr = !tr; yaz('eh-cz-tr', tr); $app.querySelector('.cz').classList.toggle('tr', tr);
        this.textContent = 'Türkçesi: ' + (tr ? 'Açık' : 'Kapalı'); this.setAttribute('aria-pressed', tr);
      };
    });
  }

  function dinlemeGoster(kod, id) {
    return bekle(dkVeri(kod, 'dinleme')).then(function (r) {
      var t = r[0], d = (r[1] || []).filter(function (x) { return x.id === id; })[0];
      if (!t || !d) return bulunamadi();
      var bas = Date.now(), M = d.tur === 'secim' ? d.sorular : d.maddeler, kontrol = false;
      function bosluk(m, i) {
        if (d.tur === 'kutu') return '<select class="dk-sec" data-i="' + i + '" aria-label="' + (i + 1) + '. boşluk"><option value="">……</option>' +
          d.kutu.map(function (w) { return '<option>' + esc(w) + '</option>'; }).join('') + '</select>';
        return '<input class="dk-gir" data-i="' + i + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="' + (i + 1) + '. boşluk">';
      }
      function madde(m, i) {
        if (d.tur === 'secim') return '<div class="dk-madde dk-soru" data-i="' + i + '"><div class="dk-s"><b>' + (i + 1) + '.</b> ' + esc(m.s) + '</div><div class="dk-tr">' + esc(m.tr) + '</div>' +
          '<div class="dk-secenekler">' + m.secenek.map(function (o, j) { return '<button type="button" class="dk-secenek" data-j="' + j + '"><b>' + 'abc'[j] + ')</b> ' + esc(o) + '</button>'; }).join('') + '</div><div class="dk-cvp"></div></div>';
        var p = m[0].split('___');
        return '<div class="dk-madde" data-i="' + i + '"><b>' + (i + 1) + '.</b> ' + esc(p[0]) + bosluk(m, i) + esc(p[1] || '') + '<div class="dk-cvp"></div></div>';
      }
      ciz(yol([['Tema ' + t.no, '#/t/' + kod], ['Dinleme', '#/t/' + kod + '/dinleme'], [d.ad]]) +
        '<div class="cl-oyun dk eh-cam"><h1 class="dk-baslik">🎧 ' + esc(d.ad) + '</h1>' +
        '<p class="dk-yon">' + esc(d.yonerge) + '<br><span>' + esc(d.yonergeTr) + '</span></p>' +
        '<div class="dk-oynat"><audio id="dk-a" controls preload="metadata" src="' + sesYolu(kod, d.ses) + '"></audio>' +
        '<button class="cl-dugme ikincil kucuk" id="dk-y" aria-pressed="' + dkYavas + '"><span class="i" aria-hidden="true">🐢</span>Yavaş: ' + (dkYavas ? 'Açık' : 'Kapalı') + '</button></div>' +
        (d.tur === 'kutu' ? '<div class="dk-kutu">' + d.kutu.map(function (w) { return '<span>' + esc(w) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="dk-maddeler">' + M.map(madde).join('') + '</div>' +
        '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme" id="dk-k" disabled>Kontrol Et</button></div>' +
        '<div id="dk-sonuc"></div></div>');
      var A = document.getElementById('dk-a'), K = document.getElementById('dk-k');
      A.playbackRate = dkYavas ? 0.75 : 1;
      A.addEventListener('play', function () { A.playbackRate = dkYavas ? 0.75 : 1; dkDur(); });
      document.getElementById('dk-y').onclick = function () {
        dkYavas = !dkYavas; yaz('eh-dk-yavas', dkYavas); A.playbackRate = dkYavas ? 0.75 : 1;
        this.innerHTML = '<span class="i" aria-hidden="true">🐢</span>Yavaş: ' + (dkYavas ? 'Açık' : 'Kapalı'); this.setAttribute('aria-pressed', dkYavas);
      };
      var secim = {};
      function cevaplar() {
        return M.map(function (m, i) {
          if (d.tur === 'secim') return secim[i];
          var e = $app.querySelector('[data-i="' + i + '"].dk-sec, [data-i="' + i + '"].dk-gir'); return e ? e.value.trim() : '';
        });
      }
      function hazirMi() { K.disabled = kontrol || cevaplar().some(function (c) { return c === '' || c == null; }); }
      $app.querySelectorAll('.dk-sec, .dk-gir').forEach(function (e) { e.addEventListener('input', hazirMi); e.addEventListener('change', hazirMi); });
      $app.querySelectorAll('.dk-soru').forEach(function (q) {
        q.querySelectorAll('.dk-secenek').forEach(function (b) {
          b.onclick = function () {
            if (kontrol) return;
            q.querySelectorAll('.dk-secenek').forEach(function (x) { x.classList.remove('secili'); });
            b.classList.add('secili'); secim[+q.dataset.i] = +b.dataset.j; hazirMi();
          };
        });
      });
      function dogruMu(m, c) {
        if (d.tur === 'secim') return c === m.d;
        var n = function (s) { return gHarf(s).replace(/[’`]/g, "'").replace(/[.!?,]+/g, '').replace(/\s+/g, ' ').trim(); };
        return [m[1]].concat(m[2] || []).some(function (x) { return n(x) === n(c); });
      }
      K.onclick = function () {
        if (K.disabled) return;
        kontrol = true; K.disabled = true;
        var C = cevaplar(), dogru = 0, hatalar = [];
        M.forEach(function (m, i) {
          var ok = dogruMu(m, C[i]), kutu = $app.querySelector('.dk-madde[data-i="' + i + '"]'), cv = kutu.querySelector('.dk-cvp');
          if (ok) dogru++; else hatalar.push([i + 1, d.tur === 'secim' ? m.secenek[C[i]] : C[i], d.tur === 'secim' ? m.secenek[m.d] : m[1]]);
          kutu.classList.add(ok ? 'dogru' : 'yanlis');
          if (d.tur === 'secim') kutu.querySelectorAll('.dk-secenek').forEach(function (b) { b.disabled = true; if (+b.dataset.j === m.d) b.classList.add('dogru'); else if (+b.dataset.j === C[i]) b.classList.add('yanlis'); });
          else { kutu.querySelectorAll('select, input').forEach(function (e) { e.disabled = true; }); if (!ok) cv.textContent = 'Doğrusu: ' + m[1]; }
          cv.insertAdjacentText('afterbegin', ok ? '✓ ' : '✗ ');
        });
        var p = yuzde(dogru, M.length);
        var durum = oturum && oturum.tur === 'ogrenci' ? 'Kaydediliyor…' : (oturum && oturum.ogretmen ? '' : 'Bu cihaza kaydedildi.');
        document.getElementById('dk-sonuc').innerHTML = '<div class="cl-sonuc"><div class="yuzde">%' + p + '</div><div class="yildiz">' + (p >= 90 ? '⭐⭐⭐' : p >= 70 ? '⭐⭐' : p >= 40 ? '⭐' : '') + '</div>' +
          '<p>' + M.length + ' sorudan ' + dogru + ' doğru.</p><p id="dk-kd">' + durum + '</p></div>' +
          '<h2 class="dk-alt">📜 Konuşmanın metni</h2><p class="cl-not">Bir satıra dokunursan kayıt o satırdan çalar.</p>' +
          '<div class="dk-metin">' + d.metin.map(function (s, i) {
            return '<button type="button" class="dk-satir" data-z="' + (s.z == null ? '' : s.z) + '"><b>' + esc(s.k) + ':</b> ' + esc(s.t) + '<span>' + esc(s.tr) + '</span></button>';
          }).join('') + '</div>' +
          '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme" id="dk-t">Yeniden Dene</button><a class="cl-dugme ikincil" href="#/t/' + kod + '/dinleme">Dinlemeye Dön</a></div>';
        $app.querySelectorAll('.dk-satir').forEach(function (b) {
          b.onclick = function () { if (b.dataset.z === '') return; A.currentTime = Math.max(0, +b.dataset.z - 0.1); A.play(); };
        });
        document.getElementById('dk-t').onclick = function () { dinlemeGoster(kod, id); };
        bip(p >= 70);
        kaydet(kod, 'dinleme', d.id, dogru, M.length - dogru, M.length, (Date.now() - bas) / 1000, hatalar.length ? { yanlis: hatalar.map(function (h) { return h[0] + '. ' + (h[1] || '—') + ' → ' + h[2]; }) } : null).then(function (ok) {
          var e = document.getElementById('dk-kd'); if (e && oturum && oturum.tur === 'ogrenci') e.textContent = ok ? 'Çalışman kaydedildi ✓' : 'Kaydedilemedi (bağlantı); sonuç yalnız ekranda.';
        });
      };
    });
  }

  function konusmaListesi(kod, ust) {
    return bekle(getir(kod + '/konusma.json')).then(function () {
      ciz(ust + '<p class="cl-not" style="margin:14px 4px 0">Her soruda yüksek sesle konuş, sonra örneği dinleyip kendini değerlendir. Konuşman hiçbir yere gönderilmez; ' +
        'istersen telefonunda ya da bilgisayarında 🎙 ile kendini kaydedip dinleyebilirsin.</p>' +
        '<div class="cl-izgara">' + KN_BOL.map(function (b) {
          return '<a class="cl-kart eh-cam" style="--renk:var(--eh-bronz)" href="#/t/' + kod + '/konusma/' + b[0] + '"><div class="ust"><span class="ikon">' + b[1] + '</span>' + rozet(enIyi(kod, 'konusma', b[0])) + '</div>' +
            '<h2>' + b[2] + '</h2><p>' + b[3] + '</p></a>';
        }).join('') + '</div>');
    });
  }

  // 🎙 isteğe bağlı kayıt: yalnız bu sayfada, bellekte; sunucuya gitmez
  var dkKayit = null;
  function kayitDugmesi() {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) return '';
    return '<span class="kn-kayit"><button type="button" class="cl-dugme ikincil kucuk kn-kay"><span class="i" aria-hidden="true">🎙</span>Kendini Kaydet</button><button type="button" class="cl-dugme ikincil kucuk kn-dinle" hidden><span class="i" aria-hidden="true">▶</span>Kendini Dinle</button></span>';
  }
  function kayitBagla(kok) {
    var b = kok.querySelector('.kn-kay'), dl = kok.querySelector('.kn-dinle'); if (!b) return;
    var url = null;
    b.onclick = function () {
      if (dkKayit && dkKayit.state === 'recording') { dkKayit.stop(); return; }
      dkDur();
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (akis) {
        var parcalar = []; dkKayit = new MediaRecorder(akis);
        dkKayit.ondataavailable = function (e) { if (e.data.size) parcalar.push(e.data); };
        dkKayit.onstop = function () {
          akis.getTracks().forEach(function (x) { x.stop(); });
          if (url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(new Blob(parcalar, { type: dkKayit.mimeType || 'audio/webm' }));
          b.innerHTML = '<span class="i" aria-hidden="true">🎙</span>Yeniden Kaydet'; b.classList.remove('kayitta'); dl.hidden = false;
        };
        dkKayit.start(); b.textContent = '⏹ Kaydı bitir'; b.classList.add('kayitta');
      }).catch(function () { b.textContent = '🎙 Mikrofon açılamadı'; b.disabled = true; });
    };
    dl.onclick = function () { if (url) { dkDur(); new Audio(url).play(); } };
  }
  function kayitBirak() { if (dkKayit && dkKayit.state === 'recording') try { dkKayit.stop(); } catch (e) {} }

  function konusmaGoster(kod, b) {
    return bekle(dkVeri(kod, 'konusma')).then(function (r) {
      var t = r[0], K = r[1], bol = KN_BOL.filter(function (x) { return x[0] === b; })[0];
      if (!t || !K || !bol) return bulunamadi();
      var bas = Date.now(), adimlar = [], i = 0, basardi = 0, sayilan = 0;
      // her adım: {tur, ...}; "say" (okunuş) varsayılan kapalı
      if (b === 'a') K.A.forEach(function (x, j) { adimlar.push({ tur: 'soru', q: x.q, qtr: x.qtr, frame: x.frame, ex: x.ex, extr: x.extr, say: x.say, sq: 'a' + (j + 1) + 'q.mp3', sx: 'a' + (j + 1) + 'x.mp3' }); });
      if (b === 'b') K.B.forEach(function (p) {
        [p.model].concat(p.items).forEach(function (x, j) {
          adimlar.push({ tur: 'soru', resim: p.resim, kart: p.kart, ornek: j === 0, q: x.q, qtr: x.qtr, ex: x.a, extr: x.atr, say: x.say, sq: p.resim + '-' + j + 'q.mp3', sx: p.resim + '-' + j + 'a.mp3' });
        });
      });
      if (b === 'c') K.C.forEach(function (x, j) { adimlar.push({ tur: 'sec', s: x.s, secenek: x.secenek, d: x.d, cumle: x.cumle, tr: x.tr, say: x.say, sx: 'c' + (j + 1) + '.mp3' }); });
      if (b === 'd') adimlar.push({ tur: 'rol' });
      function ust() {
        return yol([['Tema ' + t.no, '#/t/' + kod], ['Konuşma', '#/t/' + kod + '/konusma'], [bol[2]]]) +
          '<div class="cl-oyun kn eh-cam"><h1 class="dk-baslik">' + bol[1] + ' ' + bol[2] + '</h1><div id="kn-i"></div></div>';
      }
      ciz(ust());
      var $i = document.getElementById('kn-i');
      function okunus(say) { return say ? '<button type="button" class="kn-oku-d">Okunuşu göster</button><span class="kn-oku" hidden>' + esc(say) + '</span>' : ''; }
      function okunusBagla() { var o = $i.querySelector('.kn-oku-d'); if (o) o.onclick = function () { o.hidden = true; $i.querySelector('.kn-oku').hidden = false; }; }
      function degerlendir(sonra) {   // ✅ söyleyebildim / 🔁 bir daha
        var y = document.createElement('div'); y.className = 'kn-deg';
        y.innerHTML = '<p>Sen de söyleyebildin mi?</p><div class="cl-dugmeler" style="justify-content:center;margin-top:6px">' +
          '<button class="cl-dugme" data-v="1"><span class="i" aria-hidden="true">✅</span>Söyleyebildim</button><button class="cl-dugme ikincil" data-v="0"><span class="i" aria-hidden="true">🔁</span>Bir Daha Deneyeceğim</button></div>';
        y.querySelectorAll('button').forEach(function (x) { x.onclick = function () { sayilan++; if (x.dataset.v === '1') basardi++; sonra(); }; });
        return y;
      }
      function adim() {
        kayitBirak(); dkDur();
        if (i >= adimlar.length) return bitir();
        var a = adimlar[i];
        var sayac = b === 'd' ? '' : ilerlemeCubugu(i, adimlar.length, basardi).replace('Soru ', '');
        if (a.tur === 'rol') return rol();
        if (a.tur === 'sec') {
          $i.innerHTML = sayac + '<p class="dk-yon">Doğru kelimeyi seç, sonra cümleyi yüksek sesle söyle.</p><div class="kn-kart"><div class="kn-cumle">' + esc(a.s) + '</div>' +
            '<div class="dk-secenekler iki">' + a.secenek.map(function (o, j) { return '<button type="button" class="dk-secenek" data-j="' + j + '">' + esc(o) + '</button>'; }).join('') + '</div><div id="kn-c"></div></div>';
          $i.querySelectorAll('.dk-secenek').forEach(function (x) {
            x.onclick = function () {
              var ok = +x.dataset.j === a.d; sayilan++; if (ok) basardi++;
              $i.querySelectorAll('.dk-secenek').forEach(function (y) { y.disabled = true; if (+y.dataset.j === a.d) y.classList.add('dogru'); else if (y === x) y.classList.add('yanlis'); });
              bip(ok); dkCal(kod, a.sx);
              document.getElementById('kn-c').innerHTML = '<div class="kn-ornek"><div class="en">🔊 ' + esc(a.cumle) + '</div><div class="tr">' + esc(a.tr) + '</div>' + okunus(a.say) + '</div>' +
                '<p class="dk-yon">Şimdi cümleyi yüksek sesle söyle.</p><div class="cl-dugmeler" style="justify-content:center">' +
                '<button class="cl-dugme ikincil kucuk" id="kn-tk"><span class="i" aria-hidden="true">🔊</span>Yeniden Dinle</button>' + kayitDugmesi() + '<button class="cl-dugme" id="kn-s">Sonraki →</button></div>';
              okunusBagla(); kayitBagla($i);
              document.getElementById('kn-tk').onclick = function () { dkCal(kod, a.sx); };
              document.getElementById('kn-s').onclick = function () { i++; adim(); };
            };
          });
          return;
        }
        var resim = a.resim ? '<div class="kn-resim"><img src="' + VERI + kod + '/konusma/' + a.resim + '.webp?v=' + VERI_SURUM + '" alt="" width="768" height="576">' +
          (a.kart ? '<table class="kn-bilgi">' + a.kart.map(function (s) { return '<tr><th>' + esc(s[0]) + '</th><td>' + esc(s[1]) + '</td></tr>'; }).join('') + '</table>' : '') + '</div>' : '';
        $i.innerHTML = sayac + resim + '<div class="kn-kart">' + (a.ornek ? '<div class="kn-etiket">Örnek</div>' : '') +
          '<button type="button" class="kn-soru" id="kn-q">🔊 ' + esc(a.q) + '</button><div class="dk-tr">' + esc(a.qtr) + '</div>' +
          (a.frame ? '<div class="kn-kalip">' + esc(a.frame).replace('___', '<i>……</i>') + '</div>' : '') +
          '<p class="dk-yon">' + (a.ornek ? 'Soruyu dinle, cevabı gör ve sen de söyle.' : 'Soruyu dinle ve yüksek sesle cevap ver.') + '</p>' +
          '<div class="cl-dugmeler" style="justify-content:center">' + kayitDugmesi() + '<button class="cl-dugme petrol" id="kn-x"><span class="i" aria-hidden="true">💬</span>Örnek Cevabı Dinle</button></div><div id="kn-c"></div></div>';
        document.getElementById('kn-q').onclick = function () { dkCal(kod, a.sq); };
        kayitBagla($i); dkCal(kod, a.sq);
        function goster() {
          var x = document.getElementById('kn-x'); if (x) x.remove();
          dkCal(kod, a.sx);
          var c = document.getElementById('kn-c');
          c.innerHTML = '<div class="kn-ornek"><button type="button" class="en" id="kn-ex">🔊 ' + esc(a.ex) + '</button><div class="tr">' + esc(a.extr) + '</div>' + okunus(a.say) + '</div>';
          document.getElementById('kn-ex').onclick = function () { dkCal(kod, a.sx); };
          okunusBagla();
          c.appendChild(degerlendir(function () { i++; adim(); }));
        }
        document.getElementById('kn-x').onclick = goster;
      }
      function rol() {
        var D = K.D, S = D.satirlar, j = 0;
        $i.innerHTML = '<p class="dk-yon">' + esc(D.durum) + '</p><div class="kn-rol" id="kn-r"></div><div id="kn-c"></div>';
        var $r = document.getElementById('kn-r'), $c = document.getElementById('kn-c');
        function satir() {
          kayitBirak();
          if (j >= S.length) {
            $c.innerHTML = '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme petrol" id="kn-hep"><span class="i" aria-hidden="true">🔊</span>Bütün Konuşmayı Dinle</button><button class="cl-dugme" id="kn-bit">Bitir</button></div>';
            document.getElementById('kn-hep').onclick = function () {
              var n = 0; (function sira() { if (n >= S.length) return; var s = S[n]; n++; dkCal(kod, 'r' + n + (s.k === 'Sen' ? 'x' : '') + '.mp3', function () { setTimeout(sira, 350); }); })();
            };
            document.getElementById('kn-bit').onclick = function () { i++; adim(); };
            return;
          }
          var s = S[j], no = j + 1;
          if (s.k !== 'Sen') {
            $r.insertAdjacentHTML('beforeend', '<button type="button" class="kn-balon o" data-s="r' + no + '.mp3"><b>' + esc(s.k) + '</b>' + esc(s.t) + '<span>' + esc(s.tr) + '</span></button>');
            $r.lastChild.onclick = function () { dkCal(kod, this.dataset.s); };
            $c.innerHTML = '';
            dkCal(kod, 'r' + no + '.mp3', function () { j++; setTimeout(satir, 400); });
            $c.innerHTML = '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme ikincil kucuk" id="kn-ge">Devam →</button></div>';
            document.getElementById('kn-ge').onclick = function () { dkDur(); j++; satir(); };
            return;
          }
          $c.innerHTML = '<div class="kn-kart sen"><div class="kn-etiket">Sıra sende</div><div class="kn-ipucu">' + esc(s.ipucu) + '</div>' +
            '<p class="dk-yon">Yüksek sesle söyle, sonra örneği dinle.</p><div class="cl-dugmeler" style="justify-content:center">' + kayitDugmesi() +
            '<button class="cl-dugme petrol" id="kn-x"><span class="i" aria-hidden="true">💬</span>Örneği Dinle</button></div><div id="kn-o"></div></div>';
          kayitBagla($c);
          document.getElementById('kn-x').onclick = function () {
            this.remove(); dkCal(kod, 'r' + no + 'x.mp3');
            var o = document.getElementById('kn-o');
            o.innerHTML = '<div class="kn-ornek"><button type="button" class="en" id="kn-ex">🔊 ' + esc(s.ex) + '</button><div class="tr">' + esc(s.extr) + '</div>' + okunus(s.say) + '</div>';
            document.getElementById('kn-ex').onclick = function () { dkCal(kod, 'r' + no + 'x.mp3'); };
            okunusBagla();
            o.appendChild(degerlendir(function () {
              $r.insertAdjacentHTML('beforeend', '<button type="button" class="kn-balon sen" data-s="r' + no + 'x.mp3"><b>Sen</b>' + esc(s.ex) + '<span>' + esc(s.extr) + '</span></button>');
              $r.lastChild.onclick = function () { dkCal(kod, this.dataset.s); };
              j++; satir();
            }));
          };
        }
        satir();
      }
      function bitir() {
        kayitBirak(); dkDur();
        var top = sayilan || 1, p = yuzde(basardi, top);
        var durum = oturum && oturum.tur === 'ogrenci' ? 'Kaydediliyor…' : (oturum && oturum.ogretmen ? '' : 'Bu cihaza kaydedildi.');
        $i.innerHTML = '<div class="cl-sonuc"><div class="yuzde">%' + p + '</div><div class="yildiz">' + (p >= 90 ? '⭐⭐⭐' : p >= 70 ? '⭐⭐' : p >= 40 ? '⭐' : '') + '</div>' +
          '<p>' + (b === 'c' ? sayilan + ' cümlenin ' + basardi + ' tanesinde doğru kelimeyi seçtin.' : b === 'd' ? 'Sıra sendeyken ' + sayilan + ' cümlenin ' + basardi + ' tanesini söyleyebildin.' : sayilan + ' sorunun ' + basardi + ' tanesini söyleyebildin.') + '</p><p id="kn-kd">' + durum + '</p></div>' +
          '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme" id="kn-t">Yeniden</button><a class="cl-dugme ikincil" href="#/t/' + kod + '/konusma">Konuşmaya Dön</a></div>';
        document.getElementById('kn-t').onclick = function () { konusmaGoster(kod, b); };
        kaydet(kod, 'konusma', b, basardi, sayilan - basardi, sayilan, (Date.now() - bas) / 1000, null).then(function (ok) {
          var e = document.getElementById('kn-kd'); if (e && oturum && oturum.tur === 'ogrenci') e.textContent = ok ? 'Çalışman kaydedildi ✓' : 'Kaydedilemedi (bağlantı); sonuç yalnız ekranda.';
        });
      }
      adim();
    });
  }

  function bulunamadi() { ciz('<div class="cl-baslik"><h1>Sayfa bulunamadı</h1><p><a href="#/s">Sınıflara dön</a></p></div>'); }

  // ---------------- yönlendirme ----------------
  function yonlendir() {
    EKRAN++;
    var h = (location.hash || '#/').slice(1).split('/').filter(Boolean);
    var st = document.getElementById('ks-css'); if (st && !(h[0] === 't' && h[2] === 'ks')) st.remove();
    if (window.ehSus) ehSus();
    dkDur(); kayitBirak();
    if (h[0] === 'cikis' || h[0] === 'giris') { oturumKapat(false); return; }   // misafirin "Giriş yap"ı da oturumu bırakıp giriş ekranına döner
    // dil bilgisi /ingilizce/'ye taşındı: eski bağlantılar giriş istemeden oraya gider
    if (h[0] === 't' && (h[2] === 'g' || h[2] === 'gramer')) { gramerGoster(h[1], h[2] === 'g' ? +h[3] : -1); return; }
    if (!oturum) { girisGoster(); return; }
    var is = null, ben = benimSinif();
    if (ben && (!h.length || h[0] === 's')) is = temalarGoster(ben);   // sınıf listesi ya da başka sınıf → kendi sınıfı
    else if (!h.length || h[0] === 's' && !h[1]) is = siniflarGoster();
    else if (h[0] === 's') is = temalarGoster(parseInt(h[1], 10));
    else if (h[0] === 'ilerleme') is = ilerlemeGoster(parseInt(h[1], 10) || 0);
    else if (h[0] === 'penalti3') is = penalti3Goster();
    else if (h[0] === 'tekrar') is = h[1] === 'dilbilgisi' ? dbGoster() : tekrarGoster(h[1] === 'kisa');
    else if (h[0] === 'karisik') is = karisikGoster(parseInt(h[1], 10) || benimSinif() || 0, h[2]);
    else if (h[0] === 't' && h[2] === 'ks' && h[3]) is = kagitGoster(h[1], h[3]);
    else if (h[0] === 't' && h[2] === 'bb') is = bbGoster(h[1], h[3]);
    else if (h[0] === 't' && h[2] === 'oyun' && h[3]) is = oyunGoster(h[1], h[3]);
    else if (h[0] === 't' && h[2] === 'dinleme' && h[3] === 'cizgi') is = cizgiGoster(h[1]);
    else if (h[0] === 't' && h[2] === 'dinleme' && h[3]) is = dinlemeGoster(h[1], h[3]);
    else if (h[0] === 't' && h[2] === 'konusma' && h[3]) is = konusmaGoster(h[1], h[3]);
    else if (h[0] === 't' && h[2] === 'k' && h[3] != null && h[4]) {
      is = h[4] === 'kart' ? kartGoster(h[1], h[3]) : h[4] === 'yaz' ? yazGoster(h[1], h[3]) : testGoster(h[1], h[3], h[4]);
    }
    else if (h[0] === 't' && h[2] === 'k' && h[3] != null) is = kategoriGoster(h[1], h[3]);
    else if (h[0] === 't') is = temaGoster(h[1], h[2]);
    else is = ben ? temalarGoster(ben) : siniflarGoster();
    if (is && is.catch) is.catch(function () { ciz('<div class="cl-baslik"><h1>Yüklenemedi</h1><p>İnternet bağlantını kontrol edip sayfayı yenile.</p></div>'); });
  }
  window.addEventListener('hashchange', function () { if (!ogretmenKipi || (oturum && oturum.ogretmen)) yonlendir(); });
  document.addEventListener('eh-oturum', function () {   // şeritten görünüm değişince menü ve "Çalışma takibi" yeniden yazılır
    if (!oturum || oturum.tur !== 'ogrenci' || !window.EHOturum || !EHOturum.oku()) return;
    menuCiz(); if (/^#\/ilerleme/.test(location.hash)) yonlendir();
  });
  if (!oturum && window.EHOturum && EHOturum.misafirMi && EHOturum.misafirMi()) { oturum = { tur: 'misafir' }; yaz('eh-cl-oturum', oturum); }   // ana sayfada "Misafir" seçildi
  menuCiz();
  function basla() { ilerlemeYukle().then(function () { menuCiz(); yonlendir(); }); }
  if (ogretmenKipi) ogretmenDenetle().then(function (uye) { if (uye) basla(); }, function () {   // üyelik sunucusuna ulaşılamadı
    ciz('<div class="cl-baslik"><h1>Üyelik denetlenemedi</h1><p>İnternet bağlantınızı kontrol edip sayfayı yenileyin.</p></div>');
  });
  else basla();
})();
