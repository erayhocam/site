/* 🔍 Eray Hocam · site içi arama — sayfadaki her [data-arama] kutusunu doldurur.
   Dizin: /ingilizce/arama.json (araclar/seo_sayfalar.py üretir): konular, temalar, kelimeler, çalışma kâğıtları, deneme sınavları, video dersler.
   Sözlük (19.12.2026): /sozluk/arama.json da yüklenir; sözlükte sayfası olan kelime sözlük sayfasına gider, tema listelerinde olmayanlar da bulunur.
   Arama tamamen tarayıcıda yapılır; ne arandığı hiçbir yere gönderilmez ve kaydedilmez.
   Türkçe karakter ve büyük/küçük harf farkı aramayı etkilemez ("gecmis" → "Geçmiş Zaman"); İngilizce dil bilgisi adları da bulunur ("past simple").
   Eski Safari için ES5 (?. ve ?? yok). */
(function () {
  'use strict';
  var yerler = document.querySelectorAll('[data-arama]');
  if (!yerler.length) return;

  var DIZIN = null, yukleniyor = null;
  var HARF = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u', 'é': 'e' };
  function duz(s) {
    return String(s == null ? '' : s).toLocaleLowerCase('tr-TR').replace(/̇/g, '')
      .replace(/[çğıöşüâîûé]/g, function (c) { return HARF[c]; })
      .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  // İngilizce dil bilgisi adları → konu başlıklarındaki Türkçe karşılığı
  var ES = [
    ['simple past', 'gecmis zaman'], ['past simple', 'gecmis zaman'], ['past tense', 'gecmis zaman'],
    ['simple present', 'genis zaman'], ['present simple', 'genis zaman'],
    ['present continuous', 'simdiki zaman'], ['present progressive', 'simdiki zaman'],
    ['future tense', 'gelecek zaman'], ['comparative', 'karsilastirma'], ['superlative', 'en ustunluk'],
    ['adverbs of frequency', 'siklik zarflari'], ['frequency', 'siklik'], ['object pronoun', 'nesne zamir'],
    ['subject pronoun', 'kisi zamir'], ['personal pronoun', 'kisi zamir'], ['possessive', 'iyelik'], ['reflexive', 'donuslu zamir'],
    ['imperative', 'emir cumleleri'], ['question tag', 'onay sorulari'], ['tag question', 'onay sorulari'],
    ['conditional', 'kosul'], ['if clause', 'kosul'], ['passive', 'edilgen'], ['uncountable', 'sayilamayan'], ['countable', 'sayilabilen'],
    ['articles', 'tanimlik'], ['article', 'tanimlik'], ['prepositions', 'edat'], ['preposition', 'edat'],
    ['ordinal number', 'sira sayilari'], ['gerund', 'fiil ing'], ['infinitive', 'fiil to'], ['adjective', 'sifat'], ['adverb', 'zarf']
  ];

  function yukle() {
    if (DIZIN) return Promise.resolve(DIZIN);
    function al(u, zorunlu) {
      return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .catch(function (e) { if (zorunlu) throw e; return []; });
    }
    if (!yukleniyor) yukleniyor = Promise.all([al('/ingilizce/arama.json', true), al('/sozluk/arama.json', false)]).then(function (iki) {
      var j = iki[0], SZ = {};
      (iki[1] || []).forEach(function (x) { var k = duz(x[0]); if (!SZ[k]) SZ[k] = x; });
      var T = j.T.map(function (t) { return { ad: t[0], tr: t[1], sinif: t[2], yol: t[3], k: t[4] || t[3] }; });   // t[4]: 📖 kelime listesi sayfası (/kelimeler/…)
      var hepsi = [];
      T.forEach(function (t) { hepsi.push({ tur: 'tema', b: t.ad, a: t.tr + ' · ' + t.sinif + '. sınıf', yol: t.yol, s: t.sinif, n1: duz(t.ad + ' ' + t.tr), n2: '' }); });
      j.K.forEach(function (k) { var t = T[k[2]]; hepsi.push({ tur: 'konu', b: k[0], a: k[1], yol: t.yol + k[3], s: t.sinif, tema: t.ad, n1: duz(k[0]), n2: duz(k[1]) }); });
      // V: video dersler; "🎵 " ile başlayanlar şarkı (/sarkilar/, 18.12.2026) — aynı grupta, simgesi 🎵
      (j.V || []).forEach(function (x) {
        var sarki = x[0].indexOf('🎵 ') === 0, b = sarki ? x[0].slice(3) : x[0];
        hepsi.push({ tur: 'video', ik: sarki ? '🎵' : '🎬', b: b, a: x[1], yol: x[2], s: 0, n1: duz(b), n2: duz(x[1] + ' ' + (x[3] || '') + (sarki ? ' sarki muzik dinle soyle karaoke' : ' video ders izle youtube')) });
      });
      // yeni: sonra eklenen sınav dizisi (ör. y2s1…5) eski dizilerden (s2d…) önce gelir; dizi içinde sıra (Senaryo 1, 2, …) korunur.
      // Dizi adı sınıftan bağımsızdır: '/sinav/7-y2s3/' → 'y2s'.
      var dizi = {};
      (j.S || []).forEach(function (x, n) { var d = x[3].replace(/^\/sinav\/[0-9]+-/, '').replace(/[0-9]+\/$/, ''); if (!(d in dizi)) dizi[d] = n;
        hepsi.push({ tur: 'sinav', b: x[0], a: x[1], yol: x[3], s: x[2], yeni: dizi[d] / 50, n1: duz(x[0]), n2: duz(x[1] + ' yazili sinav deneme hazirlik sorulari exam test') }); });
      (j.C || []).forEach(function (c) { var t = T[c[2]]; hepsi.push({ tur: 'kagit', b: c[0], a: c[1], yol: '/calisma/#/t/' + c[3] + '/ks/' + c[4], s: t.sinif, tema: t.ad, n1: duz(c[0]), n2: duz(c[1] + ' calisma kagit worksheet ' + t.ad + ' ' + t.tr) }); });
      var listede = {};
      j.W.forEach(function (w) {
        var t = T[w[2]], sz = SZ[duz(w[0])];
        if (sz) listede[duz(w[0])] = 1;
        hepsi.push({ tur: 'kelime', b: w[0], a: w[1], yol: sz ? '/sozluk/' + sz[2] + '/' : t.k + '#kelime-' + w[3], s: t.sinif, tema: t.ad, n1: duz(w[0]), n2: duz(w[1]) });
      });
      // yalnız sözlükte olan kelimeler (kitap metninde geçen, tema listesinde olmayan)
      Object.keys(SZ).forEach(function (k) { if (listede[k]) return; var x = SZ[k];
        hepsi.push({ tur: 'kelime', b: x[0], a: x[1], yol: '/sozluk/' + x[2] + '/', s: x[3], tema: '', sozluk: 1, n1: k, n2: duz(x[1]) }); });
      DIZIN = hepsi;
      return hepsi;
    }).catch(function (e) { yukleniyor = null; throw e; });
    return yukleniyor;
  }

  function kelimeBasi(metin, parca) { return metin === parca || metin.indexOf(parca) === 0 || metin.indexOf(' ' + parca) >= 0; }
  // Sayılar (13.12.2026): "senaryo 3", "7. sınıf …" gibi aramalarda sayı yalnız başlıkta ya da sınıfta eşleşir;
  // açıklamadaki bölüm adları ("3. soru") yüzünden Senaryo 1 videosu çıkıyordu. Sınıfı olan sonuçta "sınıf" sözü şart değil.
  var SINIF_SOZ = { sinif: 1, sinifi: 1, sinifta: 1, siniflar: 1 };
  function puanla(o, sorgu) {   // sorgu: düzleştirilmiş; 0 = eşleşmez
    var p = sorgu.split(' '), ikisi = o.n1 + ' ' + o.n2, i, sinifTuttu = false;
    for (i = 0; i < p.length; i++) {
      var x = p[i], uygun;
      if (/^[0-9]+$/.test(x)) { uygun = (o.s && String(o.s) === x) || kelimeBasi(o.n1, x); if (o.s && String(o.s) === x) sinifTuttu = true; }
      else uygun = x.length >= 3 ? ikisi.indexOf(x) >= 0 : kelimeBasi(ikisi, x);
      if (!uygun && o.s && SINIF_SOZ[x]) uygun = true;
      if (!uygun) return 0;
    }
    p = p.filter(function (x) { return !(o.s && (SINIF_SOZ[x] || String(o.s) === x)); });
    if (!p.length) p = [sorgu];
    var puan = 10;
    if (o.n1 === sorgu || o.n2 === sorgu) puan = 100;
    else if (o.n1.indexOf(sorgu) === 0 || o.n2.indexOf(sorgu) === 0) puan = 80;
    else if (kelimeBasi(o.n1, sorgu) || kelimeBasi(o.n2, sorgu)) puan = 60;
    else if (p.every(function (x) { return kelimeBasi(o.n1, x); })) puan = 45;
    else if (p.every(function (x) { return kelimeBasi(ikisi, x); })) puan = 30;
    if (o.tur === 'tema') puan += 8; else if (o.tur === 'konu') puan += 5;
    if (sinifTuttu) puan += 3;
    if (p.length > 1 && kelimeBasi(o.n1, p.join(' '))) puan += 20;   // "senaryo 2" başlıkta yan yana geçiyorsa öne
    return puan - Math.min(o.n1.length, 60) / 100 + (o.yeni || 0);   // eşit puanda kısa başlık önce; sınavlarda yenisi önce
  }
  function ara(q) {
    var s = duz(q);
    if (s.length < 2) return null;
    var secenek = [s];
    ES.forEach(function (e) { if (s.indexOf(e[0]) >= 0) secenek.push(s.replace(e[0], e[1])); });
    var bulunan = [];
    DIZIN.forEach(function (o) {
      var en = 0;
      secenek.forEach(function (x) { var p = puanla(o, x); if (p > en) en = p; });
      if (en > 0) bulunan.push({ o: o, p: en });
    });
    bulunan.sort(function (a, b) { return b.p - a.p || a.o.s - b.o.s; });
    var grup = { konu: [], video: [], tema: [], sinav: [], kagit: [], kelime: [] }, sinir = { konu: 8, video: 4, tema: 4, sinav: 6, kagit: 5, kelime: 8 }, ayni = {};
    bulunan.forEach(function (x) {
      var o = x.o, g = grup[o.tur];
      if (o.tur === 'kelime') {   // aynı kelime birçok temada geçer: bir kez göster, temaları alt satırda say
        var k = o.n1 + '|' + o.n2;
        if (ayni[k]) { ayni[k].diger.push(o.s + '. sınıf ' + o.tema); return; }
        if (g.length >= sinir.kelime) return;
        ayni[k] = { b: o.b, a: o.a, yol: o.yol, s: o.s, tema: o.tema, sozluk: o.sozluk, tur: 'kelime', diger: [] };
        g.push(ayni[k]); return;
      }
      if (g.length < sinir[o.tur]) g.push(o);
    });
    return grup;
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var BASLIK = { konu: '📖 Konu anlatımları', video: '🎬 Video dersler ve 🎵 şarkılar', tema: '🗂️ Temalar', sinav: '✏️ Deneme sınavları', kagit: '📝 Çalışma kâğıtları', kelime: '🔤 Kelimeler ve sözlük' };
  var SIRA = ['konu', 'video', 'tema', 'sinav', 'kagit', 'kelime'];
  function satir(o) {
    var alt = o.tur === 'tema' || o.tur === 'sinav' || o.tur === 'video' ? o.a : o.tur === 'konu' || o.tur === 'kagit' ? (o.a ? o.a + ' · ' : '') + o.tema
      : (o.sozluk ? 'Sözlük · ders kitabında geçiyor' : o.tema + ' kelimeleri') + (o.diger && o.diger.length ? ' · ayrıca ' + o.diger.slice(0, 2).join(', ') + (o.diger.length > 2 ? ' ve ' + (o.diger.length - 2) + ' temada daha' : '') : '');
    return '<a class="ar-sonuc" href="' + esc(o.yol) + '"><span class="ar-sinif ar-s' + o.s + '">' + (o.tur === 'video' ? o.ik : o.s) + '</span><span class="ar-metin"><b>' + esc(o.b) +
      (o.tur === 'kelime' ? '</b> — ' + esc(o.a) : '</b>') + '<small>' + esc(alt) + '</small></span></a>';
  }

  var stil = document.createElement('style');
  stil.textContent =
    '.eh-arama-yer{margin:18px auto 0;max-width:640px;text-align:left}' +
    '.ar-kutu{position:relative}' +
    '.ar-kutu input{width:100%;box-sizing:border-box;font:inherit;font-size:17px;padding:14px 16px 14px 46px;border-radius:16px;border:1px solid rgba(28,53,99,.16);' +
    'background:rgba(255,255,255,.85);box-shadow:0 6px 20px rgba(28,53,99,.08);color:#1c3563;outline:none;-webkit-appearance:none;appearance:none}' +
    '.ar-kutu input:focus{border-color:#3d8aa6;box-shadow:0 0 0 3px rgba(61,138,166,.25),0 6px 20px rgba(28,53,99,.08)}' +
    '.ar-kutu .ar-ikon{position:absolute;left:16px;top:50%;transform:translateY(-50%);font-size:18px;pointer-events:none;opacity:.7}' +
    '.ar-sonuclar{margin-top:8px;border-radius:16px;background:rgba(255,255,255,.95);box-shadow:0 10px 30px rgba(28,53,99,.12);border:1px solid rgba(28,53,99,.08);overflow:hidden}' +
    '.ar-sonuclar[hidden]{display:none}' +
    '.ar-grup{padding:10px 14px 4px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#5b6b82}' +
    '.ar-sonuc{display:flex;gap:12px;align-items:flex-start;padding:9px 14px;text-decoration:none;color:#1c3563;border-top:1px solid rgba(28,53,99,.05)}' +
    '.ar-sonuc:hover,.ar-sonuc:focus{background:#eef6f9;outline:none}' +
    '.ar-metin{flex:1;min-width:0;font-size:15px;line-height:1.35}.ar-metin small{display:block;color:#5b6b82;font-size:13px;margin-top:1px}' +
    '.ar-sinif{flex:none;width:26px;height:26px;border-radius:8px;display:grid;place-items:center;font-weight:800;font-size:13px;color:#fff;background:#3d8aa6;margin-top:1px}' +
    '.ar-s0{background:#e3f1f5}.ar-s5{background:#d39a55}.ar-s6{background:#3d8aa6}.ar-s7{background:#5a63b0}.ar-s8{background:#1c3563}' +
    '.ar-bos{padding:14px;color:#5b6b82;font-size:15px}';
  document.head.appendChild(stil);

  Array.prototype.forEach.call(yerler, function (yer) {
    yer.innerHTML = '<div class="ar-kutu" role="search"><span class="ar-ikon" aria-hidden="true">🔍</span>' +
      '<input type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="Sitede ara: konu, kelime, çalışma kâğıdı ya da deneme sınavı" ' +
      'placeholder="Konu, kelime, kâğıt ya da sınav ara: geçmiş zaman, library, 7. sınıf yazılı…"></div><div class="ar-sonuclar" hidden></div>';
    var inp = yer.querySelector('input'), kutu = yer.querySelector('.ar-sonuclar'), zaman = null;
    function goster() {
      var q = inp.value;
      if (duz(q).length < 2) { kutu.hidden = true; kutu.innerHTML = ''; return; }
      yukle().then(function () {
        if (inp.value !== q) return;
        var g = ara(q), h = '';
        SIRA.forEach(function (t) { if (g[t].length) h += '<div class="ar-grup">' + BASLIK[t] + '</div>' + g[t].map(satir).join(''); });
        kutu.innerHTML = h || '<div class="ar-bos">Sonuç bulunamadı. Başka bir yazılışla ya da Türkçe/İngilizce dene.</div>';
        kutu.hidden = false;
      }, function () { kutu.innerHTML = '<div class="ar-bos">Arama şu an yüklenemedi. Sayfayı yenileyip tekrar dene.</div>'; kutu.hidden = false; });
    }
    inp.addEventListener('focus', function () { yukle().catch(function () {}); });
    inp.addEventListener('input', function () { clearTimeout(zaman); zaman = setTimeout(goster, 120); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { var ilk = kutu.querySelector('a'); if (ilk) { e.preventDefault(); location.href = ilk.href; } }
      else if (e.key === 'ArrowDown') { var a = kutu.querySelector('a'); if (a) { e.preventDefault(); a.focus(); } }
      else if (e.key === 'Escape') { inp.value = ''; goster(); }
    });
    kutu.addEventListener('keydown', function (e) {
      var L = Array.prototype.slice.call(kutu.querySelectorAll('a')), i = L.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' && i < L.length - 1) { e.preventDefault(); L[i + 1].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? L[i - 1] : inp).focus(); }
      else if (e.key === 'Escape') { inp.focus(); }
    });
  });
})();
