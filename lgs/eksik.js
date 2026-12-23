/* erayhocam.com/lgs — 🎯 Eksiğini çalış (24.12.2026): LGS setinin sonucundan öğrencinin en zayıf iki konusu çıkar.
   Konu = tema + tür: "kel" (kelime, okuma ve konuşma soruları → o sorularda geçen tema kelimeleri) ya da "dil" (dil bilgisi → konu özeti).
   Her konuda kısa çalışma + 5 soru. Kaynak: /calisma/veri/<tema>/kelime.json ve gramer.json (aynı sorular, aynı kelimeler).
   Kayıt: calisma_kaydet(tema, 'eksik', '<tür>-<set>') → öğretmen LGS sayfasında görür (lgs_ogretmen_eksik, araclar/lgs_eksik_sema.sql).
   Yanlış kelimeler / sorular mevcut tekrar kutularına gider (tekrar_ekle, dilbilgisi_tekrar_ekle). */
(function (kok) {
  'use strict';
  var VERI = '/calisma/veri/', SURUM = '7';   // calisma.js VERI_SURUM ile aynı
  var SORU = 5, KELIME = 8;

  // ---------- saf işlevler (tarayıcısız denenebilir) ----------
  function karistir(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function duz(html) {
    return String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#x27;|&#39;|&rsquo;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  }
  // "E7.10.R2" / "ENG.6.2.V1" → {tema: "7-10", tur: "kel"}
  function cozumle(kazanim) {
    var m = /^[A-Z]+\.?([5-8])\.(\d{1,2})\.([A-Z]+)\d*$/.exec(String(kazanim || ''));
    return m ? { tema: m[1] + '-' + m[2], tur: m[3] === 'G' ? 'dil' : 'kel' } : null;
  }
  // en çok yanlış/boş olan iki konu; eşitlikte doğru oranı düşük olan, sonra erken tema
  function konular(sorular) {
    var g = {};
    (sorular || []).forEach(function (q) {
      var c = cozumle(q.kazanim); if (!c) return;
      var k = g[c.tur + '|' + c.tema] = g[c.tur + '|' + c.tema] || { tur: c.tur, tema: c.tema, ad: String(q.kazanim_ad || '').split('·')[0].trim(), toplam: 0, yanlis: [] };
      k.toplam++; if (!q.dogru_mu) k.yanlis.push(q);
    });
    return Object.keys(g).map(function (k) { return g[k]; }).filter(function (k) { return k.yanlis.length; }).sort(function (a, b) {
      return b.yanlis.length - a.yanlis.length || b.yanlis.length / b.toplam - a.yanlis.length / a.toplam || +a.tema.split('-')[1] - +b.tema.split('-')[1] || (a.tur < b.tur ? 1 : -1);
    }).slice(0, 2);
  }
  function yalin(en) { return String(en).replace(/\([^)]*\)/g, ' ').replace(/’/g, "'").replace(/[.…?!]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function gecer(metin, en) {   // kelime (ya da -s, -es, -ed, -ing eklisi) metinde geçiyor mu
    var k = yalin(en); if (k.length < 3) return false;
    return new RegExp('(^|[^a-z])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(s|es|d|ed|ing)?(?![a-z])', 'i').test(metin);
  }
  // Her soruda geçen genel kelimeler (LGS havuzunda 100+ soruda ya da 11+ temanın listesinde); çalışma listesine alınmaz
  var GENEL = {}; ('a lot of|above|according to|act|add|after|afternoon|again|always|animal|any|around|art|ask|bad|beautiful|become|before|below|best|between|big|bold|book|boring|breakfast|brother|build|busy|buy|call|cannot|car|care|carefully|change|chart|check|choose|city|class|classmate|clean|clock|close|colour|come|conversation|correct|correct order|country|create|culture|dad|day|definition|describe|dialogue|different|digital|discuss|draw|during|easily|eat|english|enjoy|evening|event|every day|everything|example|exciting|explore|express|expression|extra|false|family|famous|fast|father|favourite|feedback|feel|find|finish|first|follow|following|food|friday|friend|full|fun|game|garden|get|give|go|going to|good|grandmother|great|group|guess|happen|happy|hear|help|her|him|his|home|hope|hot|hour|house|how many|how often|idea|important|include|information|instructions|interesting|introduction|it|join|keep|kind|know|language|large|last|late|later|learn|leave|letter|library|life|like|list|little|live|long|look|look at|love|mail|main|make|match|me|meet|mention|message|minute|missing|monday|morning|mother|move|mum|music|must|my|name|nature|near|need|never|new|next|nice|note|notice|now|number|often|old|option|order|our|overview|pair|paragraph|park|part|people|person|phrase|picture|place|plan|play|please|point|popular|positive|poster|practise|prefer|prepare|present|problem|progress|project|put|quickly|read|reading|ready|really|reason|recording|remember|repeat|right|room|saturday|say|school|science|search|see|send|sentence|share|short|show|similar|simple|sister|small|social|some|something|sometimes|soon|sorry|speech|speech bubble|spend|sport|start|stay|step|stop|story|strip|strong|student|study|subject|suitable|sunday|sure|table|take|talk|talk about|task|teacher|team|tell|text|than|their|them|theme|then|thing|think|time|title|today|together|topic|travel|true|try|turkish|turn|type|us|use|usually|visit|vocabulary|walk|want|watch|water|way|week|weekend|well|while|whole|word|work|world|year|you|your').split('|').forEach(function (w) { GENEL[w] = 1; });
  // Ortak anlamı olan iki kelime (hoş, güzel / güzel) aynı soruda şık olmaz, listede iki kez çıkmaz
  function anlamlar(tr) { return String(tr).toLocaleLowerCase('tr').replace(/\([^)]*\)/g, ' ').split(/[,;/]/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function esAnlam(a, b) { var B = anlamlar(b.tr); return anlamlar(a.tr).some(function (x) { return B.indexOf(x) >= 0; }); }
  function tekil(liste, n, onceki) {
    var L = (onceki || []).slice(), bas = L.length;
    liste.forEach(function (w) { if (L.length < n && !L.some(function (x) { return esAnlam(x, w); })) L.push(w); });
    return L.slice(bas);
  }
  // Çalışılacak kelimeler: önce yanlış sorularda geçenler (doğru şıkta/açıklamada geçen en önde), eksik kalırsa aynı gruplardan
  function kelimeSec(kategoriler, yanlislar) {
    var hepsi = [], gor = {};
    (kategoriler || []).forEach(function (c, ci) {
      c.words.forEach(function (w) { var y = yalin(w[0]); if (y && w[1] && !gor[y]) { gor[y] = 1; hepsi.push({ en: w[0], tr: w[1], kat: ci, puan: 0, genel: GENEL[y] === 1 }); } });
    });
    yanlislar.forEach(function (q) {
      var metin = duz(q.html), can = String(q.dogruMetin || '') + ' ' + String(q.cozum || '');
      hepsi.forEach(function (w) { if (w.genel) return; if (gecer(can, w.en)) w.puan += 3; if (gecer(metin, w.en)) w.puan += 1; });
    });
    var gecen = tekil(karistir(hepsi.filter(function (w) { return w.puan; })).sort(function (a, b) { return b.puan - a.puan || yalin(b.en).length - yalin(a.en).length; }), KELIME);
    var kat = {}; gecen.forEach(function (w) { kat[w.kat] = 1; });
    var ek = tekil(karistir(hepsi.filter(function (w) { return !w.puan; })).sort(function (a, b) { return a.genel - b.genel || (kat[b.kat] || 0) - (kat[a.kat] || 0); }), KELIME, gecen);
    return { secilen: gecen.concat(ek), gecen: gecen.length, hepsi: hepsi };
  }
  function kelimeSorulari(s) {
    var sorulacak = karistir(s.secilen.slice(0, Math.max(SORU, s.gecen))).slice(0, SORU);
    return karistir(sorulacak).map(function (w, i) {
      var enTr = i % 2 === 0, yuz = enTr ? 'tr' : 'en', kul = {}; kul[w[yuz].toLowerCase()] = 1;
      var aday = karistir(s.hepsi).sort(function (a, b) { return (b.kat === w.kat) - (a.kat === w.kat); }).filter(function (x) {
        var k = x[yuz].toLowerCase(); if (kul[k] || esAnlam(x, w)) return false; kul[k] = 1; return true;
      });
      aday = tekil(aday, 3);
      return { yonerge: enTr ? 'Türkçesi hangisi?' : 'İngilizcesi hangisi?', soru: enTr ? w.en : w.tr, dil: enTr ? 'en' : 'tr', secDil: yuz,
        sec: karistir([w].concat(aday)).map(function (x) { return { m: x[yuz], ok: x === w }; }), acik: w.en + ' = ' + w.tr, kelime: [w.en, w.tr] };
    });
  }
  function sozcukler(m) { return (duz(m).toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || []); }
  // Dil bilgisinde hangi konu: yanlış sorunun doğru şıkkı + açıklaması ile konunun örnek/kural sözcükleri karşılaştırılır.
  // Yalnız sıralama içindir (ilk iki konu gösterilir); ayırt edici olmayan sözcük (çok konuda geçen) az sayılır.
  function dilSec(gramer, yanlislar) {
    var T = (gramer && gramer.topics || []).map(function (t, i) {
      var s = {}; function ekle(m, p) { sozcukler(m).forEach(function (x) { s[x] = Math.max(s[x] || 0, p); }); }
      ekle(t.en, 3);
      (t.quick || []).forEach(function (q) { ekle(q.ops[q.a], 3); });
      (t.rules || []).concat((t.examples || []).map(function (e) { return e[0]; })).forEach(function (r) { (String(r).match(/\*\*[^*]+\*\*/g) || []).forEach(function (b) { ekle(b, 1); }); });
      return { t: t, i: i, s: s, puan: 0 };
    }).filter(function (k) { return k.t.group === 'hedef' && (k.t.quick || []).length; });
    var say = {}; T.forEach(function (k) { Object.keys(k.s).forEach(function (x) { say[x] = (say[x] || 0) + 1; }); });
    yanlislar.forEach(function (q) {
      var gor = {}; sozcukler(String(q.dogruMetin || '') + ' ' + String(q.cozum || '')).forEach(function (x) { gor[x] = 1; });
      var enIyi = 0, p = T.map(function (k) { var n = 0; Object.keys(gor).forEach(function (x) { if (k.s[x]) n += k.s[x] / (say[x] * say[x]); }); enIyi = Math.max(enIyi, n); return n; });
      if (enIyi >= 1) T.forEach(function (k, i) { k.puan += p[i] / enIyi; });
    });
    return T.sort(function (a, b) { return b.puan - a.puan || a.i - b.i; });
  }
  function dilSorulari(T) {   // ilk iki konunun soruları önce; yetmezse sıradaki konulardan
    var ilk = [], son = [];
    T.forEach(function (k, n) { (k.t.quick || []).forEach(function (q) { (n < 2 ? ilk : son).push({ q: q, konu: k.t.tr, i: k.i }); }); });
    return karistir(karistir(ilk).concat(ilk.length >= SORU ? [] : son).slice(0, SORU)).map(function (x) {
      return { yonerge: x.q.q.indexOf('__') >= 0 ? 'Boşluğa hangisi gelir?' : 'Doğru seçenek hangisi?', konu: x.konu, soru: x.q.q, dil: 'en', secDil: 'en',
        sec: karistir(x.q.ops.map(function (m, j) { return { m: m, ok: j === x.q.a }; })), acik: x.q.why || '', gramer: x.q.q };
    });
  }
  var SAF = { konular: konular, cozumle: cozumle, kelimeSec: kelimeSec, kelimeSorulari: kelimeSorulari, dilSec: dilSec, dilSorulari: dilSorulari, gecer: gecer, duz: duz };
  if (typeof module !== 'undefined' && module.exports) { module.exports = SAF; return; }

  // ---------- ekran ----------
  // O (lgs.js verir): {ciz, rpc, oturum, esc, siklar}
  var O = null, onb = {}, YAPILAN = {};
  function getir(yol) {
    return onb[yol] || (onb[yol] = fetch(VERI + yol + '?v=' + SURUM).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function (e) { delete onb[yol]; throw e; }));
  }
  function md(m) { return O.esc(m).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/_{2,}/g, '<span class="lg-bosluk"></span>'); }
  function veli() { try { var o = JSON.parse(localStorage.getItem('eh-cl-oturum') || 'null'); return !!(o && o.gorunum === 'veli') && O.oturum().tur !== 'deneme'; } catch (e) { return false; } }
  function anahtar(set, k) { return k.tema + '|' + k.tur + '-' + set; }
  function turAd(k) { return k.tur === 'dil' ? 'Dil bilgisi' : 'Kelime ve okuma'; }
  function siraYaz(l) { var s = l.map(function (q) { return q.sira + '.'; }); return (s.length > 1 ? s.slice(0, -1).join(', ') + ' ve ' + s[s.length - 1] : s[0]) + ' soru'; }

  // sonuç sayfasındaki kutu (yer: boş öğe). Kapatılmış setlerde, yanlış ya da boş varsa görünür.
  function kutu(yer, r) {
    var K = konular(r.sorular); if (!yer || !K.length) return;
    var V = veli();
    function yaz() {
      var biten = K.filter(function (k) { return YAPILAN[anahtar(r.id, k)] != null; }).length;
      yer.innerHTML = '<section class="cl-panel eh-cam lg-eksik"><h2>🎯 ' + (V ? 'Eksiğini çalışma' : biten === K.length ? 'Eksiklerini çalıştın' : 'Eksiğini çalış') + '</h2>' +
        '<p>' + (V ? 'Bu sette en çok zorlandığı konular. Kendi öğrenci girişiyle çalışabilir; her biri yaklaşık 5 dakika sürer.'
          : biten === K.length ? (K.length > 1 ? 'İki konuyu da bitirdin.' : 'Konuyu bitirdin.') + ' İstersen yeni sorularla bir kez daha çalışabilirsin.'
          : 'Bu sette en çok zorlandığın ' + (K.length > 1 ? K.length + ' konu' : 'konu') + '. Her biri yaklaşık 5 dakika: önce kısa bir çalışma, sonra 5 soru.') + '</p><div class="lg-eksik-ler">' +
        K.map(function (k) {
          var y = YAPILAN[anahtar(r.id, k)];
          return '<div class="lg-eksik-kart' + (y != null ? ' bitti' : '') + '"><span class="tur">' + turAd(k) + '</span><b lang="en">' + O.esc(k.ad) + '</b><span class="neden">' + siraYaz(k.yanlis) + (k.yanlis.length > 1 ? 'larda' : 'da') + ' takıld' + (V ? 'ı' : 'ın') + '</span>' +
            (y != null ? '<span class="durum">✓ Çalış' + (V ? 'tı' : 'tın') + ' · en iyi %' + y + '</span>' : V ? '<span class="durum yok">Henüz çalışmadı</span>' : '') +
            (V ? '' : '<a class="cl-dugme kucuk' + (y != null ? ' ikincil' : '') + '" href="#/eksik/' + r.id + '/' + k.tur + '/' + k.tema + '">' + (y != null ? 'Yeniden çalış' : 'Çalış →') + '</a>') + '</div>';
        }).join('') + '</div></section>';
    }
    yaz();
    if (O.oturum().tur === 'deneme') return;
    O.rpc('ogrenci_ilerleme', { p_token: O.oturum().token }).then(function (l) {
      (l || []).forEach(function (x) { if (x.etkinlik === 'eksik') YAPILAN[x.tema + '|' + x.oge] = x.en_iyi; });
      if (document.body.contains(yer)) yaz();
    }).catch(function () {});
  }

  function calis(r, tur, tema) {
    var k = konular(r.sorular).filter(function (x) { return x.tur === tur && x.tema === tema; })[0];
    if (!k || veli()) { location.replace('#/sonuc/' + r.id); return; }
    O.ciz('<p class="cl-yukleniyor">Hazırlanıyor…</p>');
    var burasi = location.hash;
    k.yanlis.forEach(function (q) {   // doğru şıkkın metni
      var d = document.createElement('div'); d.innerHTML = q.html;
      var el = O.siklar(d)['ABCD'.indexOf(q.cevap)]; q.dogruMetin = el ? el.textContent : '';
    });
    Promise.all([getir(tema + (tur === 'dil' ? '/gramer.json' : '/kelime.json')), tur === 'dil' ? getir('ingilizce_yollar.json').catch(function () { return {}; }) : null]).then(function (v) {
      if (location.hash !== burasi) return;
      if (tur === 'dil') dilGoster(r, k, dilSec(v[0], k.yanlis), (v[1] && v[1][tema] && v[1][tema].g) || []);
      else kelimeGoster(r, k, kelimeSec(v[0], k.yanlis));
    }).catch(function () {
      if (location.hash !== burasi) return;
      O.ciz('<div class="cl-panel eh-cam lg-kart"><h2>Yüklenemedi</h2><p>İnternet bağlantını kontrol edip yeniden dene.</p><div class="cl-dugmeler"><button class="cl-dugme" id="ek-yine">Yeniden dene</button><a class="cl-dugme ikincil" href="#/sonuc/' + r.id + '">← Sonuçlarıma dön</a></div></div>');
      document.getElementById('ek-yine').onclick = function () { calis(r, tur, tema); };
    });
  }
  function ust(r, k) {
    return '<p class="lg-eksik-geri"><a href="#/sonuc/' + r.id + '">← Sonuçlarıma dön</a></p><div class="cl-baslik"><h1>🎯 <span lang="en">' + O.esc(k.ad) + '</span></h1><p>' + turAd(k) + ' · ' + siraYaz(k.yanlis) + (k.yanlis.length > 1 ? 'larda' : 'da') + ' takıldın</p></div>';
  }
  function kelimeGoster(r, k, s) {
    var ses = 'speechSynthesis' in window;
    O.ciz(ust(r, k) + '<div class="cl-panel eh-cam lg-kart"><h2>1. Kelimelere bak</h2><p>' + (s.gecen >= s.secilen.length ? 'Hepsi yapamadığın sorularda geçiyor.' : s.gecen ? 'İşaretli olanlar yapamadığın sorularda geçiyor.' : 'Bu temanın kelimelerinden seçildi.') +
      (ses ? ' Dinlemek için kelimeye dokun.' : '') + '</p><div class="lg-eksik-kel">' + s.secilen.map(function (w, i) {
        return '<button type="button" data-i="' + i + '"' + (s.gecen < s.secilen.length && i < s.gecen ? ' class="gecen"' : '') + '><b lang="en">' + (ses ? '<i aria-hidden="true">🔊</i> ' : '') + O.esc(w.en) + '</b><span>' + O.esc(w.tr) + '</span></button>';
      }).join('') + '</div><div class="cl-dugmeler"><button class="cl-dugme" id="ek-basla">Hazırım, 5 soruya geç →</button></div></div>');
    [].forEach.call(document.querySelectorAll('.lg-eksik-kel button'), function (b) {
      b.onclick = function () { if (!ses) return; try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(yalin(s.secilen[+b.dataset.i].en)); u.lang = 'en-GB'; u.rate = 0.9; speechSynthesis.speak(u); } catch (e) {} };
    });
    document.getElementById('ek-basla').onclick = function () { sor(r, k, kelimeSorulari(s)); };
  }
  function dilGoster(r, k, T, yollar) {
    O.ciz(ust(r, k) + '<div class="cl-panel eh-cam lg-kart"><h2>1. Kuralı hatırla</h2>' + T.slice(0, 2).map(function (x) {
      var t = x.t;
      return '<article class="lg-eksik-konu"><h3>' + O.esc(t.tr) + '</h3><ul>' + (t.rules || []).slice(0, 4).map(function (y) { return '<li>' + md(y) + '</li>'; }).join('') + '</ul>' +
        (t.examples || []).slice(0, 2).map(function (e) { return '<p class="ornek"><span lang="en">' + md(e[0]) + '</span><small>' + O.esc(e[1]) + '</small></p>'; }).join('') +
        (yollar[x.i] ? '<a href="' + O.esc(yollar[x.i]) + '" target="_blank" rel="noopener">📘 Konu anlatımının tamamı</a>' : '') + '</article>';
    }).join('') + '<div class="cl-dugmeler"><button class="cl-dugme" id="ek-basla">Hazırım, 5 soruya geç →</button></div></div>');
    document.getElementById('ek-basla').onclick = function () { sor(r, k, dilSorulari(T)); };
  }
  function sor(r, k, S) {
    var i = 0, dogru = 0, yanlis = [], bas = Date.now(), burasi = location.hash;
    function soru() {
      var q = S[i];
      O.ciz(ust(r, k) + '<div class="cl-panel eh-cam lg-kart lg-eksik-soru"><div class="lg-eksik-ilerle" role="progressbar" aria-valuemin="0" aria-valuemax="' + S.length + '" aria-valuenow="' + i + '">' + S.map(function (_, j) { return '<i class="' + (j < i ? 'tam' : j === i ? 'simdi' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="cl-soru"><div class="yonerge">Soru ' + (i + 1) + '/' + S.length + ' · ' + q.yonerge + '</div><div class="metin" lang="' + q.dil + '">' + md(q.soru) + '</div></div>' +
        '<div class="cl-secenekler">' + q.sec.map(function (x, j) { return '<button class="cl-secenek" lang="' + q.secDil + '" data-j="' + j + '">' + O.esc(x.m) + '</button>'; }).join('') + '</div><div id="ek-alt" aria-live="polite"></div></div>');
      var B = [].slice.call(document.querySelectorAll('.lg-eksik-soru .cl-secenek'));
      B.forEach(function (b, j) {
        b.onclick = function () {
          var ok = q.sec[j].ok;
          B.forEach(function (x, n) { x.disabled = true; if (q.sec[n].ok) x.classList.add('dogru'); });
          if (ok) dogru++; else { b.classList.add('yanlis'); yanlis.push(q); }
          document.getElementById('ek-alt').innerHTML = '<div class="cl-cevap ' + (ok ? 'dogru' : 'yanlis') + '">' + (ok ? '✓ Doğru! ' : '✗ Doğrusu yeşil olan. ') + (q.acik ? '<span style="font-weight:600">' + md(q.acik) + '</span>' : '') + '</div>' +
            '<div class="cl-dugmeler" style="justify-content:center"><button class="cl-dugme petrol" id="ek-ileri">' + (i + 1 < S.length ? 'Sonraki soru →' : 'Bitir') + '</button></div>';
          var il = document.getElementById('ek-ileri'); il.focus(); il.onclick = function () { i++; if (i < S.length) soru(); else bitir(); };
        };
      });
    }
    function bitir() {
      var o = O.oturum(), sure = Math.round((Date.now() - bas) / 1000), y = Math.round(100 * dogru / S.length), an = anahtar(r.id, k);
      var digeri = function () { return konular(r.sorular).filter(function (x) { return YAPILAN[anahtar(r.id, x)] == null; })[0]; };
      function goster(not) {
        if (location.hash !== burasi) return;
        var d = digeri();
        O.ciz(ust(r, k) + '<div class="cl-panel eh-cam lg-kart lg-eksik-son"><div class="lg-puan">' + dogru + ' / ' + S.length + '<small>doğru</small></div>' +
          '<p>' + (dogru === S.length ? '👏 Bu konuyu şimdi yapabiliyorsun.' : dogru >= 3 ? '👍 İyi gidiyorsun.' : '💪 Bu konu biraz daha çalışma istiyor; bir kez daha dene.') + '</p>' +
          (yanlis.length ? '<ul class="lg-eksik-yan">' + yanlis.map(function (q) { return '<li lang="' + (q.kelime ? 'en' : 'tr') + '">' + md(q.kelime ? q.acik : q.gramer.replace(/_{2,}/, '**' + q.sec.filter(function (x) { return x.ok; })[0].m + '**')) + '</li>'; }).join('') + '</ul>' : '') + not +
          '<div class="cl-dugmeler">' + (d ? '<a class="cl-dugme" href="#/eksik/' + r.id + '/' + d.tur + '/' + d.tema + '">Sıradaki konu: <span lang="en">&nbsp;' + O.esc(d.ad) + '</span>&nbsp;(' + turAd(d).toLocaleLowerCase('tr') + ') →</a>' : '') +
          '<button class="cl-dugme ikincil" id="ek-yeniden">Yeni sorularla tekrar</button><a class="cl-dugme ikincil" href="#/sonuc/' + r.id + '">Sonuçlarıma dön</a></div></div>');
        document.getElementById('ek-yeniden').onclick = function () { calis(r, k.tur, k.tema); };
      }
      if (o && o.tur === 'deneme') { YAPILAN[an] = Math.max(YAPILAN[an] || 0, y); return goster('<p class="cl-not">Deneme öğrencisi: kayıt tutulmaz.</p>'); }
      function kaydet() {
        O.ciz('<p class="cl-yukleniyor">Kaydediliyor…</p>');
        O.rpc('calisma_kaydet', { p_token: o.token, p_tema: k.tema, p_etkinlik: 'eksik', p_oge: k.tur + '-' + r.id, p_dogru: dogru, p_yanlis: S.length - dogru, p_toplam: S.length, p_sure: sure, p_ayrinti: null }).then(function (ok) {
          if (!ok) throw 0;
          YAPILAN[an] = Math.max(YAPILAN[an] || 0, y);
          var is = !yanlis.length ? [] : k.tur === 'kel' ? [O.rpc('tekrar_ekle', { p_token: o.token, p_tema: k.tema, p_kelimeler: yanlis.map(function (q) { return q.kelime; }) })]
            : yanlis.map(function (q) { return O.rpc('dilbilgisi_tekrar_ekle', { p_token: o.token, p_tema: k.tema, p_soru: q.gramer }); });
          return Promise.all(is).then(function () { goster(yanlis.length ? '<p class="cl-not">Bunlar yarın <a href="/calisma/#/tekrar">tekrar kutunda</a> yeniden sorulacak.</p>' : ''); }, function () { goster(''); });
        }).catch(function () {
          goster('<p class="lg-uyari">Sonucun kaydedilemedi. <button class="cl-dugme kucuk" id="ek-kaydet">Yeniden kaydet</button></p>');
          var b = document.getElementById('ek-kaydet'); if (b) b.onclick = kaydet;
        });
      }
      kaydet();
    }
    soru();
  }
  kok.LGEksik = { kur: function (o) { O = o; }, kutu: kutu, calis: calis, varMi: function (r) { return konular(r.sorular).length > 0; } };
})(this);
