/* 🏅 Seri ve rozetler (13.12.2026) — Alıştırmalar (/calisma/ İlerlemem, veli görünümü dahil) ve öğretmen sayfası aynı hesabı kullanır.
   Yeni bir şey kaydedilmez: rozetler mevcut çalışma kayıtlarından (en iyi yüzdeler + çalışılan günler) hesaplanır.
   Kararlar: sınıf içi sıralama YOK (zayıf öğrenciyi küstürmesin); misafir de kendi cihazındaki çalışmalarından rozet görür;
   hafta sonu çalışmamak seriyi bozmaz (cumartesi-pazar çalışırsa yine sayılır).
   Girdi: ilerleme {"tema|etkinlik|öğe": {en_iyi, kez}}, gunler ["YYYY-AA-GG", ...] (Türkiye saatiyle), temalar (calisma/veri/temalar.json). */
(function () {
  'use strict';
  var KELIME_ETK = ['kart', 'en-tr', 'tr-en', 'dinle', 'yaz', 'kagit'];   // calisma.js ogeEnIyi ile aynı
  var GECME = 70;

  function gunNo(s) { return Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5); }
  function haftaSonu(n) { var g = new Date(n * 864e5).getUTCDay(); return g === 0 || g === 6; }

  // Seri: üst üste çalışılan gün sayısı; hafta sonu boş geçerse seri bozulmaz. bugun verilirse "şu anki seri" de hesaplanır
  // (bugün henüz çalışmadıysa seri dünden sayılır).
  function seri(gunler, bugun) {
    var set = {}, l = (gunler || []).map(gunNo).sort(function (a, b) { return a - b; });
    l.forEach(function (n) { set[n] = 1; });
    var enUzun = 0, s = 0;
    if (l.length) for (var n = l[0]; n <= l[l.length - 1]; n++) {
      if (set[n]) { s++; if (s > enUzun) enUzun = s; } else if (!haftaSonu(n)) s = 0;
    }
    var simdi = 0;
    if (bugun) {
      var b = gunNo(bugun);
      for (var d = set[b] ? b : b - 1; d > b - 400; d--) {
        if (set[d]) simdi++; else if (!haftaSonu(d)) break;
      }
    }
    return { enUzun: enUzun, simdi: simdi };
  }

  function enIyi(ilerleme, tema, etk, oge) { var x = ilerleme[tema + '|' + etk + '|' + oge]; return x ? x.en_iyi : null; }
  function ogeEnIyi(ilerleme, tema, oge) {
    var m = null; KELIME_ETK.forEach(function (e) { var p = enIyi(ilerleme, tema, e, oge); if (p != null) m = Math.max(m || 0, p); });
    return m;
  }

  function hesapla(o) {
    var I = o.ilerleme || {}, T = o.temalar || [], G = o.gunler || [];
    var toplam = 0, kagit = 0, tam = 0, temaSet = {};
    Object.keys(I).forEach(function (k) {
      var p = k.split('|'); if (p[1] === 'pdf') return;   // 📄 PDF kaydetmek alıştırma sayılmaz
      toplam += I[k].kez || 0; temaSet[p[0]] = 1;
      if (p[1] === 'kagit') { kagit++; if (I[k].en_iyi >= 100) tam++; }
    });
    var kelime = 0, temaKelime = 0, temaKagit = 0, enYakinKelime = null, enYakinKagit = null;
    T.forEach(function (t) {
      var bitenK = 0;
      (t.kategoriler || []).forEach(function (c) { var p = ogeEnIyi(I, t.kod, 'k' + c.i); if (p != null && p >= GECME) { kelime += c.n || 0; bitenK++; } });
      if (t.kategoriler && t.kategoriler.length) {
        if (bitenK === t.kategoriler.length) temaKelime++;
        else if (bitenK && (!enYakinKelime || bitenK / t.kategoriler.length > enYakinKelime.o)) enYakinKelime = { o: bitenK / t.kategoriler.length, y: bitenK + '/' + t.kategoriler.length + ' · ' + t.title };
      }
      var bitenG = 0;
      (t.kagitlar || []).forEach(function (g) { var p = enIyi(I, t.kod, 'kagit', g.id); if (p != null && p >= GECME) bitenG++; });
      if (t.kagitlar && t.kagitlar.length) {
        if (bitenG === t.kagitlar.length) temaKagit++;
        else if (bitenG && (!enYakinKagit || bitenG / t.kagitlar.length > enYakinKagit.o)) enYakinKagit = { o: bitenG / t.kagitlar.length, y: bitenG + '/' + t.kagitlar.length + ' · ' + t.title };
      }
    });
    var sr = seri(G, o.bugun), hafta = {}, enCokHafta = 0;
    G.forEach(function (g) { var n = gunNo(g), h = n - ((new Date(n * 864e5).getUTCDay() + 6) % 7); hafta[h] = (hafta[h] || 0) + 1; if (hafta[h] > enCokHafta) enCokHafta = hafta[h]; });
    var temaSay = Object.keys(temaSet).length;
    // Y22 (20.12.2026): kazanılan rozet ne öğrendiğini söyler (bilgi veren dil); koşul (aciklama) kazanılmamışta ve title'da kalır
    var OGRENDIN = {
      'ilk-adim': 'İngilizce çalışmaya başladın; her büyük iş ilk adımla başlar.',
      'ilk-kagit': 'Bir çalışma kâğıdının bütün sorularını sonuna kadar çözdün.',
      'tam-isabet': 'Bir kâğıdın bütün sorularını doğru çözdün; o konuyu iyi kavramışsın.',
      'seri-3': '3 gün üst üste çalıştın; kısa ama düzenli tekrar, öğrendiğini kalıcı yapar.',
      'gezgin': '3 farklı temanın kelimeleri ve konularıyla tanıştın.',
      'kelime-100': 'Toplam 100 kelimelik grupları %70 ve üstüyle geçtin; kelime dağarcığın büyüyor.',
      'duzenli': 'Bir haftada 4 gün çalıştın; düzenli çalışmak öğrendiğini unutmamanı sağlar.',
      'caliskan': '50 alıştırma bitirdin; bu kadar tekrar öğrendiklerini sağlamlaştırdı.',
      'kelime-ustasi': 'Bir temanın bütün kelime gruplarını geçtin; o temanın kelimelerini öğrendin.',
      'tema-sampiyonu': 'Bir temanın bütün çalışma kâğıtlarını geçtin; o temanın konularını kavradın.',
      'seri-7': '7 gün üst üste çalıştın; İngilizce çalışmak artık alışkanlığın oldu.',
      'kelime-500': 'Toplam 500 kelimelik grupları %70 ve üstüyle geçtin; geniş bir kelime dağarcığın var.'
    };
    function r(id, ikon, ad, aciklama, deger, hedef, ilerlemeYazi) {
      return { id: id, ikon: ikon, ad: ad, aciklama: aciklama, ogrendin: OGRENDIN[id] || aciklama, kazandi: deger >= hedef, ilerleme: deger >= hedef ? '' : (ilerlemeYazi || (Math.min(deger, hedef) + '/' + hedef)) };
    }
    return [
      r('ilk-adim', '🌱', 'İlk adım', 'İlk alıştırmanı tamamla.', toplam, 1),
      r('ilk-kagit', '📝', 'İlk kâğıt', 'Bir çalışma kâğıdını bitir.', kagit, 1),
      r('tam-isabet', '🎯', 'Tam isabet', 'Bir çalışma kâğıdını %100 doğruyla bitir.', tam, 1, 'henüz yok'),
      r('seri-3', '🔥', '3 günlük seri', '3 gün üst üste çalış (hafta sonu seriyi bozmaz).', sr.enUzun, 3),
      r('gezgin', '🌍', 'Gezgin', '3 farklı temada çalış.', temaSay, 3),
      r('kelime-100', '🔤', '100 kelime', '%70 ve üstü yaptığın kelime gruplarında toplam 100 kelime.', kelime, 100),
      r('duzenli', '📅', 'Düzenli', 'Bir haftada 4 farklı gün çalış.', enCokHafta, 4, 'en çok ' + enCokHafta + '/4 gün'),
      r('caliskan', '💪', 'Çalışkan', '50 alıştırma tamamla.', toplam, 50),
      r('kelime-ustasi', '🧩', 'Kelime ustası', 'Bir temanın bütün kelime gruplarını %70 ve üstüyle bitir.', temaKelime, 1, enYakinKelime ? enYakinKelime.y : 'henüz yok'),
      r('tema-sampiyonu', '🏆', 'Tema şampiyonu', 'Bir temanın bütün çalışma kâğıtlarını %70 ve üstüyle bitir.', temaKagit, 1, enYakinKagit ? enYakinKagit.y : 'henüz yok'),
      r('seri-7', '⚡', '7 günlük seri', '7 gün üst üste çalış (hafta sonu seriyi bozmaz).', sr.enUzun, 7),
      r('kelime-500', '📚', '500 kelime', '%70 ve üstü yaptığın kelime gruplarında toplam 500 kelime.', kelime, 500)
    ];
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var STIL = '<style id="rz-css">.rz-izgara{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:6px}' +
    '.rz{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:14px;background:linear-gradient(135deg,#fff7e6,#fff);box-shadow:inset 0 0 0 1.5px rgba(211,154,85,.45)}' +
    '.rz .rz-ikon{font-size:28px;line-height:1;flex:none}.rz b{display:block;font-size:14.5px;color:var(--eh-lacivert,#1c3563);line-height:1.25}' +
    '.rz small{display:block;font-size:12px;color:var(--eh-soluk,#5b6878);line-height:1.3;margin-top:2px}' +
    '.rz.yok{background:rgba(255,255,255,.55);box-shadow:inset 0 0 0 1px rgba(28,53,99,.1)}.rz.yok .rz-ikon{filter:grayscale(1);opacity:.45}.rz.yok b{color:var(--eh-soluk,#5b6878)}' +
    '.rz-sayi{font-weight:800;color:var(--eh-bronz-koyu,#a86b2d)}' +
    '.rz-tost{position:fixed;left:50%;top:84px;transform:translate(-50%,-24px);opacity:0;z-index:60;display:flex;gap:12px;align-items:center;max-width:min(92vw,420px);' +
    'padding:12px 16px;border-radius:16px;background:#fff;box-shadow:0 10px 30px rgba(15,31,61,.22),inset 0 0 0 1.5px rgba(211,154,85,.5);transition:transform .35s,opacity .35s;text-decoration:none;color:inherit}' +
    '.rz-tost.acik{transform:translate(-50%,0);opacity:1}.rz-tost .rz-ikon{font-size:34px}.rz-tost b{display:block;color:var(--eh-lacivert,#1c3563)}.rz-tost small{color:var(--eh-soluk,#5b6878)}' +
    '@media (prefers-reduced-motion:reduce){.rz-tost{transition:none}}</style>';

  // liste: hesapla() sonucu. Kazanılanlar önce. kucuk: yalnız kazanılanlar (öğretmen listesi gibi yerlerde)
  function html(liste, kucuk) {
    var l = liste.filter(function (x) { return x.kazandi; }).concat(kucuk ? [] : liste.filter(function (x) { return !x.kazandi; }));
    return (document.getElementById('rz-css') ? '' : STIL) + '<div class="rz-izgara">' + l.map(function (x) {
      return '<div class="rz' + (x.kazandi ? '' : ' yok') + '" title="' + esc(x.aciklama) + '"><span class="rz-ikon" aria-hidden="true">' + x.ikon + '</span><span><b>' + esc(x.ad) + '</b>' +
        '<small>' + (x.kazandi ? esc(kucuk ? x.aciklama : x.ogrendin) : 'Henüz değil · ' + esc(x.ilerleme)) + '</small></span></div>';
    }).join('') + '</div>';
  }

  // Yeni kazanılan rozetler (cihazda görülenlerle karşılaştırır, görüldü diye işaretler). İlk kez çağrıldığında
  // eski rozetlerin hepsini tek tek göstermemek için { ilk: true, sayi } döner.
  function yeniler(anahtar, liste) {
    var k = 'eh-rozet-gor-' + anahtar, gor = null;
    try { gor = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) {}
    var kaz = liste.filter(function (x) { return x.kazandi; }).map(function (x) { return x.id; });
    try { localStorage.setItem(k, JSON.stringify(kaz)); } catch (e) {}
    if (!gor) return kaz.length ? { ilk: true, sayi: kaz.length, yeni: [] } : { yeni: [] };
    return { yeni: liste.filter(function (x) { return x.kazandi && gor.indexOf(x.id) < 0; }) };
  }

  function tost(ikon, baslik, alt, href) {
    if (!document.getElementById('rz-css')) document.head.insertAdjacentHTML('beforeend', STIL);
    var a = document.createElement('a'); a.className = 'rz-tost'; a.href = href || '#/ilerleme'; a.setAttribute('role', 'status');
    a.innerHTML = '<span class="rz-ikon" aria-hidden="true">' + ikon + '</span><span><b>' + esc(baslik) + '</b><small>' + esc(alt) + '</small></span>';
    document.body.appendChild(a);
    void a.offsetWidth; a.classList.add('acik');   // önce kapalı hâli çizilsin, sonra geçiş (arka plan sekmesinde de çalışır)
    setTimeout(function () { a.classList.remove('acik'); setTimeout(function () { a.remove(); }, 400); }, 5200);
  }

  // Öğretmen sayfası: ham kayıtlardan (ogretmen_ogrenci: zaman, tema, etkinlik, oge, dogru, toplam) ilerleme ve günler
  function kayitlardan(kayitlar) {
    var I = {}, gun = {};
    (kayitlar || []).forEach(function (x) {
      if (x.etkinlik === 'pdf') return;
      var k = x.tema + '|' + x.etkinlik + '|' + x.oge, p = x.toplam > 0 ? Math.round(100 * x.dogru / x.toplam) : 0, e = I[k] || { en_iyi: 0, kez: 0 };
      I[k] = { en_iyi: Math.max(e.en_iyi, p), kez: e.kez + 1 };
      try { gun[new Date(x.zaman).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })] = 1; } catch (er) {}
    });
    return { ilerleme: I, gunler: Object.keys(gun).sort() };
  }

  window.EHRozet = { hesapla: hesapla, html: html, yeniler: yeniler, tost: tost, seri: seri, kayitlardan: kayitlardan };
})();
