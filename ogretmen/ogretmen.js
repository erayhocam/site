/* erayhocam.com/ogretmen — öğrencilerin Alıştırmalar (/calisma) kayıtları (şifreli). Oturum yalnız bu sekmede (sessionStorage), 12 saat. */
(function () {
  'use strict';
  var API = '/veli/rest/v1/rpc/';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6ImVyYXlob2NhbSIsImlhdCI6MTc5NjA2NjU2MH0.zo8FpRf7swAfQ19V5SXvr9QWpNpVpmifSR4d9TmI5tM';   // herkese açık anahtar
  var $app = document.getElementById('uygulama'), $menu = document.getElementById('menu');
  var token = null; try { token = sessionStorage.getItem('eh-og-token'); } catch (e) {}
  var TEMA = {}, OGRENCI = [], sinifFiltre = 'hepsi', siralama = 'son';
  var ETK = { kart: 'Kelime kartları', 'en-tr': 'İngilizce → Türkçe', 'tr-en': 'Türkçe → İngilizce', dinle: 'Dinle ve seç', yaz: 'Yazarak öğren', kagit: 'Çalışma kâğıdı', gramer: 'Dil bilgisi (hızlı kontrol)', pdf: '📄 Kâğıdı PDF olarak kaydetti', oyun: '🎮 Oyun', dinleme: '🎧 Dinleme', konusma: '🗣️ Konuşma (kendi değerlendirmesi)', karisik: '🎲 Karışık dil bilgisi', beyin: '🧠 Beyin boşaltma', eksik: '🎯 LGS sonrası Eksiğini çalış' };
  function eksikTur(oge) { return String(oge).indexOf('dil') === 0 ? 'Dil bilgisi' : 'Kelime ve okuma'; }
  var DK_AD = { d1: '1. dinleme (kutudan seç)', d2: '2. dinleme (eksik kelime)', d3: '3. dinleme (doğru cevap)', a: 'Kendini anlat', b: 'Resme bak, söyle', c: 'Seç ve söyle', d: 'Konuşmayı tamamla' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Türk kalbi (14.12.2026): mesaj metninde ve tepkide ':turkkalbi:' diye saklanır, resim olarak gösterilir
  var TK = ':turkkalbi:', TK_IMG = '<img class="eh-emo" src="/ortak/emoji/turk-kalbi.png?v=2" alt="Türk kalbi" title="Türk kalbi">';
  function emo(s) { return esc(s).split(TK).join(TK_IMG); }
  function emoAd(t) { return t === TK ? 'Türk kalbi' : t; }
  // 👨‍🏫 Öğretmen hesabı (okul no 9000; LGS'de düzey başına 9005-9008; araclar/ogretmen_hesabi_sema.sql): öğrenci sayımlarına girmez,
  // listelerde "👨‍🏫 Öğretmen hesabım" süzgecinde ayrı görünür. Şubesi "<düzey>Ö".
  var OGR_HESAP = /^900[0-9]$/, OGR_AD = '👨‍🏫 Öğretmen hesabım';
  function benim(x) { return OGR_HESAP.test(String(x && typeof x === 'object' ? x.no : x).replace(/^0+(?=\d)/, '')); }
  // 🌍 Dışarıdan öğrenciler (22.12.2026; başvuru: /takip/, araclar/dis_ogrenci_sema.sql): numara 80001-89999, şube "6Z".
  // Elle eklenenlerin numarası başka olabilir (24.12.2026, dis_ogrenci_ekle_no); onları şubesi ("6Z") ayırır.
  // Sınıf listelerine, sayımlara, toplu mesaja girmez; "🌍 Dışarıdan" süzgecinde ayrı görünür.
  var DIS_AD = '🌍 Dışarıdan';
  function disari(x) {
    var o = x && typeof x === 'object' ? x : null, n = noSade(o ? o.no : x);
    return /^8[0-9]{4}$/.test(n) || !!(o && disSube(o.sinif || o.sube)) || OGRENCI.some(function (k) { return disSube(k.sinif) && noSade(k.no) === n; });
  }
  function disSube(sb) { return /^[5-8]Z$/.test(String(sb || '')); }
  function haric(x) { return benim(x) || disari(x); }   // sınıf sayımlarına girmeyenler
  function sinifYaz(sb) { return disSube(sb) ? '🌍 Dışarıdan · ' + sb.charAt(0) + '. sınıf' : sb || ''; }
  function sz(l, sec) { return l.filter(function (k) { return sec === 'benim' ? benim(k) : sec === 'dis' ? disari(k) : !haric(k) && (sec === 'hepsi' || k.sinif === sec); }); }   // sınıf süzgeci
  function szAd(q) { return q === 'hepsi' ? 'Bütün sınıflar' : q === 'diger' ? 'Sınıfı belirsiz' : q === 'benim' ? OGR_AD : q === 'dis' ? DIS_AD : sinifYaz(q); }
  function benimSube(sb) { return /^[5-8]Ö$/.test(String(sb || '')); }
  function rpc(fn, g) {
    return fetch(API + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON }, body: JSON.stringify(g || {}) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(function (t) { return t ? JSON.parse(t) : null; });
  }
  // ---------- 🖼 öğrenci fotoğrafları (yalnız öğretmen oturumuyla; sunucuda araclar/foto_sema.sql, yükleme Erayhocam/araclar/foto_yukle.py) ----------
  // Ad yazılan her yerde küçük fotoğraf (yoksa baş harfler); fareyle üstüne gelince büyür. Fotoğraflar sayfa açıkken bellekte durur, cihaza kaydedilmez.
  var FOTO = null, fotoIstendi = false, fotoBekle = false;
  function foto(no, ad, buyuk) {
    var h = String(ad || '').trim().split(/\s+/), bas = ((h[0] || '').charAt(0) + (h.length > 1 ? h[h.length - 1].charAt(0) : '')).toLocaleUpperCase('tr');
    return '<span class="og-foto' + (buyuk ? ' buyuk' : '') + '" data-fno="' + esc(noSade(no)) + '" aria-hidden="true">' + esc(bas) + '</span>';
  }
  function kisi(no, ad, ic) { return '<span class="og-kisi">' + foto(no, ad) + '<span>' + ic + '</span></span>'; }
  function fotoDoldur() {
    if (!FOTO) return;
    document.querySelectorAll('.og-foto[data-fno]:not(.dolu):not(.yok)').forEach(function (el) {
      var f = FOTO[el.dataset.fno];
      if (f) { el.style.backgroundImage = 'url(data:image/jpeg;base64,' + f + ')'; el.textContent = ''; el.classList.add('dolu'); } else el.classList.add('yok');
    });
  }
  function fotoYukle() {
    if (FOTO || fotoIstendi || !token) return;
    fotoIstendi = true;
    rpc('ogretmen_fotolar', { p_token: token }).then(function (d) { if (d && token) { FOTO = d; fotoDoldur(); } }).catch(function () {}).then(function () { fotoIstendi = false; });
  }
  // fareyle fotoğrafın üstüne gelince yanında büyük hâli (tablo kutuları kaydırmalı olduğu için sayfanın üstünde ayrı öğe)
  var $onizle = null;
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest('.og-foto.dolu');
    if (!el) { if ($onizle) $onizle.classList.remove('acik'); return; }
    if (!$onizle) { $onizle = document.createElement('div'); $onizle.id = 'og-foto-onizle'; document.body.appendChild($onizle); }
    var r = el.getBoundingClientRect(), x = r.right + 12, y = r.top + r.height / 2 - 96;
    if (x + 150 > innerWidth - 8) x = r.left - 162;
    $onizle.style.left = Math.max(8, x) + 'px'; $onizle.style.top = Math.min(Math.max(8, y), innerHeight - 200) + 'px';
    $onizle.style.backgroundImage = el.style.backgroundImage; $onizle.classList.add('acik');
  });
  window.addEventListener('scroll', function () { if ($onizle) $onizle.classList.remove('acik'); }, { passive: true });
  new MutationObserver(function () {
    if ($onizle) $onizle.classList.remove('acik');
    if (!FOTO || fotoBekle) return;
    fotoBekle = true; requestAnimationFrame(function () { fotoBekle = false; fotoDoldur(); });
  }).observe($app, { childList: true, subtree: true });
  function tarih(z) {
    if (!z) return '—';
    var d = new Date(z), simdi = new Date(), fark = (simdi - d) / 86400000;
    var saat = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    if (fark < 1 && d.getDate() === simdi.getDate()) return 'Bugün ' + saat;
    if (fark < 2) return 'Dün ' + saat;
    return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' ' + saat;
  }
  function ogeAdi(k) {
    var t = TEMA[k.tema]; if (!t) return k.oge;
    if (k.etkinlik === 'kagit' || k.etkinlik === 'pdf') { var s = t.kagitlar.filter(function (x) { return x.id === k.oge; })[0]; return s ? s.baslik + (s.ad ? ' · ' + s.ad : '') : k.oge; }
    if (k.etkinlik === 'oyun') return '🎮 ' + (OYUN_AD[k.oge] || k.oge);
    if (k.etkinlik === 'dinleme' || k.etkinlik === 'konusma') return DK_AD[k.oge] || k.oge;
    if (k.etkinlik === 'gramer') { var g = (t.gramer || [])[+String(k.oge).replace('g', '')]; return g ? g.tr : k.oge; }
    if (k.etkinlik === 'eksik') return eksikTur(k.oge);
    if (k.etkinlik === 'karisik') return k.oge === 'zaman' ? 'Zaman karıştırma' : 'Karışık 10';
    if (k.oge === 'hepsi') return 'Karışık tekrar';
    var c = t.kategoriler[+String(k.oge).replace('k', '')]; return c ? c.cat : k.oge;
  }
  function temaAdi(kod) { var t = TEMA[kod]; return t ? t.sinif + '. sınıf · T' + t.no + ' ' + t.title : kod; }
  function oturumBitti() { token = null; FOTO = null; try { sessionStorage.removeItem('eh-og-token'); } catch (e) {} girisGoster('Oturum süresi doldu; yeniden giriş yap.'); }
  function menuCiz() {
    $menu.innerHTML = token ? '<a href="#" id="m-sifre" class="eh-gizle-dar">Şifre değiştir</a><a href="#" id="m-cik" class="eh-vurgu">Çıkış</a>' : '';
    if (!token) return;
    document.getElementById('m-cik').onclick = function (e) { e.preventDefault(); rpc('ogretmen_cikis', { p_token: token }).catch(function () {}); token = null; FOTO = null; try { sessionStorage.removeItem('eh-og-token'); } catch (x) {} menuCiz(); girisGoster(); };
    document.getElementById('m-sifre').onclick = function (e) { e.preventDefault(); sifreGoster(); };
  }

  function girisGoster(mesaj) {
    menuCiz(); sekmeCiz(null);
    $app.innerHTML = '<form class="cl-panel eh-cam" id="gf" style="max-width:420px;margin:40px auto 0" novalidate><h2>Öğretmen girişi</h2>' +
      '<p>Öğrencilerin alıştırma kayıtlarını görmek için şifreni gir.</p>' +
      '<label class="cl-alan"><span>Şifre</span><input id="gs" type="password" autocomplete="current-password"></label>' +
      '<div id="gh" class="cl-hata"' + (mesaj ? '' : ' hidden') + '>' + esc(mesaj || '') + '</div>' +
      '<div class="cl-dugmeler"><button class="cl-dugme" id="gb" type="submit">Giriş</button></div></form>';
    document.getElementById('gs').focus();
    document.getElementById('gf').onsubmit = function (e) {
      e.preventDefault();
      var s = document.getElementById('gs').value, h = document.getElementById('gh'), b = document.getElementById('gb');
      if (!s) return; b.disabled = true;
      rpc('ogretmen_giris', { p_sifre: s }).then(function (r) {
        if (r && r !== 'kilit') { token = r; try { sessionStorage.setItem('eh-og-token', r); localStorage.setItem('eh-sayma', '1'); } catch (x) {} menuCiz(); return ana(); }
        h.textContent = r === 'kilit' ? 'Çok fazla hatalı deneme. 15 dakika sonra yeniden dene.' : 'Şifre hatalı.'; h.hidden = false;
      }).catch(function () { h.textContent = 'Bağlantı kurulamadı.'; h.hidden = false; }).then(function () { b.disabled = false; });
    };
  }

  function sifreGoster() {
    $app.innerHTML = '<form class="cl-panel eh-cam" id="sf" style="max-width:420px;margin:30px auto 0" novalidate><h2>Şifre değiştir</h2>' +
      '<label class="cl-alan"><span>Şu anki şifre</span><input id="s1" type="password" autocomplete="current-password"></label>' +
      '<label class="cl-alan"><span>Yeni şifre (en az 12 karakter)</span><input id="s2" type="password" autocomplete="new-password"></label>' +
      '<label class="cl-alan"><span>Yeni şifre (tekrar)</span><input id="s3" type="password" autocomplete="new-password"></label>' +
      '<div id="sh" class="cl-hata" hidden></div><div class="cl-dugmeler"><button class="cl-dugme" type="submit">Kaydet</button><a class="cl-dugme ikincil" href="#" id="sg">Vazgeç</a></div></form>';
    document.getElementById('sg').onclick = function (e) { e.preventDefault(); ana(); };
    document.getElementById('sf').onsubmit = function (e) {
      e.preventDefault();
      var a = document.getElementById('s1').value, b = document.getElementById('s2').value, c = document.getElementById('s3').value, h = document.getElementById('sh');
      if (b.length < 12) { h.textContent = 'Yeni şifre en az 12 karakter olmalı.'; h.hidden = false; return; }
      if (b !== c) { h.textContent = 'Yeni şifreler aynı değil.'; h.hidden = false; return; }
      rpc('ogretmen_sifre_degistir', { p_token: token, p_eski: a, p_yeni: b }).then(function (ok) {
        if (ok) { $app.innerHTML = '<div class="cl-panel eh-cam" style="max-width:420px;margin:30px auto 0"><h2>Şifre değişti ✓</h2><div class="cl-dugmeler"><a class="cl-dugme" href="#" id="dn">Devam</a></div></div>'; document.getElementById('dn').onclick = function (x) { x.preventDefault(); ana(); }; }
        else { h.textContent = 'Şu anki şifre hatalı ya da oturum süresi doldu.'; h.hidden = false; }
      });
    };
  }

  function ana() {
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    return Promise.all([fetch('/calisma/veri/temalar.json?v=2').then(function (r) { return r.json(); }), rpc('ogretmen_ozet', { p_token: token })]).then(function (r) {
      r[0].forEach(function (t) { TEMA[t.kod] = t; });
      if (r[1] === null) return oturumBitti();
      OGRENCI = r[1]; yonlendir(); fotoYukle();
    }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
  }

  function liste() {
    var ogr = OGRENCI.filter(function (o) { return !haric(o); });
    var siniflar = Array.from(new Set(ogr.map(function (o) { return o.sinif; }).filter(Boolean))).sort();
    if (ogr.some(function (o) { return !o.sinif; })) siniflar.push('diger');
    if (OGRENCI.some(disari)) siniflar.push('dis');
    if (OGRENCI.some(benim)) siniflar.push('benim');
    var l = sinifFiltre === 'benim' ? OGRENCI.filter(benim) : sinifFiltre === 'dis' ? OGRENCI.filter(disari) : ogr.filter(function (o) { return sinifFiltre === 'hepsi' || (sinifFiltre === 'diger' ? !o.sinif : o.sinif === sinifFiltre); });
    l.sort(function (a, b) {
      if (siralama === 'ad') return String(a.ad).localeCompare(String(b.ad), 'tr');
      if (siralama === 'kayit') return (b.kayit || 0) - (a.kayit || 0);
      if (siralama === 'ort') return (b.ort || -1) - (a.ort || -1);
      if (siralama === 'pdf') return (b.pdf || 0) - (a.pdf || 0);
      return String(b.son || '').localeCompare(String(a.son || ''));
    });
    var calisan = l.filter(function (o) { return o.kayit > 0; }).length, hafta = l.filter(function (o) { return o.hafta > 0; }).length;
    var toplam = l.reduce(function (s, o) { return s + (o.kayit || 0); }, 0);
    $app.innerHTML = alistirmaSekme('ogr') + '<div class="cl-baslik"><h1>✏️ Alıştırma takibi</h1><p>Öğrencilerin kelime etkinlikleri ve çalışma kâğıtları. Bir öğrenciye dokun, ayrıntısını gör.</p></div>' +
      '<div class="og-ozet"><div class="eh-cam"><b>' + calisan + '</b><span>çalışmış öğrenci</span></div><div class="eh-cam"><b>' + hafta + '</b><span>bu hafta çalışan</span></div>' +
      '<div class="eh-cam"><b>' + toplam + '</b><span>toplam etkinlik</span></div><div class="eh-cam"><b>' + l.length + '</b><span>öğrenci</span></div></div>' +
      '<div class="og-filtre">' + ['hepsi'].concat(siniflar).map(function (s) { return '<button data-s="' + esc(s) + '" class="' + (s === sinifFiltre ? 'on' : '') + '">' + esc(szAd(s)) + '</button>'; }).join('') +
      '</div>' +
      '<div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th data-o="ad">Öğrenci</th><th>Sınıf</th><th data-o="son">Son çalışma</th><th>Bu hafta</th><th data-o="kayit">Toplam</th><th data-o="ort">Ort. başarı</th><th>Tema</th><th data-o="pdf" title="Kâğıt üzerinde çalışmak için PDF olarak kaydettiği çalışma kâğıdı sayısı">📄 PDF</th></tr></thead><tbody>' +
      l.map(function (o) {
        return '<tr class="tik" data-no="' + esc(o.no) + '"><td>' + kisi(o.no, o.ad, '<b>' + esc(o.ad) + '</b> <span class="sol">' + esc(o.no) + '</span>' + msDugme(o.no, o.ad, o.sinif)) + '</td><td>' + (esc(sinifYaz(o.sinif)) || '<span class="sol">—</span>') + '</td><td>' + tarih(o.son) + '</td>' +
          '<td>' + (o.hafta || '') + '</td><td>' + (o.kayit || '') + '</td><td>' + (o.ort != null ? '%' + o.ort : '') + '</td><td>' + (o.tema_sayisi || '') + '</td><td>' + (o.pdf || '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    $app.querySelectorAll('.og-filtre button[data-s]').forEach(function (b) { b.onclick = function () { sinifFiltre = b.dataset.s; liste(); }; });
    $app.querySelectorAll('th[data-o]').forEach(function (th) { th.onclick = function () { siralama = th.dataset.o; liste(); }; });
    $app.querySelectorAll('tr.tik').forEach(function (tr) { tr.onclick = function () { git('/ogrenci/' + tr.dataset.no); }; });
  }

  // ---------- 📊 Sınav Analizi (31.12.2026 yeni düzen; sunucuda araclar/analiz_sema.sql) ----------
  // #/analiz: şube kartları · #/analiz/sube/<şube>[/genel|/kazanim]: öğrenciler, genel analiz, kazanımlar · #/analiz/ogrenci/<no>[/deneme|/okul|/konu]: öğretmene özel öğrenci sayfası.
  // Görünüm sade cam, tek vurgu mavi; her denemenin sabit rengi (veli portalıyla aynı, sıraya göre) yalnız küçük noktada. Netin yeşili/kırmızısı: okul ortalamasının üstü/altı.
  var SN = null, SN_DET = {}, SN_SIRA = 'ad', SN_DEN = null;
  var SN_RENK = ['#1d5fc4', '#b04a12', '#7a35c4', '#007a9c', '#8a6400', '#a3237f'], SN_MAVI = '#2b7de9', SN_ACIK = '#9cc3f5', SN_GRI = '#94a3b8';
  function sayi(n) { if (n == null || n === '') return '—'; var v = Math.round(Number(n) * 100) / 100; return String(v).replace('.', ','); }
  function snSay(x) { return x == null || x === '' || isNaN(Number(x)) ? null : Number(x); }
  function snOrt(l) { l = l.filter(function (x) { return x != null; }); return l.length ? l.reduce(function (a, b) { return a + b; }, 0) / l.length : null; }
  function snRenk(e) { return SN_RENK[(Math.max(1, Number(e.sira) || 1) - 1) % SN_RENK.length]; }
  function snKisa(e) {   // tg3 → TG-3, sk3 → SK-3; "Süreç Değerlendirme 2. Sınav" → SD-2
    if (/^Süreç/.test(e.ad || '')) return 'SD-' + ((/(\d+)/.exec(e.ad) || [])[1] || e.sira);
    var m = /^([a-zçğıöşü]+)-?(\d+)$/i.exec(e.id || ''); return m ? m[1].toLocaleUpperCase('tr') + '-' + m[2] : 'D-' + (e.sira || '?');
  }
  function snBant(y) { return y == null ? 'yok' : y >= 85 ? 'b4' : y >= 70 ? 'b3' : y >= 50 ? 'b2' : 'b1'; }   // 100'lük puan
  function snNet(e) { var n = snSay(e.net), o = snSay(e.okul_ort); return n == null || o == null ? '' : n >= o ? 'ust' : 'alt'; }
  function snOkulKisa(ad) { return /Seçmeli/.test(ad) ? 'Seçmeli' : /Dinleme/.test(ad) ? 'Dinleme' : /Konuşma/.test(ad) ? 'Konuşma' : ((/^(\d+\.)/.exec(ad) || [])[1] || '') + ' Yazılı'; }
  function snGirdi(o) { return o.d.filter(function (e) { return e.katildi; }); }
  function snDenOrt(o) { return snOrt(snGirdi(o).map(function (e) { return snSay(e.net); })); }
  function snFark(o) { var g = snGirdi(o), n = g.length; return n < 2 ? null : snSay(g[n - 1].net) - snSay(g[n - 2].net); }
  function snIk(ad) {
    var y = { ogrenci: '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6M16 5.2a3.2 3.2 0 0 1 0 5.8M18 14.8c2 .8 3.2 2.6 3.6 5.2"/>', genel: '<path d="M4 20V11M10 20V4M16 20v-7M22 20H2"/>',
      hedef: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>', ozet: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8.5h8M8 12.5h8M8 16.5h5"/>',
      deneme: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 2.5h6V6H9zM8.5 11l1.2 1.2L12 10M8.5 16l1.2 1.2L12 15M14.5 11.5h1.5M14.5 16.5h1.5"/>', okul: '<path d="M12 3 2 8l10 5 10-5-10-5Z"/><path d="M6 10.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-5.5M22 8v6"/>',
      geri: '<path d="M15 5l-7 7 7 7"/>', ileri: '<path d="M9 5l7 7-7 7"/>', yenile: '<path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6"/>', sira: '<path d="M7 4v16M7 20l-3-3M7 20l3-3M13 6h8M13 11h6M13 16h4"/>' };
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + y[ad] + '</svg>';
  }
  function snDugme(r, ikon, yazi, ek) { return '<button type="button" class="sn-dugme ' + (ek || '') + '" data-sn="' + esc(r) + '">' + (ikon ? snIk(ikon) : '') + '<span>' + yazi + '</span></button>'; }
  function snKutu(ikon, baslik, alt, ic, renk) {
    return '<section class="sn-kutu"' + (renk ? ' style="--r:' + renk + '"' : '') + '><h2>' + snIk(ikon) + '<span>' + baslik + '</span></h2>' + (alt ? '<p class="sn-alt">' + alt + '</p>' : '') + '<div class="sn-ic">' + ic + '</div></section>';
  }
  function snCubuk(deger, enCok, renk, isaret) {   // isaret: okul ortalamasının yeri (dik çizgi)
    var y = function (v) { return Math.max(0, Math.min(100, 100 * v / enCok)); };
    return '<span class="sn-cubuk"><i style="width:' + y(deger || 0) + '%;background:' + renk + '"></i>' + (isaret == null ? '' : '<b style="left:' + y(isaret) + '%"></b>') + '</span>';
  }
  function snBantRenk(y) { return { b4: '#34a566', b3: '#34a566', b2: '#e0a33a', b1: '#e36a6a', yok: '#94a3b8' }[snBant(y)]; }
  function snBagla() {   // tıklanan her şey: data-sn = adres; data-snsek = aynı ekranda sekme (Geri tuşunu doldurmaz)
    $app.querySelectorAll('[data-sn]').forEach(function (b) { b.onclick = function (e) { if (e.target.closest('[data-mesajkisi]')) return; git(b.dataset.sn); }; });
    $app.querySelectorAll('[data-snsek]').forEach(function (b) {
      b.onclick = function () { var y = window.scrollY; history.replaceState(history.state, '', adres(b.dataset.snsek)); yonlendir(); window.scrollTo(0, y); };
    });
    $app.querySelectorAll('[data-snyenile]').forEach(function (b) { b.onclick = function () { SN = null; SN_DET = {}; yonlendir(); }; });
  }
  function snYukle(sonra) {
    if (SN) return sonra();
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    var r = rota();
    Promise.all([rpc('ogretmen_sonuclar', { p_token: token }), rpc('ogretmen_sinav_analizi', { p_token: token })]).then(function (c) {
      if (c[0] === null || c[1] === null) return oturumBitti();
      SN = { ogr: c[0].filter(function (o) { return !haric(o); }), A: c[1] };
      SN.ogr.forEach(function (o) { o.no = noSade(o.no); o.d = o.d || []; o.okul = o.okul || []; });
      SN.sube = Array.from(new Set(SN.ogr.map(function (o) { return o.sube; }).filter(Boolean))).sort(function (a, b) { return a.localeCompare(b, 'tr'); });
      if (rota() === r) sonra();
    }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
  }
  function snSube(s) { return SN.ogr.filter(function (o) { return s === 'hepsi' || o.sube === s; }); }
  function snDenemeler(L) {   // listedeki öğrencilerin denemeleri (sıra + ad: 5-6 ile 7'nin "3. deneme"si ayrı sınav)
    var g = {};
    L.forEach(function (o) { o.d.forEach(function (e) { var a = e.id + '|' + e.ad, x = g[a] || (g[a] = { a: a, id: e.id, ad: e.ad, sira: e.sira, tarih: e.tarih, soru: snSay(e.soru) || 10, l: [] }); x.l.push({ o: o, e: e }); }); });
    return Object.keys(g).map(function (a) { return g[a]; }).sort(function (a, b) { return a.sira - b.sira || a.ad.localeCompare(b.ad, 'tr'); });
  }
  function snDikkat(no) {   // sunucunun "dikkat" listesindeki nedenler
    var k = (SN.A.dikkat || []).filter(function (x) { return noSade(x.no) === no; })[0], n = [];
    if (!k) return n;
    if (k.son_katilmadi) n.push('Son denemeye girmedi');
    if (k.son_bos) n.push('İngilizceyi boş bıraktı');
    if (k.son_net != null && k.onceki_net != null && k.son_net - k.onceki_net <= -2) n.push('Neti düştü: ' + sayi(k.onceki_net) + ' → ' + sayi(k.son_net));
    return n;
  }
  function snOkulOrt(L, ad) { return snOrt(L.map(function (o) { var s = o.okul.filter(function (x) { return x.ad === ad; })[0]; return s ? snSay(s.puan) : null; })); }

  // ---------- şube kartları ----------
  function analiz() {
    snYukle(function () {
      var duzey = {}; SN.sube.forEach(function (s) { (duzey[s.charAt(0)] = duzey[s.charAt(0)] || []).push(s); });
      $app.innerHTML = '<div class="sn">' +
        '<div class="sn-bas"><div><h1>Sınav Analizi</h1><p>Bir şube seç; öğrencilerinin bütün sınav ve deneme sonuçları açılır.</p></div>' +
        '<button type="button" class="sn-dugme acik" data-snyenile>' + snIk('yenile') + '<span>Yenile</span></button></div>' +
        '<div class="sn-uclu">' + snDugme('/analiz/sube/hepsi', 'ogrenci', 'Bütün Öğrenciler', 'buyuk') + snDugme('/analiz/sube/hepsi/genel', 'genel', 'Şubeleri Karşılaştır', 'buyuk') + snDugme('/analiz/sube/hepsi/kazanim', 'hedef', 'Bütün Kazanımlar', 'buyuk') + '</div>' +
        Object.keys(duzey).sort().map(function (d) {
          return '<h2 class="sn-serit">' + d + '. Sınıflar</h2><div class="sn-subeler">' + duzey[d].map(function (s) {
            var L = snSube(s), D = snDenemeler(L), son = D[D.length - 1], dk = L.filter(function (o) { return snDikkat(o.no).length; }).length;
            var g = son ? son.l.filter(function (x) { return x.e.katildi; }) : [], ort = snOrt(g.map(function (x) { return snSay(x.e.net); })), ok = son ? snSay(son.l[0].e.okul_ort) : null;
            var don = snOrt(L.map(function (o) { return snSay(o.donem); }));
            return '<button type="button" class="sn-sube" data-sn="/analiz/sube/' + encodeURIComponent(s) + '"><span class="ad">' + esc(s) + '</span><span class="bilgi"><b class="kisi">' + L.length + ' öğrenci</b>' +
              '<span class="olcu"><span><small>Son deneme</small><b class="' + (ort == null || ok == null ? '' : ort >= ok ? 'ust' : 'alt') + '">' + sayi(ort) + '</b><i>/ ' + (son ? son.soru : 10) + ' net</i></span>' +
              '<span><small>Dönem puanı</small><b>' + (don == null ? '—' : Math.round(don)) + '</b>' + (don == null ? '' : '<i>/ 100</i>') + '</span></span>' +
              (dk ? '<span class="sn-uyari">⚠ ' + dk + ' öğrenciye dikkat</span>' : '') + '</span><span class="git">Öğrencileri Aç ' + snIk('ileri') + '</span></button>';
          }).join('') + '</div>';
        }).join('') + '<p class="sn-not">Son deneme: İngilizce bölümünün net ortalaması. <b class="ust">Yeşil</b> okul ortalamasının üstü, <b class="alt">kırmızı</b> altı.</p></div>';
      snBagla();
    });
  }

  // ---------- şube: öğrenciler / genel analiz / kazanımlar ----------
  function analizSube(s, sekme) {
    snYukle(function () {
      var L = snSube(s), hep = s === 'hepsi', ad = hep ? 'Bütün Şubeler' : s, kok = '/analiz/sube/' + encodeURIComponent(s), ek = sekme ? '/' + sekme : '';
      if (!L.length) { $app.innerHTML = '<div class="sn">' + snDugme('/analiz', 'geri', 'Şubeler', 'acik') + '<p class="sn-bos">Bu şubede sınav sonucu yok.</p></div>'; return snBagla(); }
      var sek = function (k, ikon, b, alt) { var on = (sekme || '') === k; return '<button type="button" role="tab" aria-selected="' + on + '" class="' + (on ? 'on' : '') + '" data-snsek="' + kok + (k ? '/' + k : '') + '">' + snIk(ikon) + '<span><b>' + b + '</b><small>' + alt + '</small></span></button>'; };
      $app.innerHTML = '<div class="sn">' +
        '<div class="sn-gez">' + snDugme('/analiz', 'geri', 'Şubeler', 'acik') + ['hepsi'].concat(SN.sube).map(function (x) {
          return '<button type="button" class="sn-hap' + (x === s ? ' on' : '') + '" data-snsek="/analiz/sube/' + encodeURIComponent(x) + ek + '"' + (x === s ? ' aria-current="true"' : '') + '>' + (x === 'hepsi' ? 'Hepsi' : esc(x)) + '</button>'; }).join('') + '</div>' +
        '<div class="sn-bas"><div><h1>' + esc(ad) + '</h1><p>' + L.length + ' öğrenci</p></div></div>' +
        '<div class="sn-sekme" role="tablist">' + sek('', 'ogrenci', 'Öğrenciler', 'Tek tek sonuçlar') + sek('genel', 'genel', 'Genel Analiz', hep ? 'Şube karşılaştırması' : 'Ortalamalar, dikkat') + sek('kazanim', 'hedef', 'Kazanımlar', 'Zorlanılan konular') + '</div>' +
        (sekme === 'genel' ? snGenel(s, L) : sekme === 'kazanim' ? snKazanim(s) : snListe(s, L)) + '</div>';
      snBagla();
      $app.querySelectorAll('[data-snsira]').forEach(function (b) { b.onclick = function () { SN_SIRA = b.dataset.snsira; var y = window.scrollY; analizSube(s, sekme); window.scrollTo(0, y); }; });
    });
  }
  var SN_SIRALAR = { ad: 'Ada Göre', son: 'Son Deneme', ort: 'Deneme Ortalaması', donem: 'Dönem Puanı', dusen: 'En Çok Düşen' };
  function snSirala(L, D) {
    var son = D.length ? D[D.length - 1].sira : 0, v = {
      son: function (o) { var e = o.d.filter(function (x) { return x.sira === son && x.katildi; })[0]; return e ? snSay(e.net) : null; },
      ort: snDenOrt, donem: function (o) { return snSay(o.donem); }, dusen: function (o) { var f = snFark(o); return f == null ? null : -f; } }[SN_SIRA];
    return L.slice().sort(function (a, b) {
      var ada = String(a.ad).localeCompare(String(b.ad), 'tr'); if (!v) return ada;
      var x = v(a), y = v(b); return (x == null) - (y == null) || y - x || ada;
    });
  }
  function snListe(s, L) {
    var D = snDenemeler(L), hep = s === 'hepsi', okul = [];
    L.forEach(function (o) { o.okul.forEach(function (x) { if (okul.indexOf(x.ad) < 0) okul.push(x.ad); }); });
    var sirali = snSirala(L, D);
    var kutuD = function (e, g) {
      return '<span class="sn-kare" title="' + esc((e || g).ad) + (e && e.katildi ? ': ' + sayi(e.dogru) + ' doğru, ' + sayi(e.yanlis) + ' yanlış, ' + sayi(e.bos) + ' boş' : '') + '"><small class="den" style="--r:' + snRenk(e || g) + '">' + esc(snKisa(e || g)) + '</small>' +
        (e && e.katildi ? '<b class="' + snNet(e) + '">' + sayi(e.net) + '</b>' : '<b class="yok">' + (e ? 'Girmedi' : '—') + '</b>') + '</span>';
    };
    return '<div class="sn-anahtar">' + D.map(function (g) { return '<span style="--r:' + snRenk(g) + '"><b>' + esc(snKisa(g)) + '</b>' + esc(g.ad) + (g.tarih ? ' <i>' + esc(g.tarih) + '</i>' : '') + '</span>'; }).join('') + '</div>' +
      '<div class="sn-sirala"><b>' + snIk('sira') + 'Sırala</b>' + Object.keys(SN_SIRALAR).map(function (k) { return '<button type="button" class="' + (k === SN_SIRA ? 'on' : '') + '" aria-pressed="' + (k === SN_SIRA) + '" data-snsira="' + k + '">' + SN_SIRALAR[k] + '</button>'; }).join('') + '</div>' +
      '<div class="sn-liste">' + sirali.map(function (o, i) {
        var f = snFark(o), dk = snDikkat(o.no), kendi = hep ? o.d : D.map(function (g) { return o.d.filter(function (e) { return e.id === g.id && e.ad === g.ad; })[0] || { yok: g }; });
        return '<button type="button" class="sn-ogr" data-sn="/analiz/ogrenci/' + esc(o.no) + '"><span class="sira">' + (i + 1) + '</span>' + foto(o.no, o.ad) +
          '<span class="kim"><b>' + esc(o.ad) + '</b><small>' + (hep ? esc(o.sube) + ' · ' : '') + 'No ' + esc(o.no) + '</small>' + (dk.length ? '<span class="sn-uyari">⚠ ' + esc(dk[0]) + '</span>' : '') + '</span>' +
          '<span class="kareler">' + kendi.map(function (e) { return e.yok ? kutuD(null, e.yok) : kutuD(e); }).join('') +
            '<span class="sn-kare yon" title="Girdiği son iki denemenin net farkı"><small>Değişim</small><b class="' + (f == null ? 'yok' : f > 0 ? 'ust' : f < 0 ? 'alt' : '') + '">' + (f == null ? '—' : f > 0 ? '▲ ' + sayi(f) : f < 0 ? '▼ ' + sayi(-f) : '=') + '</b></span></span>' +
          (okul.length ? '<span class="kareler okul">' + okul.map(function (a) { var x = o.okul.filter(function (y) { return y.ad === a; })[0], p = x ? snSay(x.puan) : null; if (!x && (hep || /Seçmeli/.test(a))) return ''; return '<span class="sn-kare" title="' + esc(a) + '"><small>' + snOkulKisa(a) + '</small><b class="' + snBant(p) + '">' + sayi(p) + '</b></span>'; }).join('') +
            '<span class="sn-kare" title="Dönem puanı: Yazılı %50 + Dinleme %25 + Konuşma %25"><small class="koyu">Dönem</small><b class="' + snBant(o.donem) + '">' + (o.donem == null ? '—' : Math.round(o.donem)) + '</b></span>' + '</span>' : '') +
          '<span class="git">Aç ' + snIk('ileri') + '</span></button>';
      }).join('') + '</div>' +
      '<p class="sn-not">Deneme kutularında İngilizce neti yazar: <b class="ust">yeşil</b> okul ortalamasının üstü, <b class="alt">kırmızı</b> altı.' + (okul.length ? ' Okul puanları: <b class="b4">85 ve üstü</b> <b class="b3">70–84</b> <b class="b2">50–69</b> <b class="b1">50’nin altı</b>' : '') + '</p>';
  }
  function snGenel(s, L) {
    var hep = s === 'hepsi', D = snDenemeler(L);
    var den = D.slice().reverse().map(function (g) {   // en yeni üstte
      var sb = {}; g.l.forEach(function (x) { (sb[x.o.sube] = sb[x.o.sube] || []).push(x.e); });
      var satir = Object.keys(sb).sort().map(function (k) {
        var gir = sb[k].filter(function (e) { return e.katildi; }), ort = snOrt(gir.map(function (e) { return snSay(e.net); })), ok = snSay(sb[k][0].okul_ort), r = ort == null || ok == null ? '' : ort >= ok ? 'ust' : 'alt';
        var ic = '<span class="sb">' + esc(k) + '</span><span class="gr"><b>' + gir.length + '</b> / ' + sb[k].length + ' girdi</span>' + snCubuk(ort, g.soru, SN_MAVI, ok) + '<b class="net ' + r + '">' + sayi(ort) + '</b><span class="ok">okul ' + sayi(ok) + '</span>';
        return hep ? '<button type="button" class="sn-kar" data-sn="/analiz/sube/' + encodeURIComponent(k) + '/genel">' + ic + snIk('ileri') + '</button>' : '<div class="sn-kar">' + ic + '</div>';
      }).join('');
      var dag = '';
      if (!hep) {
        var N = g.l.filter(function (x) { return x.e.katildi; }).map(function (x) { return snSay(x.e.net); }), ar = [['0–2 net', -99, 0.2], ['2–5 net', 0.2, 0.5], ['5–8 net', 0.5, 0.8], ['8–10 net', 0.8, 99]];
        dag = N.length ? '<div class="sn-dagilim">' + ar.map(function (a) { var n = N.filter(function (v) { return v >= a[1] * g.soru && v < a[2] * g.soru; }).length; return '<span><b>' + n + '</b> öğrenci<small>' + a[0] + '</small></span>'; }).join('') + '</div>' : '';
      }
      return snKutu('deneme', esc(g.ad) + (g.tarih ? '<i>' + esc(g.tarih) + '</i>' : ''), '', satir + dag);
    }).join('');
    var okul = []; L.forEach(function (o) { o.okul.forEach(function (x) { if (okul.indexOf(x.ad) < 0) okul.push(x.ad); }); });
    var okulSube = hep ? SN.sube.filter(function (k) { return snSube(k).some(function (o) { return o.okul.length; }); }) : [s];
    var okulHtml = okul.length ? snKutu('okul', 'Okul Sınavları', 'Şube ortalamaları (100 üzerinden).', okulSube.map(function (k) {
      return '<div class="sn-okulsatir">' + (hep ? '<span class="sb">' + esc(k) + '</span>' : '') + '<span class="kareler okul">' + okul.map(function (a) {
        var p = snOkulOrt(snSube(k), a); return p == null ? '' : '<span class="sn-kare genis"><small>' + snOkulKisa(a) + '</small><b class="' + snBant(p) + '">' + sayi(Math.round(p * 10) / 10) + '</b></span>'; }).join('') + '</span></div>'; }).join('')) : '';
    var dk = L.map(function (o) { return [o, snDikkat(o.no)]; }).filter(function (x) { return x[1].length; });
    if (hep) dk.sort(function (a, b) { return a[0].sube.localeCompare(b[0].sube, 'tr') || a[0].ad.localeCompare(b[0].ad, 'tr'); });
    var dikkat = snKutu('hedef', 'Dikkat Edilmesi Gereken Öğrenciler <i>' + dk.length + '</i>', 'Son denemeye girmeyen, İngilizceyi boş bırakan ya da neti 2 ve daha çok düşenler. Dokununca sonuçları açılır.', dk.length ? '<div class="sn-dikkat">' + dk.map(function (x) {
        return '<button type="button" data-sn="/analiz/ogrenci/' + esc(x[0].no) + '">' + foto(x[0].no, x[0].ad) + '<span><b>' + esc(x[0].ad) + '</b>' + (hep ? '<small>' + esc(x[0].sube) + '</small>' : '') + x[1].map(function (n) { return '<span class="sn-uyari">' + esc(n) + '</span>'; }).join('') + '</span>' + snIk('ileri') + '</button>'; }).join('') + '</div>' : '<p class="sn-bos">Dikkat gerektiren bir durum yok. 👏</p>', '#b45309'), karsi = '<h2 class="sn-serit">Denemeler <small>İngilizce net ortalaması · dik çizgi okul ortalaması</small></h2><div class="sn-ikili">' + (den || '<p class="sn-bos">Deneme sonucu yok.</p>') + '</div>' + okulHtml;
    return hep ? karsi + dikkat : dikkat + karsi;   // bütün şubelerde önce karşılaştırma, tek şubede önce öğrenciler
  }
  function snKazanim(s) {
    var secili = function (x) { return s === 'hepsi' || x.sube === s; }, K = {}, R = {};
    SN.A.konular.filter(function (x) { return secili(x) && !/belirtilmemi/i.test(x.konu); }).forEach(function (x) {
      var a = x.kaynak + '|' + x.sinav + '|' + x.konu, k = K[a] || (K[a] = { konu: x.konu, sinav: x.sinav, kaynak: x.kaynak, h: 0, n: 0, sb: [] });
      k.h += x.hatali; k.n += x.ogrenci; if (k.sb.indexOf(x.sube) < 0) k.sb.push(x.sube);
    });
    SN.A.rapor.filter(secili).forEach(function (x) { var a = x.kod + '|' + x.ad, r = R[a] || (R[a] = { ad: x.ad, kod: x.kod, t: 0, n: 0 }); r.t += Number(x.ort) * x.n; r.n += x.n; });
    var KL = Object.keys(K).map(function (a) { return K[a]; }).filter(function (k) { return k.n >= 3; }).sort(function (a, b) { return b.h / b.n - a.h / a.n || b.h - a.h; }).slice(0, 20);
    var RL = Object.keys(R).map(function (a) { var r = R[a]; r.y = Math.round(r.t / r.n); return r; }).sort(function (a, b) { return a.y - b.y; });
    var satir = function (i, ad, alt, y, basari, sag) { return '<div class="sn-konu"><span class="no">' + (i + 1) + '</span><span class="ad"><b>' + esc(ad) + '</b><small>' + alt + '</small>' + snCubuk(y, 100, snBantRenk(basari)) + '</span><span class="yuz ' + snBant(basari) + '">%' + y + '<small>' + sag + '</small></span></div>'; };
    return '<div class="sn-ikili">' +
      snKutu('hedef', 'En Çok Zorlanılan Konular', 'Denemelerde ve kazanım takip sınavında, o konunun sorusunu yanlış ya da boş bırakan öğrencilerin oranı.', KL.length ? KL.map(function (k, i) { var y = Math.round(100 * k.h / k.n); return satir(i, k.konu, esc(k.sinav) + (s === 'hepsi' ? ' · ' + esc(k.sb.join(', ')) : ''), y, 100 - y, k.h + ' / ' + k.n + ' öğrenci'); }).join('') : '<p class="sn-bos">Bu şube için konu bilgisi yok.</p>', '#b91c1c') +
      snKutu('okul', 'Yazılı Kazanımları', 'Yazılıdaki başarı ortalaması, en zayıftan başlayarak.', RL.length ? RL.map(function (r, i) { return satir(i, r.ad, esc(r.kod || ''), r.y, r.y, r.n + ' öğrenci'); }).join('') : '<p class="sn-bos">Bu şubenin yazılı kazanımları sistemde yok.</p>') + '</div>';
  }

  // ---------- öğrenci: öğretmene özel sonuç ve analiz sayfası ----------
  function analizOgrenci(no, sekme) {
    no = noSade(no);
    snYukle(function () {
      if (SN_DET[no]) return snOgrenci(SN_DET[no], sekme);
      $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
      var r = rota();
      rpc('ogretmen_sonuc', { p_token: token, p_no: no }).then(function (d) {
        if (d === null) return oturumBitti();
        SN_DET[no] = d; if (rota() === r) snOgrenci(d, sekme);
      }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    });
  }
  function snSiraYeri(L, deger, ben) { var v = L.map(deger).filter(function (x) { return x != null; }), b = deger(ben); return b == null || v.length < 2 ? '' : (v.filter(function (x) { return x > b; }).length + 1) + '. / ' + v.length; }
  function snOgrenci(V, sekme) {
    var no = noSade(V.no), o = SN.ogr.filter(function (x) { return x.no === no; })[0], k = V.k || {};
    if (!o) {
      $app.innerHTML = '<div class="sn">' + snDugme('/analiz', 'geri', 'Şubeler', 'acik') + '<p class="sn-bos">Bu öğrencinin henüz sınav ya da deneme sonucu yok.</p></div>'; return snBagla();
    }
    var sinif = snSube(o.sube), sirali = snSirala(sinif, snDenemeler(sinif)), i = sirali.indexOf(o), once = sirali[i - 1], sonra = sirali[i + 1];
    var kok = '/analiz/ogrenci/' + no, D = (k.denemeler || []).slice().sort(function (a, b) { return a.sira - b.sira; }), R = k.donem_raporu || null;
    var T = (Array.isArray(k.kazanimlar) ? [k] : []).concat(k.gecmis || []);
    var komsu = function (x, yon) { return x ? '<button type="button" class="sn-dugme acik komsu" data-snsek="/analiz/ogrenci/' + x.no + (sekme ? '/' + sekme : '') + '" aria-label="' + (yon < 0 ? 'Önceki öğrenci: ' : 'Sonraki öğrenci: ') + esc(x.ad) + '">' + (yon < 0 ? snIk('geri') : '') + '<span>' + esc(x.ad) + '</span>' + (yon > 0 ? snIk('ileri') : '') + '</button>' : ''; };
    var sek = function (a, ikon, b, alt) { var on = (sekme || '') === a; return '<button type="button" role="tab" aria-selected="' + on + '" class="' + (on ? 'on' : '') + '" data-snsek="' + kok + (a ? '/' + a : '') + '">' + snIk(ikon) + '<span><b>' + b + '</b><small>' + alt + '</small></span></button>'; };
    $app.innerHTML = '<div class="sn">' +
      '<div class="sn-gez">' + snDugme('/analiz/sube/' + encodeURIComponent(o.sube), 'geri', esc(o.sube) + ' Öğrencileri', 'acik') + '<span class="bosluk"></span>' + komsu(once, -1) + komsu(sonra, 1) + '</div>' +
      '<div class="sn-kimlik">' + foto(no, o.ad, true) + '<div class="kim"><h1>' + esc(o.ad) + '</h1><p><b>' + esc(o.sube) + '</b><b>No ' + esc(no) + '</b></p></div>' +
      '<div class="dugmeler">' + snDugme('/ogrenci/' + no, 'genel', 'Sitedeki Çalışması', 'acik') + '<button type="button" class="sn-dugme acik" data-mesajkisi="' + esc(no) + '"><span>💌 Mesaj Gönder</span></button></div></div>' +
      '<div class="sn-sekme dort" role="tablist">' + sek('', 'ozet', 'Özet', 'Durum ve gidişat') + sek('deneme', 'deneme', 'Denemeler', snGirdi(o).length + ' denemeye girdi') + sek('okul', 'okul', 'Okul Sınavları', 'Yazılı, dinleme, konuşma') + sek('konu', 'hedef', 'Konular', 'Eksik ve güçlü') + '</div>' +
      (sekme === 'deneme' ? snOgrDeneme(o, D, sinif) : sekme === 'okul' ? snOgrOkul(R, T) : sekme === 'konu' ? snOgrKonu(D, R, T) : snOgrOzet(o, D, R, sinif)) + '</div>';
    snBagla();
    $app.querySelectorAll('[data-snden]').forEach(function (b) { b.onclick = function () { SN_DEN = b.dataset.snden; var y = window.scrollY; snOgrenci(V, 'deneme'); window.scrollTo(0, y); }; });
  }
  function snGrafik(D) {
    if (!D.length) return '';
    var dar = window.innerWidth < 640, W = dar ? 360 : 520, H = 250, sol = 30, sag = 16, ust = 26, alt = 34, n = D.length;
    var enCok = Math.max.apply(null, D.map(function (e) { return snSay(e.soru) || 10; }));
    var x = function (i) { return n === 1 ? (sol + W - sag) / 2 : sol + 34 + i * (W - sol - sag - 68) / (n - 1); }, y = function (v) { return ust + (H - ust - alt) * (1 - Math.max(0, v) / enCok); };
    var yol = function (f) { var p = []; D.forEach(function (e, i) { var v = f(e); if (v != null) p.push(x(i).toFixed(1) + ',' + y(v).toFixed(1)); }); return p.join(' '); };
    var net = function (e) { return e.katildi ? snSay(e.net) : null; };
    return '<svg class="sn-grafik" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Deneme netleri: ' + esc(D.map(function (e) { return snKisa(e) + ' ' + (e.katildi ? sayi(e.net) : 'girmedi'); }).join(', ')) + '">' +
      [0, .25, .5, .75, 1].map(function (o) { var v = o * enCok; return '<line x1="' + sol + '" x2="' + (W - sag) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#dfe5ee"/>' + '<text x="' + (sol - 7) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11.5" fill="#5f6b7d">' + sayi(v) + '</text>'; }).join('') +
      '<polyline points="' + yol(function (e) { return snSay(e.okul_ort); }) + '" fill="none" stroke="#64748b" stroke-width="2.2" stroke-dasharray="7 5"/>' +
      '<polyline points="' + yol(function (e) { return snSay(e.sube_ort); }) + '" fill="none" stroke="#d99a3c" stroke-width="2.2" stroke-dasharray="2 5" stroke-linecap="round"/>' +
      '<polyline points="' + yol(net) + '" fill="none" stroke="' + SN_MAVI + '" stroke-width="3.2" stroke-linejoin="round"/>' +
      D.map(function (e, i) {
        var v = net(e);
        return (v == null ? '<text x="' + x(i) + '" y="' + (y(0) - 8) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#b91c1c">girmedi</text>'
          : '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="6.5" fill="' + SN_MAVI + '" stroke="#fff" stroke-width="2.5"/><text x="' + x(i) + '" y="' + (y(v) - 13) + '" text-anchor="middle" font-size="15.5" font-weight="800" fill="#14264a" stroke="#fff" stroke-width="4" paint-order="stroke">' + sayi(v) + '</text>') +
          '<text x="' + x(i) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="13.5" font-weight="700" fill="#42506a">' + esc(snKisa(e)) + '</text>';
      }).join('') + '</svg><div class="sn-aciklama"><span><i style="border-top:4px solid ' + SN_MAVI + '"></i>Öğrencinin neti</span><span><i style="border-top:3px dotted #d99a3c"></i>Şube ortalaması</span><span><i style="border-top:3px dashed #64748b"></i>Okul ortalaması</span></div>';
  }
  function snYorumlar(o, D, R) {   // öğretmen için durum cümleleri: [iyi/kotu/bilgi, metin]; yalnız sayılardan çıkan sonuçlar
    var c = [], G = D.filter(function (e) { return e.katildi; }), n = G.length, f = snFark(o), top = 0, bos = 0, yan = 0;
    if (f != null) c.push(f >= 1 ? ['iyi', 'Son denemede neti <b>' + sayi(f) + ' arttı</b> (' + sayi(G[n - 2].net) + ' → ' + sayi(G[n - 1].net) + ').'] : f <= -1 ? ['kotu', 'Son denemede neti <b>' + sayi(-f) + ' düştü</b> (' + sayi(G[n - 2].net) + ' → ' + sayi(G[n - 1].net) + ').'] : ['bilgi', 'Son iki denemede neti hemen hemen aynı (' + sayi(G[n - 2].net) + ' → ' + sayi(G[n - 1].net) + ').']);
    var kac = D.length - n; if (kac) c.push(['kotu', 'Sistemdeki ' + D.length + ' denemenin <b>' + kac + ' tanesine girmedi</b>.']);
    var ks = G.filter(function (e) { return snSay(e.sube_ort) != null; }), us = ks.filter(function (e) { return snSay(e.net) >= snSay(e.sube_ort); }).length;
    if (ks.length) c.push([us * 2 >= ks.length ? 'iyi' : 'kotu', 'Girdiği ' + ks.length + ' denemenin <b>' + us + ' tanesinde şube ortalamasının üstünde</b>.']);
    G.forEach(function (e) { top += snSay(e.soru) || 10; bos += snSay(e.bos) || 0; yan += snSay(e.yanlis) || 0; });
    if (top && bos / top >= .4) c.push(['kotu', 'Deneme sorularının <b>%' + Math.round(100 * bos / top) + '’ini boş bırakmış</b> (' + bos + ' / ' + top + '). Süre mi yetmiyor, İngilizceyi sona mı bırakıyor, sorulabilir.']);
    if (top && yan / top >= .5) c.push(['kotu', 'Deneme sorularının <b>%' + Math.round(100 * yan / top) + '’i yanlış</b> (' + yan + ' / ' + top + '). Tahminle işaretliyor olabilir; 3 yanlış 1 doğruyu götürüyor.']);
    var son = G[n - 1], ders = son && (son.dersler || []).filter(function (x) { return snSay(x.soru); });
    if (ders && ders.length > 2) {
      var oran = function (x) { return snSay(x.net) / snSay(x.soru); }, ing = ders.filter(function (x) { return /İngilizce/i.test(x.ad); })[0];
      if (ing) { var yer = ders.filter(function (x) { return oran(x) > oran(ing); }).length + 1; c.push([yer <= ders.length / 2 ? 'iyi' : 'kotu', 'Son denemede İngilizce, kendi dersleri arasında <b>' + ders.length + ' ders içinde ' + yer + '. sırada</b> (net oranına göre).']); }
    }
    var yaz = o.okul.filter(function (x) { return /Yazılı/.test(x.ad) && !/Seçmeli/.test(x.ad); })[0], ort = snDenOrt(o);
    if (yaz && n >= 2 && snSay(yaz.puan) >= 70 && ort < 4) c.push(['bilgi', 'Yazılısı iyi (' + sayi(yaz.puan) + ') ama deneme ortalaması düşük (' + sayi(ort) + ' net). Konuyu biliyor, <b>test sorusunda zorlanıyor</b> olabilir.']);
    if (R && R.beceriler && R.beceriler.length) {
      var b = R.beceriler.filter(function (x) { return snSay(x.yuzde) != null; }).sort(function (x, y) { return y.yuzde - x.yuzde; }), z = b[b.length - 1];
      if (b.length > 1 && b[0].yuzde > z.yuzde) c.push(['bilgi', 'Okul sınavlarında en güçlü becerisi <b>' + esc(b[0].ad) + ' (%' + b[0].yuzde + ')</b>, en zayıfı <b>' + esc(z.ad) + ' (%' + z.yuzde + ')</b>.']);
    }
    return c;
  }
  function snOgrOzet(o, D, R, sinif) {
    var kart = function (ad, deger, birim, sinifi, alt) { return '<div class="sn-olcum ' + sinifi + '"><small>' + ad + '</small><b>' + deger + (birim ? '<i>' + birim + '</i>' : '') + '</b><span>' + (alt || '&nbsp;') + '</span></div>'; };
    var son = snGirdi(o).slice(-1)[0], ort = snDenOrt(o), sy = function (f) { var x = snSiraYeri(sinif, f, o); return x ? 'Şubede ' + x : ''; };
    var ks = (son ? kart('Son Deneme · ' + esc(snKisa(son)), sayi(son.net), '/ ' + (son.soru || 10), snNet(son), sy(function (x) { var e = x.d.filter(function (y) { return y.id === son.id && y.katildi; })[0]; return e ? snSay(e.net) : null; })) : '') +
      (ort != null ? kart('Deneme Ort.', sayi(ort), 'net', '', sy(snDenOrt)) : '') +
      (o.donem != null ? kart('Dönem Puanı', sayi(o.donem), '', snBant(o.donem), sy(function (x) { return snSay(x.donem); })) : '') +
      o.okul.map(function (s) { return kart(/Seçmeli/.test(s.ad) ? 'Seçmeli Yazılı' : esc(s.ad), sayi(s.puan), '', snBant(snSay(s.puan)), sy(function (x) { var e = x.okul.filter(function (y) { return y.ad === s.ad; })[0]; return e ? snSay(e.puan) : null; })); }).join('');
    var Y = snYorumlar(o, D, R), im = { iyi: '✓', kotu: '!', bilgi: 'i' };
    return '<div class="sn-olcumler">' + ks + '</div><div class="sn-ikili">' +
      (D.length ? snKutu('genel', 'Denemelerdeki Gidişat', '', snGrafik(D)) : '') +
      (Y.length ? snKutu('ozet', 'Durum Özeti', '', '<ul class="sn-yorum">' + Y.map(function (y) { return '<li class="' + y[0] + '"><i>' + im[y[0]] + '</i><span>' + y[1] + '</span></li>'; }).join('') + '</ul>') : '') +
      '</div>' + (R && (R.beceriler || []).length ? snKutu('okul', 'Beceriler', 'Okul sınavlarına göre; dik çizgi şube ortalaması.', '<div class="sn-ikili">' + R.beceriler.map(snYuzde).join('') + '</div>') : '');
  }
  function snYuzde(x) {   // {ad, yuzde, sinif, kod?, puan?, tam?}
    var y = snSay(x.yuzde), s = snSay(x.sinif);
    return '<div class="sn-yuzde"><span class="ad"><b>' + esc(x.ad) + '</b>' + (x.kod || x.beceri ? '<small>' + esc([x.beceri, x.kod].filter(Boolean).join(' · ')) + '</small>' : '') + '</span>' + snCubuk(y, 100, snBantRenk(y), s) + '<b class="' + snBant(y) + '">' + (x.tam != null ? sayi(x.puan) + '<i>/' + sayi(x.tam) + '</i>' : '%' + sayi(y)) + '</b><span class="ok">şube ' + (s == null ? '—' : '%' + sayi(s)) + '</span></div>';
  }
  function snOgrDeneme(o, D, sinif) {
    if (!D.length) return '<p class="sn-bos">Bu öğrencinin deneme sonucu yok.</p>';
    var e = D.filter(function (x) { return x.id === SN_DEN; })[0] || D.filter(function (x) { return x.katildi; }).slice(-1)[0] || D[D.length - 1], soru = snSay(e.soru) || 10;
    var sec = '<div class="sn-denler">' + D.map(function (x) {
      return '<button type="button" class="' + (x === e ? 'on' : '') + '" aria-pressed="' + (x === e) + '" style="--r:' + snRenk(x) + '" data-snden="' + esc(x.id) + '"><span class="ust-serit">' + esc(snKisa(x)) + '</span><b>' + (x.katildi ? sayi(x.net) + '<i>net</i>' : 'Girmedi') + '</b><small>' + esc(x.ad) + '</small><small class="t">' + esc(x.tarih || '') + '</small></button>'; }).join('') + '</div>';
    if (!e.katildi) return sec + snKutu('deneme', esc(e.ad), '', '<p class="sn-bos">Bu denemeye girmedi. Şube ortalaması ' + sayi(e.sube_ort) + ', okul ortalaması ' + sayi(e.okul_ort) + ' net.</p>');
    var karsi = [['Öğrenci', e.net, SN_MAVI], ['Şube', e.sube_ort, SN_ACIK], ['Okul', e.okul_ort, SN_GRI], ['Türkiye geneli', e.genel_ort, SN_GRI]].filter(function (x) { return snSay(x[1]) != null; });
    var yer = snSiraYeri(sinif, function (x) { var y = x.d.filter(function (z) { return z.id === e.id && z.katildi; })[0]; return y ? snSay(y.net) : null; }, o);
    var S = e.sorular || [], cv = S.some(function (q) { return q.dogru_cevap; }), sn = { dogru: ['✓', 'Doğru'], yanlis: ['✗', 'Yanlış'], bos: ['–', 'Boş'] };
    var dersler = e.dersler || [];
    return sec +
      '<div class="sn-ikili">' + snKutu('deneme', esc(e.ad) + (e.tarih ? '<i>' + esc(e.tarih) + '</i>' : ''), '', '<div class="sn-dyb"><span class="dogru"><b>' + sayi(e.dogru) + '</b>Doğru</span><span class="yanlis"><b>' + sayi(e.yanlis) + '</b>Yanlış</span><span class="bos"><b>' + sayi(e.bos) + '</b>Boş</span><span class="net"><b>' + sayi(e.net) + '</b>Net</span></div>' +
        (yer ? '<p class="sn-yer">Şubedeki sırası <b>' + yer + '</b></p>' : '') + (e.puan != null ? '<p class="sn-yer">Denemenin genel puanı <b>' + sayi(e.puan) + '</b>' + (e.puan_ort ? '<small>şube ' + sayi(e.puan_ort.sube) + ' · okul ' + sayi(e.puan_ort.okul) + (e.puan_ort.il != null ? ' · il ' + sayi(e.puan_ort.il) : '') + '</small>' : '') + '</p>' : '')) +
      snKutu('genel', 'İngilizce Neti Karşılaştırması', '', karsi.map(function (x) { return '<div class="sn-kars"><b>' + x[0] + '</b>' + snCubuk(snSay(x[1]), soru, x[2]) + '<span>' + sayi(x[1]) + '</span></div>'; }).join('')) + '</div>' +
      (S.length ? snKutu('hedef', 'Soru Soru İngilizce' + (e.kitapcik ? '<i>' + esc(e.kitapcik) + ' kitapçığı</i>' : ''), '', '<div class="sn-sorular">' + S.map(function (q) {
        var z = sn[q.sonuc] || ['?', ''];
        return '<div class="' + esc(q.sonuc) + '"><span class="no">' + esc(q.no) + '</span><span class="ad"><b>' + esc(q.kazanim || 'Konusu belirtilmemiş') + '</b>' + (cv ? '<small>' + (q.sonuc === 'dogru' ? 'Cevabı: <b>' + esc(q.dogru_cevap || q.cevap) + '</b>' : (q.cevap ? 'İşaretlediği: <b>' + esc(String(q.cevap).toUpperCase()) + '</b> · ' : '') + 'Doğrusu: <b>' + esc(q.dogru_cevap || '—') + '</b>') + '</small>' : '') + '</span><span class="so">' + z[0] + ' ' + z[1] + '</span></div>'; }).join('') + '</div>') : '<p class="sn-bos">Bu denemenin soru soru dökümü yok (kurum yalnız net listesi verdi).</p>') +
      (dersler.length ? snKutu('ozet', 'Bütün Dersler', 'Aynı denemede öteki derslerin netleri.', '<div class="sn-dersler">' + dersler.map(function (x) {
        var n = snSay(x.net), ok = snSay(x.okul_ort); return '<div class="' + (/İngilizce/i.test(x.ad) ? 'ing' : '') + '"><small>' + esc(x.ad) + '</small><b class="' + (ok == null ? '' : n >= ok ? 'ust' : 'alt') + '">' + sayi(n) + '<i>/ ' + sayi(x.soru) + '</i></b>' + snCubuk(n, snSay(x.soru) || 1, SN_MAVI, ok) + '<span>' + sayi(x.dogru) + ' D · ' + sayi(x.yanlis) + ' Y · ' + sayi(x.bos) + ' B</span><span>şube ' + sayi(x.sube_ort) + ' · okul ' + sayi(ok) + '</span></div>'; }).join('') + '</div>') : '');
  }
  function snOgrOkul(R, T) {
    if (!R && !T.length) return '<p class="sn-bos">Bu öğrencinin yazılı, dinleme ya da konuşma sonucu sistemde yok.</p>';
    var bolum = function (ikon, ad, l) { return (l || []).length ? snKutu(ikon, ad, 'Dik çizgi şube ortalaması.', l.map(snYuzde).join('')) : ''; };
    return (R ? '<div class="sn-olcumler">' + (R.sinav_puani && R.sinav_puani.puan != null ? '<div class="sn-olcum ' + snBant(R.sinav_puani.puan) + '"><small>Dönem Puanı</small><b>' + sayi(R.sinav_puani.puan) + '</b><span>' + esc(R.sinav_puani.aciklama || '') + '</span></div>' : '') +
        (R.sinavlar || []).map(function (s) { var p = snSay(s.puan), a = snSay(s.sinif_ort), f = p != null && a != null ? p - a : null; return '<div class="sn-olcum ' + snBant(p) + '"><small>' + esc(s.ad) + '</small><b>' + sayi(p) + '</b><span>Şube ' + sayi(a) + (f == null ? '' : ' · ' + (f >= 0 ? '+' : '−') + sayi(Math.abs(f))) + '</span></div>'; }).join('') + '</div><div class="sn-ikili">' +
        bolum('okul', 'Yazılı: Kazanım Kazanım', R.kazanimlar) + bolum('okul', 'Dinleme Sınavı', R.dinleme) + bolum('okul', 'Konuşma Sınavı', R.konusma) + bolum('okul', 'Seçmeli İngilizce Yazılı', R.secmeli) + '</div>' : '') +
      T.map(function (t) {
        return snKutu('deneme', 'Kazanım Takip: ' + esc(t.sinav || '') + (t.tarih ? '<i>' + esc(String(t.tarih).split(' ')[0]) + '</i>' : ''), sayi(t.soru_sayisi) + ' soruda <b>' + sayi(t.net_tam) + ' net</b> · şube ortalaması ' + sayi(t.sinif_ort_net) + ' · şubenin en yükseği ' + sayi(t.sinif_en_yuksek_net),
          (t.kazanimlar || []).slice().sort(function (a, b) { return a.yuzde - b.yuzde; }).map(function (x) { return snYuzde({ ad: x.kazanim || x.unite, yuzde: x.yuzde, sinif: x.sinif_yuzde }); }).join(''));
      }).join('');
  }
  function snOgrKonu(D, R, T) {   // bütün sınavlardaki kanıt konu konu birleşir: deneme soruları + kazanım takip; yazılı kazanımları yüzdeyle
    var K = {}, ekle = function (ad, dogru, soru, et, renk, im) {
      if (!ad || /belirtilmemi/i.test(ad)) return; var k = K[ad] || (K[ad] = { ad: ad, d: 0, n: 0, iz: [] }); k.d += dogru; k.n += soru; k.iz.push('<span class="iz ' + im + '" style="--r:' + renk + '">' + esc(et) + ' ' + { dogru: '✓', yanlis: '✗', bos: 'boş' }[im] + '</span>'); };
    D.forEach(function (e) { if (e.katildi) (e.sorular || []).forEach(function (q) { ekle(q.kazanim, q.sonuc === 'dogru' ? 1 : 0, 1, snKisa(e), snRenk(e), q.sonuc === 'dogru' ? 'dogru' : q.sonuc === 'bos' ? 'bos' : 'yanlis'); }); });
    T.forEach(function (t) { (t.kazanimlar || []).forEach(function (x) { var n = snSay(x.toplam) || 1, d = snSay(x.dogru) || 0; ekle(x.kazanim || x.unite, d, n, 'Takip ' + d + '/' + n, '#8a6400', d === n ? 'dogru' : snSay(x.bos) === n ? 'bos' : 'yanlis'); }); });
    ((R && R.kazanimlar) || []).forEach(function (x) { var y = snSay(x.yuzde); if (y == null) return; var k = K[x.ad] || (K[x.ad] = { ad: x.ad, d: 0, n: 0, iz: [] }); k.d += y / 100; k.n += 1; k.iz.push('<span class="iz ' + (y >= 70 ? 'dogru' : 'yanlis') + '" style="--r:#2f7d57">Yazılı %' + sayi(y) + '</span>'); });
    var L = Object.keys(K).map(function (a) { var k = K[a]; k.y = k.d / k.n; return k; });
    if (!L.length) return '<p class="sn-bos">Konu bilgisi olan bir sınavı yok.</p>';
    var grup = function (ad, alt, renk, ikon, f) {
      var l = L.filter(f).sort(function (a, b) { return a.y - b.y || b.n - a.n || a.ad.localeCompare(b.ad, 'tr'); });
      return snKutu(ikon, ad + '<i>' + l.length + '</i>', alt, l.length ? '<div class="sn-izler">' + l.map(function (k) { return '<div><b>' + esc(k.ad) + '</b><span>' + k.iz.join('') + '</span></div>'; }).join('') + '</div>' : '<p class="sn-bos">Bu grupta konu yok.</p>', renk);
    };
    return grup('Çalışması Gereken Konular', 'Sorularının yarısından azını yapabildiği konular.', '#b91c1c', 'hedef', function (k) { return k.y < .5; }) +
      grup('Pekiştirmesi Gereken Konular', 'Bazen yapıp bazen yapamadıkları.', '#a15c00', 'genel', function (k) { return k.y >= .5 && k.y < .8; }) +
      grup('İyi Bildiği Konular', '', '#15803d', 'ozet', function (k) { return k.y >= .8; }) +
      '<p class="sn-not">Çoğu konudan yalnız bir soru geldi; tek soruyla kesin karar verme. TG-1 ve soru dökümü olmayan denemeler bu listede yok.</p>';
  }

  // ---------- 🧭 LGS Yolculuğu (haftalık set; soru sayısı sınıf başına ayarlanır; kurallar sunucuda: araclar/lgs_sema.sql, lgs_ogretmen_*) ----------
  var LGS_SINIFLAR = [5, 6, 7, 8];   // soruları yüklenmiş sınıflar (araclar/lgs_yukle.py)
  var LGS = null, LGS_SINIF = (function () { try { return +sessionStorage.getItem('eh-og-lgs-sinif') || 6; } catch (e) { return 6; } })(), lgsSira = 'zor';
  var lgsKatSira = 'son';
  function lgsAyarAcik() { try { return !!sessionStorage.getItem('eh-og-lgs-ayar'); } catch (e) { return false; } }
  // LGS'ye son bakış zamanı (sınıf başına, bu cihazda). Sekmede ilk açılışta önceki bakış saklanır; ↻ Yenile "yeni" işaretlerini silmesin.
  function lgsBakis() {
    var a = 'eh-og-lgs-bakis-' + LGS_SINIF, onceki = null;
    try {
      onceki = sessionStorage.getItem(a);
      if (onceki === null) { onceki = localStorage.getItem(a) || ''; sessionStorage.setItem(a, onceki); }
      localStorage.setItem(a, new Date().toISOString());
    } catch (e) {}
    return onceki || null;
  }
  var LGS_NEDEN = { ilk: 'başlangıç', zayif: 'zayıf kazanım', gormedi: 'görmediği kazanım', yeni: 'yeni tema', tekrar: 'unutma kontrolü', ek: 'ek soru' };
  var LGS_HAFTA = { hazir: 'başlamadı', basladi: '⏳ sınavda', bitti: '✓ bitirdi' };
  var LGS_AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  function lgsHafta(h) {   // "2026-12-07" → "7–13 Aralık"
    var p = String(h).split('-'), b = new Date(+p[0], +p[1] - 1, +p[2]), s = new Date(b.getTime() + 6 * 864e5);
    return b.getMonth() === s.getMonth() ? b.getDate() + '–' + s.getDate() + ' ' + LGS_AY[s.getMonth()] : b.getDate() + ' ' + LGS_AY[b.getMonth()] + ' – ' + s.getDate() + ' ' + LGS_AY[s.getMonth()];
  }
  function lgsSure(sn) { sn = Math.round(sn || 0); return sn < 60 ? sn + ' sn' : Math.floor(sn / 60) + ' dk' + (sn % 60 ? ' ' + sn % 60 + ' sn' : ''); }
  function lgsDk(sn) { sn = Math.round(sn || 0); return sn < 60 ? '<1 dk' : Math.round(sn / 60) + ' dk'; }
  function lgsBeceri(ad) { var i = String(ad).indexOf('·'); return i < 0 ? ad : ad.slice(i + 1).trim(); }
  function lgsKutu(baslik, alt, ic) { return '<div class="og-kutu eh-cam" style="padding:16px 18px"><h3 style="margin:0;color:var(--eh-lacivert)">' + baslik + '</h3>' +
    (alt ? '<p class="sol" style="margin:4px 0 10px;font-size:13px">' + alt + '</p>' : '') + ic + '</div>'; }
  function anahtar(id, acik, etiket) {
    return '<label class="og-anahtar"><input type="checkbox" id="' + id + '"' + (acik ? ' checked' : '') + '><i></i><span>' + etiket + '</span></label>';
  }
  // Seçili sınıf düzeyinin şubeleri: dokununca şubenin sınıf listesi (katılan, çözmeyen, katılmayan, siteye hiç girmeyen)
  function lgsSubeler(katilan) {
    var sayi = {}; OGRENCI.forEach(function (o) { if (o.sinif && !haric(o) && +(String(o.sinif).match(/^\d+/) || [0])[0] === LGS_SINIF) sayi[o.sinif] = (sayi[o.sinif] || 0) + 1; });
    var kat = {}; katilan.forEach(function (k) { if (k.durum === 'aktif') kat[k.sube] = (kat[k.sube] || 0) + 1; });
    var subeler = Object.keys(sayi).sort(function (a, b) { return a.localeCompare(b, 'tr'); });
    if (!subeler.length) return '';
    return '<div class="og-filtre og-subeler"><span class="sol">🏫 Şubeler:</span>' + subeler.map(function (s) {
      return '<button data-lsube="' + esc(s) + '" title="' + esc(s) + ' sınıf listesi: ' + (kat[s] || 0) + ' katılımcı / ' + sayi[s] + ' öğrenci">' + esc(s) + ' <span class="sol">' + (kat[s] || 0) + '/' + sayi[s] + '</span></button>';
    }).join('') + '</div>';
  }
  // Şüphe işaretleri (yalnız öğretmen görür). s: bir haftanın izi (lgs_ogretmen_ozet 'son'), onceki: önceki haftaların doğru ORANLARI (setlerin soru sayısı farklı olabilir)
  var LGS_ESIK = { hizliSn: 8, hizliOran: 0.3, sallamaOran: 0.3, sicramaOran: 0.399, cikis: 5 };
  function lgsToplam(s) { return s.soru || (s.dogru || 0) + (s.yanlis || 0) + (s.bos || 0); }   // setin GERÇEK soru sayısı; ayardan alma
  function lgsOran(s) { var t = lgsToplam(s); return t ? s.dogru / t : 0; }
  function lgsIsaretler(s, onceki) {
    var L = [], T = lgsToplam(s), n = s.isaretli || 0, oran = n ? (s.hizli || 0) / n : 0;
    var hizli = n >= 5 && oran >= LGS_ESIK.hizliOran;
    var salla = hizli && lgsOran(s) <= LGS_ESIK.sallamaOran;   // sallamada şansla tutan hızlı doğrular ❓ sayılmaz
    if (salla) L.push(['🎲', 'Sallama: ' + s.hizli + '/' + n + ' cevap ' + LGS_ESIK.hizliSn + ' sn\'den kısa ve doğrular şans düzeyinde']);
    else if (hizli) L.push(['⚡', 'Çok hızlı: ' + s.hizli + '/' + n + ' cevap ' + LGS_ESIK.hizliSn + ' sn\'den kısa']);
    var ort = onceki.length ? onceki.reduce(function (a, b) { return a + b; }, 0) / onceki.length : null;
    if (salla) {} else if ((s.hizli_dogru || 0) >= 2) L.push(['❓', 'Beklenmedik: ' + s.hizli_dogru + ' soru okunamayacak kadar kısa sürede (5 sn altı, okuma sorusunda 8 sn altı) doğru']);
    else if (ort != null && lgsOran(s) - ort >= LGS_ESIK.sicramaOran && (s.hizli || 0) >= 3) L.push(['❓', 'Beklenmedik sıçrama: önceki haftalarda ortalama %' + Math.round(100 * ort) + ' doğru, bu hafta %' + Math.round(100 * lgsOran(s)) + ' (' + s.dogru + '/' + T + '), üstelik ' + s.hizli + ' hızlı cevap']);
    if ((s.cikis || 0) >= LGS_ESIK.cikis) L.push(['👁', 'Sınavda ' + s.cikis + ' kez sekmeden/uygulamadan çıktı, dışarıda ' + lgsSure(s.disari_sn) + (s.degisim ? ' · ' + s.degisim + ' kez şık değiştirdi' : '')]);
    if (s.yeniden === 'atladi') L.push(['🔁', '"Yanlışlarını yeniden çöz"ü açtı ama hiçbir soruya cevap vermeden geçti']);
    return L;
  }
  function lgsIz(s) {   // öğrenci ayrıntısındaki setten, katılımcı tablosundaki 'son' biçiminde iz
    var Q = (s.sorular || []).filter(function (q) { return q.isaret; }), y = s.yanlis + s.bos;
    var t = function (f) { return Q.filter(f).length; }, top = function (a) { return (s.sorular || []).reduce(function (p, q) { return p + (q[a] || 0); }, 0); };
    return { dogru: s.dogru, soru: (s.sorular || []).length, isaretli: Q.length, hizli: t(function (q) { return q.sure_sn < 8; }),
      hizli_dogru: t(function (q) { return q.dogru && (q.sure_sn < 5 || (q.sure_sn < 8 && /\.R[0-9]$/.test(q.kazanim))); }),
      cikis: top('cikis'), disari_sn: top('disari_sn'), degisim: top('degisim'),
      yeniden: !s.yeniden_bitti || !y ? null : (s.sorular || []).some(function (q) { return q.ikinci; }) ? 'yapti' : 'atladi' };
  }
  function lgsIsaretHtml(L) { return L.map(function (x) { return '<span title="' + esc(x[1]) + '" style="cursor:help">' + x[0] + '</span>'; }).join(''); }
  function lgsHata() { alert('Kaydedilemedi. Bağlantını kontrol edip yeniden dene.'); }

  // 🎯 LGS sonrası "Eksiğini çalış" (lgs/eksik.js): öğrencinin o haftanın setinden sonra çalıştığı konular
  function lgsEksik(no, hafta) { return ((LGS && LGS.eksik) || []).filter(function (x) { return x.no === no && x.hafta === hafta; }); }
  function lgsEksikYaz(x) { return temaAdi(x.tema).replace(/^.*?· /, '') + ' (' + eksikTur(x.tur) + ') %' + x.en_iyi + (x.kez > 1 ? ', ' + x.kez + ' kez' : ''); }
  function lgsEksikHtml(no, hafta) {
    var L = lgsEksik(no, hafta);
    return L.length ? '<span title="Eksiğini çalıştı: ' + esc(L.map(lgsEksikYaz).join(' · ')) + '" style="font-size:11.5px;line-height:1;padding:3px 7px;border-radius:999px;font-weight:700;background:#dcfce7;color:#166534">🎯 çalıştı</span>' : '';
  }

  function lgs(yenile) {
    if (!LGS || yenile) {
      $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return Promise.all([rpc('lgs_ogretmen_ozet', { p_token: token, p_sinif: LGS_SINIF }), rpc('lgs_ogretmen_eksik', { p_token: token, p_sinif: LGS_SINIF }).catch(function () { return []; })]).then(function (v) {
        var o = v[0];
        if (o === null) return oturumBitti();
        o.eksik = v[1] || []; LGS = o; lgs();
      }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var L = LGS, a = L.ayar || {}, KZ = L.kazanimlar || [], TM = L.temalar || [];
    var gercek = (L.katilimcilar || []).filter(function (k) { return k.no !== '9999' && !haric(k); });
    var aktif = gercek.filter(function (k) { return k.durum === 'aktif'; });
    var acikTema = TM.filter(function (t) { return t.acik; });
    var temaAcik = {}; TM.forEach(function (t) { temaAcik[t.tema] = t.acik; });

    // ayarlar
    var ayarHtml = '<div style="display:flex;flex-wrap:wrap;gap:14px 28px;align-items:center;margin-top:6px">' +
      anahtar('lgs-katilim', a.katilima_acik, a.katilima_acik ? '<b>Katılım açık</b>' : '<b>Katılım kapalı</b>') +
      '<label style="display:flex;align-items:center;gap:8px;font-size:14px">Sınav süresi <select id="lgs-sure" class="og-secim">' +
      [15, 20, 25, 30, 35, 40, 45, 50, 60].concat([a.sure_dk]).filter(function (v, i, d) { return v && d.indexOf(v) === i; }).sort(function (x, y) { return x - y; })
        .map(function (v) { return '<option value="' + v + '"' + (v === a.sure_dk ? ' selected' : '') + '>' + v + ' dakika</option>'; }).join('') + '</select></label>' +
      '<label style="display:flex;align-items:center;gap:8px;font-size:14px">Haftalık soru sayısı <select id="lgs-soru" class="og-secim">' +
      [5, 10, 15, 20, 25, 30, 35, 40].concat([a.soru_sayisi]).filter(function (v, i, d) { return v && d.indexOf(v) === i; }).sort(function (x, y) { return x - y; })
        .map(function (v) { return '<option value="' + v + '"' + (v === a.soru_sayisi ? ' selected' : '') + '>' + v + ' soru</option>'; }).join('') + '</select></label></div>' +
      '<p class="sol" style="font-size:13px;margin:10px 0 0">' + (a.katilima_acik
        ? 'Öğrenciler erayhocam.com/lgs sayfasında Alıştırmalar giriş bilgileriyle (okul no + PIN) girip "Yolculuğa katıl" diyebilir.'
        : 'Kapalıyken öğrenciler katılamaz ve set almaz; deneme öğrencisi yine de çalışır.') +
      ' Her hafta ' + (a.soru_sayisi || 20) + ' soru; pazartesi 00.00 açılır, pazar 23.59 kapanır. Soru başına ' + lgsSure((a.sure_dk || 30) * 60 / (a.soru_sayisi || 20)) + ' düşüyor. ' +
      'Soru sayısını değiştirirsen yeni hazırlanan setlere uygulanır; bu haftanın setini almış öğrencininki değişmez. Sonuçlar her setin kendi soru sayısıyla gösterilir.</p>';

    // temalar
    var temaHtml = '<table class="og-tablo"><thead><tr><th>Tema</th><th>Soru</th><th class="og-gizle-dar">Açıldı</th><th>Durum</th></tr></thead><tbody>' + TM.map(function (t) {
      return '<tr><td><b>' + t.tema + '.</b> ' + esc(t.ad) + '</td><td class="sol">' + t.soru + '</td><td class="sol og-gizle-dar">' + (t.acik && t.acildi ? tarih(t.acildi) : '—') + '</td>' +
        '<td>' + anahtar('lgs-tema-' + t.tema, t.acik, t.acik ? 'Açık' : 'Kapalı') + '</td></tr>';
    }).join('') + '</tbody></table>';

    // katılımcılar: varsayılan en son hareket (bitirme / başlama / katılma) en üstte; "yeni" = bu sekmede LGS'yi ilk açtığın andaki son bakıştan sonra
    var kat = (L.katilimcilar || []).map(function (k) {
      var h = [['bitirdi', k.son_bitti], ['başladı', k.son_basladi], ['katıldı', k.katildi]].filter(function (x) { return x[1]; })
        .sort(function (x, y) { return new Date(y[1]) - new Date(x[1]); })[0] || ['', null];
      k.hareket = h[1]; k.hareketAd = h[0]; return k;
    });
    var oncekiBakis = lgsBakis(), yeniSay = 0, supheSay = 0;
    kat.sort(function (x, y) {
      return (x.no === '9999' || benim(x)) - (y.no === '9999' || benim(y)) || disari(x) - disari(y) || (lgsKatSira === 'son' ? String(y.hareket || '').localeCompare(String(x.hareket || '')) : 0) ||
        String(x.sube || '').localeCompare(String(y.sube || ''), 'tr') || String(x.ad || '').localeCompare(String(y.ad || ''), 'tr');
    });
    var katHtml = kat.length ? '<div class="og-filtre" style="margin-top:0">' + [['son', '🕒 En son hareket önce'], ['sube', 'Şube ve ada göre']].map(function (s) {
        return '<button data-lks="' + s[0] + '" class="' + (lgsKatSira === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div>' +
      '<table class="og-tablo" style="margin-top:8px"><thead><tr><th>Öğrenci</th><th>Şube</th><th>Son hareket</th><th>Öğrendiği</th><th>Seri</th><th>Bu hafta</th><th>Son haftalar (doğru · süre)</th><th>Durum</th></tr></thead><tbody>' + kat.map(function (k) {
      var yeni = k.no !== '9999' && !benim(k) && k.hareket && oncekiBakis && new Date(k.hareket) > new Date(oncekiBakis);
      if (yeni) yeniSay++;
      var hareket = k.hareket ? (k.hareketAd === 'bitirdi' ? '✓ ' : k.hareketAd === 'başladı' ? '⏳ ' : '') + k.hareketAd + ' <span class="sol">· ' + tarih(k.hareket) + '</span>' +
        (yeni ? ' <span class="og-yeni" title="Son bakışından (' + esc(tarih(oncekiBakis)) + ') sonra">yeni</span>' : '') : '<span class="sol">—</span>';
      var durum = k.durum === 'aktif' ? '<button class="og-kucuk" data-durdur="' + esc(k.no) + '">Durdur</button>'
        : k.durum === 'durduruldu' ? '<span class="cl-rozet">durduruldu</span> <button class="og-kucuk" data-devam="' + esc(k.no) + '">Devam ettir</button>'
        : '<span class="cl-rozet">kendisi bıraktı</span>';
      var gecmis = [];
      var son = (k.son || []).slice().reverse().map(function (s) {
        var doldu = s.sure_sn != null && s.sure_sn >= (s.sure_dk || a.sure_dk || 30) * 60;
        var isa = lgsIsaretler(s, gecmis); gecmis.push(lgsOran(s));
        if (isa.length) supheSay++;
        return '<span style="display:inline-flex;align-items:center;gap:6px;white-space:nowrap"><span title="' + esc(lgsHafta(s.hafta)) + (s.bos ? ' · ' + s.bos + ' boş' : '') + (s.sure_sn != null ? ' · ' + lgsSure(s.sure_sn) + (doldu ? ' (süre doldu)' : '') : '') + '" style="display:inline-flex;align-items:center;gap:6px"><span><b>' + s.dogru + '</b><span class="sol">/' + lgsToplam(s) + '</span></span>' +
          (s.sure_sn != null ? '<span style="font-size:11.5px;line-height:1;padding:3px 7px;border-radius:999px;' + (doldu ? 'background:#fef3c7;color:#92400e' : 'background:#e8edf5;color:#475569') + '">' + (doldu ? '⏱ ' : '') + lgsDk(s.sure_sn) + '</span>' : '') + '</span>' + lgsEksikHtml(k.no, s.hafta) + lgsIsaretHtml(isa) + '</span>'; }).join('');
      return '<tr class="tik" data-lgs="' + esc(k.no) + '"' + (k.durum === 'aktif' ? '' : ' style="opacity:.6"') + '><td>' + kisi(k.no, k.ad, '<b>' + esc(k.ad || '—') + '</b> <span class="sol">' + esc(k.no) + '</span>' + (k.no === '9999' ? ' <span class="cl-rozet">🧪 deneme</span>' : benim(k) ? ' <span class="cl-rozet">' + OGR_AD + '</span>' : msDugme(k.no, k.ad, k.sube))) + '</td>' +
        '<td>' + esc(sinifYaz(k.sube)) + '</td><td style="white-space:nowrap">' + hareket + '</td><td><b>' + k.ogrendi + '</b><span class="sol">/' + KZ.length + '</span></td><td>' + (k.seri ? '🔥 ' + k.seri : '<span class="sol">—</span>') + '</td>' +
        '<td>' + (k.bu_hafta ? LGS_HAFTA[k.bu_hafta] : '<span class="sol">set yok</span>') + '</td><td style="min-width:200px">' + (son ? '<div style="display:flex;flex-wrap:wrap;gap:6px 14px">' + son + '</div>' : '<span class="sol">—</span>') + '</td><td style="white-space:nowrap">' + durum + '</td></tr>';
    }).join('') + '</tbody></table>' : '<p class="sol">Henüz katılan yok. Katılımı açınca öğrenciler kendileri katılır.</p>';

    // kazanımlar
    var kz = KZ.slice();
    if (lgsSira === 'zor') kz.sort(function (x, y) { var p = x.dogru_yuzde == null ? 999 : Number(x.dogru_yuzde), q = y.dogru_yuzde == null ? 999 : Number(y.dogru_yuzde); return p - q || x.tema - y.tema; });
    var renk = function (y) { return y >= 85 ? '#16a34a' : y >= 70 ? '#0d9488' : y >= 50 ? '#f59e0b' : '#e11d48'; };
    var kzHtml = '<div class="og-filtre" style="margin-top:0">' + [['zor', 'En zorlanılan önce'], ['tema', 'Tema sırasıyla']].map(function (s) {
        return '<button data-ls="' + s[0] + '" class="' + (lgsSira === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div>' +
      '<table class="og-tablo" style="margin-top:8px"><thead><tr><th>Kazanım</th><th>Öğrenen</th><th>Çalışan</th><th style="width:30%">Doğru</th><th>Ort. süre</th></tr></thead><tbody>' + kz.map(function (k) {
        var acik = temaAcik[k.tema], y = k.dogru_yuzde == null ? null : Number(k.dogru_yuzde);
        return '<tr' + (acik ? '' : ' style="opacity:.5"') + '><td>' + (acik ? '' : '🔒 ') + '<b>' + esc(k.ad) + '</b><div class="sol" style="font-size:12px">Tema ' + k.tema + ' · ' + esc(k.kazanim) + '</div></td>' +
          '<td>' + (k.ogrendi || '<span class="sol">0</span>') + '</td><td>' + (k.calisiyor || '<span class="sol">0</span>') + '</td>' +
          '<td>' + (y == null ? '<span class="sol">henüz soru çözülmedi</span>' : '<b>%' + y + '</b>' + cubuk(y, 100, renk(y))) + '</td><td class="sol">' + (k.ort_sure ? lgsSure(k.ort_sure) : '—') + '</td></tr>';
      }).join('') + '</tbody></table>';

    var bitiren = aktif.filter(function (k) { return k.bu_hafta === 'bitti'; }).length;
    $app.innerHTML = altSekme('lgs', 'ozet') +
      '<div class="cl-baslik"><h1>🧭 LGS Yolculuğu · ' + LGS_SINIF + '. sınıf</h1><p>Her öğrenciye haftada ' + (a.soru_sayisi || 20) + ' kişiye özel beceri temelli soru. Bu hafta: ' + lgsHafta(L.hafta) + '.</p></div>' +
      '<div class="og-ozet"><div class="eh-cam"><b>' + aktif.length + '</b><span>katılan öğrenci</span></div><div class="eh-cam"><b>' + bitiren + '</b><span>bu hafta bitiren</span></div>' +
      '<div class="eh-cam"><b>' + aktif.filter(function (k) { return lgsEksik(k.no, L.hafta).length; }).length + '</b><span>bu hafta eksiğini çalışan</span></div>' +
      '<div class="eh-cam"><b>' + acikTema.length + '/' + TM.length + '</b><span>açık tema</span></div><div class="eh-cam"><b>' + L.soru_sayisi_toplam + '</b><span>soru havuzu</span></div></div>' +
      '<div class="og-filtre">' + LGS_SINIFLAR.map(function (n) { return '<button data-lsinif="' + n + '" class="' + (n === LGS_SINIF ? 'on' : '') + '">' + n + '. sınıf</button>'; }).join('') + '</div>' +
      lgsSubeler(gercek) +
      '<div class="og-filtre"><button id="lgs-deneme">🧪 ' + LGS_SINIF + '. sınıf deneme öğrencisi olarak aç</button><button id="lgs-yenile">↻ Yenile</button><button id="lgs-ayar-git">⚙️ Ayarlar ve temalar</button></div>' +
      lgsKutu('👥 Katılımcılar', (yeniSay ? '<b style="color:#166534">' + yeniSay + ' öğrencide son bakışından beri hareket var (yeşil "yeni").</b> ' : '') +
        'Satıra dokun, öğrencinin haftalarını ve kazanım haritasını gör. Durdurulan öğrenciye yeni set gelmez; geçmişi silinmez.' +
        '<br><span style="font-size:12.5px">Dikkat işaretleri (üzerine gel, nedenini yazar): 🎲 sallama · ⚡ çok hızlı · ❓ okunamayacak hızda doğru ya da beklenmedik sıçrama · 👁 sınavda sekmeden çıktı · 🔁 yeniden çözü atladı. ' +
        'Kanıt değil, bakılacak yer: sınıfta 2-3 soruyu sözlü sorarak doğrula. Yeşil <b style="color:#166534">🎯 çalıştı</b>: sonucundan sonra “Eksiğini çalış”ı yaptı.' + (supheSay ? ' <b>' + supheSay + ' haftada işaret var.</b>' : '') + '</span>', katHtml) +
      lgsKutu('🎯 Kazanımlar', '"Öğrenen": iki farklı haftada üst üste doğru yapan katılımcı sayısı. "Doğru": bitmiş setlerdeki bütün cevapların doğru yüzdesi.', kzHtml) +
      // ⚙️ katılım/süre ve tema aç-kapa en altta, kapalı bölmede (açık/kapalı hâli sekmede hatırlanır: tema değişince sayfa yeniden çizilir)
      '<details id="lgs-ayarlar" class="og-kutu eh-cam og-bolme"' + (lgsAyarAcik() ? ' open' : '') + '><summary>⚙️ Ayarlar ve temalar <span class="sol">· katılım ' + (a.katilima_acik ? 'açık' : 'kapalı') +
        ' · ' + acikTema.length + '/' + TM.length + ' tema açık · ' + (a.soru_sayisi || '') + ' soru · ' + (a.sure_dk || '') + ' dk</span></summary>' +
        '<h3 style="margin:14px 0 0;color:var(--eh-lacivert)">Ayarlar</h3>' + ayarHtml +
        '<h3 style="margin:22px 0 0;color:var(--eh-lacivert)">📚 Temalar</h3><p class="sol" style="margin:4px 0 10px;font-size:13px">Sınıfta işlediğin temayı aç. Açtığın temadan sonraki setlere "yeni tema" soruları gelir (20 soruluk sette 4); kapalı temalardan soru gelmez. Bu haftanın setini almış öğrencininki değişmez.</p>' + temaHtml + '</details>';
    document.getElementById('lgs-ayarlar').ontoggle = function () { try { sessionStorage.setItem('eh-og-lgs-ayar', this.open ? '1' : ''); } catch (x) {} };
    document.getElementById('lgs-ayar-git').onclick = function () { var d = document.getElementById('lgs-ayarlar'); d.open = true; d.scrollIntoView({ block: 'start' }); };

    document.getElementById('lgs-yenile').onclick = function () { lgs(true); };
    $app.querySelectorAll('button[data-lsube]').forEach(function (b) { b.onclick = function () { ST = null; ST_FILTRE = 'hepsi'; git('/lgs/sinif/' + encodeURIComponent(b.dataset.lsube)); }; });
    $app.querySelectorAll('button[data-lsinif]').forEach(function (b) {
      b.onclick = function () { LGS_SINIF = +b.dataset.lsinif; try { sessionStorage.setItem('eh-og-lgs-sinif', LGS_SINIF); } catch (x) {} lgs(true); };
    });
    document.getElementById('lgs-deneme').onclick = function () {
      var el = this; el.disabled = true;
      // deneme öğrencisi bu sınıfa geçer (sınıf değiştiyse eski deneme kayıtları silinir)
      rpc('lgs_deneme_sinif', { p_token: token, p_sinif: LGS_SINIF }).then(function (r) {
        if (!r || r.hata) throw 0;
        try { sessionStorage.setItem('eh-lgs-deneme', '1'); } catch (x) {} location.href = '/lgs/';
      }).catch(function () { el.disabled = false; lgsHata(); });
    };
    document.getElementById('lgs-katilim').onchange = function () {
      var acik = this.checked, el = this;
      if (acik && !acikTema.length && !confirm('Henüz açık tema yok; katılan öğrenciler tema açılana kadar soru alamaz. Yine de katılımı açayım mı?')) { el.checked = false; return; }
      rpc('lgs_ogretmen_ayar', { p_token: token, p_sinif: LGS_SINIF, p_katilima_acik: acik }).then(function (ok) { if (!ok) throw 0; lgs(true); }).catch(function () { el.checked = !acik; lgsHata(); });
    };
    document.getElementById('lgs-sure').onchange = function () {
      rpc('lgs_ogretmen_ayar', { p_token: token, p_sinif: LGS_SINIF, p_katilima_acik: null, p_sure_dk: +this.value }).then(function (ok) { if (!ok) throw 0; lgs(true); }).catch(lgsHata);
    };
    document.getElementById('lgs-soru').onchange = function () {
      rpc('lgs_ogretmen_ayar', { p_token: token, p_sinif: LGS_SINIF, p_katilima_acik: null, p_soru_sayisi: +this.value }).then(function (ok) { if (!ok) throw 0; lgs(true); }).catch(function () { lgsHata(); lgs(); });
    };
    TM.forEach(function (t) {
      document.getElementById('lgs-tema-' + t.tema).onchange = function () {
        var acik = this.checked, el = this;
        if (!acik && !confirm('Tema ' + t.tema + ' kapatılsın mı? Bu temadan yeni setlere soru gelmez.')) { el.checked = true; return; }
        rpc('lgs_ogretmen_tema', { p_token: token, p_sinif: LGS_SINIF, p_tema: t.tema, p_acik: acik }).then(function (ok) { if (!ok) throw 0; lgs(true); }).catch(function () { el.checked = !acik; lgsHata(); });
      };
    });
    $app.querySelectorAll('[data-durdur],[data-devam]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var no = b.dataset.durdur || b.dataset.devam, dur = !!b.dataset.durdur;
        if (dur && !confirm('Bu öğrencinin yolculuğu durdurulsun mu? Yeni set almaz; geçmişi kalır, istediğin zaman devam ettirebilirsin.')) return;
        rpc('lgs_ogretmen_katilimci', { p_token: token, p_no: no, p_durum: dur ? 'durduruldu' : 'aktif' }).then(function (ok) { if (!ok) throw 0; lgs(true); }).catch(lgsHata);
      };
    });
    $app.querySelectorAll('tr.tik[data-lgs]').forEach(function (tr) { tr.onclick = function () { git('/lgs/' + tr.dataset.lgs); }; });
    $app.querySelectorAll('button[data-ls]').forEach(function (b) { b.onclick = function () { lgsSira = b.dataset.ls; lgs(); }; });
    $app.querySelectorAll('button[data-lks]').forEach(function (b) { b.onclick = function () { lgsKatSira = b.dataset.lks; lgs(); }; });
  }

  // Öğrencinin gördüğü hâliyle soru (şıklar karışıksa karışık): doğru şık yeşil, öğrencinin yanlış işareti kırmızı, altta çözüm
  function lgsSiklar(kok) {   // lgs.js siklar() ile aynı
    var sec = kok.querySelector('.sec, .rsec, .usec, .ssec'); if (!sec) return [];
    if (sec.classList.contains('ssec')) { var tr = [].slice.call(sec.querySelectorAll('tr'), 1); tr.forEach(function (x) { x.classList.add('sat'); }); return tr; }
    return [].slice.call(sec.children);
  }
  function lgsSoruGoster(b) {
    var sat = $app.querySelector('.og-soru-sat[data-yer="' + b.dataset.set + '-' + b.dataset.sira + '"]'); if (!sat) return;
    sat.hidden = !sat.hidden; b.textContent = sat.hidden ? 'Soruyu gör ▾' : 'Soruyu gizle ▴';
    var yer = sat.querySelector('.og-soru-yer'); if (sat.hidden || yer.dataset.dolu) return;
    yer.innerHTML = '<p class="sol">Yükleniyor…</p>';
    rpc('lgs_ogretmen_soru', { p_token: token, p_set: +b.dataset.set, p_sira: +b.dataset.sira }).then(function (q) {
      if (q === null) { yer.innerHTML = '<p class="sol">Soru bulunamadı (oturum bitmiş olabilir; sayfayı yenile).</p>'; return; }
      var html = String(q.html || '').replace(/(src=["'])g\//g, '$1/lgs/g/');
      var ogr = q.isaret ? (q.isaret === q.cevap ? '<span style="color:#16a34a">öğrencinin cevabı: ' + esc(q.isaret) + ' ✓</span>' : '<span style="color:#e11d48">öğrencinin cevabı: ' + esc(q.isaret) + ' ✗</span>') : '<span class="sol">öğrenci boş bıraktı</span>';
      yer.innerHTML = '<div class="lgs-soru">' + html + '</div><div class="og-cozum"><b>Doğru cevap: ' + esc(q.cevap) + '</b> · ' + ogr +
        (q.ikinci ? ' · ikinci denemede: ' + esc(q.ikinci) : '') + (q.cozum ? '<br>' + esc(q.cozum) : '') + '</div>';
      yer.dataset.dolu = '1';
      lgsSiklar(yer.querySelector('.lgs-soru')).forEach(function (el, j) { var h = 'ABCD'[j]; if (h === q.cevap) el.classList.add('dogru-sik'); else if (h === q.isaret) el.classList.add('yanlis-sik'); });
    }).catch(function () { yer.innerHTML = '<p class="sol">Yüklenemedi. Yeniden dene.</p>'; });
  }

  function lgsOgrenci(no) {
    var o = (LGS && LGS.katilimcilar || []).filter(function (k) { return k.no === no; })[0] || { ad: no };
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    rpc('lgs_ogretmen_ogrenci', { p_token: token, p_no: no }).then(function (d) {
      if (d === null) return oturumBitti();
      var ad = {}, temalar = {}, adlar = {};
      (LGS.temalar || []).forEach(function (t) { adlar[t.tema] = t; });
      var SIRA = ['R1', 'R2', 'R3', 'SI1', 'SI2', 'V1', 'G1'], sira = function (k) { var i = SIRA.indexOf(String(k.kazanim).split('.').pop()); return i < 0 ? 9 : i; };
      (d.harita || []).slice().sort(function (x, y) { return x.tema - y.tema || sira(x) - sira(y); }).forEach(function (k) { ad[k.kazanim] = k.ad; (temalar[k.tema] = temalar[k.tema] || []).push(k); });
      var ogrendi = (d.harita || []).filter(function (k) { return k.durum === 'ogrendi'; }).length;
      var haritaHtml = '<div class="og-harita">' + Object.keys(temalar).sort(function (x, y) { return x - y; }).map(function (t) {
        var acik = adlar[t] ? adlar[t].acik : temalar[t][0].acik;
        return '<div class="og-tema' + (acik ? '' : ' kapali') + '"><b>' + (acik ? '' : '🔒 ') + 'Tema ' + t + '</b> <span class="sol">' + esc(adlar[t] ? adlar[t].ad : '') + '</span>' + temalar[t].map(function (k) {
          var not = k.durum === 'ogrendi' ? 'öğrendi' : k.soru ? k.dogru + '/' + k.soru + ' doğru' : '';
          return '<div class="og-kaz ' + k.durum + '"><i></i>' + esc(lgsBeceri(k.ad)) + (not ? '<em>' + not + '</em>' : '') + '</div>';
        }).join('') + '</div>';
      }).join('') + '</div><p class="sol" style="font-size:12.5px;margin:10px 0 0">🟢 öğrendi (iki farklı haftada üst üste doğru) · 🟠 çalışıyor · ⚪ henüz soru gelmedi</p>';

      // ↺ geri gelen soru: aynı soru daha önceki bir haftada da sorulduysa hangi hafta ve sonucu (haftalar eskiden yeniye numaralanır)
      var sirali = (d.setler || []).slice().sort(function (x, y) { return x.hafta < y.hafta ? -1 : 1; }), haftaNo = {}, once = {}, gorulen = {};
      sirali.forEach(function (s, i) {
        haftaNo[s.id] = i + 1;
        (s.sorular || []).forEach(function (q) {
          if (gorulen[q.soru]) once[s.id + '|' + q.sira] = gorulen[q.soru];
          gorulen[q.soru] = { hafta: i + 1, tarih: s.hafta, sonuc: !s.bitti ? null : q.isaret == null ? 'boş' : q.dogru ? '✓ doğru' : '✗ yanlış' };
        });
      });
      var setler = (d.setler || []).map(function (s, i) {
        var bas = s.bitti ? '<b>' + s.dogru + '/' + (s.dogru + s.yanlis + s.bos) + ' doğru</b> <span class="sol">· ' + s.yanlis + ' yanlış · ' + s.bos + ' boş · ' + lgsSure(s.sure_sn) + '</span>'
          : s.basladi ? '<b>⏳ sınavda</b>' : '<span class="sol">henüz başlamadı</span>';
        var sorular = (s.sorular || []).map(function (q) {
          var sonuc = !s.bitti ? '<span class="sol">—</span>' : q.isaret == null ? '<span class="cl-rozet">boş</span>' : q.dogru ? '<b style="color:#16a34a">✓</b>' : '<b style="color:#e11d48">✗</b>';
          var ikinci = q.ikinci ? (q.ikinci_dogru ? '<span style="color:#16a34a">✓ ' + esc(q.ikinci) + '</span>' : '<span style="color:#e11d48">✗ ' + esc(q.ikinci) + '</span>') : '';
          return '<tr><td class="sol">' + q.sira + '</td><td>' + esc(ad[q.kazanim] || q.kazanim) + '<div class="sol" style="font-size:12px">' + esc(q.soru) + (q.karisik ? ' · şıkları karışık' : '') + '</div><button type="button" class="og-soru-gor" data-set="' + s.id + '" data-sira="' + q.sira + '">Soruyu gör ▾</button>' + (function (g) { return g ? '<div class="og-geri" title="Bu soru ' + esc(lgsHafta(g.tarih)) + ' haftasında da sorulmuştu">↺ ' + g.hafta + '. haftada görmüştü' + (g.sonuc ? ' (' + g.sonuc + ')' : '') + '</div>' : ''; })(once[s.id + '|' + q.sira]) + '</td>' +
            '<td class="sol">' + esc(LGS_NEDEN[q.neden] || q.neden) + '</td><td>' + (q.isaret ? '<b>' + esc(q.isaret) + '</b>' : '') + '</td><td>' + sonuc + '</td><td class="sol">' + (q.sure_sn ? '<span' + (q.isaret && q.sure_sn < LGS_ESIK.hizliSn ? ' style="color:#b45309;font-weight:600" title="Çok kısa"' : '') + '>' + lgsSure(q.sure_sn) + '</span>' : '') +
              (q.cikis ? '<div style="font-size:12px;color:#b45309" title="Bu soru ekrandayken sekmeden/uygulamadan çıktı">👁 ' + q.cikis + ' kez · ' + lgsSure(q.disari_sn) + '</div>' : '') +
              (q.degisim ? '<div style="font-size:12px" class="sol" title="İşaretini değiştirdi ya da kaldırdı">↔ ' + q.degisim + ' değişim</div>' : '') + '</td><td>' + ikinci + '</td></tr>' +
            '<tr class="og-soru-sat" data-yer="' + s.id + '-' + q.sira + '" hidden><td colspan="7"><div class="og-soru-yer"></div></td></tr>';
        }).join('');
        return '<div class="og-kutu eh-cam" style="padding:14px 18px"><div class="og-set-bas" data-set="' + i + '" style="cursor:pointer;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:baseline">' +
          '<h3 style="margin:0;color:var(--eh-lacivert)">' + haftaNo[s.id] + '. hafta · ' + lgsHafta(s.hafta) + (s.ilk ? ' <span class="cl-rozet">ilk hafta</span>' : '') + '</h3>' + bas + (function () {
            var L = s.bitti ? lgsIsaretler(lgsIz(s), (d.setler || []).filter(function (x) { return x.bitti && x.hafta < s.hafta; }).map(lgsOran)) : [];
            return L.length ? '<span style="font-size:13px">' + L.map(function (x) { return x[0] + ' ' + esc(x[1]); }).join(' · ') + '</span>' : ''; })() + (function (E) { return E.length ? '<span style="font-size:13px;color:#166534;font-weight:600">🎯 Eksiğini çalıştı: ' + esc(E.map(lgsEksikYaz).join(' · ')) + '</span>' : ''; })(lgsEksik(no, s.hafta)) + '<span class="sol" style="margin-left:auto;font-size:13px">' + (i ? 'aç ▾' : 'kapat ▴') + '</span></div>' +
          '<div class="og-set" data-set="' + i + '"' + (i ? ' hidden' : '') + ' style="overflow-x:auto"><table class="og-tablo" style="margin-top:8px"><thead><tr><th>#</th><th>Kazanım · soru</th><th>Neden geldi</th><th>Cevabı</th><th>Sonuç</th><th>Süre</th><th>İkinci deneme</th></tr></thead><tbody>' + sorular + '</tbody></table></div></div>';
      }).join('');

      var durum = d.durum === 'aktif' ? 'katılıyor' : d.durum === 'durduruldu' ? 'durduruldu' : 'kendisi bıraktı';
      $app.innerHTML = '<nav class="cl-yol"><a href="#" id="geri">‹ LGS Yolculuğu</a></nav>' +
        '<div class="cl-baslik"><h1>' + foto(no, o.ad, true) + '<span>' + esc(o.ad || no) + '</span></h1><p>' + esc(d.sube || '') + ' · Okul no ' + esc(no) + ' · ' + durum + ' · ' + ogrendi + '/' + (d.harita || []).length + ' kazanım öğrenildi' + (d.seri ? ' · 🔥 ' + d.seri + ' hafta seri' : '') + '</p></div>' +
        '<div class="og-filtre"><button type="button" id="lgs-site">📊 Bütün sitedeki çalışmasını gör</button></div>' +
        lgsKutu('🗺️ Kazanım haritası', '', haritaHtml) +
        (setler || '<div class="cl-panel eh-cam" style="margin-top:16px">Henüz set yok.</div>');
      document.getElementById('geri').onclick = function (e) { e.preventDefault(); geri('/lgs'); };
      document.getElementById('lgs-site').onclick = function () { git('/veli/' + noSade(no).replace(/^900[5-8]$/, '9000')); };
      $app.querySelectorAll('.og-set-bas').forEach(function (h) {
        h.onclick = function () { var x = $app.querySelector('.og-set[data-set="' + h.dataset.set + '"]'); x.hidden = !x.hidden; h.lastChild.textContent = x.hidden ? 'aç ▾' : 'kapat ▴'; };
      });
      $app.querySelectorAll('.og-soru-gor').forEach(function (b) { b.onclick = function () { lgsSoruGoster(b); }; });
    }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
  }

  // Çalışma kâğıdı: puan ilk denemeye göre; ayrıca kaç soruyu bitirdiği ve kaç hatalı deneme yaptığı
  function kagitAyrinti(k) {
    if (k.etkinlik !== 'kagit') return '';
    var a = k.ayrinti || {}, tam = a.tamamlanan != null ? a.tamamlanan : k.dogru, hata = a.hatali != null ? a.hatali : k.yanlis;
    return '<div class="sol" style="font-size:12px;margin-top:2px">' + (tam >= k.toplam ? 'hepsi tamamlandı' : tam + '/' + k.toplam + ' tamamlandı') +
      (hata ? ' · <span style="color:#b91c1c">' + hata + ' hatalı deneme</span>' : ' · hatasız') +
      (a.cevap_goruldu ? ' · <span style="color:#b45309" title="Öğrenci bu kâğıdın cevaplarına daha önce bakmıştı; sonra temizleyip yeniden çözdü">👁 cevaplar önceden görülmüştü</span>' : '') + '</div>';
  }
  // 📊 Bölüm dökümü (03.12.2026'dan sonraki kâğıt kayıtlarında ayrinti.bolum var): A Kelime 6/8 · D Dil bilgisi 2/8 …
  function oranSinif(d, n) { var p = n ? d / n : 0; return p >= 0.8 ? 'iyi' : p >= 0.5 ? 'orta' : 'zayif'; }
  function bolumDokum(k) {
    var B = k.etkinlik === 'kagit' && k.ayrinti && k.ayrinti.bolum; if (!B || !B.length) return '';
    return '<div class="og-bolumler">' + B.map(function (b) {
      var bos = !b.c, kism = b.c && b.c < b.n;
      return '<span class="og-bol ' + (bos ? 'bos' : oranSinif(b.d, b.n)) + '" title="' + esc(b.h + ' · ' + (b.y || '') + (bos ? ' · cevaplanmadı' : kism ? ' · ' + b.c + '/' + b.n + ' soru cevaplandı' : '')) + '">' +
        '<b>' + esc(b.h) + '</b> ' + esc(b.b) + ' <em>' + (bos ? '—' : b.d + '/' + b.n) + '</em></span>';
    }).join('') + '</div>';
  }
  function yanlisCevaplar(k) {
    var a = k.ayrinti || {};
    if (k.etkinlik !== 'kagit') return esc(a.yanlis ? a.yanlis.join(', ') : '');
    if (!a.hatalar || !a.hatalar.length) return '';
    var sat = a.hatalar.map(function (h) { return '<div><b>' + esc(h[0]) + '</b> ' + esc(h[1]) + ' <span class="sol">→</span> <span class="og-dogrusu">' + esc(h[2]) + '</span></div>'; });
    return sat.slice(0, 6).join('') + (sat.length > 6 ? '<details><summary>+' + (sat.length - 6) + ' daha</summary>' + sat.slice(6).join('') + '</details>' : '');
  }
  // 🎯 Öğrencinin beceri özeti: her kâğıdın İLK tam çözümü (tam çözümü yoksa son kaydı); bölümler ilk denemeye göre
  function beceriOzeti(kayitlar) {
    var sec = {};
    kayitlar.slice().sort(function (x, y) { return x.zaman < y.zaman ? -1 : 1; }).forEach(function (k) {
      var a = k.ayrinti; if (k.etkinlik !== 'kagit' || !a || !a.bolum) return;
      var anah = k.tema + '|' + k.oge, eski = sec[anah];
      if (!eski || !eski.tam) sec[anah] = { k: k, tam: (a.tamamlanan || 0) >= k.toplam };
    });
    var L = Object.keys(sec).map(function (a) { return sec[a].k; });
    if (!L.length) return '<div class="cl-panel eh-cam" style="margin-top:16px;font-size:14px">🎯 <b>Beceri özeti</b> <span class="sol">· Bölüm ayrıntısı 3 Aralık 2026 sonrasında çözülen çalışma kâğıtlarında görünür.</span></div>';
    var BC = {}, zor = [];
    L.forEach(function (k) {
      k.ayrinti.bolum.forEach(function (b) {
        if (!b.c) return;
        var x = BC[b.b] || (BC[b.b] = { d: 0, c: 0, kagit: {} }); x.d += b.d; x.c += b.c; x.kagit[k.tema + '|' + k.oge] = 1;
        if (b.c >= 3 && b.d / b.c < 0.7) zor.push({ k: k, b: b, p: b.d / b.c });
      });
    });
    var bc = Object.keys(BC).map(function (a) { var x = BC[a]; return { ad: a, d: x.d, c: x.c, p: Math.round(100 * x.d / x.c), n: Object.keys(x.kagit).length }; }).sort(function (x, y) { return x.p - y.p; });
    var cubuk = bc.map(function (x) {
      return '<div class="og-beceri"><span class="ad">' + esc(x.ad) + '</span><span class="cubuk"><i class="' + oranSinif(x.d, x.c) + '" style="width:' + Math.max(3, x.p) + '%"></i></span>' +
        '<b>%' + x.p + '</b><span class="sol">' + x.d + '/' + x.c + ' soru · ' + x.n + ' kâğıt</span></div>';
    }).join('');
    zor.sort(function (x, y) { return x.p - y.p || y.b.c - x.b.c; });
    var zorHtml = zor.length ? '<h4 class="og-alt">En çok zorlandığı bölümler</h4>' + zor.slice(0, 6).map(function (z) {
      return '<div class="og-zor"><span class="og-bol ' + oranSinif(z.b.d, z.b.c) + '"><b>' + esc(z.b.h) + '</b> ' + esc(z.b.b) + ' <em>' + z.b.d + '/' + z.b.c + '</em></span> ' +
        esc(temaAdi(z.k.tema)) + ' · ' + esc(ogeAdi(z.k)) + '<div class="sol" style="font-size:12.5px">' + esc(z.b.y || '') + '</div></div>';
    }).join('') : '<p class="sol" style="font-size:13px;margin:10px 0 0">Yüzde 70 altında kalan bölüm yok.</p>';
    return '<div class="og-kutu eh-cam" style="padding:16px 18px"><h3 style="margin:0;color:var(--eh-lacivert)">🎯 Beceri özeti</h3>' +
      '<p class="sol" style="margin:4px 0 10px;font-size:13px">Çalışma kâğıtlarından; her kâğıdın ilk çözümü, soruların ilk denemesine göre · ' + L.length + ' kâğıt</p>' + cubuk + zorHtml + '</div>';
  }

  function satirlar(kayitlar, adli) {
    return '<div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th>Zaman</th>' + (adli ? '<th>Öğrenci</th>' : '') + '<th>Tema</th><th>Etkinlik</th><th>Bölüm</th><th>Sonuç</th>' + (adli ? '' : '<th>Yanlış cevaplar</th>') + '</tr></thead><tbody>' +
      kayitlar.map(function (k) {
        var p = k.toplam ? Math.round(100 * k.dogru / k.toplam) : 0;
        return '<tr><td class="sol">' + tarih(k.zaman) + '</td>' + (adli ? '<td>' + kisi(k.no, k.ad, esc(k.ad || k.no)) + '</td>' : '') + '<td>' + esc(temaAdi(k.tema)) + '</td><td>' + esc(ETK[k.etkinlik] || k.etkinlik) + '</td>' +
          '<td>' + esc(ogeAdi(k)) + bolumDokum(k) + '</td><td>' + (k.etkinlik === 'pdf' ? '<span class="sol">indirdi (kâğıt üzerinde çalışmak için)</span>' : k.etkinlik === 'oyun' ? '<span class="sol">oyunu açtı</span>' :
          (k.etkinlik === 'kagit' ? '<span class="sol" style="font-size:12px">ilk denemede </span>' : '') +
          '<b>' + k.dogru + '/' + k.toplam + '</b> <span class="cl-rozet ' + (p >= 80 ? 'iyi' : p >= 50 ? 'orta' : '') + '">%' + p + '</span>' + kagitAyrinti(k)) + '</td>' +
          (adli ? '' : '<td class="og-kelimeler">' + yanlisCevaplar(k) + '</td>') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  // ---------- 📊 Site analizi (22.12.2026; sunucuda araclar/ogrenci_analiz_sema.sql → ogretmen_ogrenci_analiz) ----------
  // Öğrenciye tıklayınca (Alıştırma takibi, Bugün sitede, Veli girişleri) en üstte: hangi bölümü ne kadar tamamladı, vaktini nerede geçirdi,
  // hangi günler çalıştı, hangi etkinlikte ne kadar doğru yaptı, tema tema durum. Paydalar temalar.json + arama.json'dan (site büyüdükçe kendiliğinden değişir).
  var SA_DIZIN = null, SA_GECME = 70, SA_KELIME = ['kart', 'en-tr', 'tr-en', 'dinle', 'yaz', 'kagit'];   // ortak/rozet.js ile aynı ölçü
  function saDizin() {
    if (!SA_DIZIN) SA_DIZIN = fetch('/ingilizce/arama.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { SA_DIZIN = null; return null; });
    return SA_DIZIN;
  }
  // sayfa adresi → sitenin bölümü
  var SA_BOLUM = [[/\/oyun(\/|$)/, '🎮 Oyunlar'], [/^\/calisma\/#\/t\/[^/]+\/(ks\/|kagit)/, '📄 Çalışma kâğıtları'], [/^\/calisma\/#\/t\/[^/]+\/dinleme/, '🎧 Dinleme'],
    [/^\/calisma\/#\/t\/[^/]+\/konusma/, '🗣️ Konuşma'], [/^\/calisma\/#\/(t\/[^/]+\/(k\/|kelime)|tekrar)|^\/(kelimeler|sozluk)/, '🔤 Kelime çalışması'],
    [/^\/calisma\/#\/(karisik|t\/[^/]+\/g)|^\/ingilizce/, '📘 Konu anlatımı ve dil bilgisi'], [/^\/lgs/, '🧭 LGS Yolculuğu'], [/^\/gorev/, '🚀 Kişisel görev'], [/^\/deneme\/#\/kelime/, '🎯 Denemeye Hazırlık · kelimeler'], [/^\/deneme/, '🎯 Denemeye Hazırlık'], [/^\/sinav\/odev/, '📸 Ödev'],
    [/^\/(sinav|yazili)/, '📝 Yazılıya hazırlık'], [/^\/videolar/, '🎬 Videolar'], [/^\/veli/, '📊 Veli Portalı (sonuçlar)']];
  function saBolum(yol) { for (var i = 0; i < SA_BOLUM.length; i++) if (SA_BOLUM[i][0].test(yol)) return SA_BOLUM[i][1]; return '🏠 Ana sayfa ve menüler'; }
  function saSure(sn) { return sureYaz(sn) || '0 dk'; }

  function analizYeri(no) { return '<section id="site-analizi" data-sano="' + esc(noSade(no)) + '" aria-label="Site analizi"><p class="cl-yukleniyor">Site analizi hazırlanıyor…</p></section>'; }
  function analizDoldur(no) {
    var yer = function () { var e = document.getElementById('site-analizi'); return e && e.dataset.sano === noSade(no) ? e : null; };
    Promise.all([rpc('ogretmen_ogrenci_analiz', { p_token: token, p_no: no }), saDizin()]).then(function (r) {
      var e = yer(); if (!e) return;   // bu arada başka ekrana geçildi
      if (r[0] === null) return oturumBitti();
      e.innerHTML = analizHtml(r[0], r[1]);
    }).catch(function () { var e = yer(); if (e) e.innerHTML = '<div class="cl-panel eh-cam" style="margin-top:16px">📊 Site analizi yüklenemedi. Sayfayı yenile.</div>'; });
  }

  function analizHtml(A, D) {
    var duzey = parseInt(A.sinif, 10) || 0, I = {}, Y = A.yollar || [], G = A.gunler || [];
    (A.ilerleme || []).forEach(function (x) { I[x.tema + '|' + x.etkinlik + '|' + x.oge] = x; });
    if (!Y.length && !(A.ilerleme || []).length && !(A.lgs || []).some(function (l) { return l.basladi; }) && !(A.video || []).length)
      return '<div class="cl-panel eh-cam" style="margin-top:16px">📊 <b>Site analizi</b> <span class="sol">· Bu öğrenci henüz siteye girmemiş; gösterilecek kayıt yok.</span></div>';
    var topla = function (l, a) { return l.reduce(function (s, x) { return s + (+x[a] || 0); }, 0); };
    var kutu = function (baslik, alt, ic) { return '<div class="og-kutu eh-cam sa-kutu"><h3>' + baslik + '</h3>' + (alt ? '<p class="sol sa-alt">' + alt + '</p>' : '') + ic + '</div>'; };
    var T = Object.keys(TEMA).map(function (k) { return TEMA[k]; }).filter(function (t) { return t.sinif === duzey; }).sort(function (a, b) { return a.no - b.no; });

    // --- bir öğenin durumu: 2 = tamamladı (en iyi sonuç %70 ve üstü), 1 = başladı / baktı, 0 = dokunmadı
    var durum = function (tema, etkler, oge) {
      var m = null; etkler.forEach(function (e) { var x = I[tema + '|' + e + '|' + oge]; if (x) m = Math.max(m || 0, x.en_iyi); });
      return m == null ? 0 : m >= SA_GECME ? 2 : 1;
    };
    var acilan = {}; Y.forEach(function (y) { acilan[y.yol.split('?')[0]] = 1; });
    var oyunlar = Object.keys(OYUN_AD);
    var konular = {};   // tema adresi → konu sayfaları
    if (D) (D.K || []).forEach(function (k) { var t = D.T[k[2]]; if (t) (konular[t[2] + '|' + String(t[0]).toLowerCase()] = konular[t[2] + '|' + String(t[0]).toLowerCase()] || []).push(t[3] + k[3]); });
    var SUTUN = [
      ['🔤 Kelime grupları', 'Kelime', function (t) { return (t.kategoriler || []).map(function (c) { return durum(t.kod, SA_KELIME, 'k' + c.i); }); }],
      ['📄 Çalışma kâğıtları', 'Kâğıt', function (t) { return (t.kagitlar || []).map(function (k) { return durum(t.kod, ['kagit'], k.id); }); }],
      ['🎧 Dinleme', 'Dinleme', function (t) { return ['d1', 'd2', 'd3'].map(function (d) { return durum(t.kod, ['dinleme'], d); }); }],
      ['🗣️ Konuşma', 'Konuşma', function (t) { return ['a', 'b', 'c', 'd'].map(function (d) { return durum(t.kod, ['konusma'], d); }); }],
      ['🎮 Oyunlar', 'Oyun', function (t) { return oyunlar.map(function (o) { return acilan['/calisma/#/t/' + t.kod + '/oyun/' + o] ? 1 : 0; }); }, 'oynadı'],
      ['📘 Konu anlatımı', 'Konu', function (t) { return (konular[t.sinif + '|' + String(t.title).toLowerCase()] || []).map(function (u) { return acilan[u] ? 1 : 0; }); }, 'baktı']
    ];
    var say = function (l) { return { n: l.length, tam: l.filter(function (x) { return x === 2; }).length, bas: l.filter(function (x) { return x === 1; }).length }; };

    // --- bölüm bölüm tamamlama
    var satirlarB = SUTUN.map(function (s) {
      var h = []; T.forEach(function (t) { h = h.concat(s[2](t)); });
      var x = say(h); x.ad = s[0]; x.fiil = s[3]; return x;
    });
    if (D) {
      var vid = {}; (D.V || []).forEach(function (v) { if (/^\/videolar\/(?!site-rehberi|yazili-hazirlik)[^/]+\/[^/]+\/$/.test(v[2])) vid[v[2]] = 0; });
      (A.video || []).forEach(function (v) { if (v.yol in vid && v.izlenen_sn >= 10) vid[v.yol] = v.sure_sn && v.izlenen_sn >= 0.8 * v.sure_sn ? 2 : 1; });
      var vs = say(Object.keys(vid).map(function (k) { return vid[k]; })); vs.ad = '🎬 Ders videoları'; satirlarB.push(vs);
      var sn = say((D.S || []).filter(function (s) { return s[2] === duzey && /^\/sinav\//.test(s[3]); }).map(function (s) { return acilan[s[3]] ? 1 : 0; }));
      sn.ad = '📝 Hazırlık sınavları'; sn.fiil = 'baktı'; satirlarB.push(sn);
    }
    var L = (A.lgs || []), pzt = function (z) { var d = new Date(z); d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); return d.getTime() - (d.getUTCDay() + 6) % 7 * 864e5; };
    var bugun = new Date(A.bugun + 'T12:00:00'), biten = L.filter(function (l) { return l.bitti; });
    if (A.lgs_katildi) satirlarB.push({ ad: '🧭 LGS haftaları', n: Math.max(L.length, Math.round((pzt(bugun) - pzt(A.lgs_katildi)) / (7 * 864e5)) + 1), tam: biten.length, bas: L.filter(function (l) { return l.basladi && !l.bitti; }).length });
    satirlarB = satirlarB.filter(function (x) { return x.n; });
    var yz = function (a, n) { var p = 100 * a / n; return a && p < 1 ? '<1' : String(Math.round(p)); };
    var bolumHtml = satirlarB.map(function (x) {
      var yazi = [x.tam ? x.tam + ' tamamladı' : '', x.bas ? x.bas + ' ' + (x.fiil || 'başladı') : ''].filter(Boolean).join(' · ') || 'hiç açmadı';
      return '<div class="sa-satir' + (x.tam + x.bas ? '' : ' bos') + '" title="' + esc(x.ad + ': ' + x.n + ' taneden ' + yazi) + '"><span class="ad">' + x.ad + '</span><span class="sa-cubuk">' +
        (x.tam ? '<i class="tam" style="width:' + 100 * x.tam / x.n + '%"></i>' : '') + (x.bas ? '<i class="bas" style="width:' + 100 * x.bas / x.n + '%"></i>' : '') + '</span>' +
        '<b>%' + yz(x.tam + x.bas, x.n) + '</b><span class="sol">' + yazi + ' / ' + x.n + '</span></div>';
    }).join('');
    var acik = '<div class="sa-acik"><span><i class="tam"></i>Tamamladı (en iyi sonuç %70 ve üstü; videoda %80\'ini izledi; LGS\'de seti bitirdi)</span><span><i class="bas"></i>Başladı, baktı ya da oynadı</span></div>';

    // --- vakti nerede geçti (süre yoksa açılan sayfa sayısı)
    var B = {}, sureli = topla(Y, 'sn') >= 60;
    Y.forEach(function (y) { var a = saBolum(y.yol), x = B[a] || (B[a] = { ad: a, sn: 0, n: 0 }); x.sn += y.sn; x.n += y.n; });
    var BL = Object.keys(B).map(function (a) { return B[a]; }), olcu = sureli ? 'sn' : 'n';
    if (sureli) BL = BL.filter(function (x) { return x.sn >= 30; });
    BL.sort(function (a, b) { return b[olcu] - a[olcu]; });
    var vakitHtml = BL.length ? BL.map(function (x) {
      return '<div class="sa-satir iki" title="' + esc(x.ad + ': ' + saSure(x.sn) + ', ' + x.n + ' sayfa açılışı') + '"><span class="ad">' + x.ad + '</span><span class="sa-cubuk"><i class="tam" style="width:' + Math.max(1, 100 * x[olcu] / BL[0][olcu]) + '%"></i></span><b>' +
        (sureli ? saSure(x.sn) : x.n + ' kez') + '</b></div>';
    }).join('') : '<p class="sol">Henüz sayfa kaydı yok.</p>';

    // --- son 5 hafta takvimi
    var gunSay = {}; G.forEach(function (g) { gunSay[g.gun] = g; });
    var bu = Date.parse(A.bugun + 'T12:00:00Z'), ilk = bu - ((new Date(bu).getUTCDay() + 6) % 7 + 28) * 864e5, takvim = '';
    for (var d = 0; d < 35; d++) {
      var z = new Date(ilk + d * 864e5), k = z.toISOString().slice(0, 10), g = gunSay[k], is = g ? +g.alistirma + 10 * g.lgs : 0;
      takvim += '<i class="' + (!g ? '' : is >= 10 ? 'g3' : is ? 'g2' : 'g1') + (k === A.bugun ? ' bugun' : '') + (z.getTime() > bu ? ' gelecek' : '') + '" title="' + esc(z.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' }) + ': ' +
        (g ? [g.sayfa + ' sayfa', +g.sn ? saSure(g.sn) : '', +g.alistirma ? g.alistirma + ' alıştırma' : '', +g.lgs ? 'LGS setini bitirdi' : ''].filter(Boolean).join(', ') : 'girmedi')) + '">' + z.getUTCDate() + '</i>';
    }
    takvim = '<div class="sa-takvim">' + ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map(function (x) { return '<b>' + x + '</b>'; }).join('') + takvim + '</div>' +
      '<div class="sa-acik"><span><i class="g1"></i>Girdi, alıştırma yapmadı</span><span><i class="g2"></i>1–9 alıştırma</span><span><i class="g3"></i>10+ alıştırma ya da LGS seti</span></div>';

    // --- etkinlik türüne göre doğru oranı
    var E = {}; (A.ilerleme || []).forEach(function (x) { if (x.etkinlik === 'pdf' || !+x.toplam) return; var e = E[x.etkinlik] || (E[x.etkinlik] = { k: x.etkinlik, d: 0, t: 0, n: 0 }); e.d += +x.dogru; e.t += +x.toplam; e.n += +x.kez; });
    var EL = Object.keys(E).map(function (a) { E[a].p = Math.round(100 * E[a].d / E[a].t); return E[a]; }).sort(function (a, b) { return a.p - b.p; });
    var etkHtml = EL.length ? EL.map(function (x) {
      return '<div class="sa-satir" title="' + esc(x.d + '/' + x.t + ' doğru') + '"><span class="ad">' + esc(ETK[x.k] || x.k) + '</span><span class="sa-cubuk"><i class="tam" style="width:' + x.p + '%"></i></span><b>%' + x.p + '</b><span class="sol">' + x.n + ' kez · ' + x.d + '/' + x.t + ' doğru</span></div>';
    }).join('') : '<p class="sol">Henüz sonuçlu alıştırma yok.</p>';
    var lgsHtml = biten.length ? '<h4 class="og-alt">🧭 LGS setleri (doğru / soru sayısı)</h4><div class="sa-lgs">' + biten.slice(-8).map(function (l) {
      return '<div title="' + esc(lgsHafta(l.hafta) + ': ' + l.dogru + ' doğru, ' + l.yanlis + ' yanlış, ' + l.bos + ' boş · ' + saSure(l.sure_sn)) + '"><b>' + l.dogru + '<span class="sol">/' + lgsToplam(l) + '</span></b><i style="height:' + Math.max(3, Math.round(80 * lgsOran(l))) + 'px"></i><span class="sol">' + esc(lgsHafta(l.hafta)) + '</span></div>';
    }).join('') + '</div>' : '';

    // --- tema tema tablo: hücre = dokunduğu / toplam
    var sutunlar = SUTUN.filter(function (s) { return T.some(function (t) { return s[2](t).length; }); });
    var temaHtml = T.length ? '<div class="sa-kaydir"><table class="sa-tablo"><thead><tr><th scope="col">Tema</th>' + sutunlar.map(function (s) { return '<th scope="col">' + s[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + T.map(function (t) {
      return '<tr><th scope="row">' + t.no + '. ' + esc(t.title) + '<small>' + esc(t.titleTr) + '</small></th>' + sutunlar.map(function (s) {
        var x = say(s[2](t)), v = x.tam + x.bas, o = x.n ? v / x.n : 0;
        return '<td class="' + (!v ? 's0' : o < 0.34 ? 's1' : o < 0.67 ? 's2' : 's3') + '" title="' + esc(t.title + ' · ' + s[1] + ': ' + x.n + ' taneden ' + v + (s[3] ? ' ' + s[3] : ' çalıştı, ' + x.tam + ' tamamladı')) + '">' + (x.n ? v + '/' + x.n : '—') + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>' : '<p class="sol">Öğrencinin sınıfı kayıtlı olmadığı için tema tablosu gösterilemiyor.</p>';
    var baska = {}; (A.ilerleme || []).forEach(function (x) { var t = TEMA[x.tema]; if (t && t.sinif !== duzey) baska[t.sinif] = (baska[t.sinif] || 0) + +x.kez; });
    var baskaYazi = Object.keys(baska).map(function (s) { return s + '. sınıf: ' + baska[s] + ' alıştırma'; }).join(' · ');

    // --- üst kutular + kısa özet
    var alis = topla((A.ilerleme || []).filter(function (x) { return x.etkinlik !== 'pdf'; }), 'kez'), dT = topla(EL, 't'), otuz = new Date(bu - 29 * 864e5).toISOString().slice(0, 10);
    var son30 = G.filter(function (x) { return x.gun >= otuz && x.gun <= A.bugun; }), gun30 = son30.length, calisan30 = son30.filter(function (x) { return (+x.alistirma || +x.lgs); }).length;
    var tile = function (b, s) { return '<div class="eh-cam"><b>' + b + '</b><span>' + s + '</span></div>'; };
    var hic = satirlarB.filter(function (x) { return !(x.tam + x.bas); }).map(function (x) { return x.ad.replace(/^\S+\s/, ''); });
    if (!A.lgs_katildi) hic.push('LGS Yolculuğu (katılmadı)');
    var oz = [], zayif = EL.filter(function (x) { return x.t >= 20 && x.p < SA_GECME; })[0];
    var enCok = BL.filter(function (x) { return x.ad.indexOf('Ana sayfa') < 0; })[0];
    if (enCok) oz.push('<b>En çok ' + (sureli ? 'vakit geçirdiği' : 'açtığı') + ' bölüm:</b> ' + enCok.ad + ' (' + (sureli ? saSure(enCok.sn) : enCok.n + ' kez') + ')');
    if (hic.length) oz.push('<b>Hiç kullanmadığı:</b> ' + esc(hic.join(', ')));
    if (zayif) oz.push('<b>En çok zorlandığı etkinlik:</b> ' + esc(ETK[zayif.k] || zayif.k) + ' (%' + zayif.p + ' doğru)');
    var veliSn = topla(Y, 'veli_sn'), veliN = topla(Y, 'veli_n');
    return '<h2 class="sa-baslik">📊 Site analizi</h2>' +
      '<div class="og-ozet">' + tile(gun30 + ' gün', 'son 30 günde siteye girdi') + tile(calisan30 + ' gün', 'son 30 günde çalıştı') + tile(topla(Y, 'sn') ? saSure(topla(Y, 'sn')) : '—', 'sitede geçirdiği süre*') + tile(alis, 'alıştırma') +
        (dT ? tile('%' + Math.round(100 * topla(EL, 'd') / dT), 'doğru oranı') : '') + '</div>' +
      (oz.length ? '<div class="cl-panel eh-cam sa-ozet">' + oz.map(function (x) { return '<p>' + x + '</p>'; }).join('') + '</div>' : '') +
      kutu('Hangi bölümün ne kadarını yaptı?', (duzey ? duzey + '. sınıfın bütün yılına göre (henüz işlenmeyen temalar da toplamda). Yüzde: tamamladığı ve başladığı birlikte; koyu kısım tamamladığı.' : 'Sınıfı kayıtlı değil.'), bolumHtml + acik) +
      '<div class="sa-izgara">' + kutu('Vaktini nerede geçirdi?', sureli ? 'Sayfa ekrandayken geçen süre' : 'Açılan sayfa sayısı (süre kaydı yok)', vakitHtml) + kutu('Son 5 hafta', 'Fareyle günün üstüne gelince ayrıntısı çıkar', takvim) + '</div>' +
      kutu('Hangi etkinlikte ne kadar doğru yaptı?', 'Bütün denemeleri birlikte; en düşük en üstte', etkHtml + lgsHtml) +
      kutu('Tema tema durum', 'Kutudaki sayı: çalıştığı / toplam. Renk koyulaştıkça o temada daha çok çalışmış.' + (baskaYazi ? ' Başka sınıfların temalarında: ' + baskaYazi + '.' : ''), temaHtml) +
      '<p class="cl-not" style="margin:8px 4px 0">* Süre 16 Aralık 2026 akşamından, sayfa kaydı 5 Aralık 2026\'dan beri tutuluyor. Giriş yapmadan ya da kâğıt üzerinde çalıştıkları görünmez.' +
        (veliN ? ' Veli ve öğrenci aynı numarayla girdiği için ikisi birlikte sayılır; veli görünümünde ' + veliN + ' sayfa' + (veliSn >= 60 ? ', ' + saSure(veliSn) : '') + ' var.' : '') + '</p>';
  }

  function ogrenci(no) {
    var o = OGRENCI.filter(function (x) { return x.no === no; })[0] || { ad: no };
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    rpc('ogretmen_ogrenci', { p_token: token, p_no: no }).then(function (k) {
      if (k === null) return oturumBitti();
      $app.innerHTML = '<nav class="cl-yol"><a href="#" id="geri">‹ ' + (history.state && history.state.og ? 'Geri' : 'Alıştırma takibi') + '</a></nav>' +
        '<div class="cl-baslik"><h1>' + foto(no, o.ad, true) + '<span>' + esc(o.ad) + '</span></h1><p>' + esc(sinifYaz(o.sinif)) + (disari(no) ? ' · No ' : ' · Okul no ') + esc(no) + ' · ' + k.length + ' etkinlik</p></div>' + gozlemDugmeleri(no) + analizYeri(no) +
        (k.some(function (x) { return x.etkinlik === 'kagit'; }) ? beceriOzeti(k) : '') +
        rozetKutusu(k) +
        (k.length ? satirlar(k, false) : '<div class="cl-panel eh-cam" style="margin-top:16px">Bu öğrenci henüz giriş yapıp çalışmadı.</div>');
      document.getElementById('geri').onclick = function (e) { e.preventDefault(); geri('/alistirma'); };
      analizDoldur(no);
    });
  }

  // 🏅 öğrencinin rozetleri (öğrencinin İlerlemem sayfasındakiyle aynı hesap: /ortak/rozet.js). Son 500 kayıttan hesaplanır.
  function rozetKutusu(k) {
    if (!window.EHRozet || !k.length) return '';
    var d = EHRozet.kayitlardan(k), l = EHRozet.hesapla({ ilerleme: d.ilerleme, gunler: d.gunler, temalar: Object.keys(TEMA).map(function (x) { return TEMA[x]; }) });
    var n = l.filter(function (x) { return x.kazandi; }).length;
    return '<div class="og-kutu eh-cam" style="padding:14px 16px;margin-top:14px"><h3 style="margin:0 0 4px;color:var(--eh-lacivert)">🏅 Rozetler <span class="sol" style="font-size:14px">' + n + '/' + l.length +
      '</span></h3><p class="sol" style="margin:0 0 6px;font-size:13px">Öğrencinin İlerlemem sayfasında gördükleri. Gri olanlar henüz kazanılmadı. Sıralama yok; yalnız kendi gelişimi.</p>' + EHRozet.html(l) + '</div>';
  }

  function sonEtkinlikler() {
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    rpc('ogretmen_son', { p_token: token }).then(function (k) {
      if (k === null) return oturumBitti();
      $app.innerHTML = '<div class="cl-baslik"><h1>Son etkinlikler</h1><p>Bütün öğrencilerin en yeni 300 etkinliği.</p></div>' +
        (k.length ? satirlar(k, true) : '<div class="cl-panel eh-cam" style="margin-top:16px">Henüz kayıt yok.</div>');
    });
  }

  // ---------- ziyaretler (görünmeyen sayaç) ----------
  var SAYFA_AD = [[/^\/$/, 'Ana sayfa'], [/^\/veli\/?$/, 'Veli Portalı'], [/^\/sinav\/odev/, 'Ödev Gönder'], [/^\/sinav\/?(#\/?)?$/, 'Sınava Hazırlık · giriş'],
    [/^\/sinav\/#\/sinav\//, 'Sınava Hazırlık · deneme'], [/^\/sinav\//, 'Sınava Hazırlık'], [/^\/ingilizce\/?$/, 'Konu Anlatımları · ana liste'], [/^\/ingilizce\/\d-sinif\/?$/, 'Konu Anlatımları · sınıf'], [/^\/ingilizce\/\d-sinif\/[^/]+\/?$/, 'Konu Anlatımları · tema (kelime listesi)'], [/^\/ingilizce\//, 'Konu Anlatımları · dil bilgisi konusu'], [/^\/calisma\/?(#\/?)?$/, 'Alıştırmalar · giriş'],
    [/^\/lgs/, '🧭 LGS Yolculuğu'], [/^\/gorev/, '🚀 Kişisel görev'], [/^\/deneme\/#\/kelime/, '🎯 Denemeye Hazırlık · kelimeler'], [/^\/deneme/, '🎯 Denemeye Hazırlık'], [/^\/kelimeler/, 'Kelime Listeleri'], [/^\/videolar\/?$/, '🎬 Videolar · ana liste'], [/^\/videolar\/yazili-hazirlik/, '🎬 Yazılı hazırlık videosu'], [/^\/videolar\//, '🎬 Ders videosu'], [/^\/#karsilama/, 'Ana sayfa'], [/^\/calisma\/#\/ilerleme/, 'Alıştırmalar · çalışma takibi (ilerleme)'], [/^\/calisma\/#\/tekrar/, 'Alıştırmalar · kelime tekrarı'],
    [/^\/calisma\/#\/s/, 'Alıştırmalar · sınıf/tema seçimi'], [/^\/calisma\/#\/t\/[^/]+\/(oyun|kagit|gramer)$/, 'Alıştırmalar · tema sekmesi'],
    [/^\/calisma\/#\/t\/[^/]+\/ks\//, 'Çalışma kâğıdı'], [/^\/calisma\/#\/t\/[^/]+\/g\//, 'Dil bilgisi (eski bağlantı)'], [/^\/calisma\/#\/t\/[^/]+\/k\//, 'Kelime çalışması'],
    [/^\/calisma\/#\/t\//, 'Alıştırmalar · tema'], [/^\/calisma/, 'Alıştırmalar']];
  var KAYNAK_AD = { google: '🔎 Google', bing: '🔎 Bing', yandex: '🔎 Yandex', duckduckgo: '🔎 DuckDuckGo', whatsapp: '💬 WhatsApp', instagram: '📷 Instagram',
    facebook: '👥 Facebook', 'facebook-gecit': '👥 Facebook bağlantı geçidi (Instagram da olabilir)', youtube: '▶️ YouTube', x: '𝕏 X (Twitter)', telegram: '✈️ Telegram', eba: '🏫 EBA', dogrudan: '🔗 Doğrudan (adres yazıldı / bağlantıya tıklandı)',
    'eski-veli-portali': '↪️ Eski veli portalı adresi', 'eski-sinav-sitesi': '↪️ Eski sınav sitesi adresi', 'kagit-qr': '📄 Kâğıttaki QR kod' };
  var OYUN_AD = { quiz: 'Kelime Kartı', hazine: 'Hazine Sandığı', balon: 'Patlayan Balon', sifre: 'Şifreli Kelime', kule: 'Kule Dik', grup: 'Dört Grup', merdiven: 'Büyük Merdiven', kacis: 'Kaçış Odası', box: 'Kutu Patlatma', penalty: 'Penaltı Ligi', boss: 'Patron Savaşı', train: 'Cümle Treni', piece: 'Eksik Parça', detective: 'Hata Avcısı' };
  function sayfaAdi(yol) {
    var m = /\/oyun\/([a-z]+)$/.exec(yol); if (m) return '🎮 ' + (OYUN_AD[m[1]] || m[1]);
    for (var i = 0; i < SAYFA_AD.length; i++) if (SAYFA_AD[i][0].test(yol)) return SAYFA_AD[i][1];
    return yol;
  }
  function cubuk(deger, enCok, renk) {
    return '<div style="height:8px;border-radius:99px;background:rgba(28,53,99,.08);overflow:hidden;margin-top:4px"><i style="display:block;height:100%;width:' +
      (enCok ? Math.max(2, Math.round(100 * deger / enCok)) : 0) + '%;background:' + (renk || 'var(--eh-petrol)') + '"></i></div>';
  }
  function satirCubuk(ad, deger, enCok, renk, ek) {
    return '<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;gap:10px;font-size:14px"><span>' + esc(ad) + '</span><b>' + (ek || deger) + '</b></div>' + cubuk(deger, enCok, renk) + '</div>';
  }
  function ziyaretler(gun) {
    gun = gun || 30;
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    rpc('ogretmen_ziyaret', { p_token: token, p_gun: gun }).then(function (z) {
      if (z === null) return oturumBitti();
      var grup = {};
      (z.sayfalar || []).forEach(function (s) { var a = sayfaAdi(s.yol); grup[a] = (grup[a] || 0) + s.goruntuleme; });
      var sayfalar = Object.keys(grup).map(function (a) { return [a, grup[a]]; }).sort(function (a, b) { return b[1] - a[1]; });
      var gunler = z.gunler || [], enGun = Math.max.apply(null, [1].concat(gunler.map(function (g) { return g.ziyaretci; })));
      var kay = z.kaynaklar || [], enKay = Math.max.apply(null, [1].concat(kay.map(function (k) { return k.ziyaretci; })));
      var cih = z.cihazlar || [], topCih = cih.reduce(function (s, c) { return s + c.ziyaretci; }, 0) || 1;
      var saat = {}; (z.saatler || []).forEach(function (s) { saat[s.saat] = s.goruntuleme; });
      var enSaat = Math.max.apply(null, [1].concat(Object.keys(saat).map(function (k) { return saat[k]; })));
      var bos = '<p class="sol">Henüz veri yok.</p>', donem = gun === 1 ? 'bugün' : gun + ' günde';
      var kutu = function (baslik, ic) { return '<div class="og-kutu eh-cam" style="padding:16px 18px"><h3 style="margin:0 0 6px;color:var(--eh-lacivert)">' + baslik + '</h3>' + ic + '</div>'; };
      $app.innerHTML = 
        '<div class="cl-baslik"><h1>Ziyaretler</h1><p>Sitede görünmez; kişi tanınmaz. Öğretmen girişi yapılan bu cihaz sayılmıyor.</p></div>' +
        '<div class="og-zgrup"><section><h2>Bugün</h2><p class="og-zaciklama">Yalnız bugünü sayar; dönem seçimi bu kartları değiştirmez.</p><div class="og-ozet"><div class="eh-cam"><b>' + z.bugun.ziyaretci + '</b><span>ziyaretçi</span></div><div class="eh-cam"><b>' + z.bugun.goruntuleme + '</b><span>sayfa görüntüleme</span></div></div></section>' +
        '<section><h2>Seçilen dönem</h2><div class="og-filtre">' + [1, 7, 30, 90].map(function (g) { return '<button data-g="' + g + '" class="' + (g === gun ? 'on' : '') + '">' + (g === 1 ? 'Bugün' : 'Son ' + g + ' gün') + '</button>'; }).join('') + '</div>' +
        '<div class="og-ozet"><div class="eh-cam"><b>' + z.toplam.ziyaretci + '</b><span>' + donem + ' ziyaretçi' + (gun > 1 ? '*' : '') + '</span></div><div class="eh-cam"><b>' + z.toplam.goruntuleme + '</b><span>' + donem + ' görüntüleme</span></div></div></section></div>' +
        (gun > 1 ? '<p class="cl-not" style="margin:8px 4px 0">* Aynı cihaz her gün yeniden sayılır (kişiyi tanımamak için); bu yüzden dönemdeki gerçek kişi sayısı daha azdır.</p>' : '') +
        (gun === 1 ? '' : kutu('Günlere göre ziyaretçi', gunler.length ? '<div style="display:flex;align-items:flex-end;gap:3px;height:140px;margin-top:10px">' + gunler.map(function (g) {
            return '<div title="' + esc(g.gun) + ': ' + g.ziyaretci + ' ziyaretçi, ' + g.goruntuleme + ' görüntüleme" style="flex:1;min-width:4px;height:' + Math.max(3, Math.round(130 * g.ziyaretci / enGun)) +
              'px;border-radius:5px 5px 2px 2px;background:linear-gradient(180deg,var(--eh-petrol),var(--eh-petrol-koyu))"></div>';
          }).join('') + '</div><div class="sol" style="display:flex;justify-content:space-between;font-size:12px;margin-top:6px"><span>' + esc(gunler[0].gun) + '</span><span>' + esc(gunler[gunler.length - 1].gun) + '</span></div>' : bos)) +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px">' +
        kutu('Nereden geldiler?', kay.length ? kay.map(function (k) {
          var ad = KAYNAK_AD[k.kaynak] || (k.kaynak.indexOf('diger:') === 0 ? '🌐 ' + k.kaynak.slice(6) : k.kaynak);
          return satirCubuk(ad, k.ziyaretci, enKay, 'var(--eh-bronz)');
        }).join('') : bos) +
        kutu('En çok açılan bölümler', sayfalar.length ? sayfalar.slice(0, 15).map(function (s) { return satirCubuk(s[0], s[1], sayfalar[0][1]); }).join('') : bos) +
        kutu('Cihaz', (cih.length ? cih.map(function (c) {
          var ad = { telefon: '📱 Telefon', tablet: '📟 Tablet', bilgisayar: '💻 Bilgisayar' }[c.cihaz] || c.cihaz || '—';
          return satirCubuk(ad, c.ziyaretci, topCih, 'var(--eh-mor)', '%' + Math.round(100 * c.ziyaretci / topCih));
        }).join('') : bos) +
          '<h3 style="margin:18px 0 8px;color:var(--eh-lacivert)">Saatlere göre</h3><div style="display:flex;align-items:flex-end;gap:2px;height:70px">' +
          Array.apply(null, Array(24)).map(function (_, s) { var v = saat[s] || 0;
            return '<div title="' + s + ':00 — ' + v + ' görüntüleme" style="flex:1;height:' + Math.max(2, Math.round(66 * v / enSaat)) + 'px;border-radius:3px;background:' + (v ? 'var(--eh-mor)' : 'rgba(28,53,99,.08)') + '"></div>'; }).join('') +
          '</div><div class="sol" style="display:flex;justify-content:space-between;font-size:11px;margin-top:4px"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>') +
        '</div>';
      $app.querySelectorAll('.og-filtre button[data-g]').forEach(function (b) { b.onclick = function () { ziyaretler(+b.dataset.g); }; });
    });
  }

  // ---------- 👨‍👩‍👧 Veli girişleri (ortak giriş takibi; sunucuda araclar/giris_takip_sema.sql) ----------
  // Veli ve öğrenci aynı no + PIN'le girer; "görünüm" kişinin seçtiği tercih. Eski Veli Portalı girişleri (yalnız tarih + cihaz) de katılır.
  var GT = { gun: 30, g: 'veli', sinif: 'hepsi', sira: 'son' }, GT_VERI = null;
  var GT_GORUNUM = { veli: 'Veli görünümü', ogrenci: 'Öğrenci görünümü', hepsi: 'İkisi birden' };
  var CIHAZ_SIMGE = { telefon: '📱', tablet: '📟', bilgisayar: '💻' };
  function gBadge(g) { return '<span class="og-g ' + (g === 'veli' ? 'veli' : 'ogrenci') + '">' + (g === 'veli' ? 'Veli' : 'Öğrenci') + '</span>'; }
  function noSade(n) { return String(n == null ? '' : n).replace(/^0+(?=\d)/, ''); }
  function girisTakip(degis) {
    if (degis) Object.keys(degis).forEach(function (k) { GT[k] = degis[k]; });
    var veriDegisti = degis && ('gun' in degis || 'g' in degis);
    if (!GT_VERI || veriDegisti) {
      $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return rpc('ogretmen_giris_takip', { p_token: token, p_gun: GT.gun, p_gorunum: GT.g }).then(function (d) {
        if (d === null) return oturumBitti();
        GT_VERI = d; girisTakip();
      }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var D = GT_VERI, hepsi = D.kisiler || [], veliMi = GT.g === 'veli', kim = veliMi ? 'veli' : GT.g === 'ogrenci' ? 'öğrenci' : 'kişi';
    var siniflar = Array.from(new Set(hepsi.filter(function (k) { return !haric(k); }).map(function (k) { return k.sinif; }).concat(OGRENCI.filter(function (o) { return !haric(o); }).map(function (o) { return o.sinif; })).filter(Boolean))).sort();
    if (hepsi.some(disari)) siniflar.push('dis'); if (hepsi.some(benim)) siniflar.push('benim');
    var L = sz(hepsi, GT.sinif);
    L.sort(function (a, b) {
      if (GT.sira === 'ad') return String(a.ad || a.no).localeCompare(String(b.ad || b.no), 'tr');
      if (GT.sira === 'gun') return b.gun - a.gun || String(b.son).localeCompare(String(a.son));
      if (GT.sira === 'sinif') return String(a.sinif || '').localeCompare(String(b.sinif || ''), 'tr') || String(a.ad || '').localeCompare(String(b.ad || ''), 'tr');
      return String(b.son).localeCompare(String(a.son));
    });
    var girisToplam = L.reduce(function (s, k) { return s + (k.giris || 0); }, 0);
    // bu sürede hiç girmeyenler (yalnız veli görünümünde; öğrenci listesi ana ekrandan)
    var girenler = {}; hepsi.forEach(function (k) { girenler[noSade(k.no)] = 1; });
    var girmeyen = veliMi ? sz(OGRENCI, GT.sinif).filter(function (o) { return !benim(o) && !girenler[noSade(o.no)] && o.sinif; })
      .sort(function (a, b) { return String(a.sinif).localeCompare(String(b.sinif), 'tr') || String(a.ad).localeCompare(String(b.ad), 'tr'); }) : [];
    // en çok açılan bölümler (sayfa adına göre birleştirilir; değer = kaç kişi açtı)
    var grup = {}; (D.sayfalar || []).forEach(function (s) { var a = sayfaAdi(s.yol), x = grup[a] || (grup[a] = { kisi: 0, n: 0 }); x.kisi = Math.max(x.kisi, s.kisi); x.n += s.n; });
    var bolumler = Object.keys(grup).map(function (a) { return [a, grup[a].kisi, grup[a].n]; }).sort(function (a, b) { return b[1] - a[1] || b[2] - a[2]; });
    var th = function (o, ad) { return '<th data-gs="' + o + '"' + (GT.sira === o ? ' style="color:var(--eh-lacivert)"' : '') + '>' + ad + (GT.sira === o ? ' ▾' : '') + '</th>'; };

    $app.innerHTML = altSekme('veli', 'gir') +
      '<div class="cl-baslik"><h1>👨‍👩‍👧 Veli girişleri</h1><p>Okul no + veli PIN\'iyle giriş yapanlar, en yeni giren en üstte. Satıra dokununca o numarayla hangi gün hangi bölümlere bakıldığı açılır.</p></div>' +
      '<div class="og-filtre">' + ['veli', 'ogrenci', 'hepsi'].map(function (g) { return '<button data-gg="' + g + '" class="' + (GT.g === g ? 'on' : '') + '">' + GT_GORUNUM[g] + '</button>'; }).join('') + '</div>' +
      '<div class="og-filtre">' + [7, 30, 90].map(function (g) { return '<button data-gd="' + g + '" class="' + (GT.gun === g ? 'on' : '') + '">Son ' + g + ' gün</button>'; }).join('') +
        ['hepsi'].concat(siniflar).map(function (s) { return '<button data-gc="' + esc(s) + '" class="' + (GT.sinif === s ? 'on' : '') + '">' + esc(szAd(s)) + '</button>'; }).join('') +
        '<button id="gt-yenile">↻ Yenile</button></div>' +
      '<div class="og-ozet"><div class="eh-cam"><b>' + L.length + '</b><span>giriş yapan ' + kim + '</span></div>' +
        '<div class="eh-cam"><b>' + L.filter(function (k) { return new Date(k.son) > new Date(Date.now() - 7 * 864e5); }).length + '</b><span>son 7 günde giren</span></div>' +
        '<div class="eh-cam"><b>' + girisToplam + '</b><span>giriş (şifreyle)</span></div>' +
        (veliMi ? '<div class="eh-cam"><b>' + girmeyen.length + '</b><span>hiç girmeyen veli</span></div>' : '') + '</div>' +
      '<p class="cl-not" style="margin:8px 4px 0">Aynı no + PIN\'i öğrenci de kullanabildiği için "veli görünümü", giren kişinin seçtiği görünümdür. ' +
        'Sayfa kaydı 5 Aralık 2026\'da başladı; öncesinden yalnız Veli Portalı girişleri (tarih ve cihaz) var. Aynı sayfa 10 dakikada bir kez sayılır.</p>' +
      '<div class="og-kutu eh-cam">' + (L.length ? '<table class="og-tablo"><thead><tr>' + th('ad', 'Öğrenci') + th('sinif', 'Sınıf') + th('son', 'Son giriş') + th('gun', 'Gün') +
        '<th title="Numara ve PIN yazılarak yapılan giriş sayısı">Giriş</th><th>Baktığı bölümler</th><th class="og-gizle-dar">Cihaz</th></tr></thead><tbody>' +
        L.map(function (k) {
          var cips = (k.bolumler || []).slice(0, 4).map(function (b) { return '<span class="og-cip" title="' + esc(b.yol) + '">' + esc(sayfaAdi(b.yol)) + (b.n > 1 ? ' <b>' + b.n + '</b>' : '') + '</span>'; }).join('');
          var gor = GT.g === 'hepsi' ? ' ' + (k.gorunumler || []).map(gBadge).join(' ') : '';
          return '<tr class="tik" data-gno="' + esc(k.no) + '"><td>' + kisi(k.no, k.ad, '<b>' + esc(k.ad || '—') + '</b> <span class="sol">' + esc(k.no) + '</span>' + gor) + '</td><td>' + (esc(sinifYaz(k.sinif)) || '<span class="sol">—</span>') + '</td>' +
            '<td style="white-space:nowrap">' + tarih(k.son) + '</td><td>' + k.gun + '</td><td>' + (k.giris || '<span class="sol">—</span>') + '</td><td><div class="og-cipler">' + cips + '</div></td>' +
            '<td class="og-gizle-dar">' + (CIHAZ_SIMGE[k.cihaz] || '') + '</td></tr>';
        }).join('') + '</tbody></table>' : '<p class="sol" style="padding:10px 12px">Bu sürede ' + (GT.sinif === 'hepsi' ? '' : esc(GT.sinif) + ' sınıfından ') + 'giriş yapan ' + kim + ' yok.</p>') + '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px">' +
        '<div class="og-kutu eh-cam" style="padding:16px 18px"><h3 style="margin:0 0 4px;color:var(--eh-lacivert)">En çok bakılan bölümler</h3><p class="sol" style="margin:0 0 6px;font-size:13px">Kaç farklı ' + kim + ' açtı (bütün sınıflar)</p>' +
          (bolumler.length ? bolumler.slice(0, 15).map(function (s) { return satirCubuk(s[0], s[1], bolumler[0][1], 'var(--eh-bronz)', s[1] + ' kişi'); }).join('') : '<p class="sol">Henüz veri yok.</p>') + '</div>' +
        (veliMi ? '<div class="og-kutu eh-cam" style="padding:16px 18px"><h3 style="margin:0 0 4px;color:var(--eh-lacivert)">Bu sürede hiç girmeyenler</h3><p class="sol" style="margin:0 0 6px;font-size:13px">Son ' + GT.gun + ' günde bu numarayla veli görünümünde giriş olmamış öğrenciler' + (GT.sinif === 'hepsi' ? '' : ' · ' + esc(GT.sinif)) + '</p>' +
          (girmeyen.length ? '<details><summary class="sol" style="cursor:pointer">' + girmeyen.length + ' öğrenciyi göster</summary>' + girmeyen.map(function (o) {
            return '<div style="display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-top:1px solid var(--eh-cizgi);font-size:14px">' + kisi(o.no, o.ad, esc(o.ad) + ' <span class="sol">' + esc(o.no) + '</span>') + '<span class="sol">' + esc(o.sinif) + '</span></div>';
          }).join('') + '</details>' : '<p class="sol">Hepsi en az bir kez girmiş.</p>') + '</div>' : '') +
      '</div>';
    document.getElementById('gt-yenile').onclick = function () { GT_VERI = null; girisTakip(); };
    $app.querySelectorAll('button[data-gg]').forEach(function (b) { b.onclick = function () { girisTakip({ g: b.dataset.gg }); }; });
    $app.querySelectorAll('button[data-gd]').forEach(function (b) { b.onclick = function () { girisTakip({ gun: +b.dataset.gd }); }; });
    $app.querySelectorAll('button[data-gc]').forEach(function (b) { b.onclick = function () { girisTakip({ sinif: b.dataset.gc }); }; });
    $app.querySelectorAll('th[data-gs]').forEach(function (h) { h.onclick = function () { girisTakip({ sira: h.dataset.gs }); }; });
    $app.querySelectorAll('tr.tik[data-gno]').forEach(function (tr) { tr.onclick = function () { git('/veli/' + tr.dataset.gno); }; });
  }

  function girisKisi(no) {
    var k = (GT_VERI && GT_VERI.kisiler || []).filter(function (x) { return x.no === no; })[0] || {};
    var o = OGRENCI.filter(function (x) { return noSade(x.no) === noSade(no); })[0] || {};
    var ad = k.ad || o.ad || no, sinif = k.sinif || o.sinif || '';
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    rpc('ogretmen_giris_kisi', { p_token: token, p_no: no }).then(function (E) {
      if (E === null) return oturumBitti();
      var gunler = [], son = null;
      E.forEach(function (e) {
        var d = new Date(e.zaman), anahtar = d.toLocaleDateString('tr-TR');
        if (!son || son.anahtar !== anahtar) { son = { anahtar: anahtar, d: d, olaylar: [] }; gunler.push(son); }
        son.olaylar.push(e);
      });
      var veliGun = gunler.filter(function (g) { return g.olaylar.some(function (e) { return e.gorunum === 'veli'; }); }).length;
      var olayYazi = function (e) {
        if (e.olay === 'giris') return '🔑 <b>Giriş yaptı</b> <span class="sol">· ' + esc(sayfaAdi(e.yol)) + '</span>';
        if (e.olay === 'portal') return '🔑 <b>Veli Portalı\'na giriş</b> <span class="sol">· eski kayıt (yalnız giriş, sayfalar o dönemde tutulmuyordu)</span>';
        if (e.olay === 'gorunum') return '🔁 <b>' + (e.gorunum === 'veli' ? 'Veli' : 'Öğrenci') + ' görünümüne geçti</b> <span class="sol">· ' + esc(sayfaAdi(e.yol)) + '</span>';
        return esc(sayfaAdi(e.yol));
      };
      var gunHtml = gunler.map(function (g) {
        return '<div class="og-kutu eh-cam" style="padding:14px 18px"><h3 style="margin:0 0 6px;color:var(--eh-lacivert)">' +
          g.d.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' <span class="sol" style="font-size:13px;font-weight:600">· ' + g.olaylar.length + ' kayıt</span></h3>' +
          g.olaylar.map(function (e) {
            return '<div class="og-iz"><span class="sol saat">' + new Date(e.zaman).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) + '</span>' + gBadge(e.gorunum) +
              '<span class="ne">' + olayYazi(e) + (e.olay === 'sayfa' || e.olay === 'giris' || e.olay === 'gorunum' ? '<span class="yol">' + esc(e.yol) + '</span>' : '') + '</span>' +
              '<span class="sol">' + (CIHAZ_SIMGE[e.cihaz] || '') + '</span></div>';
          }).join('') + '</div>';
      }).join('');
      $app.innerHTML = '<nav class="cl-yol"><a href="#" id="geri">‹ Veli girişleri</a></nav>' +
        '<div class="cl-baslik"><h1>' + foto(no, ad, true) + '<span>' + esc(ad) + '</span></h1><p>' + esc(sinif) + (sinif ? ' · ' : '') + 'Okul no ' + esc(no) + ' · ' + veliGun + ' gün veli görünümünde giriş · ' +
        'bu numarayla yapılan bütün girişler (veli ve öğrenci görünümü), en yeni önce</p></div>' + gozlemDugmeleri(no) + analizYeri(no) +
        '<h2 class="sa-baslik">🧾 Gün gün bütün kayıtlar</h2>' +
        (gunHtml || '<div class="cl-panel eh-cam" style="margin-top:16px">Bu numarayla giriş kaydı yok.</div>');
      document.getElementById('geri').onclick = function (e) { e.preventDefault(); geri('/veli'); };
      analizDoldur(no);
    }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
  }

  // ---------- 🙋 Misafirler: giriş yapmadan Alıştırmalar'da çalışanlar (sunucuda araclar/misafir_sema.sql) ----------
  var MS = { gun: 30 }, MS_VERI = null;
  function alistirmaSekme(hangi) { return altSekme('alistirma', hangi); }
  function trKucuk(s) { return String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim(); }
  function adEslesen(ad) {   // misafirin yazdığı ad bir öğrencimizin adı ya da tam adıyla aynı mı (yalnız ipucu)
    var a = trKucuk(ad); if (a.length < 2) return [];
    return OGRENCI.filter(function (o) { var t = trKucuk(o.ad); return t === a || t.split(' ')[0] === a; });
  }
  function misafirEtiket(k) { return k.ad ? esc(k.ad) : '<span class="sol">adsız</span>'; }
  function misafirler(degis) {
    if (degis) Object.keys(degis).forEach(function (x) { MS[x] = degis[x]; });
    if (!MS_VERI || (degis && 'gun' in degis)) {
      $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return rpc('ogretmen_misafir', { p_token: token, p_gun: MS.gun }).then(function (d) {
        if (d === null) return oturumBitti();
        MS_VERI = d; misafirler();
      }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var D = MS_VERI, L = D.kisiler || [];
    var hafta = L.filter(function (k) { return new Date(k.son) > new Date(Date.now() - 7 * 864e5); }).length;
    var toplam = L.reduce(function (s, k) { return s + (k.kayit || 0); }, 0), oyun = L.reduce(function (s, k) { return s + (k.oyun || 0); }, 0);
    var eslesen = L.filter(function (k) { return adEslesen(k.ad).length; }).length;
    var tm = (D.temalar || []), enTm = tm.length ? tm[0].kisi : 1;
    $app.innerHTML = alistirmaSekme('mis') +
      '<div class="cl-baslik"><h1>🙋 Misafir çalışmaları</h1><p>Giriş yapmadan Alıştırmalar\'da çalışanlar, en yeni en üstte. Her satır bir cihaz (tarayıcı); ad, kişinin kendi yazdığı addır. Satıra dokununca bütün çalışmaları açılır.</p></div>' +
      '<div class="og-filtre">' + [7, 30, 90].map(function (g) { return '<button data-mg="' + g + '" class="' + (MS.gun === g ? 'on' : '') + '">Son ' + g + ' gün</button>'; }).join('') + '<button id="ms-yenile">↻ Yenile</button></div>' +
      '<div class="og-ozet"><div class="eh-cam"><b>' + L.length + '</b><span>misafir (cihaz)</span></div><div class="eh-cam"><b>' + hafta + '</b><span>son 7 günde çalışan</span></div>' +
        '<div class="eh-cam"><b>' + toplam + '</b><span>alıştırma</span></div><div class="eh-cam"><b>' + oyun + '</b><span>oyun açma</span></div>' +
        '<div class="eh-cam"><b>' + eslesen + '</b><span>adı bir öğrencimizle aynı</span></div></div>' +
      '<p class="cl-not" style="margin:8px 4px 0">Kayıt 5 Aralık 2026\'da başladı. Aynı kişi başka cihazdan girerse ayrı satır olur; tarayıcı verisini silen yeni misafir sayılır. "Adı bir öğrencimizle aynı" yalnız ipucudur: giriş yapmadan çalışan öğrencimiz olabilir.</p>' +
      '<div class="og-kutu eh-cam">' + (L.length ? '<table class="og-tablo"><thead><tr><th>Misafir</th><th>Sınıf</th><th>Son çalışma</th><th>Gün</th><th>Alıştırma</th><th>Ort. başarı</th><th>Oyun</th><th>Temalar</th><th class="og-gizle-dar">Cihaz</th></tr></thead><tbody>' +
        L.map(function (k) {
          var es = adEslesen(k.ad), esH = es.length ? '<div class="sol" style="font-size:12px">📛 bu adda öğrencimiz: ' + es.slice(0, 2).map(function (o) { return esc(o.ad) + (o.sinif ? ' (' + esc(o.sinif) + ')' : ''); }).join(', ') + (es.length > 2 ? ' +' + (es.length - 2) : '') + '</div>' : '';
          var digerAd = (k.adlar || []).filter(function (a) { return a !== k.ad; });
          return '<tr class="tik" data-mk="' + esc(k.kimlik) + '"><td><b>' + misafirEtiket(k) + '</b> <span class="sol" style="font-size:11.5px">#' + esc(k.kimlik.slice(0, 5)) + '</span>' +
            (digerAd.length ? '<div class="sol" style="font-size:12px">başka adlar: ' + digerAd.map(esc).join(', ') + '</div>' : '') + esH + '</td>' +
            '<td>' + (k.siniflar || []).sort().map(function (s) { return s + '.'; }).join(' ') + '</td><td style="white-space:nowrap">' + tarih(k.son) + '</td><td>' + k.gun + '</td>' +
            '<td>' + (k.kayit || '<span class="sol">—</span>') + '</td><td>' + (k.ort != null ? '%' + k.ort : '') + '</td><td>' + (k.oyun || '') + '</td>' +
            '<td><div class="og-cipler">' + (k.temalar || []).slice(0, 4).map(function (x) { return '<span class="og-cip" title="' + esc(temaAdi(x.tema)) + '">' + esc(x.tema) + (x.n > 1 ? ' <b>' + x.n + '</b>' : '') + '</span>'; }).join('') + '</div></td>' +
            '<td class="og-gizle-dar">' + (CIHAZ_SIMGE[k.cihaz] || '') + '</td></tr>';
        }).join('') + '</tbody></table>' : '<p class="sol" style="padding:10px 12px">Bu sürede misafir olarak çalışan yok.</p>') + '</div>' +
      (tm.length ? '<div class="og-kutu eh-cam" style="padding:16px 18px"><h3 style="margin:0 0 4px;color:var(--eh-lacivert)">Misafirlerin en çok çalıştığı temalar</h3><p class="sol" style="margin:0 0 6px;font-size:13px">Kaç farklı misafir çalıştı</p>' +
        tm.slice(0, 12).map(function (x) { return satirCubuk(temaAdi(x.tema), x.kisi, enTm, 'var(--eh-mor)', x.kisi + ' misafir · ' + x.n + ' kayıt'); }).join('') + '</div>' : '');
    $app.querySelectorAll('button[data-mg]').forEach(function (b) { b.onclick = function () { misafirler({ gun: +b.dataset.mg }); }; });
    document.getElementById('ms-yenile').onclick = function () { MS_VERI = null; misafirler(); };
    $app.querySelectorAll('tr.tik[data-mk]').forEach(function (tr) { tr.onclick = function () { git('/alistirma/misafir/' + tr.dataset.mk); }; });
  }
  function misafirKisi(kimlik) {
    var k = (MS_VERI && MS_VERI.kisiler || []).filter(function (x) { return x.kimlik === kimlik; })[0] || { kimlik: kimlik };
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    rpc('ogretmen_misafir_kisi', { p_token: token, p_kimlik: kimlik }).then(function (E) {
      if (E === null) return oturumBitti();
      var ad = k.ad || (E.filter(function (e) { return e.ad; })[0] || {}).ad || '';
      var es = adEslesen(ad);
      $app.innerHTML = '<nav class="cl-yol"><a href="#" id="geri">‹ Misafirler</a></nav>' +
        '<div class="cl-baslik"><h1>🙋 ' + (ad ? esc(ad) : 'Adsız misafir') + ' <span class="sol" style="font-size:16px">#' + esc(kimlik.slice(0, 5)) + '</span></h1><p>Misafir · ' + E.length + ' kayıt' +
        (es.length ? ' · 📛 bu adda öğrencimiz: ' + es.map(function (o) { return esc(o.ad) + (o.sinif ? ' (' + esc(o.sinif) + ')' : ''); }).join(', ') : '') + '</p></div>' +
        (E.length ? satirlar(E, false) : '<div class="cl-panel eh-cam" style="margin-top:16px">Kayıt yok.</div>');
      document.getElementById('geri').onclick = function (e) { e.preventDefault(); geri('/alistirma/misafir'); };
    }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
  }

  // ---------- 🏫 Sınıf listesi: her bölümde (Alıştırmalar, Veli girişleri, LGS) sınıfa dokun → sınıftaki BÜTÜN öğrenciler ----------
  // Kim en son ne yaptı, kim siteye hiç girmedi, kim girip hiç çalışmadı. Veri: ogretmen_sinif_takip (araclar/sinif_takip_sema.sql), 2 dk önbellek.
  var ALT_SEKME = {
    alistirma: [['/alistirma', 'ogr', '🎒 Öğrenciler'], ['/alistirma/sinif', 'sin', '🏫 Sınıf listesi'], ['/alistirma/misafir', 'mis', '🙋 Misafirler']],
    veli: [['/veli', 'gir', '👨‍👩‍👧 Girişler'], ['/veli/sinif', 'sin', '🏫 Sınıf listesi']],
    lgs: [['/lgs', 'ozet', '🧭 Yolculuk'], ['/lgs/sinif', 'sin', '🏫 Sınıf listesi']]
  };
  function altSekme(bolum, hangi) {
    setTimeout(function () {
      $app.querySelectorAll('[data-altsek]').forEach(function (b) {
        b.onclick = function () {
          var r = b.dataset.altsek;
          if (r === '/alistirma/misafir') MS_VERI = null;
          if (/\/sinif$/.test(r)) ST = null;   // sınıf listesine her girişte taze veri
          git(r);
        };
      });
    }, 0);
    return '<div class="og-filtre og-alt-sekme">' + ALT_SEKME[bolum].map(function (s) {
      return '<button data-altsek="' + s[0] + '" class="' + (hangi === s[1] ? 'on' : '') + '">' + s[2] + '</button>'; }).join('') + '</div>';
  }
  var ST = null, ST_ZAMAN = 0, ST_FILTRE = 'hepsi', ST_SIRA = 'son';
  var ST_BASLIK = { alistirma: '✏️ Alıştırmalar', veli: '👨‍👩‍👧 Veli girişleri', lgs: '🧭 LGS Yolculuğu' };
  function stSinif(o) { return o.sinif || 'diger'; }
  function stSinifAdi(s) { return s === 'diger' ? 'Sınıfı belirsiz' : benimSube(s) ? OGR_AD + ' (' + s.charAt(0) + '. sınıf)' : sinifYaz(s); }
  function gunOnce(z) {   // "3 gün önce", "2 hafta önce"
    if (!z) return '';
    var g = Math.floor((Date.now() - new Date(z)) / 864e5);
    return g < 1 ? 'bugün' : g < 2 ? 'dün' : g < 14 ? g + ' gün önce' : g < 60 ? Math.floor(g / 7) + ' hafta önce' : Math.floor(g / 30) + ' ay önce';
  }
  function stZaman(z) { return z ? '<span style="white-space:nowrap">' + tarih(z) + '</span><div class="sol" style="font-size:12px">' + gunOnce(z) + '</div>' : '<span class="sol">—</span>'; }
  // Bir öğrencinin bölüme göre durumu: k (süzgeç anahtarı), ad, renk, sira (küçük olan üstte), zaman (sıralama), ne (en son ne yaptı)
  function stDurum(bolum, o) {
    var d = { zaman: null, ne: '' };
    if (bolum === 'alistirma') {
      var c = o.cal_son;
      if (c) {
        d.zaman = c.zaman; d.sira = 0;
        if (o.cal_hafta > 0) { d.k = 'hafta'; d.ad = 'Bu hafta çalıştı'; d.renk = 'yesil'; } else { d.k = 'once'; d.ad = 'Bu hafta çalışmadı'; d.renk = 'mavi'; }
        d.ne = '<b>' + esc(ETK[c.etkinlik] || c.etkinlik) + '</b> · ' + esc(ogeAdi(c)) + (c.toplam > 0 && c.etkinlik !== 'pdf' && c.etkinlik !== 'oyun' ? ' · <b>' + c.dogru + '/' + c.toplam + '</b>' : '') +
          '<div class="sol" style="font-size:12px">' + esc(temaAdi(c.tema)) + '</div>';
      } else if (o.giris_son) { d.k = 'girdi'; d.ad = 'Girdi, hiç çalışmadı'; d.renk = 'sari'; d.sira = 1; d.zaman = o.giris_son; d.ne = '<span class="sol">Alıştırma kaydı yok' + (o.son_yol ? ' · en son baktığı yer: ' + esc(sayfaAdi(o.son_yol)) : '') + '</span>'; }
      else { d.k = 'hic'; d.ad = 'Siteye hiç girmedi'; d.renk = 'kirmizi'; d.sira = 2; d.ne = '<span class="sol">Okul no + PIN ile hiç giriş yok</span>'; }
    } else if (bolum === 'veli') {
      if (o.veli_son) { d.k = 'veli'; d.ad = 'Veli girdi'; d.renk = 'yesil'; d.sira = 0; d.zaman = o.veli_son; }
      else if (o.ogr_son) { d.k = 'ogr'; d.ad = 'Yalnız öğrenci görünümü'; d.renk = 'mavi'; d.sira = 1; d.zaman = o.ogr_son; }
      else if (o.giris_son) { d.k = 'bilinmiyor'; d.ad = 'Girdi (görünüm bilinmiyor)'; d.renk = 'gri'; d.sira = 1; d.zaman = o.giris_son; }
      else { d.k = 'hic'; d.ad = 'Hiç girmedi'; d.renk = 'kirmizi'; d.sira = 2; }
      d.ne = o.son_yol ? 'En son: <b>' + esc(sayfaAdi(o.son_yol)) + '</b> ' + gBadge(o.son_yol_gorunum) + '<div class="sol" style="font-size:12px">' + tarih(o.son_yol_zaman) + '</div>'
        : o.giris_son ? '<span class="sol">Baktığı sayfalar 5 Aralık\'tan önce tutulmuyordu</span>' : '<span class="sol">Okul no + PIN ile hiç giriş yok</span>';
    } else {
      var L = o.lgs, s = L && L.son;
      if (!L) {
        if (o.giris_son) { d.k = 'katilmadi'; d.ad = 'Katılmadı'; d.renk = 'sari'; d.sira = 2; d.ne = '<span class="sol">Siteye girdi, LGS Yolculuğu\'na katılmadı</span>'; }
        else { d.k = 'hic'; d.ad = 'Siteye hiç girmedi'; d.renk = 'kirmizi'; d.sira = 3; d.ne = '<span class="sol">Okul no + PIN ile hiç giriş yok</span>'; }
      } else {
        d.zaman = s ? (s.bitti || s.basladi) : L.katildi;
        d.ne = s ? '<b>' + (s.bitti ? 'Bitirdi' : 'Başladı, bitirmedi') + '</b> · ' + esc(lgsHafta(s.hafta)) + (s.bitti && s.dogru != null ? ' · <b>' + s.dogru + '/' + lgsToplam(s) + ' doğru</b>' + (s.bos ? ' <span class="sol">(' + s.bos + ' boş)</span>' : '') : '')
          : '<b>Katıldı</b> · <span class="sol">hiç set açmadı</span>';
        if (L.durum !== 'aktif') { d.k = 'durdu'; d.ad = L.durum === 'birakti' ? 'Bıraktı' : 'Durduruldu'; d.renk = 'gri'; d.sira = 1; }
        else if (!s) { d.k = 'baslamadi'; d.ad = 'Katıldı, hiç başlamadı'; d.renk = 'sari'; d.sira = 1; }
        else if (L.bu_hafta === 'bitti') { d.k = 'bitti'; d.ad = 'Bu hafta bitirdi'; d.renk = 'yesil'; d.sira = 0; }
        else if (L.bu_hafta === 'basladi') { d.k = 'basladi'; d.ad = 'Bu hafta başladı'; d.renk = 'mavi'; d.sira = 0; }
        else { d.k = 'bekliyor'; d.ad = 'Bu haftayı çözmedi'; d.renk = 'turuncu'; d.sira = 0; }
      }
    }
    return d;
  }
  // Süzgeç düğmeleri: sırayla (adı, renk) — sayısı 0 olanlar gösterilmez
  var ST_SUZGEC = {
    alistirma: [['hafta', 'Bu hafta çalıştı'], ['once', 'Bu hafta çalışmadı'], ['girdi', 'Girdi, hiç çalışmadı'], ['hic', 'Siteye hiç girmedi']],
    veli: [['veli', 'Veli girdi'], ['ogr', 'Yalnız öğrenci görünümü'], ['bilinmiyor', 'Görünüm bilinmiyor'], ['hic', 'Hiç girmedi']],
    lgs: [['bitti', 'Bu hafta bitirdi'], ['basladi', 'Bu hafta başladı'], ['bekliyor', 'Bu haftayı çözmedi'], ['baslamadi', 'Katıldı, hiç başlamadı'], ['durdu', 'Durduruldu'], ['katilmadi', 'Katılmadı'], ['hic', 'Siteye hiç girmedi']]
  };
  function stRozet(d) { return '<span class="og-d ' + d.renk + '">' + d.ad + '</span>'; }
  function sinifTakip(bolum, sube) {
    if (!ST || Date.now() - ST_ZAMAN > 120000) {
      $app.innerHTML = altSekme(bolum, 'sin') + '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return rpc('ogretmen_sinif_takip', { p_token: token }).then(function (d) {
        if (d === null) return oturumBitti();
        ST = d; ST_ZAMAN = Date.now(); sinifTakip(bolum, sube);
      }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var hepsi = ST.ogrenciler || [];
    var siniflar = Array.from(new Set(hepsi.map(stSinif))).sort(function (a, b) { return a === 'diger' ? 1 : b === 'diger' ? -1 : a.localeCompare(b, 'tr', { numeric: true }); });
    var lgsAcik = {}; (ST.lgs_ayar || []).forEach(function (a) { lgsAcik[a.sinif] = a.acik; });
    if (!sube || siniflar.indexOf(sube) < 0) return sinifSec(bolum, hepsi, siniflar, lgsAcik);
    sinifSayfa(bolum, sube, hepsi, siniflar, lgsAcik);
  }
  function sinifSec(bolum, hepsi, siniflar, lgsAcik) {
    var aciklama = {
      alistirma: 'Bir sınıfa dokun: sınıftaki bütün öğrenciler, kim en son hangi alıştırmayı yaptı, kim siteye girdi ama hiç çalışmadı, kim hiç girmedi.',
      veli: 'Bir sınıfa dokun: sınıftaki her öğrencinin velisi en son ne zaman girdi, nereye baktı; hiç girmeyenler.',
      lgs: 'Bir sınıfa dokun: sınıftaki bütün öğrenciler; kim katıldı, kim bu haftanın setini çözdü, kim katılmadı ya da siteye hiç girmedi.'
    }[bolum];
    var gruplar = {};
    siniflar.forEach(function (s) { var n = s === 'diger' ? '?' : benimSube(s) ? 'ö' : disSube(s) ? 'z' : (String(s).match(/^\d+/) || ['?'])[0]; (gruplar[n] = gruplar[n] || []).push(s); });
    var kartlar = Object.keys(gruplar).sort().map(function (n) {
      if (n === 'ö') return '<h2 class="og-grup">' + OGR_AD + ' <span class="sol" style="text-transform:none;letter-spacing:0">· sayımlara girmez</span></h2><div class="og-siniflar">' + gruplar[n].map(function (s) {
        return '<button type="button" class="og-sinif eh-cam" data-sube="' + esc(s) + '"><b>' + esc(stSinifAdi(s)) + '</b><span class="sol">okul no 9000</span></button>'; }).join('') + '</div>';
      var not = bolum === 'lgs' && n !== '?' && n !== 'z' ? (lgsAcik[n] ? ' <span class="sol" style="text-transform:none;letter-spacing:0">· katılım açık</span>' : ' <span class="sol" style="text-transform:none;letter-spacing:0">· katılım kapalı</span>') : '';
      return '<h2 class="og-grup">' + (n === '?' ? 'Sınıfı belirsiz' : n === 'z' ? DIS_AD + ' <span class="sol" style="text-transform:none;letter-spacing:0">· sınıf sayımlarına girmez</span>' : n + '. sınıflar') + not + '</h2><div class="og-siniflar">' + gruplar[n].map(function (s) {
        var L = hepsi.filter(function (o) { return stSinif(o) === s; }), say = {};
        L.forEach(function (o) { var d = stDurum(bolum, o); say[d.k] = (say[d.k] || 0) + 1; });
        var satir = function (k, ad, renk) { return say[k] ? '<span class="og-d ' + renk + '">' + say[k] + ' ' + ad + '</span>' : ''; };
        var ic = bolum === 'alistirma' ? satir('hafta', 'bu hafta çalıştı', 'yesil') + satir('girdi', 'girdi, çalışmadı', 'sari') + satir('hic', 'hiç girmedi', 'kirmizi')
          : bolum === 'veli' ? satir('veli', 'veli girdi', 'yesil') + satir('hic', 'hiç girmedi', 'kirmizi')
          : satir('bitti', 'bu hafta bitirdi', 'yesil') + satir('bekliyor', 'çözmedi', 'turuncu') + satir('baslamadi', 'hiç başlamadı', 'sari') +
            '<span class="og-d gri">' + L.filter(function (o) { return o.lgs; }).length + ' katılımcı</span>';
        return '<button type="button" class="og-sinif eh-cam" data-sube="' + esc(s) + '"><b>' + esc(stSinifAdi(s)) + '</b><span class="sol">' + L.length + ' öğrenci</span><span class="og-sinif-say">' + ic + '</span></button>';
      }).join('') + '</div>';
    }).join('');
    $app.innerHTML = altSekme(bolum, 'sin') +
      '<div class="cl-baslik"><h1>🏫 Sınıf listesi · ' + ST_BASLIK[bolum].replace(/^\S+\s/, '') + '</h1><p>' + aciklama + '</p></div>' +
      '<div class="og-filtre"><button id="st-yenile">↻ Yenile</button></div>' + kartlar;
    document.getElementById('st-yenile').onclick = function () { ST = null; sinifTakip(bolum); };
    $app.querySelectorAll('[data-sube]').forEach(function (b) { b.onclick = function () { ST_FILTRE = 'hepsi'; git('/' + bolum + '/sinif/' + encodeURIComponent(b.dataset.sube)); }; });
  }
  function sinifSayfa(bolum, sube, hepsi, siniflar, lgsAcik) {
    var L = hepsi.filter(function (o) { return stSinif(o) === sube; }).map(function (o) { return { o: o, d: stDurum(bolum, o) }; });
    var say = {}; L.forEach(function (x) { say[x.d.k] = (say[x.d.k] || 0) + 1; });
    if (ST_FILTRE !== 'hepsi' && !say[ST_FILTRE]) ST_FILTRE = 'hepsi';
    var G = L.filter(function (x) { return ST_FILTRE === 'hepsi' || x.d.k === ST_FILTRE; });
    G.sort(function (a, b) {
      if (ST_SIRA === 'ad') return String(a.o.ad).localeCompare(String(b.o.ad), 'tr');
      return a.d.sira - b.d.sira || String(b.d.zaman || '').localeCompare(String(a.d.zaman || '')) || String(a.o.ad).localeCompare(String(b.o.ad), 'tr');
    });
    var renkler = {}; L.forEach(function (x) { renkler[x.d.k] = x.d.renk; });
    var suzgec = '<div class="og-filtre"><button data-stf="hepsi" class="' + (ST_FILTRE === 'hepsi' ? 'on' : '') + '">Hepsi (' + L.length + ')</button>' +
      ST_SUZGEC[bolum].filter(function (s) { return say[s[0]]; }).map(function (s) {
        return '<button data-stf="' + s[0] + '" class="' + (ST_FILTRE === s[0] ? 'on' : '') + '"><span class="og-nokta ' + renkler[s[0]] + '"></span>' + s[1] + ' (' + say[s[0]] + ')</button>';
      }).join('') + '</div>';
    var sira = '<div class="og-filtre" style="margin-top:8px">' + [['son', '🕒 En son hareket önce'], ['ad', 'Ada göre']].map(function (s) {
      return '<button data-sts="' + s[0] + '" class="' + (ST_SIRA === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '<button id="st-yenile">↻ Yenile</button></div>';
    var sinifDugme = '<div class="og-filtre">' + siniflar.map(function (s) { return '<button data-stc="' + esc(s) + '" class="' + (s === sube ? 'on' : '') + '">' + esc(stSinifAdi(s)) + '</button>'; }).join('') + '</div>';
    var hic = say.hic || 0, ozet;
    if (bolum === 'alistirma') ozet = [[(say.hafta || 0), 'bu hafta çalıştı'], [(say.hafta || 0) + (say.once || 0), 'en az bir kez çalıştı'], [say.girdi || 0, 'girdi, hiç çalışmadı'], [hic, 'siteye hiç girmedi']];
    else if (bolum === 'veli') ozet = [[say.veli || 0, 'velisi girdi'], [L.filter(function (x) { return x.o.veli_son && new Date(x.o.veli_son) > new Date(Date.now() - 7 * 864e5); }).length, 'son 7 günde veli girdi'], [say.ogr || 0, 'yalnız öğrenci görünümü'], [hic, 'hiç girmedi']];
    else ozet = [[L.filter(function (x) { return x.o.lgs; }).length, 'katılımcı'], [say.bitti || 0, 'bu hafta bitirdi'], [(say.bekliyor || 0) + (say.baslamadi || 0), 'bu hafta çözmedi'], [(say.katilmadi || 0) + hic, 'katılmadı']];
    var sinifNo = +(String(sube).match(/^\d+/) || [0])[0];
    var not = bolum === 'lgs' ? (lgsAcik[sinifNo] ? '' : '<p class="cl-not" style="margin:10px 4px 0">🔒 ' + sinifNo + '. sınıflarda katılım şu an kapalı (LGS Yolculuğu › Ayarlar).</p>')
      : bolum === 'veli' ? '<p class="cl-not" style="margin:10px 4px 0">Veli ve öğrenci aynı okul no + PIN ile girer; "veli" kişinin seçtiği görünümdür. Baktığı sayfalar 5 Aralık 2026\'dan beri tutuluyor; daha eski girişlerin yalnız tarihi var.</p>'
      : '<p class="cl-not" style="margin:10px 4px 0">"Siteye hiç girmedi": bu okul no + PIN ile ne öğrenci ne veli olarak hiç giriş yapılmamış. Giriş yapmadan (misafir olarak) çalışmış olabilir; onlar 🙋 Misafirler\'de, adlarıyla.</p>';
    var bas = bolum === 'alistirma' ? '<th>Durum</th><th>En son ne yaptı</th><th>Ne zaman</th><th class="og-gizle-dar">Bu hafta</th><th class="og-gizle-dar">Toplam</th><th class="og-gizle-dar">Ort.</th><th class="og-gizle-dar">Siteye son giriş</th>'
      : bolum === 'veli' ? '<th>Durum</th><th>Veli olarak son giriş</th><th class="og-gizle-dar">Öğrenci olarak son giriş</th><th>En son baktığı yer</th><th class="og-gizle-dar">Giriş günü</th>'
      : '<th>Durum</th><th>En son ne yaptı</th><th>Ne zaman</th><th class="og-gizle-dar">Bitirdiği hafta</th><th class="og-gizle-dar">Seri</th><th class="og-gizle-dar">Siteye son giriş</th>';
    var satirHtml = G.map(function (x) {
      var o = x.o, d = x.d, tik = bolum !== 'lgs' || o.lgs;
      var ad = '<td>' + kisi(o.no, o.ad, '<b>' + esc(o.ad) + '</b> <span class="sol">' + esc(noSade(o.no)) + '</span>' + msDugme(o.no, o.ad, o.sinif)) + '</td>';
      var ic = bolum === 'alistirma' ? '<td>' + stRozet(d) + '</td><td>' + d.ne + '</td><td>' + stZaman(o.cal_son && o.cal_son.zaman) + '</td><td class="og-gizle-dar">' + (o.cal_hafta || '<span class="sol">0</span>') + '</td>' +
          '<td class="og-gizle-dar">' + (o.cal_kayit || '<span class="sol">0</span>') + '</td><td class="og-gizle-dar">' + (o.cal_ort != null ? '%' + o.cal_ort : '') + '</td><td class="og-gizle-dar">' + stZaman(o.giris_son) + '</td>'
        : bolum === 'veli' ? '<td>' + stRozet(d) + '</td><td>' + stZaman(o.veli_son) + '</td><td class="og-gizle-dar">' + stZaman(o.ogr_son) + '</td><td>' + d.ne + '</td><td class="og-gizle-dar">' + (o.giris_gun || '<span class="sol">0</span>') + '</td>'
        : '<td>' + stRozet(d) + '</td><td>' + d.ne + '</td><td>' + stZaman(o.lgs && d.zaman) + '</td><td class="og-gizle-dar">' + (o.lgs ? o.lgs.hafta_sayisi : '') + '</td>' +
          '<td class="og-gizle-dar">' + (o.lgs && o.lgs.seri ? '🔥 ' + o.lgs.seri : '') + '</td><td class="og-gizle-dar">' + stZaman(o.giris_son) + '</td>';
      return '<tr class="' + (tik ? 'tik ' : '') + 'og-st-' + d.renk + '" data-stno="' + esc(o.no) + '"' + (o.lgs ? ' data-stlgs="' + o.lgs.sinif + '"' : '') + '>' + ad + ic + '</tr>';
    }).join('');
    $app.innerHTML = altSekme(bolum, 'sin') +
      '<nav class="cl-yol"><a href="#" id="geri">‹ Sınıflar</a></nav>' +
      '<div class="cl-baslik"><h1>' + esc(stSinifAdi(sube)) + ' · ' + ST_BASLIK[bolum] + '</h1><p>Sınıftaki bütün öğrenciler (' + L.length + '). En son hareket eden en üstte; hiç girmeyen ve hiç çalışmayanlar en altta, renkli.' +
        (bolum === 'lgs' ? ' Katılımcıya dokun, haftalarını gör.' : ' Öğrenciye dokun, ayrıntısını gör.') + '</p></div>' +
      sinifDugme +
      '<div class="og-ozet">' + ozet.map(function (z) { return '<div class="eh-cam"><b>' + z[0] + '</b><span>' + z[1] + '</span></div>'; }).join('') + '</div>' + not +
      suzgec + sira +
      '<div class="og-kutu eh-cam">' + (G.length ? '<table class="og-tablo og-st"><thead><tr><th>Öğrenci</th>' + bas + '</tr></thead><tbody>' + satirHtml + '</tbody></table>'
        : '<p class="sol" style="padding:10px 12px">Bu sınıfta öğrenci yok.</p>') + '</div>';
    document.getElementById('geri').onclick = function (e) { e.preventDefault(); geri('/' + bolum + '/sinif'); };
    document.getElementById('st-yenile').onclick = function () { ST = null; sinifTakip(bolum, sube); };
    $app.querySelectorAll('[data-stf]').forEach(function (b) { b.onclick = function () { ST_FILTRE = b.dataset.stf; sinifSayfa(bolum, sube, hepsi, siniflar, lgsAcik); }; });
    $app.querySelectorAll('[data-sts]').forEach(function (b) { b.onclick = function () { ST_SIRA = b.dataset.sts; sinifSayfa(bolum, sube, hepsi, siniflar, lgsAcik); }; });
    $app.querySelectorAll('[data-stc]').forEach(function (b) {   // sınıflar arası geçiş: Geri tuşu yine sınıf seçimine döner
      b.onclick = function () { ST_FILTRE = 'hepsi'; history.replaceState(history.state, '', adres('/' + bolum + '/sinif/' + encodeURIComponent(b.dataset.stc))); yonlendir(); };
    });
    $app.querySelectorAll('tr.tik[data-stno]').forEach(function (tr) {
      tr.onclick = function () {
        var no = tr.dataset.stno;
        if (bolum === 'alistirma') { var og = OGRENCI.filter(function (x) { return noSade(x.no) === no; })[0]; git('/ogrenci/' + (og ? og.no : no)); }
        else if (bolum === 'veli') git('/veli/' + no);
        else {
          var n = +tr.dataset.stlgs;
          if (n && n !== LGS_SINIF) { LGS_SINIF = n; try { sessionStorage.setItem('eh-og-lgs-sinif', n); } catch (x) {} }
          LGS = null; git('/lgs/' + no);
        }
      };
    });
  }

  // ---------- 🏠 Öğretmen paneli: dört ana bölüm büyük kartlar, ayrıntılar küçük kartlar; her ekranın üstünde bölüm çubuğu ----------
  var SVG = {
    alistirma: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    veli: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    analiz: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    hazirlik: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8.5 14.5l2.5 2.5 4.5-4.5"/>',
    lgs: '<circle cx="12" cy="12" r="10"/><path d="M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
    son: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    sitede: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    online: '<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49M7.76 16.24a6 6 0 0 1 0-8.49M19.07 4.93a10 10 0 0 1 0 14.14M4.93 19.07a10 10 0 0 1 0-14.14"/>',
    onlineogr: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M17.5 4.5a5 5 0 0 1 0 7M20 2a8.5 8.5 0 0 1 0 12"/>',
    onlinezyr: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    ziyaret: '<path d="M23 6l-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/>',
    gozlem: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    mesaj: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M22 6l-10 7L2 6"/>',
    plan: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4M8.5 15l2.5 2.5 4.5-4.5"/>',
    gorev: '<path d="M12 2.5c3.4 2.2 5 5.4 5 9.2l-2 3.8H9l-2-3.8c0-3.8 1.6-7 5-9.2z"/><circle cx="12" cy="9.5" r="1.8"/><path d="M9.5 18.5L12 21.5l2.5-3M7 12l-3 3.5 3.5 1M17 12l3 3.5-3.5 1"/>',
    ev: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    onay: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M16 11l2.5 2.5L23 9"/>',
    tatil: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
  };
  function svg(ad) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SVG[ad] + '</svg>'; }
  var MENU = [   // sol menü: başlık, sayfalar [adres, simge, ad]
    ['Şu an', [['/online', 'online', 'Online Öğrenciler'], ['/online-ogretmen', 'onlineogr', 'Online Öğretmenler'], ['/online-ziyaretci', 'onlinezyr', 'Online Ziyaretçiler'], ['/sitede', 'sitede', 'Bugün sitede']]],
    ['Öğrenci takibi', [['/alistirma', 'alistirma', 'Alıştırmalar'], ['/lgs', 'lgs', 'LGS Yolculuğu'], ['/plan', 'plan', 'Yazılı planı'], ['/hazirlik', 'hazirlik', 'Hazırlık sınavları'], ['/gorev', 'gorev', 'Kişisel görev'], ['/deneme', 'hazirlik', 'Denemeye Hazırlık'], ['/analiz', 'analiz', 'Sınav analizi'], ['/tatil', 'tatil', 'Yarıyıl tatili']]],
    ['Veli ve iletişim', [['/mesaj', 'mesaj', 'Mesajlar'], ['/veli', 'veli', 'Veli girişleri'], ['/onay', 'onay', 'Onaylar']]],
    ['Diğer', [['/gozlem', 'gozlem', 'Gözünden gör'], ['/son', 'son', 'Son etkinlikler'], ['/ziyaret', 'ziyaret', 'Ziyaretler']]]
  ];
  function bolumAc(r) {   // bölüme her girişte taze veri (ayrıntı ekranından Geri ile dönüşte önbellekteki kullanılır)
    if (r === '/lgs') LGS = null;
    if (r === '/analiz') { SN = null; SN_DET = {}; }
    if (r === '/veli') GT_VERI = null;
    if (r === '/online') ON_VERI = null;
    if (r === '/online-ogretmen') OO_VERI = null;
    if (r === '/online-ziyaretci') OZ_VERI = null;
    if (r === '/sitede') SD_VERI = null;
    if (r === '/tatil') TT_VERI = null;
    if (r === '/plan') YP_VERI = null;
    if (r === '/hazirlik') HZ_VERI = null;
    if (r === '/deneme') DH_VERI = null;
    if (r === '/gorev') GV_VERI = null;
    if (r === '/mesaj') { ST = null; MS_SABLON = null; MS_GIDEN = null; }
    if (r === '/onay' && !oyBekleyen('ogretmen').length && oyBekleyen('veli').length) r = '/onay/veli';   // yalnız veli bekliyorsa doğrudan o sekme
    git(r);
  }
  // ---------- 🔎 öğrenci arama (her ekranın üstünde; 22.12.2026) ----------
  // Adın/soyadın başı, okul no ya da şube ("ali 6a"); Türkçe harf şart değil (cagla = Çağla). Seçilince öğrencinin sayfası açılır.
  var ARA_EN_COK = 12;
  function araSade(s) { return trKucuk(s).replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function araBul(q) {
    var p = araSade(q).split(' ').filter(Boolean); if (!p.length) return [];
    return OGRENCI.filter(function (o) {
      var ad = araSade(o.ad).split(' '), no = noSade(o.no), sb = araSade(o.sinif).replace(/[^0-9a-z]/g, '');
      return p.every(function (k) {
        if (/^\d+$/.test(k)) return no.indexOf(noSade(k)) === 0;
        return ad.some(function (a) { return a.indexOf(k) === 0; }) || sb === k.replace(/[^0-9a-z]/g, '');
      });
    }).sort(function (a, b) {   // tam numara en üstte, sonra ada göre
      var t = noSade(p[0]); return (noSade(b.no) === t) - (noSade(a.no) === t) || String(a.ad).localeCompare(String(b.ad), 'tr');
    });
  }
  function araGoster(acik) {
    document.getElementById('og-ara').hidden = !acik;
    araKapat(); document.getElementById('og-ara-k').value = '';
  }
  function araKapat() {
    var k = document.getElementById('og-ara-k'), l = document.getElementById('og-ara-l');
    l.hidden = true; l.innerHTML = ''; k.setAttribute('aria-expanded', 'false'); k.removeAttribute('aria-activedescendant');
  }
  function araKur() {
    var $k = document.getElementById('og-ara-k'), $l = document.getElementById('og-ara-l');
    var ogeler = function () { return Array.from($l.querySelectorAll('.og-ara-oge')); };
    var sec = function (i, kaydir) {
      ogeler().forEach(function (e, n) {
        e.classList.toggle('on', n === i); e.setAttribute('aria-selected', n === i ? 'true' : 'false');
        if (n === i) { $k.setAttribute('aria-activedescendant', e.id); if (kaydir) e.scrollIntoView({ block: 'nearest' }); }
      });
    };
    var ac = function (e) { var no = e.dataset.no; $k.blur(); git((/^\/analiz/.test(rota()) ? '/analiz/ogrenci/' : '/ogrenci/') + no); };   // Sınav Analizi açıkken arama öğrencinin sonuçlarını açar
    var ciz = function () {
      if (!$k.value.trim()) return araKapat();
      var b = araBul($k.value);
      $l.innerHTML = b.length ? b.slice(0, ARA_EN_COK).map(function (o, i) {
        return '<div class="og-ara-oge" role="option" id="og-ara-' + i + '" data-no="' + esc(o.no) + '">' + kisi(o.no, o.ad, '<b>' + esc(o.ad) + '</b> <span class="sol">' + esc(noSade(o.no)) + '</span>') + '<span class="sol">' + esc(benim(o) ? OGR_AD : sinifYaz(o.sinif)) + '</span></div>';
      }).join('') + (b.length > ARA_EN_COK ? '<p class="og-ara-not">' + (b.length - ARA_EN_COK) + ' öğrenci daha var; biraz daha yaz.</p>' : '') : '<p class="og-ara-not">Bu aramaya uyan öğrenci yok.</p>';
      $l.hidden = false; $l.scrollTop = 0; $k.setAttribute('aria-expanded', 'true'); $k.removeAttribute('aria-activedescendant');
      if (b.length) sec(0); fotoDoldur();
    };
    $k.oninput = ciz; $k.onfocus = ciz;
    $k.onblur = araKapat;
    $k.onkeydown = function (e) {
      var l = ogeler(), i = l.findIndex(function (x) { return x.classList.contains('on'); });
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (l.length) { e.preventDefault(); sec((i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length, true); } }
      else if (e.key === 'Enter') { if (l[i]) { e.preventDefault(); ac(l[i]); } }
      else if (e.key === 'Escape') { e.preventDefault(); $k.value = ''; araKapat(); }
    };
    $l.onmousedown = function (e) { e.preventDefault(); };   // tıklarken kutu odağı kaybedip listeyi kapatmasın
    $l.onclick = function (e) { var o = e.target.closest('.og-ara-oge'); if (o) ac(o); };
    $l.onmousemove = function (e) { var o = e.target.closest('.og-ara-oge'); if (o && !o.classList.contains('on')) sec(ogeler().indexOf(o)); };
  }

  function sekmeCiz(r) {   // sol menü; bir kez kurulur, sonra yalnız açık bölüm işaretlenir (kaydırma yeri ve odak korunur)
    var $s = document.getElementById('bolumler'); if (!$s) return;
    araGoster(r != null); cekmece(false);
    document.body.classList.toggle('og-menulu', r != null);
    $s.hidden = r == null;
    if (r == null) { $s.innerHTML = ''; return; }
    if (!$s.firstChild) {
      var dugme = function (b) { return '<button type="button" data-bolum="' + b[0] + '">' + svg(b[1]) + '<span>' + b[2] + '</span>' + (b[0] === '/onay' ? '<i class="og-onay-say" id="oy-say" hidden></i>' : '') + '</button>'; };
      $s.innerHTML = dugme(['/', 'ev', 'Panel']) + MENU.map(function (g) { return '<h2>' + g[0] + '</h2>' + g[1].map(dugme).join(''); }).join('');
      $s.querySelectorAll('[data-bolum]').forEach(function (b) { b.onclick = function () { cekmece(false); bolumAc(b.dataset.bolum); }; });
      oySay();
    }
    var etkin = r === '/' ? '/' : /^\/ogrenci\//.test(r) ? '/alistirma' : '/' + r.split('/')[1];
    $s.querySelectorAll('[data-bolum]').forEach(function (b) {
      var on = b.dataset.bolum === etkin; b.classList.toggle('on', on);
      if (on) { b.setAttribute('aria-current', 'page'); menuGoster($s, b); } else b.removeAttribute('aria-current');
    });
  }
  function menuGoster($s, b) {   // kısa ekranda açık bölüm menünün görünmeyen kısmında kalmasın (sayfa kaymaz)
    if (b.offsetTop < $s.scrollTop || b.offsetTop + b.offsetHeight > $s.scrollTop + $s.clientHeight) $s.scrollTop = b.offsetTop - $s.clientHeight / 2;
  }
  function cekmece(ac, odak) {   // dar ekranda ☰ menüsü
    var $s = document.getElementById('bolumler'), $d = document.getElementById('og-menu-ac'), acikti = $s.classList.contains('acik');
    if (ac === acikti) return;
    $s.classList.toggle('acik', ac); document.getElementById('og-perde').hidden = !ac;
    document.documentElement.classList.toggle('og-cekmece-acik', ac);
    $d.setAttribute('aria-expanded', ac ? 'true' : 'false');
    if (ac) { var on = $s.querySelector('.on') || $s.querySelector('button'); if (on) { menuGoster($s, on); on.focus({ preventScroll: true }); } }
    else if (odak) $d.focus();
  }
  function cekmeceKur() {
    var $s = document.getElementById('bolumler'), $a = document.getElementById('og-ara'), genis = window.matchMedia('(min-width: 761px)'), yan = window.matchMedia('(min-width: 1200px)');
    document.getElementById('og-menu-ac').onclick = function () { cekmece(true); };
    document.getElementById('og-perde').onclick = function () { cekmece(false, true); };
    $s.addEventListener('keydown', function (e) {
      if (!$s.classList.contains('acik')) return;
      if (e.key === 'Escape') { e.preventDefault(); cekmece(false, true); }
      if (e.key !== 'Tab') return;   // odak açık menüde döner
      var l = $s.querySelectorAll('button'), ilk = l[0], son = l[l.length - 1];
      if (e.shiftKey && document.activeElement === ilk) { e.preventDefault(); son.focus(); } else if (!e.shiftKey && document.activeElement === son) { e.preventDefault(); ilk.focus(); }
    });
    var araYeri = function () {   // arama kutusu: geniş ekranda üst çubuğun içinde, telefonda altında
      if (genis.matches) document.querySelector('.eh-ust').insertBefore($a, $menu); else document.querySelector('.eh-ust-sar').after($a);
    };
    araYeri(); genis.addEventListener('change', araYeri);
    yan.addEventListener('change', function () { cekmece(false); });
  }

  // ---------- 🟢 Online Öğrenciler (sunucuda araclar/online_sema.sql → ogretmen_online; sinyal ortak/oturum.js canliGonder) ----------
  // Şu an sitede olanlar ve son 30 dakikada ayrılanlar. Ekran açıkken 15 saniyede bir kendiliğinden yenilenir.
  var ON = { sinif: 'hepsi' }, ON_VERI = null, ON_SAAT = null, ON_BOSTA = 180, ON_ZAMAN = null;
  var ON_CIHAZ = { telefon: '📱 telefon', tablet: '📱 tablet', bilgisayar: '💻 bilgisayar' };
  function onAl() { return rpc('ogretmen_online', { p_token: token }).then(function (d) { if (d) d = d.filter(function (k) { return !benim(k); }); return d; }); }
  // ↻ Yenile'ye elle basınca düğme ne olduğunu gösterir (liste değişmese de). Liste her çizimde baştan kurulduğu için durum burada tutulur; iki online ekranı ortak kullanır.
  var ON_EL = '', ON_EL_NO = 0, ON_EL_YAZI = { '': '↻ Yenile', bekle: '⏳ Yenileniyor…', tamam: '✓ Yenilendi', hata: '⚠ Yenilenemedi' };
  function onDugme(getir) {
    var b = document.getElementById('on-yenile'); if (!b) return;
    b.textContent = ON_EL_YAZI[ON_EL]; b.disabled = ON_EL === 'bekle';
    if (getir) b.onclick = function () { onElle(getir); };
  }
  function onElle(getir) {
    var no = ++ON_EL_NO, bekle = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var durum = function (d) { if (no === ON_EL_NO) { ON_EL = d; onDugme(); } };
    durum('bekle');
    Promise.all([Promise.race([getir(), bekle(15e3)]), bekle(500)]).then(function (s) { durum(s[0] ? 'tamam' : 'hata'); return bekle(2000); }).then(function () { durum(''); });
  }
  function onKart() {   // paneldeki kart
    onAl().then(function (d) {
      var el = document.getElementById('st-online'); if (!el || !d) return;
      var L = d.filter(function (k) { return k.online; });
      el.innerHTML = '<span><i class="on-isik' + (L.length ? '' : ' cikti') + '"></i><b>' + L.length + '</b> kişi şu an sitede</span>' +
        (L.length ? '<span class="sol">' + L.slice(0, 3).map(function (k) { return esc(k.ad || k.no); }).join(', ') + (L.length > 3 ? ' ve ' + (L.length - 3) + ' kişi daha' : '') + '</span>' : '');
    }).catch(function () { var el = document.getElementById('st-online'); if (el && !el.querySelector('b')) el.innerHTML = ''; });
  }
  function online() {
    clearInterval(ON_SAAT); ON_EL = ''; ON_EL_NO++;
    ON_SAAT = setInterval(function () { if (rota() !== '/online' || !token) return clearInterval(ON_SAAT); if (!document.hidden) onYenile(); }, 15e3);
    if (ON_VERI) onCiz(); else $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    onYenile();
  }
  function onYenile() {
    return onAl().then(function (d) {
      if (rota() !== '/online') return;
      if (d === null) { clearInterval(ON_SAAT); return oturumBitti(); }
      ON_VERI = d; ON_ZAMAN = new Date(); onCiz(); return true;
    }).catch(function () {
      if (rota() !== '/online') return;
      var z = document.getElementById('on-zaman');
      if (z) z.textContent = 'Bağlantı kurulamadı; liste eski olabilir, yeniden deneniyor.';
      else $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Yeniden deneniyor…</p>';
    });
  }
  function onCiz() {
    var sec = function (l, s) { return s === 'hepsi' ? l : s === 'dis' ? l.filter(disari) : l.filter(function (k) { return !disari(k) && k.sinif === s; }); };
    var siniflar = Array.from(new Set(ON_VERI.filter(function (k) { return !disari(k); }).map(function (k) { return k.sinif; }).filter(Boolean))).sort();
    if (ON_VERI.some(disari)) siniflar.push('dis');
    if (ON.sinif !== 'hepsi' && siniflar.indexOf(ON.sinif) < 0) siniflar.push(ON.sinif);   // seçili sınıftan herkes çıksa da süzgeç kaybolmasın
    var S = sec(ON_VERI, ON.sinif), acik = S.filter(function (k) { return k.online; }), giden = S.filter(function (k) { return !k.online; });
    var veli = acik.filter(function (k) { return k.gorunum === 'veli'; }).length, bosta = acik.filter(function (k) { return k.bosta_sn >= ON_BOSTA; }).length;
    var kutu = function (n, ad) { return '<div class="eh-cam"><b>' + n + '</b><span>' + ad + '</span></div>'; };
    var satir = function (k) {
      var b = k.online && k.bosta_sn >= ON_BOSTA, lgs = k.lgs_kalan_sn > 0;
      var durum = !k.online ? '<span class="og-d gri">' + (k.son_sn < 60 ? 'Az önce' : Math.round(k.son_sn / 60) + ' dk önce') + ' ayrıldı</span>'
        : lgs ? '<span class="og-d mavi">⏳ LGS sınavında · ' + Math.ceil(k.lgs_kalan_sn / 60) + ' dk kaldı</span>'
        : b ? '<span class="og-d sari">' + Math.round(k.bosta_sn / 60) + ' dk\'dır hareketsiz</span>' : '<span class="og-d yesil">Sitede</span>';
      return '<tr class="tik" data-onno="' + esc(k.no) + '"><td>' + kisi(k.no, k.ad, '<i class="on-isik' + (!k.online ? ' cikti' : b && !lgs ? ' bosta' : '') + '"></i><b>' + esc(k.ad || '—') + '</b> <span class="sol">' + esc(k.no) + '</span>' + msDugme(k.no, k.ad, k.sinif) + (k.gorunum === 'veli' ? ' ' + gBadge('veli') : '')) + '</td>' +
        '<td>' + (esc(sinifYaz(k.sinif)) || '<span class="sol">—</span>') + '</td><td>' + durum + '</td>' +
        '<td><span class="og-cip" title="' + esc(k.yol) + '">' + esc(sayfaAdi(k.yol)) + '</span></td>' +
        '<td style="white-space:nowrap">' + (k.sure_sn < 60 ? '1 dk\'dan az' : sureYaz(k.sure_sn)) + '</td><td style="white-space:nowrap">' + (ON_CIHAZ[k.cihaz] || '<span class="sol">—</span>') + '</td></tr>';
    };
    var tablo = function (l, yer) { return '<div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th>Öğrenci</th><th>Sınıf</th><th>Durum</th><th>' + yer + '</th><th>Kaldığı süre</th><th>Cihaz</th></tr></thead><tbody>' + l.map(satir).join('') + '</tbody></table></div>'; };
    $app.innerHTML =
      '<div class="cl-baslik"><h1>🟢 Online Öğrenciler</h1><p>Okul no + PIN ile girmiş ve sayfası şu an ekranında açık olanlar. Satıra dokununca o kişinin baktığı sayfalar açılır.</p></div>' +
      '<div class="og-filtre">' + ['hepsi'].concat(siniflar).map(function (s) { return '<button data-onc="' + esc(s) + '" class="' + (ON.sinif === s ? 'on' : '') + '">' + esc(szAd(s)) + '</button>'; }).join('') + '<button id="on-yenile">↻ Yenile</button></div>' +
      '<div class="og-ozet">' + kutu(acik.length, 'kişi şu an sitede') + kutu(acik.length - veli, 'öğrenci görünümünde') + kutu(veli, 'veli görünümünde') + kutu(bosta, 'sayfası açık ama hareketsiz') + '</div>' +
      '<p class="cl-not" id="on-zaman" style="margin:8px 4px 0">Son yenileme ' + ON_ZAMAN.toLocaleTimeString('tr-TR') + ' · 15 saniyede bir kendiliğinden yenilenir.</p>' +
      (acik.length ? tablo(acik, 'Şu an baktığı yer') : '<div class="cl-panel eh-cam" style="margin-top:16px">Şu anda ' + (ON.sinif === 'hepsi' ? 'sitede' : esc(szAd(ON.sinif)) + ' için sitede') + ' giriş yapmış kimse yok.</div>') +
      (giden.length ? '<h2 class="on-grup">Son 30 dakikada ayrılanlar</h2>' + tablo(giden, 'Son baktığı yer') : '') +
      '<p class="cl-not" style="margin:10px 4px 0">Giriş yapmadan gezenler burada değil, <a href="#/online-ziyaretci">Online Ziyaretçiler</a> ekranında (isimsiz) görünür. Başka sekmeye geçen ya da ekranı kapanan kişi "ayrıldı" sayılır, dönünce yeniden listeye girer.</p>';
    onDugme(onYenile);
    $app.querySelectorAll('button[data-onc]').forEach(function (b) { b.onclick = function () { ON.sinif = b.dataset.onc; onCiz(); }; });
    $app.querySelectorAll('tr[data-onno]').forEach(function (t) { t.onclick = function (e) { if (e.target.closest('a,button')) return; git('/veli/' + t.dataset.onno); }; });
    fotoDoldur();
  }

  // ---------- 🟢 Online Öğretmenler (24.12.2026): /teacher/ üyeleri. Üyelik odev.erayhocam.com'da (odev-kutu src/teacher.mjs ogr_canli; sinyal teacher/canli.js) ----------
  // Panelin oturum anahtarı X-Ogretmen başlığıyla gider; sunucu veli veritabanında denetler (araclar/online_ogretmen_sema.sql).
  var OO_VERI = null, OO_ZAMAN = null;
  var UYE_SUNUCU = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://' + location.hostname + ':3000' : 'https://odev.erayhocam.com';
  var OO_API = UYE_SUNUCU + '/api/teacher/online';
  var OO_AD = [[/^\/teacher\/yazili\/#arac/, '📝 Yazılı hazırlayıcı (sınav hazırlıyor)'], [/^\/teacher\/yazili/, 'Yazılı hazırlayıcı · tanıtım'], [/^\/teacher\/planlar/, 'Planlar'], [/^\/teacher\/dinleme/, 'Dinleme sınavları'],
    [/^\/teacher\/konu-anlatimi/, 'Konu anlatımı PDF\'leri'], [/^\/teacher\/calisma-kagitlari/, 'Çalışma kâğıtları'], [/^\/teacher\/hesap/, 'Hesap sayfası'], [/^\/teacher/, 'Ders materyalleri']];
  function ooSayfa(yol) {
    var m = /^\/tahta\/#?(.*)$/.exec(yol); if (m) return '📺 Tahta Modu' + (m[1] ? ' · ' + (/^\/tahta\/yarisma/.test(m[1]) ? 'Takım Yarışması' : sayfaAdi(m[1])) : '');
    for (var i = 0; i < OO_AD.length; i++) if (OO_AD[i][0].test(yol)) return OO_AD[i][1];
    return sayfaAdi(yol);
  }
  function ooAl() {   // null = panel oturumu bitmiş
    return fetch(OO_API, { headers: { 'X-Ogretmen': token } }).then(function (r) {
      if (r.status === 401) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json().then(function (j) { return j.kisiler || []; });
    });
  }
  function ooKart() {   // paneldeki kart
    ooAl().then(function (d) {
      var el = document.getElementById('st-onlineogr'); if (!el || !d) return;
      var L = d.filter(function (k) { return k.online; }), g = d.length - L.length;
      el.innerHTML = '<span><i class="on-isik' + (L.length ? '' : ' cikti') + '"></i><b>' + L.length + '</b> öğretmen şu an sitede</span>' + (g ? '<span><b>' + g + '</b> bugün gelip ayrıldı</span>' : '') +
        (L.length ? '<span class="sol">' + L.slice(0, 3).map(function (k) { return esc(k.ad); }).join(', ') + (L.length > 3 ? ' ve ' + (L.length - 3) + ' kişi daha' : '') + '</span>' : '');
    }).catch(function () { var el = document.getElementById('st-onlineogr'); if (el && !el.querySelector('b')) el.innerHTML = ''; });
  }
  function onlineOgretmen() {
    clearInterval(ON_SAAT); ON_EL = ''; ON_EL_NO++;
    ON_SAAT = setInterval(function () { if (rota() !== '/online-ogretmen' || !token) return clearInterval(ON_SAAT); if (!document.hidden) ooYenile(); }, 15e3);
    if (OO_VERI) ooCiz(); else $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    ooYenile();
  }
  function ooYenile() {
    return ooAl().then(function (d) {
      if (rota() !== '/online-ogretmen') return;
      if (d === null) { clearInterval(ON_SAAT); return oturumBitti(); }
      OO_VERI = d; OO_ZAMAN = new Date(); ooCiz(); return true;
    }).catch(function () {
      if (rota() !== '/online-ogretmen') return;
      var z = document.getElementById('on-zaman');
      if (z) z.textContent = 'Bağlantı kurulamadı; liste eski olabilir, yeniden deneniyor.';
      else $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Yeniden deneniyor…</p>';
    });
  }
  function ooCiz() {
    var acik = OO_VERI.filter(function (k) { return k.online; }), giden = OO_VERI.filter(function (k) { return !k.online; });
    var bosta = acik.filter(function (k) { return k.bosta_sn >= ON_BOSTA; }).length, tahta = acik.filter(function (k) { return k.yol.indexOf('/tahta/') === 0; }).length;
    var kutu = function (n, ad) { return '<div class="eh-cam"><b>' + n + '</b><span>' + ad + '</span></div>'; };
    var once = function (sn) { return sn < 60 ? 'Az önce' : sn < 3600 ? Math.round(sn / 60) + ' dk önce' : Math.floor(sn / 3600) + ' sa önce'; };
    var satir = function (k) {
      var b = k.online && k.bosta_sn >= ON_BOSTA, yer = [k.ilce, k.il].filter(Boolean).join(' / ');
      return '<tr><td><i class="on-isik' + (!k.online ? ' cikti' : b ? ' bosta' : '') + '"></i><b>' + esc(k.ad) + '</b>' + (k.onay ? '' : ' <span class="og-d turuncu">Onay bekliyor</span>') + '</td>' +
        '<td>' + (esc(k.okul) || '<span class="sol">—</span>') + (yer ? '<br><span class="sol" style="font-size:12.5px">' + esc(yer) + '</span>' : '') + '</td>' +
        '<td>' + (!k.online ? '<span class="og-d gri">' + once(k.son_sn) + ' ayrıldı</span>' : b ? '<span class="og-d sari">' + Math.round(k.bosta_sn / 60) + ' dk\'dır hareketsiz</span>' : '<span class="og-d yesil">Sitede</span>') + '</td>' +
        '<td><span class="og-cip" title="' + esc(k.yol) + '">' + esc(ooSayfa(k.yol)) + '</span></td>' +
        '<td style="white-space:nowrap">' + (k.sure_sn < 60 ? '1 dk\'dan az' : sureYaz(k.sure_sn)) + '</td><td style="white-space:nowrap">' + (k.cihaz === 'tahta' ? '📺 akıllı tahta' : ON_CIHAZ[k.cihaz] || '<span class="sol">—</span>') + '</td></tr>';
    };
    var tablo = function (l, yer) { return '<div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th>Öğretmen</th><th>Okul</th><th>Durum</th><th>' + yer + '</th><th>Kaldığı süre</th><th>Cihaz</th></tr></thead><tbody>' + l.map(satir).join('') + '</tbody></table></div>'; };
    $app.innerHTML =
      '<div class="cl-baslik"><h1>🟢 Online Öğretmenler</h1><p>Teacher bölümüne üye girişi yapmış ve sayfası şu an ekranında açık olan öğretmenler.</p></div>' +
      '<div class="og-filtre"><button id="on-yenile">↻ Yenile</button><button id="oo-uyeler">Üye listesi ve onay</button></div>' +
      '<div class="og-ozet">' + kutu(acik.length, 'öğretmen şu an sitede') + kutu(tahta, 'Tahta Modu\'nda') + kutu(bosta, 'sayfası açık ama hareketsiz') + kutu(giden.length, 'bugün gelip ayrıldı') + '</div>' +
      '<p class="cl-not" id="on-zaman" style="margin:8px 4px 0">Son yenileme ' + OO_ZAMAN.toLocaleTimeString('tr-TR') + ' · 15 saniyede bir kendiliğinden yenilenir.</p>' +
      (acik.length ? tablo(acik, 'Şu an baktığı yer') : '<div class="cl-panel eh-cam" style="margin-top:16px">Şu anda sitede giriş yapmış öğretmen yok.</div>') +
      (giden.length ? '<h2 class="on-grup">Bugün gelip ayrılanlar</h2>' + tablo(giden, 'Son baktığı yer') : '') +
      '<p class="cl-not" style="margin:10px 4px 0">Teacher sayfaları, Tahta Modu, ekranda açılan çalışma kâğıtları ve yazılı hazırlayıcı izlenir. Üye olmadan gezen öğretmenler ve bu paneli açtığınız kendi cihazınız görünmez.</p>';
    onDugme(ooYenile);
    document.getElementById('oo-uyeler').onclick = function () { bolumAc('/onay/ogretmen'); };
  }

  // ---------- 🟢 Online Ziyaretçiler (27.12.2026): giriş yapmadan gezenler, isimsiz (araclar/online_ziyaretci_sema.sql; sinyal ortak/sayac.js canli) ----------
  var OZ_VERI = null, OZ_ZAMAN = null;
  function ozAl() { return rpc('ogretmen_online_ziyaretci', { p_token: token }); }
  function ozKaynak(k) {   // kısa ad: "🔗 Doğrudan"
    if (!k) return '';
    if (k === 'ic') return '↪️ Site içinden';
    if (k.indexOf('diger:') === 0) return '🌐 ' + k.slice(6);
    return (KAYNAK_AD[k] || k).replace(/ \(.*\)$/, '');
  }
  var OZ_AD = { 'sifirdan-ingilizce': '🌱 Sıfırdan İngilizce', sarkilar: '🎵 Şarkılar', 'hikaye-kitaplari': 'Hikâye kitapları', yazili: 'Yazılıda neler çıkar', teacher: 'Öğretmen materyalleri (Teacher)', takip: 'Veli takip başvurusu', tatil: 'Yarıyıl tatili planı', yonergeler: 'Yönergeler', kvkk: 'Gizlilik (KVKK)' };
  function ozSayfa(yol) {   // misafirlerin çok baktığı, sayfaAdi'nda adı olmayan bölümler
    var m = /^\/([^/#]+)\/([^/#]*)/.exec(yol) || [];
    if (m[1] === 'sozluk') return '📖 Sözlük' + (m[2] ? ' · ' + m[2].replace(/-/g, ' ') : '');
    return OZ_AD[m[1]] || sayfaAdi(yol);
  }
  function ozKart() {   // paneldeki kart
    ozAl().then(function (d) {
      var el = document.getElementById('st-onlinezyr'); if (!el || !d) return;
      var n = d.filter(function (k) { return k.online; }).length;
      el.innerHTML = '<span><i class="on-isik' + (n ? '' : ' cikti') + '"></i><b>' + n + '</b> ziyaretçi şu an sitede</span>' + (d.length > n ? '<span><b>' + (d.length - n) + '</b> son 30 dakikada ayrıldı</span>' : '');
    }).catch(function () { var el = document.getElementById('st-onlinezyr'); if (el && !el.querySelector('b')) el.innerHTML = ''; });
  }
  function onlineZiyaretci() {
    clearInterval(ON_SAAT); ON_EL = ''; ON_EL_NO++;
    ON_SAAT = setInterval(function () { if (rota() !== '/online-ziyaretci' || !token) return clearInterval(ON_SAAT); if (!document.hidden) ozYenile(); }, 15e3);
    if (OZ_VERI) ozCiz(); else $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    ozYenile();
  }
  function ozYenile() {
    return ozAl().then(function (d) {
      if (rota() !== '/online-ziyaretci') return;
      if (d === null) { clearInterval(ON_SAAT); return oturumBitti(); }
      OZ_VERI = d; OZ_ZAMAN = new Date(); ozCiz(); return true;
    }).catch(function () {
      if (rota() !== '/online-ziyaretci') return;
      var z = document.getElementById('on-zaman');
      if (z) z.textContent = 'Bağlantı kurulamadı; liste eski olabilir, yeniden deneniyor.';
      else $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Yeniden deneniyor…</p>';
    });
  }
  function ozCiz() {
    var acik = OZ_VERI.filter(function (k) { return k.online; }), giden = OZ_VERI.filter(function (k) { return !k.online; });
    var say = function (f) { return acik.filter(f).length; }, kutu = function (n, ad) { return '<div class="eh-cam"><b>' + n + '</b><span>' + ad + '</span></div>'; };
    var satir = function (k) {
      var b = k.online && k.bosta_sn >= ON_BOSTA;
      return '<tr><td style="white-space:nowrap"><i class="on-isik' + (!k.online ? ' cikti' : b ? ' bosta' : '') + '"></i><b>Ziyaretçi ' + k.no + '</b></td>' +
        '<td>' + (!k.online ? '<span class="og-d gri">' + (k.son_sn < 60 ? 'Az önce' : Math.round(k.son_sn / 60) + ' dk önce') + ' ayrıldı</span>' : b ? '<span class="og-d sari">' + Math.round(k.bosta_sn / 60) + ' dk\'dır hareketsiz</span>' : '<span class="og-d yesil">Sitede</span>') + '</td>' +
        '<td><span class="og-cip" title="' + esc(k.yol) + '">' + esc(ozSayfa(k.yol)) + '</span></td>' +
        '<td>' + (esc(ozKaynak(k.kaynak)) || '<span class="sol">—</span>') + '</td>' +
        '<td style="white-space:nowrap">' + (k.sure_sn < 60 ? '1 dk\'dan az' : sureYaz(k.sure_sn)) + '</td><td style="white-space:nowrap">' + (ON_CIHAZ[k.cihaz] || '<span class="sol">—</span>') + '</td></tr>';
    };
    var tablo = function (l, yer) { return '<div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th>Ziyaretçi</th><th>Durum</th><th>' + yer + '</th><th>Nereden geldi</th><th>Kaldığı süre</th><th>Cihaz</th></tr></thead><tbody>' + l.map(satir).join('') + '</tbody></table></div>'; };
    $app.innerHTML =
      '<div class="cl-baslik"><h1>🟢 Online Ziyaretçiler</h1><p>Giriş yapmadan gezen ve sayfası şu an ekranında açık olanlar. Kim oldukları bilinmez.</p></div>' +
      '<div class="og-filtre"><button id="on-yenile">↻ Yenile</button><button id="oz-ziyaret">Günlük ziyaret sayıları</button></div>' +
      '<div class="og-ozet">' + kutu(acik.length, 'ziyaretçi şu an sitede') + kutu(say(function (k) { return k.cihaz !== 'bilgisayar'; }), 'telefon ya da tablette') + kutu(say(function (k) { return k.cihaz === 'bilgisayar'; }), 'bilgisayarda') + kutu(say(function (k) { return k.bosta_sn >= ON_BOSTA; }), 'sayfası açık ama hareketsiz') + '</div>' +
      '<p class="cl-not" id="on-zaman" style="margin:8px 4px 0">Son yenileme ' + OZ_ZAMAN.toLocaleTimeString('tr-TR') + ' · 15 saniyede bir kendiliğinden yenilenir.</p>' +
      (acik.length ? tablo(acik, 'Şu an baktığı yer') : '<div class="cl-panel eh-cam" style="margin-top:16px">Şu anda sitede giriş yapmadan gezen kimse yok.</div>') +
      (giden.length ? '<h2 class="on-grup">Son 30 dakikada ayrılanlar</h2>' + tablo(giden, 'Son baktığı yer') : '') +
      '<p class="cl-not" style="margin:10px 4px 0">Numara yalnız satırları ayırır, o gün baştan başlar. Giriş yapmamış öğrenci, veli ve öğretmenler de burada ziyaretçi görünür; giriş yapınca listeden çıkar. Aynı kişi siteyi yeni bir sekmede açarsa yeni numara alabilir. Bu paneli açtığınız kendi cihazınız sayılmaz.</p>';
    onDugme(ozYenile);
    document.getElementById('oz-ziyaret').onclick = function () { bolumAc('/ziyaret'); };
  }

  // ---------- ✅ Onaylar (25.12.2026): öğretmen üyelikleri + dışarıdan velilerin takip başvuruları ----------
  // Kayıtlar odev.erayhocam.com'da (odev-kutu src/teacher.mjs ve src/takip.mjs, /yon/ uçları); Online Öğretmenler gibi panelin oturum anahtarı X-Ogretmen başlığıyla gider.
  // Eski sayfalar (/teacher/yonetim, /takip/yonetim; ayrı anahtarla) yedek olarak duruyor.
  var OY = { ogretmen: null, veli: null }, OY_ARA = '';
  var OY_YOL = { ogretmen: '/api/teacher/yon', veli: '/api/takip/yon' };
  var OY_KAYNAK = { instagram: 'Instagram', google: 'Google', dogrudan: 'Doğrudan', diger: 'Başka site', eray: 'Siz eklediniz' };
  var OY_ILLER = 'Adana,Adıyaman,Afyonkarahisar,Ağrı,Aksaray,Amasya,Ankara,Antalya,Ardahan,Artvin,Aydın,Balıkesir,Bartın,Batman,Bayburt,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Düzce,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep,Giresun,Gümüşhane,Hakkari,Hatay,Iğdır,Isparta,İstanbul,İzmir,Kahramanmaraş,Karabük,Karaman,Kars,Kastamonu,Kayseri,Kilis,Kırıkkale,Kırklareli,Kırşehir,Kocaeli,Konya,Kütahya,Malatya,Manisa,Mardin,Mersin,Muğla,Muş,Nevşehir,Niğde,Ordu,Osmaniye,Rize,Sakarya,Samsun,Siirt,Sinop,Sivas,Şanlıurfa,Şırnak,Tekirdağ,Tokat,Trabzon,Tunceli,Uşak,Van,Yalova,Yozgat,Zonguldak,Yurt dışı'.split(',');
  function oyIstek(tur, yol, govde) {   // null = panel oturumu bitmiş
    return fetch(UYE_SUNUCU + OY_YOL[tur] + yol, { method: govde ? 'POST' : 'GET', headers: govde ? { 'X-Ogretmen': token, 'Content-Type': 'application/json' } : { 'X-Ogretmen': token }, body: govde ? JSON.stringify(govde) : undefined })
      .then(function (r) { return r.status === 401 ? null : r.json(); });
  }
  function oyAl(tur) {
    return oyIstek(tur, tur === 'veli' ? '/liste' : '/uyeler').then(function (j) {
      if (j === null) return null;
      if (!(tur === 'veli' ? j.liste : j.uyeler)) throw new Error(j.msg || 'liste');
      OY[tur] = j; oySay(); return j;
    });
  }
  function oyBekleyen(tur) {
    var l = OY[tur] ? (tur === 'veli' ? OY.veli.liste : OY.ogretmen.uyeler) : [];
    return l.filter(function (x) { return x.dogrulandi_at && !x.onay_at; });
  }
  function oySay() {   // menüdeki, ☰ düğmesindeki ve ekrandaki kırmızı sayılar
    var o = oyBekleyen('ogretmen').length, v = oyBekleyen('veli').length;
    [['oy-say', o + v], ['oy-say-menu', o + v], ['oy-say-ogretmen', o], ['oy-say-veli', v]].forEach(function (x) {
      var e = document.getElementById(x[0]); if (!e) return;
      e.hidden = !x[1]; e.textContent = x[1] || ''; e.title = x[1] ? x[1] + ' başvuru onay bekliyor' : '';
    });
  }
  function oyYukle() {   // paneldeki kart
    var al = function (tur) { return oyAl(tur).catch(function () { return undefined; }); };
    Promise.all([al('ogretmen'), al('veli')]).then(function (d) {
      var el = document.getElementById('st-onay'); if (!el) return;
      if (!d[0] && !d[1]) { el.innerHTML = '<span class="sol">şu an alınamadı</span>'; return; }
      var o = oyBekleyen('ogretmen').length, v = oyBekleyen('veli').length, eksik = !d[0] ? 'öğretmen üyelikleri' : !d[1] ? 'takip başvuruları' : '';
      el.innerHTML = (o ? '<span class="og-d kirmizi" style="font-size:13px">👩‍🏫 ' + o + ' öğretmen bekliyor</span>' : '') + (v ? '<span class="og-d kirmizi" style="font-size:13px">👨‍👩‍👧 ' + v + ' veli bekliyor</span>' : '') +
        (!o && !v && !eksik ? '<span>Bekleyen yok 👍</span>' : '') + (eksik ? '<span class="sol">' + eksik + ' şu an alınamadı</span>' : '') +
        (d[0] ? '<span><b>' + d[0].uyeler.filter(function (u) { return u.onay_at; }).length + '</b> onaylı öğretmen</span>' : '') + (d[1] ? '<span><b>' + d[1].liste.filter(function (x) { return x.onay_at; }).length + '</b> dışarıdan çocuk</span>' : '');
    });
  }
  function oyRotada(tur) { var r = rota(); return r === '/onay/' + tur || (r === '/onay' && tur === 'ogretmen'); }
  function onaylar(tur) {
    if (OY[tur]) oyCiz(tur); else $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    oyAl(tur === 'veli' ? 'ogretmen' : 'veli').catch(function () {});   // öteki sekmenin sayısı
    return oyTazele(tur);
  }
  function oyTazele(tur, m, hata) {
    return oyAl(tur).then(function (j) {
      if (j === null) return oturumBitti();
      if (oyRotada(tur)) { oyCiz(tur); if (m) oyMesaj(m, hata); }
    }).catch(function () {
      if (!oyRotada(tur)) return;
      if (OY[tur]) { oyCiz(tur); oyMesaj((m ? m + ' ' : '') + 'Liste yenilenemedi; gördüğünüz liste eski olabilir.', true); }
      else { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. <button type="button" class="og-kucuk" id="oy-yeniden">Yeniden dene</button></p>'; document.getElementById('oy-yeniden').onclick = function () { onaylar(tur); }; }
    });
  }
  function oyMesaj(m, hata) { var e = document.getElementById('oy-mesaj'); if (!e) return; e.textContent = m; e.className = 'og-onay-mesaj' + (hata ? ' hata' : ''); e.hidden = !m; }
  function oyIsaret(u) {   // öğretmen gerçekten öğretmen mi: dikkat edilecek işaretler
    return (u.cihaz === 'ogrenci' ? '<span class="og-d kirmizi" title="Kayıt olduğu ya da giriş yaptığı cihazda sitenin öğrenci girişi kullanılmış">⚠️ Bu cihazda öğrenci girişi yapılmış</span>' : '') +
      (u.cihaz === 'veli' ? '<span class="og-d sari" title="Öğretmen aynı zamanda velimiz olabilir">Bu cihazda veli girişi yapılmış</span>' : '') +
      (u.ayni_ad ? '<span class="og-d kirmizi">⚠️ Öğrenci listenizde aynı ad var: ' + esc(u.ayni_ad) + '</span>' : '') +
      (/@([a-z0-9-]+\.)*meb\.(gov|k12)\.tr$/i.test(u.eposta) ? '<span class="og-d yesil">✓ MEB e-postası</span>' : '') +
      (u.okul && !u.okul_kod ? '<span class="og-d sari" title="Okul MEB listesinden seçilmedi">Okul elle yazıldı</span>' : '');
  }
  function oyYer(u) { return [u.ilce, u.il].filter(Boolean).join(' / '); }
  function oyUyeler() {   // üye tablosunun satırları (arama her tuşta yalnız burayı çizer)
    var q = trKucuk(OY_ARA).trim(), L = OY.ogretmen.uyeler.filter(function (u) { return !q || trKucuk([u.ad, u.eposta, u.il, u.ilce, u.okul].filter(Boolean).join(' ')).indexOf(q) >= 0; });
    return L.map(function (u) {
      var durum = u.dogrulandi_at ? (u.onay_at ? ['yesil', 'Onaylı'] : ['turuncu', 'Onay bekliyor']) : ['gri', u.ekleyen ? 'Şifre belirlemedi' : 'E-postasını doğrulamadı'];
      return '<tr data-id="' + u.id + '" data-ad="' + esc(u.ad) + '"><td><b>' + esc(u.ad) + '</b>' + (u.cihaz === 'ogrenci' || u.ayni_ad ? ' <span title="' + (u.cihaz === 'ogrenci' ? 'Bu cihazda öğrenci girişi yapılmış. ' : '') + (u.ayni_ad ? 'Öğrenci listenizde aynı ad var: ' + esc(u.ayni_ad) : '') + '">⚠️</span>' : '') + '<br><span class="sol" style="font-size:12.5px">' + esc(u.eposta) + '</span></td>' +
        '<td>' + (esc(u.okul) || '<span class="sol">—</span>') + (oyYer(u) ? '<br><span class="sol" style="font-size:12.5px">' + esc(oyYer(u)) + '</span>' : '') + '</td>' +
        '<td><span class="og-d ' + durum[0] + '">' + durum[1] + '</span></td><td style="white-space:nowrap">' + tarih(u.kayit_at) + '<br><span class="sol" style="font-size:12.5px">' + esc(OY_KAYNAK[u.kaynak] || u.kaynak || '') + '</span></td>' +
        '<td style="white-space:nowrap">' + (u.son_giris ? tarih(u.son_giris) : '<span class="sol">—</span>') + '</td><td>' + u.indirme + '</td><td>' + (u.duyuru ? 'Evet' : '<span class="sol">—</span>') + '</td>' +
        '<td><div class="og-onay-is" style="flex-wrap:nowrap">' + (u.onay_at ? '<button type="button" data-oy="kaldir">Onayı geri al</button>' : '') + '<button type="button" class="sil" data-oy="uye-sil">Sil</button></div></td></tr>';
    }).join('') || '<tr><td colspan="8" class="sol">' + (q ? 'Bu aramaya uyan üye yok.' : 'Henüz üye yok.') + '</td></tr>';
  }
  function oyOgretmen() {
    var U = OY.ogretmen.uyeler, B = oyBekleyen('ogretmen'), acik = U.filter(function (u) { return u.dogrulandi_at; }), hafta = Date.now() - 7 * 864e5;
    var kutu = function (n, ad) { return '<div class="eh-cam"><b>' + n + '</b><span>' + ad + '</span></div>'; };
    return '<section class="og-kutu eh-cam og-onay-kutu"><h2>⏳ Onay bekleyenler</h2><p class="sol">Bu öğretmenler planları ve materyalleri zaten indirebilir. Cevap anahtarları, dinleme sınavları ve yazılı hazırlayıcı siz onaylayınca açılır; öğretmene e-posta gider.</p>' +
        (B.map(function (u) {
          return '<div class="og-onay ' + (u.cihaz === 'ogrenci' || u.ayni_ad ? 'dikkat' : 'bekler') + '" data-id="' + u.id + '" data-ad="' + esc(u.ad) + '"><div class="bilgi"><b>' + esc(u.ad) + '</b><p>' + esc(u.okul || 'Okul yazılmamış') + (oyYer(u) ? ' · ' + esc(oyYer(u)) : '') + '</p><p>' + esc(u.eposta) + ' · ' + tarih(u.kayit_at) + '</p>' + oyIsaret(u) + '</div>' +
            '<div class="og-onay-is"><button type="button" class="evet" data-oy="uye-onay">✓ Onayla</button><button type="button" class="sil" data-oy="uye-sil">Sil</button></div></div>';
        }).join('') || '<p class="sol" style="margin-top:12px">Bekleyen yok 👍</p>') + '</section>' +
      '<div class="og-ozet">' + kutu(B.length, 'onayınızı bekleyen') + kutu(acik.length, 'açık üyelik') + kutu(U.length - acik.length, 'e-postasını doğrulamayan') + kutu(U.filter(function (u) { return u.kayit_at > hafta; }).length, 'son 7 günde kayıt') +
        kutu(U.reduce(function (a, u) { return a + u.indirme; }, 0), 'toplam indirme') + kutu(acik.filter(function (u) { return u.duyuru; }).length, 'duyuru izni veren') + '</div>' +
      '<section class="og-kutu eh-cam og-onay-kutu"><h2>👩‍🏫 Üyeler</h2><input type="search" class="og-onay-ara" id="oy-ara" placeholder="Ad, e-posta, il ya da okul ara…" aria-label="Üye ara" value="' + esc(OY_ARA) + '">' +
        '<div style="overflow-x:auto;margin-top:8px"><table class="og-tablo"><thead><tr><th>Öğretmen</th><th>Okul</th><th>Durum</th><th>Kayıt</th><th>Son giriş</th><th>İndirme</th><th>Duyuru izni</th><th></th></tr></thead><tbody id="oy-uyeler">' + oyUyeler() + '</tbody></table></div></section>' +
      '<details class="og-kutu eh-cam og-onay-kutu"><summary>➕ Öğretmen üye ekle</summary><form class="og-onay-form" id="oy-ekle"><label>Ad soyad<input id="oy-ad" maxlength="80" required autocomplete="off"></label><label>E-posta<input id="oy-eposta" type="email" maxlength="200" required autocomplete="off"></label>' +
        '<label>İl (isteğe bağlı)<select id="oy-il"><option value="">—</option>' + OY_ILLER.map(function (i) { return '<option>' + i + '</option>'; }).join('') + '</select></label><button>Ekle ve e-posta gönder</button></form>' +
        '<p class="sol" style="margin-top:10px">Öğretmene "şifrenizi belirleyin" e-postası gider (7 gün geçerli). Şifreyi siz görmezsiniz. Sizin eklediğiniz üye onaylı sayılır.</p></details>' +
      '<details class="og-kutu eh-cam og-onay-kutu"><summary>📄 Dosya başına indirme</summary><div style="overflow-x:auto;margin-top:8px"><table class="og-tablo"><thead><tr><th>Dosya</th><th>İndirme</th><th>Kişi</th></tr></thead><tbody>' +
        ((OY.ogretmen.dosyalar || []).map(function (d) { return '<tr><td>' + esc(d.dosya) + '</td><td>' + d.n + '</td><td>' + d.kisi + '</td></tr>'; }).join('') || '<tr><td colspan="3" class="sol">Henüz indirme yok.</td></tr>') + '</tbody></table></div></details>';
  }
  function oyVeli() {
    var V = OY.veli, B = oyBekleyen('veli'), K = V.liste.filter(function (x) { return x.onay_at; }), D = V.liste.filter(function (x) { return !x.dogrulandi_at; });
    var satir = function (x, tur) {
      var listede = tur === 'tamam' && OGRENCI.some(function (o) { return noSade(o.no) === String(x.no); });
      var bilgi = tur === 'tamam' ? 'No <b style="font-size:14px">' + esc(x.no) + '</b> · ' + (x.son ? 'son kullanım ' + tarih(x.son) + ' · son 30 günde ' + (x.calisma30 || 0) + ' etkinlik' : V.durumHata ? 'son kullanım şu an alınamadı' : 'henüz giriş yapmadı') + (x.uyari_at ? ' · ⚠️ 6 aydır kullanılmıyor, veliye haber verildi' : '') : 'Başvuru: ' + tarih(x.kayit_at);
      var is = tur === 'bekler' ? '<button type="button" class="evet" data-oy="onayla">✓ Onayla</button><button type="button" class="sil" data-oy="geri">Geri çevir</button>'
        : tur === 'tamam' ? (listede ? '<button type="button" data-oy="gor">Çalışmalarını gör</button>' : '') + '<select data-oy="sinif" aria-label="' + esc(x.cocuk) + ' sınıfı">' + [5, 6, 7, 8].map(function (n) { return '<option value="' + n + '"' + (n === x.sinif ? ' selected' : '') + '>' + n + '. sınıf</option>'; }).join('') + '</select><button type="button" data-oy="bilgi">Yeni PIN gönder</button><button type="button" class="sil" data-oy="sil">Sil</button>'
        : '<button type="button" class="sil" data-oy="geri">Sil</button>';
      return '<div class="og-onay ' + tur + '" data-id="' + x.id + '" data-no="' + esc(x.no || '') + '" data-ad="' + esc(x.cocuk) + '" data-sinif="' + x.sinif + '"><div class="bilgi"><b>' + esc(x.cocuk) + '</b> · ' + x.sinif + '. sınıf<p>Velisi: ' + esc(x.veli) + ' · ' + esc(x.eposta) + '</p><p>' + bilgi + '</p></div><div class="og-onay-is">' + is + '</div></div>';
    };
    return '<section class="og-kutu eh-cam og-onay-kutu"><h2>⏳ Onay bekleyenler</h2><p class="sol">Onaylayınca numara ve PIN velisine e-postayla gider.</p>' + (B.map(function (x) { return satir(x, 'bekler'); }).join('') || '<p class="sol" style="margin-top:12px">Bekleyen yok 👍</p>') + '</section>' +
      '<section class="og-kutu eh-cam og-onay-kutu"><h2>🌍 Kayıtlı çocuklar</h2><p class="sol">Çalışmaları panelde "🌍 Dışarıdan" grubunda görünür; sınıf listelerinize ve sayımlarınıza girmez.</p>' + (K.map(function (x) { return satir(x, 'tamam'); }).join('') || '<p class="sol" style="margin-top:12px">Henüz kayıt yok.</p>') + '</section>' +
      (D.length ? '<section class="og-kutu eh-cam og-onay-kutu"><h2>✉️ E-postasını doğrulamayanlar</h2><p class="sol">3 gün içinde doğrulanmazsa kendiliğinden silinir.</p>' + D.map(function (x) { return satir(x, 'dogrulamadi'); }).join('') + '</section>' : '') +
      '<details class="og-kutu eh-cam og-onay-kutu"><summary>Yer sayısı: ' + V.dolu + ' / ' + V.sinir + ' dolu</summary><form class="og-onay-form" id="oy-sinir"><label class="dar">En çok<input id="oy-sinir-n" type="number" min="0" max="1000" required value="' + V.sinir + '"></label><button>Kaydet</button></form>' +
        '<p class="sol" style="margin-top:10px">Dolunca başvuru formunda "Şu an yer yok" yazar. Başvuruyu kapatmak için 0 yazın.</p></details>';
  }
  function oyCiz(tur) {
    $app.innerHTML = '<div class="cl-baslik"><h1>✅ Onaylar</h1><p>' + (tur === 'veli' ? 'Sınıflarınızda olmayan çocukların velileri (erayhocam.com/takip/).' : 'Teacher bölümüne üye olan öğretmenler (erayhocam.com/teacher/).') + '</p></div>' +
      '<div class="og-filtre og-alt-sekme">' + [['ogretmen', '👩‍🏫 Öğretmen üyeler'], ['veli', '👨‍👩‍👧 Veli takip']].map(function (s) { return '<button type="button" data-oysek="' + s[0] + '" class="' + (tur === s[0] ? 'on' : '') + '">' + s[1] + ' <i class="og-onay-say" id="oy-say-' + s[0] + '" hidden></i></button>'; }).join('') + '<button type="button" id="oy-yenile">↻ Yenile</button></div>' +
      '<div id="oy-mesaj" class="og-onay-mesaj" role="status" hidden></div><div id="oy-ic">' + (tur === 'veli' ? oyVeli() : oyOgretmen()) + '</div>';
    oySay();
    $app.querySelectorAll('[data-oysek]').forEach(function (b) { b.onclick = function () { if (!oyRotada(b.dataset.oysek)) git('/onay/' + b.dataset.oysek); }; });
    document.getElementById('oy-yenile').onclick = function () { this.disabled = true; oyTazele(tur); };
    var ic = document.getElementById('oy-ic'), ara = document.getElementById('oy-ara');
    ic.onclick = function (e) { var b = e.target.closest('button[data-oy]'); if (b) oyYap(tur, b, b.dataset.oy); };
    ic.onchange = function (e) { if (e.target.matches('select[data-oy]')) oyYap(tur, e.target, 'sinif'); };
    if (ara) ara.oninput = function () { OY_ARA = ara.value; document.getElementById('oy-uyeler').innerHTML = oyUyeler(); };
    var gonder = function (form, yol, govde, tamam) {
      var f = document.getElementById(form); if (!f) return;
      f.onsubmit = function (e) { e.preventDefault(); var b = f.querySelector('button'); b.disabled = true; oyIs(tur, yol, govde(), tamam).then(function (oldu) { if (!oldu) b.disabled = false; }); };
    };
    gonder('oy-ekle', '/uye-ekle', function () { return { ad: document.getElementById('oy-ad').value, eposta: document.getElementById('oy-eposta').value, il: document.getElementById('oy-il').value }; }, function () { return 'Öğretmen eklendi, e-posta gönderildi.'; });
    gonder('oy-sinir', '/sinir', function () { return { sinir: document.getElementById('oy-sinir-n').value }; }, function () { return 'Yer sayısı kaydedildi.'; });
  }
  function oyIs(tur, yol, govde, tamam) {   // işlemi yapar, listeyi tazeler; olmadıysa false
    return oyIstek(tur, yol, govde).then(function (j) {
      if (j === null) { oturumBitti(); return true; }
      if (!j.ok) { oyMesaj(j.msg || 'İşlem yapılamadı.', true); return false; }
      return oyTazele(tur, tamam(j), j.posta === false).then(function () { return true; });
    }).catch(function () { oyMesaj('Bağlantı kurulamadı. İşlem yapılmış olabilir; ↻ Yenile\'ye basıp listeye bakın.', true); return false; });
  }
  function oyYap(tur, el, is) {
    var k = el.closest('[data-id]'), id = +k.dataset.id, ad = k.dataset.ad, sinif = is === 'sinif' ? +el.value : 0;
    if (is === 'gor') return git('/ogrenci/' + k.dataset.no);
    var soru = {
      'uye-sil': ad + ' adlı üyeyi ve indirme kayıtlarını silmek istiyor musunuz? Bu geri alınamaz.',
      kaldir: ad + ' için cevap anahtarları, dinleme sınavları ve yazılı hazırlayıcı kapansın mı?',
      geri: ad + ' için başvuru silinsin mi?', sil: ad + ' ve bütün çalışma kayıtları kalıcı olarak silinsin mi? Bu geri alınamaz.',
      bilgi: ad + ' için yeni PIN üretilip velisine gönderilsin mi? Eski PIN geçersiz olur.', sinif: ad + ' ' + sinif + '. sınıf olsun mu?'
    }[is];
    if (soru && !confirm(soru)) { if (is === 'sinif') el.value = k.dataset.sinif; return; }
    var postasiz = ' Ama e-posta gönderilemedi.' + (tur === 'veli' && (is === 'onayla' || is === 'bilgi') ? ' Birazdan "Yeni PIN gönder" ile yeniden deneyin.' : '');
    var m = { 'uye-onay': ad + ' onaylandı; öğretmene e-posta gitti.', kaldir: ad + ' için onay geri alındı.', 'uye-sil': ad + ' silindi.', onayla: ad + ' onaylandı; giriş bilgileri velisine gönderildi.', geri: 'Başvuru silindi.', sil: ad + ' için bütün kayıtlar silindi.', bilgi: 'Yeni PIN velisine gönderildi.', sinif: ad + ' artık ' + sinif + '. sınıf.' }[is];
    var mEksik = { 'uye-onay': ad + ' onaylandı.', onayla: ad + ' onaylandı.', bilgi: 'Yeni PIN üretildi.' }[is] || m;
    var govde = is === 'uye-onay' || is === 'kaldir' ? { id: id, onay: is === 'uye-onay' } : is === 'sinif' ? { id: id, sinif: sinif } : { id: id };
    var kapat = function (d) { k.querySelectorAll('button, select').forEach(function (b) { b.disabled = d; }); }; kapat(true);
    oyIs(tur, '/' + (is === 'kaldir' ? 'uye-onay' : is), govde, function (j) { return j.posta === false ? mEksik + postasiz : m; }).then(function (oldu) { if (!oldu) { kapat(false); if (is === 'sinif') el.value = k.dataset.sinif; } });
  }

  // ---------- 🟢 Bugün sitede (sunucuda araclar/sitede_sema.sql → ogretmen_sitede) ----------
  // Şifreyle giren HER kişi: alıştırma yapmasa, LGS'ye girmese de. Kim ne zaman girdi, nerelere baktı, ne kadar kaldı, ne yaptı.
  var SD = { gun: 1, geri: 0, sinif: 'hepsi', durum: 'hepsi', sira: 'son' }, SD_VERI = null;
  var SD_ARALIK = [['bugun', 1, 0, 'Bugün'], ['dun', 1, 1, 'Dün'], ['7', 7, 0, 'Son 7 gün'], ['30', 30, 0, 'Son 30 gün']];
  var SD_DURUM = { sinavda: ['mavi', '⏳ Şu an LGS sınavında'], calisti: ['yesil', 'Çalıştı'], yarim: ['turuncu', 'LGS\'yi bitirmeden çıktı'], bakti: ['sari', 'Girdi, yalnız baktı'], kisa: ['turuncu', 'Girdi, hemen çıktı'] };
  function sureYaz(sn) { sn = +sn || 0; return sn < 60 ? (sn ? sn + ' sn' : '') : sn < 3600 ? Math.round(sn / 60) + ' dk' : Math.floor(sn / 3600) + ' sa ' + Math.round((sn % 3600) / 60) + ' dk'; }
  function sdDurum(k) {
    // süresi dolmamış açık LGS seti: öğrenci hâlâ sınavda (yarım bırakmış sayılmaz)
    if (k.lgs_kalan_sn > 0) return 'sinavda';
    if (k.alistirma > 0 || k.lgs_bitti > 0 || k.video_sn >= 60) return 'calisti';
    if (k.lgs_basladi > 0) return 'yarim';
    var bolum = (k.bolumler || []).filter(function (b) { return b.yol && b.yol !== '/' && b.yol !== '/#karsilama'; }).length;
    return bolum >= 2 || k.sure_sn >= 120 ? 'bakti' : 'kisa';
  }
  function sitede(degis) {
    if (degis) Object.keys(degis).forEach(function (k) { SD[k] = degis[k]; });
    if (!SD_VERI || (degis && 'gun' in degis)) {
      $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return rpc('ogretmen_sitede', { p_token: token, p_gun: SD.gun, p_geri: SD.geri }).then(function (d) {
        if (d === null) return oturumBitti();
        SD_VERI = d; sitede();
      }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var hepsi = (SD_VERI.kisiler || []).map(function (k) { k.durum = sdDurum(k); return k; });
    var tekGun = SD.gun === 1;
    var siniflar = Array.from(new Set(hepsi.filter(function (k) { return !haric(k); }).map(function (k) { return k.sinif; }).filter(Boolean))).sort();
    if (hepsi.some(disari)) siniflar.push('dis'); if (hepsi.some(benim)) siniflar.push('benim');
    var S = sz(hepsi, SD.sinif);
    var say = { sinavda: 0, calisti: 0, yarim: 0, bakti: 0, kisa: 0 }; S.forEach(function (k) { say[k.durum]++; });
    var L = S.filter(function (k) { return SD.durum === 'hepsi' || k.durum === SD.durum || (SD.durum === 'bakti' && k.durum === 'yarim') || (SD.durum === 'calisti' && k.durum === 'sinavda'); });
    L.sort(function (a, b) {
      if (SD.sira === 'ad') return String(a.ad || a.no).localeCompare(String(b.ad || b.no), 'tr');
      if (SD.sira === 'sinif') return String(a.sinif || '').localeCompare(String(b.sinif || ''), 'tr') || String(a.ad || '').localeCompare(String(b.ad || ''), 'tr');
      if (SD.sira === 'sure') return (b.sure_sn || 0) - (a.sure_sn || 0) || (b.sayfa || 0) - (a.sayfa || 0);
      return String(b.son).localeCompare(String(a.son));
    });
    var saat = function (z) { return z ? new Date(z).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : ''; };
    var th = function (o, ad) { return '<th' + (o ? ' data-sds="' + o + '"' + (SD.sira === o ? ' style="color:var(--eh-lacivert)"' : '') : '') + '>' + ad + (SD.sira === o ? ' ▾' : '') + '</th>'; };
    var cip = function (ic, baslik) { return '<span class="og-cip"' + (baslik ? ' title="' + esc(baslik) + '"' : '') + '>' + ic + '</span>'; };
    var aralikAd = SD_ARALIK.filter(function (a) { return a[1] === SD.gun && a[2] === SD.geri; })[0];
    var ozet = function (d, n, ad) { return '<div class="eh-cam' + (SD.durum === d ? ' on' : '') + '" data-sdd="' + d + '" style="cursor:pointer' + (SD.durum === d ? ';outline:2px solid var(--eh-lacivert)' : '') + '"><b>' + n + '</b><span>' + ad + '</span></div>'; };

    $app.innerHTML =
      '<div class="cl-baslik"><h1>🟢 ' + (aralikAd ? aralikAd[3] : '') + ' sitede</h1><p>Okul no + PIN ile giren herkes; alıştırma yapmasa, LGS\'ye girmese de. En son hareket eden en üstte. Satıra dokununca o kişinin gün gün baktığı sayfalar açılır.</p></div>' +
      '<div class="og-filtre">' + SD_ARALIK.map(function (a) { return '<button data-sdg="' + a[0] + '" class="' + (a[1] === SD.gun && a[2] === SD.geri ? 'on' : '') + '">' + a[3] + '</button>'; }).join('') +
        ['hepsi'].concat(siniflar).map(function (s) { return '<button data-sdc="' + esc(s) + '" class="' + (SD.sinif === s ? 'on' : '') + '">' + esc(szAd(s)) + '</button>'; }).join('') +
        '<button id="sd-yenile">↻ Yenile</button></div>' +
      '<div class="og-ozet">' + ozet('hepsi', S.length, 'kişi girdi') + ozet('calisti', say.calisti + say.sinavda, 'çalıştı (alıştırma, LGS, video)') +
        ozet('bakti', say.bakti + say.yarim, 'girdi, yalnız baktı') + ozet('kisa', say.kisa, 'girdi, hemen çıktı') + '</div>' +
      '<p class="cl-not" style="margin:8px 4px 0">Giriş yapmadan gezenler (misafirler) kim olduklarını bildirmediği için burada yok; sitenin toplam ziyaret sayısı onları da sayar. ' +
        'Sayfada geçen süre 16 Aralık 2026 akşamından beri ölçülüyor. "Çalıştı" = alıştırma yaptı, LGS setini bitirdi ya da en az 1 dk video izledi.</p>' +
      '<div class="og-kutu eh-cam">' + (L.length ? '<table class="og-tablo"><thead><tr>' + th('ad', 'Öğrenci') + th('sinif', 'Sınıf') + th('son', tekGun ? 'Saat' : 'Son giriş') +
        '<th>Durum</th><th>Ne yaptı, nerelere baktı</th>' + th('sure', 'Süre') + '</tr></thead><tbody>' +
        L.map(function (k) {
          var ne = [];
          if (k.alistirma) ne.push(cip('✏️ <b>' + k.alistirma + '</b> alıştırma' + (k.al_toplam ? ' · ' + k.al_dogru + '/' + k.al_toplam : ''), (k.al_neler || []).join(', ')));
          if (k.lgs_bitti) ne.push(cip('🧭 LGS seti bitti' + (k.lgs_dogru != null ? ' · <b>' + k.lgs_dogru + (k.lgs_soru ? '/' + k.lgs_soru : '') + '</b> doğru' : '')));
          else if (k.lgs_kalan_sn > 0) ne.push(cip('🧭 LGS sınavı sürüyor · <b>' + Math.ceil(k.lgs_kalan_sn / 60) + ' dk</b> kaldı', 'Sayfa yüklendiği andaki kalan süre'));
          else if (k.lgs_basladi) ne.push(cip('🧭 LGS setine başladı, bitirmedi'));
          if (k.video) ne.push(cip('🎬 ' + k.video + ' video' + (k.video_sn ? ' · ' + sureYaz(k.video_sn) : '')));
          var goru = {};
          (k.bolumler || []).forEach(function (b) {
            var a = sayfaAdi(b.yol), x = goru[a] || (goru[a] = { n: 0, sn: 0, yol: b.yol }); x.n += b.n; x.sn += b.sn || 0;
          });
          Object.keys(goru).slice(0, 7).forEach(function (a) { var x = goru[a]; ne.push(cip(esc(a) + (x.sn >= 30 ? ' <b>' + sureYaz(x.sn) + '</b>' : x.n > 1 ? ' <b>' + x.n + '</b>' : ''), x.yol)); });
          var d = SD_DURUM[k.durum], gor = (k.gorunumler || []).length > 1 || (k.gorunumler || [])[0] === 'veli' ? ' ' + (k.gorunumler || []).map(gBadge).join(' ') : '';
          var zaman = tekGun ? saat(k.ilk || k.son) + (k.ilk && saat(k.ilk) !== saat(k.son) ? '–' + saat(k.son) : '') : tarih(k.son);
          return '<tr class="tik" data-sdno="' + esc(k.no) + '"><td>' + kisi(k.no, k.ad, '<b>' + esc(k.ad || '—') + '</b> <span class="sol">' + esc(k.no) + '</span>' + msDugme(k.no, k.ad, k.sinif) + gor) + '</td>' +
            '<td>' + (esc(sinifYaz(k.sinif)) || '<span class="sol">—</span>') + '</td><td style="white-space:nowrap">' + zaman + '</td>' +
            '<td><span class="og-d ' + d[0] + '">' + d[1] + '</span></td><td><div class="og-cipler">' + (ne.join('') || '<span class="sol">—</span>') + '</div></td>' +
            '<td style="white-space:nowrap">' + (sureYaz(k.sure_sn) || '<span class="sol">—</span>') + '</td></tr>';
        }).join('') + '</tbody></table>'
        : '<p class="sol" style="padding:10px 12px">Bu sürede ' + (SD.sinif === 'hepsi' ? '' : esc(SD.sinif) + ' sınıfından ') + 'bu durumda giriş yapan yok.</p>') + '</div>';
    document.getElementById('sd-yenile').onclick = function () { SD_VERI = null; sitede(); };
    $app.querySelectorAll('button[data-sdg]').forEach(function (b) {
      b.onclick = function () { var a = SD_ARALIK.filter(function (x) { return x[0] === b.dataset.sdg; })[0]; sitede({ gun: a[1], geri: a[2] }); };
    });
    $app.querySelectorAll('button[data-sdc]').forEach(function (b) { b.onclick = function () { sitede({ sinif: b.dataset.sdc }); }; });
    $app.querySelectorAll('[data-sdd]').forEach(function (b) { b.onclick = function () { sitede({ durum: SD.durum === b.dataset.sdd ? 'hepsi' : b.dataset.sdd }); }; });
    $app.querySelectorAll('th[data-sds]').forEach(function (h) { h.onclick = function () { sitede({ sira: h.dataset.sds }); }; });
    $app.querySelectorAll('tr[data-sdno]').forEach(function (t) { t.onclick = function (e) { if (e.target.closest('a,button')) return; git('/veli/' + t.dataset.sdno); }; });
  }

  // ---------- 🎯 Denemeye Hazırlık (29.12.2026, geçici; sunucuda araclar/deneme_hazirlik_sema.sql → ogretmen_deneme) ----------
  // Sınıfın bütün öğrencileri: girmedi / girdi, teslim etmedi / teslim etti. Satıra dokununca 20 sorunun tek tek cevabı açılır.
  var DH = { sinif: 'hepsi', durum: 'hepsi', sira: 'durum', acik: {} }, DH_VERI = null;
  var DH_DURUM = { bitti: ['yesil', 'Teslim etti'], girdi: ['sari', 'Girdi, teslim etmedi'], yok: ['gri', 'Girmedi'] };
  function denemeHazirlik() {
    if (!DH_VERI) {
      $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return rpc('ogretmen_deneme', { p_token: token }).then(function (d) {
        if (d === null) return oturumBitti();
        if (d.hata) { $app.innerHTML = '<div class="cl-baslik"><h1>🎯 Denemeye Hazırlık</h1></div><div class="cl-panel eh-cam" style="margin-top:16px">Şu anda hazırlanmış bir test yok.</div>'; return; }
        DH_VERI = d; if (rota() === '/deneme') denemeHazirlik();
      }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var V = DH_VERI, n = V.sorular.length, hepsi = V.kisiler;
    hepsi.forEach(function (k) { k.durum = k.bitti ? 'bitti' : k.ilk ? 'girdi' : 'yok'; });
    var siniflar = Array.from(new Set(hepsi.filter(function (k) { return !haric(k); }).map(function (k) { return k.sinif; }).filter(Boolean))).sort();
    if (hepsi.some(disari)) siniflar.push('dis'); if (hepsi.some(benim)) siniflar.push('benim');
    var MS_L = V.misafirler || [], mis = DH.sinif === 'misafir';   // 🙋 adını yazıp girişsiz giren; sınıf sayımlarına karışmaz
    MS_L.forEach(function (k) { k.durum = k.bitti ? 'bitti' : 'girdi'; k.misafir = true; });
    siniflar.push('misafir');
    var S = mis ? MS_L : sz(hepsi, DH.sinif), biten = S.filter(function (k) { return k.bitti; });
    var say = function (d) { return S.filter(function (k) { return k.durum === d; }).length; };
    var ORD = { bitti: 0, girdi: 1, yok: 2 }, ad = function (a, b) { return String(a.ad || a.no).localeCompare(String(b.ad || b.no), 'tr'); };
    var zaman = function (k) { return new Date(k.bitti || k.son || 0).getTime(); };
    var L = S.filter(function (k) { return DH.durum === 'hepsi' || k.durum === DH.durum; }).sort(function (a, b) {
      if (DH.sira === 'ad') return ad(a, b);
      if (DH.sira === 'sinif') return String(a.sinif || '').localeCompare(String(b.sinif || ''), 'tr') || ad(a, b);
      if (DH.sira === 'dogru') return (b.bitti ? b.dogru : -1) - (a.bitti ? a.dogru : -1) || ad(a, b);
      return ORD[a.durum] - ORD[b.durum] || zaman(b) - zaman(a) || ad(a, b);
    });
    var ort = biten.length ? (biten.reduce(function (t, k) { return t + k.dogru; }, 0) / biten.length).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) : '—';
    var ozet = function (d, x, y) { return '<div class="eh-cam"' + (d ? ' data-dhd="' + d + '" style="cursor:pointer' + (DH.durum === d ? ';outline:2px solid var(--eh-lacivert)' : '') + '"' : '') + '><b>' + x + '</b><span>' + y + '</span></div>'; };
    var th = function (o, y) { return '<th data-dhs="' + o + '"' + (DH.sira === o ? ' style="color:var(--eh-lacivert)"' : '') + '>' + y + (DH.sira === o ? ' ▾' : '') + '</th>'; };
    var ayrinti = function (k) {
      return '<tr><td colspan="5"><div class="og-cipler">' + V.sorular.map(function (q) {
        var i = (k.cevaplar || {})[q.sira], ok = i === q.dogru;
        return '<span class="og-d ' + (!i ? 'gri' : ok ? 'yesil' : 'kirmizi') + '" title="' + esc(q.konu) + '">' + q.sira + '. ' + (!i ? 'boş · doğrusu ' + esc(q.dogru) : ok ? '✓ ' + esc(i) : '✗ ' + esc(i) + ' · doğrusu ' + esc(q.dogru)) + '</span>';
      }).join('') + '</div></td></tr>';
    };
    var zor = V.sorular.map(function (q) { return { q: q, d: biten.filter(function (k) { return (k.cevaplar || {})[q.sira] === q.dogru; }).length }; })
      .sort(function (a, b) { return a.d - b.d || a.q.sira - b.q.sira; }).filter(function (x) { return x.d < biten.length; }).slice(0, 6);
    $app.innerHTML =
      '<div class="cl-baslik"><h1>🎯 Denemeye Hazırlık</h1><p>' + n + ' soruluk test: kim girdi, kim çözdü, kaç doğru yaptı. Teslim eden öğrencinin satırına dokununca cevapları tek tek açılır.' + (V.aktif ? '' : ' <b>Test şu an öğrencilere kapalı.</b>') + '</p></div>' +
      '<div class="og-filtre">' + ['hepsi'].concat(siniflar).map(function (s) { return '<button data-dhc="' + esc(s) + '" class="' + (DH.sinif === s ? 'on' : '') + '">' + (s === 'misafir' ? '🙋 Misafirler (' + MS_L.length + ')' : esc(szAd(s))) + '</button>'; }).join('') + '<button id="dh-yenile">↻ Yenile</button></div>' +
      '<div class="og-ozet">' + ozet('bitti', say('bitti'), 'teslim etti') + ozet('girdi', say('girdi'), 'girdi, teslim etmedi') + ozet('yok', say('yok'), 'hiç girmedi') + ozet('', ort + (biten.length ? '/' + n : ''), 'ortalama doğru') + '</div>' +
      '<div class="og-kutu eh-cam">' + (L.length ? '<table class="og-tablo"><thead><tr>' + th('ad', 'Öğrenci') + th('sinif', 'Sınıf') + th('durum', 'Durum') + th('dogru', 'Sonuç') + '<th>Giriş</th></tr></thead><tbody>' +
        L.map(function (k) {
          var d = DH_DURUM[k.durum];
          return '<tr' + (k.bitti ? ' class="tik" data-dhno="' + esc(k.no) + '" aria-expanded="' + !!DH.acik[k.no] + '"' : '') + '><td>' + (k.misafir ? '<b>' + esc(k.ad) + '</b>' : kisi(k.no, k.ad, '<b>' + esc(k.ad || '—') + '</b> <span class="sol">' + esc(k.no) + '</span>' + msDugme(k.no, k.ad, k.sinif))) + '</td>' +
            '<td>' + (k.misafir ? 'Misafir' : esc(sinifYaz(k.sinif)) || '<span class="sol">—</span>') + '</td><td><span class="og-d ' + d[0] + '">' + d[1] + '</span></td>' +
            '<td style="white-space:nowrap">' + (k.bitti ? '<b>' + k.dogru + '/' + n + '</b> <span class="sol">' + k.yanlis + ' yanlış · ' + k.bos + ' boş</span>' : '<span class="sol">—</span>') + '</td>' +
            '<td>' + (k.bitti || k.ilk ? tarih(k.bitti || k.son) + (k.sure_sn ? ' <span class="sol">· ' + sureYaz(k.sure_sn) + '</span>' : '') + (k.kelime ? ' <span class="og-cip">📘 kelime listesi</span>' : '') : '<span class="sol">—</span>') + '</td></tr>' +
            (k.bitti && DH.acik[k.no] ? ayrinti(k) : '');
        }).join('') + '</tbody></table>' : '<p class="sol" style="padding:10px 12px">Bu durumda öğrenci yok.</p>') + '</div>' +
      (zor.length ? '<div class="og-kutu eh-cam" style="padding:14px 16px;margin-top:14px"><h3 style="margin:0 0 4px;color:var(--eh-lacivert)">En çok zorlanılan sorular</h3><p class="sol" style="margin:0 0 6px;font-size:13px">Teslim eden ' + biten.length + ' öğrenciden kaçı doğru yaptı.</p>' +
        zor.map(function (x) { return satirCubuk(x.q.sira + '. soru · ' + x.q.konu, x.d, biten.length, null, x.d + '/' + biten.length); }).join('') + '</div>' : '');
    fotoDoldur();
    document.getElementById('dh-yenile').onclick = function () { DH_VERI = null; denemeHazirlik(); };
    $app.querySelectorAll('[data-dhc]').forEach(function (b) { b.onclick = function () { DH.sinif = b.dataset.dhc; denemeHazirlik(); }; });
    $app.querySelectorAll('[data-dhd]').forEach(function (b) { b.onclick = function () { DH.durum = DH.durum === b.dataset.dhd ? 'hepsi' : b.dataset.dhd; denemeHazirlik(); }; });
    $app.querySelectorAll('[data-dhs]').forEach(function (b) { b.onclick = function () { DH.sira = b.dataset.dhs; denemeHazirlik(); }; });
    $app.querySelectorAll('[data-dhno]').forEach(function (t) { t.onclick = function (e) { if (e.target.closest('a,button')) return; var no = t.dataset.dhno; DH.acik[no] = !DH.acik[no]; denemeHazirlik(); }; });
  }

  // ---------- 🚀 Kişisel görev (sunucuda araclar/gorev_sema.sql → ogretmen_gorev; öğrenci sayfası /gorev/). Sade cam görünüm: sonuc.css ----------
  // eksik: denemede takıldığı durakların kimlikleri (null: denemeye girmedi). duraklar: {durak: {y yıldız, ilk, son, hata}}
  var GV = { sube: 'hepsi', durum: 'hepsi', acik: {} }, GV_VERI = null;
  var GV_DURUM = { yok: 'Açmadı', gordu: 'Gördü, başlamadı', suruyor: 'Devam ediyor', bitti: 'Bitirdi' };
  function kisiselGorev() {
    if (!GV_VERI) {
      $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return rpc('ogretmen_gorev', { p_token: token }).then(function (d) {
        if (d === null) return oturumBitti();
        GV_VERI = d; if (rota() === '/gorev') kisiselGorev();
      }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var V = GV_VERI, hepsi = V.kisiler.filter(function (k) { return !haric(k); });
    if (!V.gorevler.length) { $app.innerHTML = '<div class="sn"><div class="sn-bas"><div><h1>Kişisel Görev</h1></div></div><p class="sn-bos">Şu anda hazırlanmış bir görev yok.</p></div>'; return; }
    var gorev = {}; V.gorevler.forEach(function (g) { gorev[g.sinif] = g; });
    hepsi.forEach(function (k) {
      k.g = gorev[String(k.sinif).charAt(0)]; k.biten = Object.keys(k.duraklar).length; k.adet = k.g.duraklar.length;
      k.durum = k.bitti ? 'bitti' : k.biten || k.basladi ? 'suruyor' : k.gordu ? 'gordu' : 'yok';
      k.kapanan = (k.eksik || []).filter(function (id) { return k.duraklar[id] && k.duraklar[id].son; }).length;
      k.yildiz = Object.keys(k.duraklar).reduce(function (t, id) { return t + k.duraklar[id].y; }, 0);
    });
    var subeler = Array.from(new Set(hepsi.map(function (k) { return k.sinif; }))).sort(function (a, b) { return a.localeCompare(b, 'tr'); });
    if (GV.sube !== 'hepsi' && subeler.indexOf(GV.sube) < 0) GV.sube = 'hepsi';
    var S = hepsi.filter(function (k) { return GV.sube === 'hepsi' || k.sinif === GV.sube; });
    var say = function (d) { return S.filter(function (k) { return d === 'hepsi' || k.durum === d; }).length; };
    var ORD = { bitti: 0, suruyor: 1, gordu: 2, yok: 3 };
    var L = S.filter(function (k) { return GV.durum === 'hepsi' || k.durum === GV.durum; }).sort(function (a, b) {
      return ORD[a.durum] - ORD[b.durum] || b.biten - a.biten || a.sinif.localeCompare(b.sinif, 'tr') || String(a.ad).localeCompare(String(b.ad), 'tr'); });
    var kare = function (b, d, ek, sinif) { return '<span class="sn-kare gv-kare"><small>' + b + '</small><b class="' + (sinif || '') + '">' + d + (ek ? '<i>' + ek + '</i>' : '') + '</b></span>'; };
    var ayrinti = function (k) {
      return '<div class="gv-ayr">' + k.g.duraklar.map(function (d) {
        var b = k.duraklar[d.id], e = k.eksik && k.eksik.indexOf(d.id) >= 0;
        return '<div class="gv-d"><i aria-hidden="true">' + esc(d.simge) + '</i><span><b>' + esc(d.ad) + '</b><small>' + (k.eksik ? (e ? 'Denemede eksikti' : 'Denemede doğruydu') : 'Denemeye girmedi') + '</small></span>' +
          '<em class="' + (!b ? 'yok' : b.son ? 'ust' : 'b2') + '">' + (!b ? 'Yapmadı' : (b.ilk ? 'İlk seferde bildi' : b.son ? 'Tekrarda bildi' : 'Yardımla buldu') + '<small>' + b.y + ' / 3 yıldız</small>') + '</em></div>';
      }).join('') + '</div>';
    };
    $app.innerHTML = '<div class="sn">' +
      '<div class="sn-bas"><div><h1>Kişisel Görev</h1><p>Son denemeye göre her öğrenciye özel çalışma: kim başladı, kim bitirdi, hangi eksiğini kapattı.</p></div><button type="button" class="sn-dugme acik" id="gv-yenile">' + snIk('yenile') + '<span>Yenile</span></button></div>' +
      '<div class="sn-gez">' + ['hepsi'].concat(subeler).map(function (s) { return '<button type="button" class="sn-hap' + (GV.sube === s ? ' on' : '') + '" data-gvs="' + esc(s) + '"' + (GV.sube === s ? ' aria-current="true"' : '') + '>' + (s === 'hepsi' ? 'Hepsi' : esc(s)) + '</button>'; }).join('') + '</div>' +
      '<div class="sn-sirala" style="margin-top:16px">' + ['hepsi', 'bitti', 'suruyor', 'gordu', 'yok'].map(function (d) { return '<button type="button" class="' + (GV.durum === d ? 'on' : '') + '" data-gvd="' + d + '" aria-pressed="' + (GV.durum === d) + '">' + (d === 'hepsi' ? 'Bütün Öğrenciler' : GV_DURUM[d]) + ' · ' + say(d) + '</button>'; }).join('') + '</div>' +
      (L.length ? '<div class="sn-liste">' + L.map(function (k) {
        var a = !!GV.acik[k.no];
        return '<div><button type="button" class="sn-ogr" data-gvno="' + esc(k.no) + '" aria-expanded="' + a + '">' + foto(k.no, k.ad) + '<span class="kim"><b>' + esc(k.ad || '—') + '</b><small>' + esc(sinifYaz(k.sinif)) + ' · ' + GV_DURUM[k.durum] + (k.son ? ' · ' + tarih(k.son) : '') + '</small></span>' +
          '<span class="kareler">' + kare('Biten durak', k.biten, '/ ' + k.adet, k.biten ? '' : 'yok') + kare('Kapanan eksik', k.eksik ? (k.eksik.length ? k.kapanan : '—') : '—', k.eksik && k.eksik.length ? '/ ' + k.eksik.length : '', k.kapanan ? 'ust' : 'yok') + kare('Yıldız', k.yildiz, '/ ' + 3 * k.adet, k.yildiz ? '' : 'yok') + '</span>' +
          '<span class="git">' + (a ? 'Kapat' : 'Durakları Gör') + '</span></button>' + (a ? ayrinti(k) : '') + '</div>';
      }).join('') + '</div>' : '<p class="sn-bos">Bu durumda öğrenci yok.</p>') +
      '<p class="sn-not"><b>Kapanan eksik:</b> denemede yanlış ya da boş bıraktığı konunun son sorusunu yardımsız bildi. Çizgi: denemeye girmedi ya da hepsini doğru yapmıştı.</p>' +
      snKutu('hedef', 'Görevi Aç ya da Kapat', 'Kapatınca öğrenciler görevi görmez, yönlendirme de durur. Yapılanlar silinmez.', V.gorevler.map(function (g) {
        return '<div class="sn-kar"><span class="sb">' + g.sinif + '</span><span style="flex:1"><b>' + g.sinif + '. Sınıflar</b><br><small>' + (g.aktif ? 'Öğrencilere açık' : 'Şu an kapalı') + '</small></span><button type="button" class="sn-dugme" data-gvkod="' + esc(g.kod) + '" data-gva="' + (g.aktif ? '' : '1') + '"><span>' + (g.aktif ? 'Görevi Kapat' : 'Görevi Aç') + '</span></button></div>'; }).join('')) + '</div>';
    fotoDoldur();
    var bag = function (s, f) { $app.querySelectorAll(s).forEach(function (b) { b.onclick = function () { f(b); }; }); };
    document.getElementById('gv-yenile').onclick = function () { GV_VERI = null; kisiselGorev(); };
    bag('[data-gvs]', function (b) { GV.sube = b.dataset.gvs; kisiselGorev(); });
    bag('[data-gvd]', function (b) { GV.durum = b.dataset.gvd; kisiselGorev(); });
    bag('[data-gvno]', function (b) { var n = b.dataset.gvno, y = window.scrollY; GV.acik[n] = !GV.acik[n]; kisiselGorev(); window.scrollTo(0, y); });
    bag('[data-gvkod]', function (b) {
      var ac = !!b.dataset.gva; if (!confirm(ac ? 'Bu sınıfın görevi öğrencilere açılsın mı?' : 'Bu sınıfın görevi öğrencilere kapatılsın mı?')) return;
      b.disabled = true; rpc('ogretmen_gorev_aktif', { p_token: token, p_kod: b.dataset.gvkod, p_aktif: ac }).then(function (r) { if (r === null) return oturumBitti(); GV_VERI = null; kisiselGorev(); }).catch(function () { b.disabled = false; alert('Değiştirilemedi. Yeniden dene.'); });
    });
  }

  // ---------- 🗓️ Yazılı planı (sunucuda araclar/yazili_plan_sema.sql → ogretmen_yazili_plan; plan: /yazili/plan/plan.json, araclar/yazili_plani.py) ----------
  // Gün 2 = site gördü (kelime alıştırması ya da hazırlık sınavı bitti), 1 = öğrenci kendisi işaretledi, 0 = yok.
  var YP = { sinif: 'hepsi', durum: 'hepsi' }, YP_VERI = null;
  function ypYukle() {
    return fetch('/yazili/plan/plan.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (P) {
      return rpc('ogretmen_yazili_plan', { p_token: token, p_plan: P.plan, p_bas: P.kayit_bas }).then(function (L) {
        if (!L) return null;
        L.forEach(function (k) {
          var dz = parseInt(k.sinif, 10), M = {}; k.plan = P.siniflar[String(dz)] || []; k.son = '';
          k.v.isaret.forEach(function (x) { if (x.sinif === dz) M[x.gun] = x; });
          k.gunler = k.plan.map(function (g) {
            var z = g.oge && k.v.is[g.oge], d = z ? 2 : M[g.gun] ? 1 : 0; z = z || (M[g.gun] && M[g.gun].zaman) || '';
            if (z && (!k.son || new Date(z) > new Date(k.son))) k.son = z;
            return d;
          });
          k.tam = k.gunler.filter(Boolean).length; k.gordu = k.gunler.filter(function (g) { return g === 2; }).length;
          k.veli_isaret = k.v.isaret.some(function (x) { return x.gorunum === 'veli'; });
        });
        return { P: P, ogr: L };
      });
    });
  }
  function yaziliPlan(degis) {
    if (degis) Object.keys(degis).forEach(function (k) { YP[k] = degis[k]; });
    if (!YP_VERI) {
      $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return ypYukle().then(function (d) { if (d === null) return oturumBitti(); YP_VERI = d; yaziliPlan(); })
        .catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var hepsi = YP_VERI.ogr.filter(function (k) { return !haric(k) && k.plan.length; }), dzy = function (k) { return String(parseInt(k.sinif, 10)); };
    var subeler = Array.from(new Set(hepsi.map(function (k) { return k.sinif; }))).sort(function (a, b) { return a.localeCompare(b, 'tr', { numeric: true }); });
    var duzeyler = Array.from(new Set(hepsi.map(dzy))).sort();
    var S = hepsi.filter(function (k) { return YP.sinif === 'hepsi' || k.sinif === YP.sinif || dzy(k) === YP.sinif; });
    var bugun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), gunler = YP_VERI.P.siniflar[(/^\d/.exec(YP.sinif) || ['6'])[0]];
    var bi = -1; gunler.forEach(function (g, i) { if (g.tarih === bugun) bi = i; });
    var izleyen = S.filter(function (k) { return k.tam; }), bugunku = bi < 0 ? [] : S.filter(function (k) { return k.gunler[bi]; });
    var L = S.filter(function (k) { return YP.durum === 'hepsi' || (YP.durum === 'izliyor' ? k.tam : YP.durum === 'yok' ? !k.tam : bi >= 0 && k.gunler[bi]); });
    L.sort(function (a, b) { return b.tam - a.tam || b.gordu - a.gordu || String(a.sinif).localeCompare(String(b.sinif), 'tr', { numeric: true }) || String(a.ad || '').localeCompare(String(b.ad || ''), 'tr'); });
    var ozet = function (d, n, ad) { return '<div class="eh-cam' + (YP.durum === d ? ' on' : '') + '" data-ypd="' + d + '" style="cursor:pointer' + (YP.durum === d ? ';outline:2px solid var(--eh-lacivert)' : '') + '"><b>' + n + '</b><span>' + ad + '</span></div>'; };
    var kisa = function (t) { return new Date(t + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }); };
    var RENK = ['#e3e8ef', '#a9d8b2', '#2f8f42'], DURUM = ['yok', 'kendi işaretledi', 'sitede bitirdi'];
    var kutular = function (k) { return k.gunler.map(function (g, i) { var x = k.plan[i];
      return '<span title="' + esc(kisa(x.tarih) + ' · ' + x.ad + ': ' + DURUM[g]) + '" style="display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:2px;background:' + RENK[g] + (i === bi ? ';outline:2px solid #b9772f;outline-offset:1px' : '') + '"></span>'; }).join(''); };
    var subeTablo = YP.sinif.length > 1 && YP.sinif !== 'hepsi' ? '' : '<h2 class="og-grup">Şubeler</h2><div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th>Şube</th><th>Öğrenci</th><th>İzleyen</th><th>Ort. gün (izleyenler)</th>' + (bi >= 0 ? '<th>Bugünküyü bitiren</th>' : '') + '</tr></thead><tbody>' +
      subeler.filter(function (sb) { return YP.sinif === 'hepsi' || String(parseInt(sb, 10)) === YP.sinif; }).map(function (sb) {
        var G = hepsi.filter(function (k) { return k.sinif === sb; }), K = G.filter(function (k) { return k.tam; });
        return '<tr class="tik" data-ypsube="' + esc(sb) + '"><td><b>' + esc(sb) + '</b></td><td>' + G.length + '</td><td>' + K.length + '</td><td>' +
          (K.length ? (K.reduce(function (s, k) { return s + k.tam; }, 0) / K.length).toFixed(1).replace('.', ',') : '—') + '</td>' + (bi >= 0 ? '<td>' + G.filter(function (k) { return k.gunler[bi]; }).length + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
    $app.innerHTML =
      '<div class="cl-baslik"><h1>🗓️ Yazılı planı</h1><p>11 Ocak yazılısına gün gün plan (<a href="/yazili/plan/?hepsi" target="_blank">erayhocam.com/yazili/plan/</a>): 24 Aralık – 10 Ocak, her güne tek iş.' + (bi >= 0 ? ' <b>Bugün ' + (bi + 1) + '. gün.</b>' : bugun < gunler[0].tarih ? ' <b>Plan 24 Aralık’ta başlıyor.</b>' : '') + '</p></div>' +
      '<div class="og-filtre">' + ['hepsi'].concat(duzeyler, subeler).map(function (s) { return '<button data-ypc="' + esc(s) + '" class="' + (YP.sinif === s ? 'on' : '') + '">' + (s === 'hepsi' ? 'Bütün sınıflar' : /^\d$/.test(s) ? s + '. sınıflar' : esc(s)) + '</button>'; }).join('') + '<button id="yp-yenile">↻ Yenile</button></div>' +
      '<div class="og-ozet">' + ozet('hepsi', S.length, 'öğrenci') + ozet('izliyor', izleyen.length, 'planı izliyor') + ozet('yok', S.length - izleyen.length, 'henüz başlamadı') + (bi >= 0 ? ozet('bugun', bugunku.length, 'bugünküyü bitirdi') : '') + '</div>' + subeTablo +
      '<h2 class="og-grup">Öğrenciler</h2><p class="cl-not" style="margin:0 4px 8px">Her kutu bir gün: <span style="color:#2f8f42">■</span> sitede bitirdi (kelime alıştırması, hazırlık sınavı), <span style="color:#8cc79a">■</span> kendisi işaretledi (dil bilgisi, kâğıtta çözülen sınav), <span style="color:#b8c2cf">■</span> yok. ' +
        'Üstüne gelince o günün işi yazar. En az bir günü biten öğrenci "izliyor" sayılır; plan sayfasını açmadan aynı kelime grubunu çalışan da buna girer. Giriş yapmadan çalışanlar görünmez.</p>' +
      '<div class="og-kutu eh-cam">' + (L.length ? '<table class="og-tablo"><thead><tr><th>Öğrenci</th><th>Sınıf</th><th>' + gunler.length + ' gün</th><th>Biten</th><th>Sitede</th><th>Son</th></tr></thead><tbody>' +
        L.map(function (k) {
          return '<tr class="tik" data-ypno="' + esc(k.no) + '"><td>' + kisi(k.no, k.ad, '<b>' + esc(k.ad || '—') + '</b> <span class="sol">' + esc(k.no) + '</span>' + msDugme(k.no, k.ad, k.sinif) + (k.veli_isaret ? ' ' + gBadge('veli') : '')) + '</td><td>' + esc(k.sinif) + '</td>' +
            '<td style="white-space:nowrap">' + kutular(k) + '</td><td>' + (k.tam ? '<b>' + k.tam + '</b> / ' + k.plan.length : '<span class="sol">—</span>') + '</td><td>' + (k.gordu || '<span class="sol">—</span>') + '</td>' +
            '<td style="white-space:nowrap">' + (k.son ? tarih(k.son) : '<span class="sol">—</span>') + '</td></tr>';
        }).join('') + '</tbody></table>' : '<p class="sol" style="padding:10px 12px">Bu seçimde öğrenci yok.</p>') + '</div>';
    document.getElementById('yp-yenile').onclick = function () { YP_VERI = null; yaziliPlan(); };
    $app.querySelectorAll('[data-ypc]').forEach(function (b) { b.onclick = function () { yaziliPlan({ sinif: b.dataset.ypc }); }; });
    $app.querySelectorAll('[data-ypd]').forEach(function (b) { b.onclick = function () { yaziliPlan({ durum: YP.durum === b.dataset.ypd ? 'hepsi' : b.dataset.ypd }); }; });
    $app.querySelectorAll('tr[data-ypsube]').forEach(function (t) { t.onclick = function () { yaziliPlan({ sinif: t.dataset.ypsube }); }; });
    $app.querySelectorAll('tr[data-ypno]').forEach(function (t) { t.onclick = function (e) { if (e.target.closest('a,button')) return; git('/veli/' + t.dataset.ypno); }; });
  }

  // ---------- 🏖️ Yarıyıl tatili (sunucuda araclar/tatil_sema.sql → ogretmen_tatil; plan: /tatil/plan.json, seo_sayfalar.py tatili_yaz) ----------
  // Öğrencinin /tatil/<n>-sinif/ planında işaretledikleri + tatil boyunca (23 Ocak – 7 Şubat) sitedeki alıştırma ve video çalışmaları.
  var TT = { sinif: 'hepsi', durum: 'hepsi' }, TT_VERI = null;
  function ttYukle() {
    return Promise.all([rpc('ogretmen_tatil', { p_token: token }), fetch('/tatil/plan.json', { cache: 'no-cache' }).then(function (r) { return r.json(); })]).then(function (a) {
      var d = a[0], P = a[1]; if (!d) return null;
      d.plan = P;
      d.ogr = (d.ogrenciler || []).map(function (k) {
        var dz = parseInt(k.sinif, 10), plan = P.plan[String(dz)] || [], M = {};
        (k.isaret || []).forEach(function (x) { if (x.sinif === dz) M[x.gun + '-' + x.is] = x; });
        k.gunler = plan.map(function (isler, i) { var y = isler.filter(function (id) { return M[(i + 1) + '-' + id]; }).length; return y === isler.length ? 2 : y ? 1 : 0; });
        k.tam = k.gunler.filter(function (g) { return g === 2; }).length;
        k.isler = Object.keys(M).length; k.is_toplam = plan.reduce(function (s, x) { return s + x.length; }, 0);
        k.veli_isaret = (k.isaret || []).some(function (x) { return x.gorunum === 'veli'; });
        k.durum = k.tam >= 10 ? 'bitti' : k.isler ? 'katildi' : 'yok';
        return k;
      });
      return d;
    });
  }
  function tatil(degis) {
    if (degis) Object.keys(degis).forEach(function (k) { TT[k] = degis[k]; });
    if (!TT_VERI) {
      $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return ttYukle().then(function (d) { if (d === null) return oturumBitti(); TT_VERI = d; tatil(); })
        .catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var hepsi = TT_VERI.ogr.filter(function (k) { return !haric(k) && k.sinif; });
    var subeler = Array.from(new Set(hepsi.map(function (k) { return k.sinif; }))).sort(function (a, b) { return a.localeCompare(b, 'tr', { numeric: true }); });
    var duzeyler = Array.from(new Set(hepsi.map(function (k) { return String(parseInt(k.sinif, 10)); }))).sort();
    var uygun = function (k) { return TT.sinif === 'hepsi' || k.sinif === TT.sinif || (/^\d$/.test(TT.sinif) && String(parseInt(k.sinif, 10)) === TT.sinif); };
    var S = hepsi.filter(uygun);
    var say = { katildi: 0, bitti: 0, yok: 0, calisti: 0 };
    S.forEach(function (k) { if (k.durum !== 'yok') say.katildi++; if (k.durum === 'bitti') say.bitti++; if (k.durum === 'yok') say.yok++; if (k.cal_kayit > 0 || k.video_sn >= 60) say.calisti++; });
    var L = S.filter(function (k) {
      return TT.durum === 'hepsi' || (TT.durum === 'katildi' ? k.durum !== 'yok' : TT.durum === 'calisti' ? (k.cal_kayit > 0 || k.video_sn >= 60) : k.durum === TT.durum);
    });
    L.sort(function (a, b) { return b.tam - a.tam || b.isler - a.isler || (b.cal_kayit || 0) - (a.cal_kayit || 0) || String(a.sinif).localeCompare(String(b.sinif), 'tr', { numeric: true }) || String(a.ad || '').localeCompare(String(b.ad || ''), 'tr'); });
    var ozet = function (d, n, ad) { return '<div class="eh-cam' + (TT.durum === d ? ' on' : '') + '" data-ttd="' + d + '" style="cursor:pointer' + (TT.durum === d ? ';outline:2px solid var(--eh-lacivert)' : '') + '"><b>' + n + '</b><span>' + ad + '</span></div>'; };
    var kutu = function (g, i) { return '<span title="' + (i + 1) + '. gün: ' + (g === 2 ? 'tamam' : g ? 'yarım' : 'yok') + '" style="display:inline-block;width:13px;height:13px;border-radius:3px;margin-right:2px;background:' + (g === 2 ? '#3fa34d' : g ? '#f2c14e' : '#e3e8ef') + (i === 4 ? ';margin-right:7px' : '') + '"></span>'; };
    var once = new Date() < new Date('2027-01-25T00:00:00+03:00');
    // gün gün: seçilen gruptaki öğrencilerden kaçı o günü bitirdi
    var gunSay = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; S.forEach(function (k) { k.gunler.forEach(function (g, i) { if (g === 2) gunSay[i]++; }); });
    var enCok = Math.max.apply(null, gunSay.concat([1]));
    var tarihler = (TT_VERI.plan.gunler || []).map(function (t) { return new Date(t + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }); });
    var subeTablo = TT.sinif === 'hepsi' || /^\d$/.test(TT.sinif) ? '<div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th>Şube</th><th>Öğrenci</th><th>Katıldı</th><th>Planı bitirdi</th><th>Ort. gün (katılanlar)</th><th>Tatilde sitede çalıştı</th></tr></thead><tbody>' +
      subeler.filter(function (sb) { return TT.sinif === 'hepsi' || String(parseInt(sb, 10)) === TT.sinif; }).map(function (sb) {
        var G = hepsi.filter(function (k) { return k.sinif === sb; }), K = G.filter(function (k) { return k.durum !== 'yok'; });
        var ort = K.length ? (K.reduce(function (s, k) { return s + k.tam; }, 0) / K.length).toFixed(1).replace('.', ',') : '—';
        return '<tr class="tik" data-ttsube="' + esc(sb) + '"><td><b>' + esc(sb) + '</b></td><td>' + G.length + '</td><td>' + K.length + (G.length ? ' <span class="sol">(%' + Math.round(100 * K.length / G.length) + ')</span>' : '') + '</td>' +
          '<td>' + G.filter(function (k) { return k.durum === 'bitti'; }).length + '</td><td>' + ort + '</td><td>' + G.filter(function (k) { return k.cal_kayit > 0 || k.video_sn >= 60; }).length + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '';
    $app.innerHTML =
      '<div class="cl-baslik"><h1>🏖️ Yarıyıl tatili</h1><p>25 Ocak – 5 Şubat 2027 planı (<a href="/tatil/" target="_blank">erayhocam.com/tatil/</a>): öğrencinin işaretlediği işler (konu tekrarı, kelime, çalışma kâğıdı) ve tatil boyunca sitede yaptığı alıştırma ve video çalışmaları. ' +
        (once ? '<b>Tatil henüz başlamadı;</b> plana erken başlayanlar da burada görünür.' : '') + '</p></div>' +
      '<div class="og-filtre">' + ['hepsi'].concat(duzeyler, subeler).map(function (s) { return '<button data-ttc="' + esc(s) + '" class="' + (TT.sinif === s ? 'on' : '') + '">' + (s === 'hepsi' ? 'Bütün sınıflar' : /^\d$/.test(s) ? s + '. sınıflar' : esc(s)) + '</button>'; }).join('') +
        '<button id="tt-yenile">↻ Yenile</button></div>' +
      '<div class="og-ozet">' + ozet('hepsi', S.length, 'öğrenci') + ozet('katildi', say.katildi, 'plana katıldı') + ozet('bitti', say.bitti, '10 günü bitirdi') +
        ozet('yok', say.yok, 'hiç işaretlemedi') + ozet('calisti', say.calisti, 'tatilde sitede çalıştı') + '</div>' +
      '<h2 class="og-grup">Gün gün: kaç öğrenci o günü bitirdi</h2><div class="og-kutu eh-cam" style="display:flex;gap:6px;align-items:flex-end;padding:14px 12px 8px;overflow-x:auto">' +
        gunSay.map(function (n, i) { return '<div style="flex:1;min-width:44px;text-align:center"><b style="font-size:14px">' + n + '</b><div style="height:' + Math.round(70 * n / enCok + 3) + 'px;background:' + (i % 5 === 4 ? '#b9772f' : '#3fa34d') + ';border-radius:5px 5px 0 0;margin:3px 4px 0"></div><span class="sol" style="font-size:11.5px">' + (i + 1) + '. gün<br>' + (tarihler[i] || '') + '</span></div>'; }).join('') + '</div>' +
      (subeTablo ? '<h2 class="og-grup">Şubeler</h2>' + subeTablo : '') +
      '<h2 class="og-grup">Öğrenciler</h2>' +
      '<p class="cl-not" style="margin:0 4px 8px">Kutular 10 günü gösterir: <span style="color:#3fa34d">■</span> günün bütün işleri bitti, <span style="color:#c9971f">■</span> yarım, <span style="color:#b8c2cf">■</span> yok. ' +
        'Giriş yapmadan çalışanlar burada görünmez (işaretleri yalnız kendi cihazlarında kalır). "Tatilde sitede" = 23 Ocak – 7 Şubat arasındaki alıştırma ve video kayıtları.</p>' +
      '<div class="og-kutu eh-cam">' + (L.length ? '<table class="og-tablo"><thead><tr><th>Öğrenci</th><th>Sınıf</th><th>10 gün</th><th>Biten gün</th><th>İş</th><th>Son işaret</th><th>Tatilde sitede</th></tr></thead><tbody>' +
        L.map(function (k) {
          var site = [];
          if (k.cal_kayit) site.push('<span class="og-cip">✏️ <b>' + k.cal_kayit + '</b> alıştırma · ' + k.cal_gun + ' gün</span>');
          if (k.video_sn >= 60) site.push('<span class="og-cip">🎬 ' + sureYaz(k.video_sn) + '</span>');
          return '<tr class="tik" data-ttno="' + esc(k.no) + '"><td>' + kisi(k.no, k.ad, '<b>' + esc(k.ad || '—') + '</b> <span class="sol">' + esc(k.no) + '</span>' + msDugme(k.no, k.ad, k.sinif) + (k.veli_isaret ? ' ' + gBadge('veli') : '')) + '</td>' +
            '<td>' + esc(k.sinif) + '</td><td style="white-space:nowrap">' + k.gunler.map(kutu).join('') + '</td>' +
            '<td>' + (k.durum === 'yok' ? '<span class="og-d kirmizi">Katılmadı</span>' : k.durum === 'bitti' ? '<span class="og-d yesil">🏅 10 / 10</span>' : '<b>' + k.tam + '</b> / 10') + '</td>' +
            '<td>' + (k.isler ? k.isler + ' / ' + k.is_toplam : '<span class="sol">—</span>') + '</td>' +
            '<td style="white-space:nowrap">' + (k.son_isaret ? tarih(k.son_isaret) : '<span class="sol">—</span>') + '</td>' +
            '<td><div class="og-cipler">' + (site.join('') || '<span class="sol">—</span>') + '</div></td></tr>';
        }).join('') + '</tbody></table>' : '<p class="sol" style="padding:10px 12px">Bu seçimde öğrenci yok.</p>') + '</div>';
    document.getElementById('tt-yenile').onclick = function () { TT_VERI = null; tatil(); };
    $app.querySelectorAll('button[data-ttc]').forEach(function (b) { b.onclick = function () { tatil({ sinif: b.dataset.ttc }); }; });
    $app.querySelectorAll('[data-ttd]').forEach(function (b) { b.onclick = function () { tatil({ durum: TT.durum === b.dataset.ttd ? 'hepsi' : b.dataset.ttd }); }; });
    $app.querySelectorAll('tr[data-ttsube]').forEach(function (t) { t.onclick = function () { tatil({ sinif: t.dataset.ttsube }); }; });
    $app.querySelectorAll('tr[data-ttno]').forEach(function (t) { t.onclick = function (e) { if (e.target.closest('a,button')) return; git('/veli/' + t.dataset.ttno); }; });
  }

  // ---------- 📝 Hazırlık sınavları (sunucuda araclar/hazirlik_sema.sql → ogretmen_hazirlik; soru özeti: /sinav/panel.json) ----------
  // Öğrencinin /sinav/<kod>/ sayfasında ekranda çözdüğü sınavlar. Tabloda İLK çözüşü; yeniden çözdüyse yanında son puanı.
  var HZ = { sinif: 'hepsi', grup: '', durum: 'hepsi' }, HZ_VERI = null;
  function hzYukle() {
    return Promise.all([rpc('ogretmen_hazirlik', { p_token: token }), fetch('/sinav/panel.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })]).then(function (a) {
      if (!a[0]) return null;
      var S = {}; a[1].forEach(function (s) { s.grup = s.ders + '|' + s.donem; S[s.kod] = s; });
      return { ogr: a[0].filter(function (k) { return !haric(k) && k.sinif; }), sinav: a[1], S: S };
    });
  }
  function hzBiten(k, kod) { return k.l.filter(function (x) { return x.kod === kod && x.bitti; }); }
  function hzAd(s) { return 'Senaryo ' + s.senaryo + (s.yazili === 2 ? '' : ' · Deneme ' + s.deneme); }
  function hzKisaAd(s) { return s.yazili === 2 ? 'S' + s.senaryo : 'S' + s.senaryo + '/' + s.deneme; }
  function hzPuan(p) { return '<b style="color:' + (p >= 70 ? '#166534' : p >= 50 ? '#92400e' : '#be123c') + '">' + p + '</b>'; }
  function hzHazir(sonra) {
    if (HZ_VERI) return sonra();
    $app.innerHTML = '<p class="cl-yukleniyor">Yükleniyor…</p>';
    var r0 = rota();
    hzYukle().then(function (d) { if (d === null) return oturumBitti(); HZ_VERI = d; if (rota() === r0) sonra(); })
      .catch(function () { if (rota() === r0) $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
  }
  // En çok yanlış yapılan sorular: her öğrencinin ilk çözüşü. Cevabına önceden baktığı ve henüz değerlendirmediği sorular sayılmaz.
  function hzZor(L, sinavlar) {
    var T = {};
    sinavlar.forEach(function (s) {
      L.forEach(function (k) {
        var x = hzBiten(k, s.kod)[0]; if (!x) return;
        x.cevap.split('|').forEach(function (c, i) {
          if (!s.s[i] || (x.bakilan || []).indexOf(i + 1) >= 0) return;
          c.split('').forEach(function (h, j) {
            if (!s.s[i].a[j] || 'dyb'.indexOf(h) < 0) return;
            var a = s.kod + '-' + i + '-' + j, t = T[a] || (T[a] = { s: s, i: i, j: j, n: 0, y: 0, b: 0 });
            t.n++; if (h === 'y') t.y++; if (h === 'b') t.b++;
          });
        });
      });
    });
    return Object.keys(T).map(function (a) { return T[a]; }).filter(function (t) { return t.n >= 3 && t.y + t.b > 0; })
      .sort(function (a, b) { return (b.y + b.b) / b.n - (a.y + a.b) / a.n || b.n - a.n; }).slice(0, 10);
  }
  function hazirlik(degis) {
    if (degis) Object.keys(degis).forEach(function (k) { HZ[k] = degis[k]; });
    hzHazir(function () {
      var V = HZ_VERI, duz = function (k) { return parseInt(k.sinif, 10); };
      var subeler = Array.from(new Set(V.ogr.map(function (k) { return k.sinif; }))).sort(function (a, b) { return a.localeCompare(b, 'tr', { numeric: true }); });
      var duzeyler = Array.from(new Set(V.ogr.map(function (k) { return String(duz(k)); }))).sort();
      var S0 = V.ogr.filter(function (k) { return HZ.sinif === 'hepsi' || k.sinif === HZ.sinif || String(duz(k)) === HZ.sinif; });
      // yazılı seçimi: yalnız en yeni yazılı ya da kaydı olan yazılılar
      var enYeni = V.sinav.filter(function (s) { return s.ders === 'ingilizce'; }).sort(function (a, b) { return b.yazili - a.yazili; })[0].grup;
      var cozulen = {}; S0.forEach(function (k) { k.l.forEach(function (x) { if (V.S[x.kod]) cozulen[V.S[x.kod].grup] = 1; }); });
      var gruplar = Array.from(new Set([enYeni].concat(Object.keys(cozulen))));
      if (gruplar.indexOf(HZ.grup) < 0) HZ.grup = enYeni;
      var grupAd = function (g) { var p = g.split('|'); return (p[0] === 'ingilizce' ? '' : 'Seçmeli · ') + p[1].replace(' Ortak Yazılı', ' Yazılı'); };
      // öğrencinin kendi düzeyinin sınavları (başka düzeyden çözdükleri kişi ekranında görünür)
      var sinavlari = function (n) { return V.sinav.filter(function (s) { return s.grup === HZ.grup && s.sinif === n; }); };
      var bilgi = S0.map(function (k) {
        var h = sinavlari(duz(k)).map(function (s) {
          var D = k.l.filter(function (x) { return x.kod === s.kod; }), B = D.filter(function (x) { return x.bitti; });
          return { s: s, ilk: B[0], son: B.length > 1 ? B[B.length - 1] : null, kez: B.length, yarim: !B.length && D.length > 0 };
        }), B = h.filter(function (x) { return x.ilk; });
        var son = h.reduce(function (m, x) { return k.l.reduce(function (y, z) { return z.kod === x.s.kod && z.guncel > y ? z.guncel : y; }, m); }, '');
        return { k: k, h: h, biten: B.length, yarim: h.some(function (x) { return x.yarim; }), ort: B.length ? Math.round(B.reduce(function (t, x) { return t + x.ilk.puan; }, 0) / B.length) : null, son: son };
      });
      var bit = bilgi.filter(function (x) { return x.biten; }), yok = bilgi.filter(function (x) { return !x.biten && !x.yarim; }), yarim = bilgi.filter(function (x) { return !x.biten && x.yarim; });
      var L = HZ.durum === 'bitti' ? bit : HZ.durum === 'yok' ? yok : HZ.durum === 'yarim' ? yarim : bilgi;
      L = L.slice().sort(function (a, b) { return b.biten - a.biten || (b.yarim ? 1 : 0) - (a.yarim ? 1 : 0) || String(a.k.sinif).localeCompare(String(b.k.sinif), 'tr', { numeric: true }) || String(a.k.ad || '').localeCompare(String(b.k.ad || ''), 'tr'); });
      var ozet = function (d, n, ad) { return '<div class="eh-cam" data-hzd="' + d + '" style="cursor:pointer' + (HZ.durum === d ? ';outline:2px solid var(--eh-lacivert)' : '') + '"><b>' + n + '</b><span>' + ad + '</span></div>'; };
      var enCok = L.reduce(function (m, x) { return Math.max(m, x.h.length); }, 0);
      var hucre = function (x) {
        if (!x) return '<td></td>';
        if (!x.ilk) return '<td>' + (x.yarim ? '<span class="og-d sari">yarım</span>' : '<span class="sol">—</span>') + '</td>';
        var bak = (x.ilk.bakilan || []).length;
        return '<td style="white-space:nowrap" title="' + esc(hzAd(x.s) + ': ' + x.ilk.d + ' doğru, ' + x.ilk.y + ' yanlış, ' + x.ilk.b + ' boş' + (x.ilk.k ? ', ' + x.ilk.k + ' yazma cevabı değerlendirilmedi' : '') + (bak ? '; ' + bak + ' sorunun cevabına önceden baktı' : '')) + '">' +
          hzPuan(x.ilk.puan) + (x.son ? ' <span class="sol">→ ' + x.son.puan + '</span>' : '') + (bak ? ' <span aria-label="cevaba önceden baktı">👁</span>' : '') + '</td>';
      };
      var ayniDuzey = Array.from(new Set(L.map(function (x) { return duz(x.k); }))), baslar = [], i;
      for (i = 0; i < enCok; i++) baslar.push('<th>' + (ayniDuzey.length === 1 && sinavlari(ayniDuzey[0])[i] ? hzKisaAd(sinavlari(ayniDuzey[0])[i]) : 'S' + (i + 1)) + '</th>');
      var zor = hzZor(S0, V.sinav.filter(function (s) { return s.grup === HZ.grup; }));
      $app.innerHTML =
        '<div class="cl-baslik"><h1>📝 Hazırlık sınavları</h1><p>Öğrencilerin <a href="/sinav/" target="_blank">erayhocam.com/sinav/</a> sayfasında ekranda çözdüğü hazırlık sınavları. Puan hazırlık göstergesidir, not değildir: yazma sorularını öğrenci kendisi değerlendirir.</p></div>' +
        '<div class="og-filtre">' + ['hepsi'].concat(duzeyler, subeler).map(function (s) { return '<button data-hzc="' + esc(s) + '" class="' + (HZ.sinif === s ? 'on' : '') + '">' + (s === 'hepsi' ? 'Bütün sınıflar' : /^\d$/.test(s) ? s + '. sınıflar' : esc(sinifYaz(s))) + '</button>'; }).join('') + '<button id="hz-yenile">↻ Yenile</button></div>' +
        (gruplar.length > 1 ? '<div class="og-filtre">' + gruplar.map(function (g) { return '<button data-hzg="' + esc(g) + '" class="' + (HZ.grup === g ? 'on' : '') + '">' + esc(grupAd(g)) + '</button>'; }).join('') + '</div>' : '<p class="cl-not" style="margin:8px 4px 0"><b>' + esc(grupAd(HZ.grup)) + '</b> hazırlık sınavları</p>') +
        '<div class="og-ozet">' + ozet('hepsi', bilgi.length, 'öğrenci') + ozet('bitti', bit.length, 'en az bir sınav bitirdi') + ozet('yarim', yarim.length, 'yarım bıraktı') + ozet('yok', yok.length, 'hiç çözmedi') + '</div>' +
        '<h2 class="og-grup">En çok zorlanılan sorular</h2>' +
        (zor.length ? '<div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th>Yapamayan</th><th>Soru</th><th>Doğru / örnek cevap</th><th>Sınav</th></tr></thead><tbody>' + zor.map(function (t) {
          var q = t.s.s[t.i], a = q.a[t.j];
          return '<tr><td style="white-space:nowrap"><b>%' + Math.round(100 * (t.y + t.b) / t.n) + '</b><br><span class="sol" style="font-size:12.5px">' + t.n + ' öğrenciden ' + (t.y + t.b) + (t.b ? ' (' + t.b + ' boş)' : '') + '</span></td>' +
            '<td lang="en" style="min-width:230px"><span class="sol" style="font-size:12.5px">' + esc(q.y || '') + '</span><br>' + (a[0] ? esc(a[0]) : '<span lang="tr">' + (t.j + 1) + '. boşluk</span>') + '</td><td lang="en" style="min-width:150px">' + esc(a[1] || '') + '</td>' +
            '<td style="white-space:nowrap"><a style="color:var(--eh-lacivert);font-weight:700" href="/sinav/' + esc(t.s.kod) + '/#s' + (t.i + 1) + '" target="_blank" rel="noopener">' + t.s.sinif + '. sınıf · ' + esc(hzKisaAd(t.s)) + ' · ' + (t.i + 1) + '. soru</a><br><span class="sol" style="font-size:12.5px">' + esc(q.k || '') + '</span></td></tr>';
        }).join('') + '</tbody></table></div><p class="cl-not" style="margin:8px 4px 0">En az 3 öğrencinin çözdüğü sorular; her öğrencinin ilk çözüşü sayılır.</p>'
          : '<div class="cl-panel eh-cam">Henüz yeterli sonuç yok. Bir soruyu en az 3 öğrenci çözünce burada görünür.</div>') +
        '<h2 class="og-grup">Öğrenciler</h2>' +
        '<div class="og-kutu eh-cam">' + (L.length ? '<table class="og-tablo"><thead><tr><th>Öğrenci</th><th>Sınıf</th>' + baslar.join('') + '<th>Ortalama</th><th>Son çalışma</th></tr></thead><tbody>' + L.map(function (x) {
          var k = x.k, h = []; for (var j = 0; j < enCok; j++) h.push(hucre(x.h[j]));
          return '<tr class="tik" data-hzno="' + esc(k.no) + '"><td>' + kisi(k.no, k.ad, '<b>' + esc(k.ad || '—') + '</b> <span class="sol">' + esc(k.no) + '</span>' + msDugme(k.no, k.ad, k.sinif)) + '</td><td>' + esc(sinifYaz(k.sinif)) + '</td>' + h.join('') +
            '<td>' + (x.ort == null ? '<span class="sol">—</span>' : hzPuan(x.ort)) + '</td><td style="white-space:nowrap">' + (x.son ? tarih(x.son) : '<span class="sol">—</span>') + '</td></tr>';
        }).join('') + '</tbody></table>' : '<p class="sol" style="padding:10px 12px">Bu seçimde öğrenci yok.</p>') + '</div>' +
        '<p class="cl-not" style="margin:8px 4px 0">Kutudaki sayı <b>ilk çözüşteki</b> puandır; öğrenci doğrusunu gördükten sonra düzeltirse değişmez. <b>→</b> sınavı baştan çözünce aldığı son puan. <b>👁</b> bir sorunun cevabına çözmeden önce baktı. Öğrenciye dokununca soru soru görünür. ' +
          'Giriş yapmadan çözenler, sınavı kâğıtta çözenler ve 23 Aralık 2026’dan önce çözülenler burada yoktur.</p>';
      document.getElementById('hz-yenile').onclick = function () { HZ_VERI = null; hazirlik(); };
      $app.querySelectorAll('button[data-hzc]').forEach(function (b) { b.onclick = function () { hazirlik({ sinif: b.dataset.hzc }); }; });
      $app.querySelectorAll('button[data-hzg]').forEach(function (b) { b.onclick = function () { hazirlik({ grup: b.dataset.hzg }); }; });
      $app.querySelectorAll('[data-hzd]').forEach(function (b) { b.onclick = function () { hazirlik({ durum: HZ.durum === b.dataset.hzd ? 'hepsi' : b.dataset.hzd }); }; });
      $app.querySelectorAll('tr[data-hzno]').forEach(function (t) { t.onclick = function (e) { if (e.target.closest('a,button')) return; git('/hazirlik/' + t.dataset.hzno); }; });
      fotoDoldur();
    });
  }
  function hazirlikKisi(no) {   // bir öğrencinin çözdüğü sınavlar, soru soru
    hzHazir(function () {
      var k = HZ_VERI.ogr.filter(function (x) { return x.no === no; })[0];
      if (!k) { $app.innerHTML = '<div class="cl-panel eh-cam">Öğrenci bulunamadı.</div>'; return; }
      var IM = { d: ['✓', '#dcf3e5', '#166534', 'doğru'], y: ['✗', '#ffe4e6', '#be123c', 'yanlış'], b: ['–', '#eef1f5', '#475569', 'boş'], k: ['?', '#fef3c7', '#92400e', 'yazma cevabı, öğrenci henüz değerlendirmedi'], '.': ['·', '#fff', '#94a3b8', 'kontrol etmedi'] };
      $app.innerHTML = '<nav class="cl-yol"><a href="#" id="geri">‹ Hazırlık sınavları</a></nav>' +
        '<div class="cl-baslik"><h1>' + foto(no, k.ad, true) + '<span>' + esc(k.ad) + '</span></h1><p>' + esc(sinifYaz(k.sinif)) + ' · No ' + esc(no) + ' · <a href="' + adres('/ogrenci/' + no) + '" id="hz-kisi">Öğrencinin bütün çalışmaları</a></p></div>' +
        (k.l.length ? k.l.slice().reverse().map(function (x) {
          var s = HZ_VERI.S[x.kod], sira = k.l.filter(function (y) { return y.kod === x.kod; }).indexOf(x) + 1; if (!s) return '';
          return '<div class="og-kutu eh-cam" style="padding:14px 16px"><h3 style="margin:0 0 4px;color:var(--eh-lacivert)">' + s.sinif + '. Sınıf · ' + esc(s.donem.replace(' Ortak Yazılı', ' Yazılı')) + ' · ' + esc(hzAd(s)) + (sira > 1 ? ' <span class="og-d mavi">' + sira + '. çözüş</span>' : '') + (x.bitti ? '' : ' <span class="og-d sari">yarım</span>') + (x.gorunum === 'veli' ? ' ' + gBadge('veli') : '') + '</h3>' +
            '<p style="margin:0 0 10px">' + (x.bitti ? hzPuan(x.puan) + ' puan · ' : '') + x.d + ' doğru, ' + x.y + ' yanlış, ' + x.b + ' boş' + (x.k ? ', ' + x.k + ' değerlendirilmedi' : '') + ' <span class="sol">· ' + tarih(x.bitti || x.guncel) + '</span></p>' +
            '<table class="og-tablo"><tbody>' + x.cevap.split('|').map(function (c, i) {
              var q = s.s[i]; if (!q) return '';
              var kacan = c.split('').map(function (h, j) { return (h === 'y' || h === 'b') && q.a[j] ? '<li lang="en">' + (q.a[j][0] ? esc(q.a[j][0]) : '<span lang="tr">' + (j + 1) + '. boşluk</span>') + ' <span class="sol">→ ' + esc(q.a[j][1]) + '</span></li>' : ''; }).join('');
              return '<tr><td style="white-space:nowrap;vertical-align:top"><b>' + (i + 1) + '. soru</b><br><span class="sol" style="font-size:12.5px">' + esc(q.k || '') + '</span>' + ((x.bakilan || []).indexOf(i + 1) >= 0 ? '<br><span class="sol" style="font-size:12.5px">👁 cevaba önceden baktı</span>' : '') + '</td>' +
                '<td style="vertical-align:top;white-space:nowrap">' + c.split('').map(function (h) { var m = IM[h] || IM['.']; return '<span title="' + m[3] + '" aria-label="' + m[3] + '" style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:5px;margin:0 3px 3px 0;font-weight:800;background:' + m[1] + ';color:' + m[2] + '">' + m[0] + '</span>'; }).join('') + '</td>' +
                '<td style="width:100%">' + (kacan ? '<span class="sol" style="font-size:12.5px">Yapamadıkları → doğrusu</span><ul style="margin:2px 0 0;padding-left:18px">' + kacan + '</ul>' : '') + '</td></tr>';
            }).join('') + '</tbody></table></div>';
        }).join('') : '<div class="cl-panel eh-cam" style="margin-top:16px">Bu öğrenci henüz ekranda hazırlık sınavı çözmedi.</div>');
      document.getElementById('geri').onclick = function (e) { e.preventDefault(); geri('/hazirlik'); };
      document.getElementById('hz-kisi').onclick = function (e) { e.preventDefault(); git('/ogrenci/' + no); };
      fotoDoldur();
    });
  }

  function panel() {
    var kendi = OGRENCI.filter(function (o) { return !disari(o); }), calisan = kendi.filter(function (o) { return o.hafta > 0; }).length, son = kendi.map(function (o) { return o.son; }).filter(Boolean).sort().pop();
    var bugun = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
    var kart = function (r, ad, renk, baslik, aciklama, sayilar) {
      return '<a class="og-kart eh-cam ' + renk + '" href="' + adres(r) + '" data-bolum="' + r + '"><span class="ikon">' + svg(ad) + '</span><span class="metin"><h2>' + baslik + '</h2><p>' + aciklama + '</p>' +
        '<span class="og-sayilar" id="st-' + ad + '">' + sayilar + '</span><span class="git">Aç <span aria-hidden="true">→</span></span></span></a>';
    };
    var sayi = function (n, ad) { return '<span><b>' + n + '</b> ' + ad + '</span>'; };
    var bekle = '<span class="sol">yükleniyor…</span>';
    $app.innerHTML = '<div class="cl-baslik"><h1>Öğretmen paneli</h1><p>' + esc(bugun.charAt(0).toLocaleUpperCase('tr') + bugun.slice(1)) + '</p></div>' +
      '<div class="og-kartlar">' +
        kart('/online', 'online', 'yesil', 'Online Öğrenciler', 'Şu anda sitede olan öğrenciler: hangi sayfadalar, ne kadar süredir buradalar. Kendiliğinden yenilenir.', bekle) +
        kart('/online-ogretmen', 'onlineogr', 'petrol', 'Online Öğretmenler', 'Şu anda sitede olan üye öğretmenler: adı, okulu, hangi sayfada; bugün gelip ayrılanlar.', bekle) +
        kart('/online-ziyaretci', 'onlinezyr', 'bronz', 'Online Ziyaretçiler', 'Şu anda giriş yapmadan gezenler, isimsiz: hangi sayfadalar, nereden geldiler, ne kadar süredir buradalar.', bekle) +
        kart('/sitede', 'sitede', 'mavi', 'Bugün sitede', 'Şifreyle giren herkes, alıştırma yapmasa da: kim ne zaman girdi, nerelere baktı, ne kadar kaldı, çalıştı mı.', bekle) +
        kart('/alistirma', 'alistirma', 'yesil', 'Alıştırma takibi', 'Öğrencilerin kelime etkinlikleri ve çalışma kâğıtları; öğrenci öğrenci sonuçlar, beceri özeti ve misafir çalışmaları.',
          sayi(calisan, 'öğrenci bu hafta çalıştı') + sayi(kendi.reduce(function (s, o) { return s + (o.kayit || 0); }, 0), 'etkinlik') + (son ? '<span class="sol">son: ' + tarih(son) + '</span>' : '')) +
        kart('/veli', 'veli', 'turuncu', 'Veli girişleri', 'Hangi veli ne zaman girdi, sitede nerelere baktı; hiç girmeyen veliler.', bekle) +
        kart('/analiz', 'analiz', 'petrol', 'Sınav analizi', 'Şubeyi seç, öğrenciye dokun: bütün deneme, yazılı, dinleme ve konuşma sonuçları ve analizi.',
          '<span class="sol">öğrenci öğrenci sonuçlar, şube karşılaştırması ve zorlanılan konular</span>') +
        kart('/hazirlik', 'hazirlik', 'mavi', 'Hazırlık sınavları', 'Yazılıya hazırlık sınavlarını kim çözdü, kaç puan aldı; sınıfın en çok zorlandığı sorular.', bekle) +
        kart('/plan', 'plan', 'yesil', 'Yazılı planı', '11 Ocak yazılısına gün gün plan (erayhocam.com/yazili/plan/): kim izliyor, hangi günleri bitirdi.', bekle) +
        kart('/lgs', 'lgs', 'bronz', 'LGS Yolculuğu', 'Haftalık kişiye özel sorular: katılımcılar, kazanım haritası, tema, soru sayısı ve katılım ayarları.', bekle) +
        kart('/tatil', 'tatil', 'sari', 'Yarıyıl tatili', '25 Ocak – 5 Şubat planı (erayhocam.com/tatil/): kim katıldı, kaç gününü bitirdi, tatilde sitede çalıştı mı.', bekle) +
        kart('/mesaj', 'mesaj', 'mor', 'Mesajlar', 'Öğrencilerle sohbet ve toplu mesaj. Size yazanlar, cevaplar, kim gördü, hepsi bir arada.', bekle) +
        kart('/onay', 'onay', 'turuncu', 'Onaylar', 'Öğretmen üyelikleri ve dışarıdan velilerin takip başvuruları: onayla, PIN gönder, sil.', bekle) +
      '</div>' +
      '<h2 class="og-grup">👁 Veli ve öğrenci gözünden</h2><div class="og-kartlar kucuk">' +
        '<a class="og-kart kucuk eh-cam turuncu" href="#/gozlem/veli" data-bolum="/gozlem/veli"><span class="ikon">' + svg('veli') + '</span><span class="metin"><h3>Veli gözünden</h3><p>Bir öğrenci seç; site o öğrencinin velisi giriş yapmış gibi açılır. Hiçbir şey kaydedilmez.</p></span></a>' +
        '<a class="og-kart kucuk eh-cam mavi" href="#/gozlem/ogrenci" data-bolum="/gozlem/ogrenci"><span class="ikon">' + svg('gozlem') + '</span><span class="metin"><h3>Öğrenci gözünden</h3><p>Bir öğrenci seç; site o öğrenci giriş yapmış gibi açılır. Hiçbir şey kaydedilmez.</p></span></a>' +
      '</div>' +
      '<h2 class="og-grup">Ayrıntılar</h2><div class="og-kartlar kucuk">' +
        '<a class="og-kart kucuk eh-cam mor" href="#/son" data-bolum="/son"><span class="ikon">' + svg('son') + '</span><span class="metin"><h3>Son etkinlikler</h3><p>Bütün öğrencilerin en yeni 300 alıştırması, zaman sırasıyla.</p></span></a>' +
        '<a class="og-kart kucuk eh-cam mavi" href="#/ziyaret" data-bolum="/ziyaret"><span class="ikon">' + svg('ziyaret') + '</span><span class="metin"><h3>Ziyaretler</h3><p>Sitenin kişisiz ziyaret sayacı: günler, sayfalar, nereden gelindiği.</p></span></a>' +
      '</div>';
    $app.querySelectorAll('[data-bolum]').forEach(function (b) { b.onclick = function (e) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); bolumAc(b.dataset.bolum); }; });
    // kartlardaki canlı sayılar (arka planda; bu arada başka ekrana geçildiyse yazılmaz)
    var yaz = function (id, html) { var el = document.getElementById(id); if (el) el.innerHTML = html; };
    oyYukle(); onKart(); ooKart(); ozKart(); clearInterval(ON_SAAT); ON_SAAT = setInterval(function () { if (rota() !== '/' || !token) return clearInterval(ON_SAAT); if (!document.hidden) { onKart(); ooKart(); ozKart(); } }, 30e3);
    rpc('ogretmen_sitede', { p_token: token, p_gun: 1, p_geri: 0 }).then(function (d) {
      if (!d) return yaz('st-sitede', '');
      var k = (d.kisiler || []).filter(function (x) { return !haric(x); }), c = k.filter(function (x) { return sdDurum(x) === 'calisti'; }).length;
      yaz('st-sitede', sayi(k.length, 'kişi bugün girdi') + sayi(c, 'çalıştı') + sayi(k.length - c, 'yalnız baktı') + (k[0] ? '<span class="sol">son: ' + esc(k[0].ad || k[0].no) + ', ' + tarih(k[0].son) + '</span>' : ''));
    }).catch(function () { yaz('st-sitede', ''); });
    rpc('ogretmen_giris_takip', { p_token: token, p_gun: 7, p_gorunum: 'veli' }).then(function (d) {
      if (!d) return yaz('st-veli', '');
      var k = (d.kisiler || []).filter(function (x) { return !haric(x); });
      yaz('st-veli', sayi(k.filter(function (x) { return new Date(x.son).toDateString() === new Date().toDateString(); }).length, 'veli bugün girdi') + sayi(k.length, 'veli son 7 günde') + (k[0] ? '<span class="sol">son: ' + esc(k[0].ad || k[0].no) + ', ' + tarih(k[0].son) + '</span>' : ''));
    }).catch(function () { yaz('st-veli', ''); });
    rpc('ogretmen_hazirlik', { p_token: token }).then(function (d) {
      if (!d) return yaz('st-hazirlik', '');
      var L = d.filter(function (k) { return !haric(k); }), B = [];
      L.forEach(function (k) { k.l.forEach(function (x) { if (x.bitti) B.push({ ad: k.ad, no: k.no, x: x }); }); });
      B.sort(function (a, b) { return a.x.bitti < b.x.bitti ? 1 : -1; });
      yaz('st-hazirlik', B.length ? sayi(new Set(B.map(function (b) { return b.no; })).size, 'öğrenci çözdü') + sayi(B.length, 'sınav bitti') + '<span class="sol">son: ' + esc(B[0].ad || B[0].no) + ', ' + tarih(B[0].x.bitti) + '</span>' : '<span class="sol">henüz çözen yok</span>');
    }).catch(function () { yaz('st-hazirlik', ''); });
    ypYukle().then(function (d) {
      if (!d) return yaz('st-plan', '');
      var L = d.ogr.filter(function (k) { return !haric(k) && k.plan.length; }), kat = L.filter(function (k) { return k.tam; });
      yaz('st-plan', kat.length ? sayi(kat.length, 'öğrenci izliyor') + sayi(L.length - kat.length, 'başlamadı') : '<span class="sol">henüz başlayan yok</span>');
    }).catch(function () { yaz('st-plan', ''); });
    ttYukle().then(function (d) {
      if (!d) return yaz('st-tatil', '');
      var L = d.ogr.filter(function (k) { return !haric(k); }), kat = L.filter(function (k) { return k.isler > 0; }), bit = L.filter(function (k) { return k.tam >= 10; });
      yaz('st-tatil', kat.length ? sayi(kat.length, 'öğrenci katıldı') + sayi(bit.length, 'planı bitirdi') + sayi(L.length - kat.length, 'katılmadı')
        : '<span class="sol">henüz işaretleyen yok · plan ' + (new Date() < new Date('2027-01-25') ? '25 Ocak\'ta başlıyor' : 'sürüyor') + '</span>');
    }).catch(function () { yaz('st-tatil', ''); });
    rpc('ogretmen_mesajlar', { p_token: token, p_gun: 120 }).then(function (h) {
      if (!h) return yaz('st-mesaj', '');
      var yeniCevap = h.filter(function (m) { return m.cevap_yeni && m.yon !== 'ogrenci'; }).length, yeniGelen = h.filter(function (m) { return m.cevap_yeni && m.yon === 'ogrenci'; }).length;
      var d = h.filter(function (m) { return m.yon !== 'ogrenci' && new Date(m.gonderildi) > new Date(Date.now() - 7 * 864e5); });
      if (yeniCevap || yeniGelen) setTimeout(function () { var el = document.getElementById('st-mesaj'); if (el) el.insertAdjacentHTML('afterbegin', (yeniGelen ? '<span class="og-d kirmizi" style="font-size:13px">✉️ ' + yeniGelen + ' yeni mesaj size</span>' : '') + (yeniCevap ? '<span class="og-d kirmizi" style="font-size:13px">✏️ ' + yeniCevap + ' yeni cevap</span>' : '')); }, 0);
      var ok = d.filter(function (m) { return m.okundu; }).length, tp = d.filter(function (m) { return m.tepki; });
      yaz('st-mesaj', d.length ? sayi(d.length, 'mesaj son 7 günde') + sayi(ok, 'okundu') + (tp.length ? sayi(tp.length, 'tepki') + '<span class="sol">son: ' + esc(String(tp.sort(function (a, b) { return String(b.tepki_zaman).localeCompare(String(a.tepki_zaman)); })[0].ad || '').split(' ')[0]) + ' ' + emo(tp[0].tepki) + '</span>' : '')
        : '<span class="sol">son 7 günde mesaj yok</span>');
    }).catch(function () { yaz('st-mesaj', ''); });
    rpc('ogretmen_misafir', { p_token: token, p_gun: 7 }).then(function (d) {
      var n = d && d.kisiler ? d.kisiler.length : 0, el = document.getElementById('st-alistirma');
      if (el && n) el.insertAdjacentHTML('beforeend', '<span><b>' + n + '</b> misafir son 7 günde</span>');
    }).catch(function () {});
    // LGS kartı: bütün sınıfların toplamı (kullanıcı 06.12.2026: "tek sınıf yerine toplam, bugün şu kadar") + sınıf sınıf kısa döküm
    Promise.all(LGS_SINIFLAR.map(function (n) {
      return rpc('lgs_ogretmen_ozet', { p_token: token, p_sinif: n }).then(function (o) { return { n: n, o: o }; }, function () { return { n: n, o: undefined }; });
    })).then(function (r) {
      if (r.some(function (x) { return x.o === null; })) return yaz('st-lgs', '');
      var bugunTarih = new Date().toDateString(), top = { k: 0, hafta: 0, bugun: 0 }, son = null, dokum = [];
      r.forEach(function (x) {
        var k = ((x.o && x.o.katilimcilar) || []).filter(function (y) { return y.no !== '9999' && !haric(y) && y.durum === 'aktif'; });
        var hafta = k.filter(function (y) { return y.bu_hafta === 'bitti'; }).length;
        top.k += k.length; top.hafta += hafta;
        k.forEach(function (y) {
          if (!y.son_bitti) return;
          if (new Date(y.son_bitti).toDateString() === bugunTarih) top.bugun++;
          if (!son || y.son_bitti > son) son = y.son_bitti;
        });
        if (k.length) dokum.push(x.n + '. sınıf ' + hafta + '/' + k.length);
      });
      yaz('st-lgs', sayi(top.bugun, 'bugün bitirdi') + sayi(top.hafta, 'bu hafta bitirdi') + sayi(top.k, 'katılımcı') +
        (dokum.length ? '<span class="sol">' + dokum.join(' · ') + '</span>' : '') + (son ? '<span class="sol">son bitiren: ' + tarih(son) + '</span>' : ''));
    }).catch(function () { yaz('st-lgs', ''); });
  }

  // ---------- 👁 Veli / öğrenci gözünden (simülasyon; sunucuda araclar/gozlem_sema.sql) ----------
  // Öğretmen anahtarıyla seçilen öğrencinin 4 saatlik "gözlem" oturumu açılır, site yeni sekmede o öğrenci/velisi olarak açılır.
  // Giriş kaydına (Veli girişleri) yazılmaz; çalışma, LGS, tekrar kayıtları sunucuda geri alınır; ödev gönderilemez.
  var GZ = { sinif: 'hepsi', ara: '' };
  // 💌 listelerde öğrencinin yanında: küçük pencerede o öğrenciye mesaj (16.12.2026; satıra tıklamadan önce yakalanır).
  // Toplu mesaj ve Gönderilenler ayrı: Mesajlar bölümü.
  function msDugme(no, ad, sinif) { return disari(noSade(no)) ? '' : '<button type="button" class="og-kucuk og-ms-dugme" data-mesajkisi="' + esc(noSade(no)) + '"' + (ad ? ' data-msad="' + esc(ad) + '"' : '') + (sinif ? ' data-mssinif="' + esc(sinif) + '"' : '') + ' title="Mesaj gönder" aria-label="Mesaj gönder">💌</button>'; }
  $app.addEventListener('click', function (e) {
    var mk = e.target.closest && e.target.closest('[data-mesajkisi]');
    if (!mk) return;
    e.preventDefault(); e.stopPropagation(); mpAc(mk.dataset.mesajkisi, mk.dataset.msad, mk.dataset.mssinif);
  }, true);
  function mpKisiBul(no) {
    var l = (OGRENCI || []).concat(ST && ST.ogrenciler || []);
    for (var i = 0; i < l.length; i++) if (noSade(l[i].no) === noSade(no)) return l[i];
    return null;
  }
  var MP = null;
  function mpYe(ad) {   // yönelme eki: Elvin'e, Sümeyye'ye, Mustafa'ya, Oğuz'a
    var v = (String(ad).toLocaleLowerCase('tr').match(/[aeıioöuü]/g) || ['e']).pop(), son = /[aeıioöuü]$/.test(String(ad).toLocaleLowerCase('tr'));
    return ad + "'" + (son ? 'y' : '') + ('aıou'.indexOf(v) >= 0 ? 'a' : 'e');
  }
  function mpKapat() { if (!MP) return; document.removeEventListener('keydown', MP.tus); MP.el.remove(); if (MP.odak && MP.odak.focus) try { MP.odak.focus(); } catch (x) {} MP = null; }
  function mpBilgi(t) {
    var b = document.createElement('div'); b.className = 'og-mp-bilgi'; b.setAttribute('role', 'status'); b.textContent = t;
    document.body.appendChild(b); setTimeout(function () { b.classList.add('git'); }, 2600); setTimeout(function () { b.remove(); }, 3200);
  }
  function mpAc(no, ad, sinif) {
    mpKapat();
    var o = mpKisiBul(no);
    if (!ad) ad = o && o.ad || (document.querySelector('.cl-baslik h1 span') || {}).textContent || '';
    if (!sinif && o) sinif = o.sinif || o.sube || '';
    var kisa = msAd(ad) || 'öğrenci';
    var el = document.createElement('div'); el.className = 'og-mp-zemin';
    el.innerHTML = '<div class="og-mp" role="dialog" aria-modal="true" aria-labelledby="mp-baslik">' +
      '<div class="og-mp-ust">' + foto(no, ad) + '<div class="ad"><b id="mp-baslik">💌 ' + esc(ad || ('No ' + no)) + '</b><span class="sol">' + (sinif ? esc(sinif) + ' · ' : '') + 'No ' + esc(no) + '</span></div>' +
        '<button type="button" class="og-mp-x" data-mpx aria-label="Kapat">✕</button></div>' +
      '<div class="og-mp-turler" id="mp-turler"></div><div class="og-mp-hazirlar" id="mp-hazirlar"></div>' +
      '<textarea id="mp-metin" rows="4" placeholder="' + esc(mpYe(kisa)) + ' mesajınızı yazın…"></textarea>' +
      '<div class="og-mp-emo">' + ['🌟', '👏', '💪', '📚', '🧭', '🍀', '🙂', TK].map(function (e) { return '<button type="button" data-mpe="' + e + '" aria-label="' + emoAd(e) + '">' + emo(e) + '</button>'; }).join('') + '</div>' +
      '<div class="og-mp-alt"><a href="' + adres('/mesaj/kisi/' + noSade(no)) + '" data-mptoplu class="sol">💬 Sohbeti aç</a><span id="mp-sayac-yer"></span>' +
        '<button type="button" class="og-mp-iptal" data-mpx>Vazgeç</button><button type="button" class="og-gz-ac" id="mp-gonder" disabled>💌 Gönder</button></div></div>';
    document.body.appendChild(el);
    MP = { el: el, odak: document.activeElement, tur: null, sekme: 'tebrik', tus: function (e) { if (e.key === 'Escape') mpKapat(); } };
    document.addEventListener('keydown', MP.tus);
    fotoDoldur();
    var $m = el.querySelector('#mp-metin'), $g = el.querySelector('#mp-gonder');
    var guncelle = function () {
      var t = $m.value.trim();
      el.querySelector('#mp-sayac-yer').innerHTML = t.length > MS_SINIR - 150 ? msSayac($m.value).replace('id="ms-sayac"', '') : '';
      $g.disabled = !t || t.length > MS_SINIR;
      el.querySelectorAll('[data-mpm]').forEach(function (b) { b.classList.toggle('on', msOnizle(b.dataset.mpm, ad) === $m.value); });
    };
    var hazirCiz = function () {
      var sek = MESAJ_HAZIR.map(function (t) { return [t.tur, t.ad]; });
      if (MS_SABLON && MS_SABLON.length) sek.push(['kendi', '⭐ Kaydettiklerim']);
      el.querySelector('#mp-turler').innerHTML = sek.map(function (s) { return '<button type="button" data-mpt="' + s[0] + '" class="' + (MP.sekme === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('');
      var liste = MP.sekme === 'kendi' ? (MS_SABLON || []).map(function (x) { return { m: x.metin, tur: '' }; })
        : (MESAJ_HAZIR.filter(function (t) { return t.tur === MP.sekme; })[0] || { m: [] }).m.map(function (m) { return { m: m, tur: MP.sekme }; });
      el.querySelector('#mp-hazirlar').innerHTML = liste.map(function (x) { return '<button type="button" class="og-ms-hazir" data-mpm="' + esc(x.m) + '" data-mptur="' + x.tur + '">' + emo(msOnizle(x.m, ad)) + '</button>'; }).join('');
      el.querySelectorAll('[data-mpt]').forEach(function (b) { b.onclick = function () { MP.sekme = b.dataset.mpt; hazirCiz(); }; });
      el.querySelectorAll('[data-mpm]').forEach(function (b) { b.onclick = function () { $m.value = msOnizle(b.dataset.mpm, ad); MP.tur = b.dataset.mptur || null; guncelle(); $m.focus(); }; });
      guncelle();
    };
    hazirCiz();
    if (MS_SABLON === null) rpc('ogretmen_sablonlar', { p_token: token }).then(function (r) { if (r) { MS_SABLON = r; if (MP && MP.el === el) hazirCiz(); } }).catch(function () {});
    $m.oninput = function () { MP.tur = null; guncelle(); };
    el.querySelectorAll('[data-mpe]').forEach(function (b) { b.onclick = function () {
      var s = b.dataset.mpe, p = $m.selectionStart == null ? $m.value.length : $m.selectionStart, q = $m.selectionEnd == null ? p : $m.selectionEnd;
      $m.value = $m.value.slice(0, p) + s + $m.value.slice(q); $m.focus(); $m.setSelectionRange(p + s.length, p + s.length); guncelle(); }; });
    el.querySelectorAll('[data-mpx]').forEach(function (b) { b.onclick = mpKapat; });
    el.querySelector('[data-mptoplu]').onclick = function (e) { e.preventDefault(); mpKapat(); MS_GIDEN = null; git('/mesaj/kisi/' + noSade(no)); };
    el.addEventListener('mousedown', function (e) { if (e.target === el && !$m.value.trim()) mpKapat(); });   // boşken dışına tıklayınca kapanır
    $g.onclick = function () {
      var t = $m.value.trim(); if (!t || t.length > MS_SINIR) return;
      $g.disabled = true; $g.textContent = 'Gönderiliyor…';
      rpc('ogretmen_mesaj_gonder', { p_token: token, p_nolar: [no], p_metin: t, p_tur: MP.tur }).then(function (n) {
        if (n === null) { mpKapat(); return oturumBitti(); }
        if (!n) throw 0;
        MS_GIDEN = null; mpKapat(); mpBilgi('✓ ' + mpYe(kisa) + ' mesaj gönderildi');
      }).catch(function () { if (MP && MP.el === el) { $g.disabled = false; $g.textContent = '💌 Gönder'; } alert('Gönderilemedi. Bağlantınızı kontrol edip yeniden deneyin.'); });
    };
    setTimeout(function () { $m.focus(); }, 30);
  }
  function gozlemDugmeleri(no) {
    return '<div class="og-filtre og-gozlem-dugme">' + (disari(noSade(no)) ? '' : '<button type="button" data-mesajkisi="' + esc(noSade(no)) + '">💌 Mesaj gönder</button>') + '<button type="button" class="on" data-sonucno="' + esc(noSade(no)) + '">📊 Sınav Sonuçları</button><button type="button" data-gozlem="veli" data-no="' + esc(no) + '">👨‍👩‍👧 Veli gözünden gör ↗</button>' +
      '<button type="button" data-gozlem="ogrenci" data-no="' + esc(no) + '">🎒 Öğrenci gözünden gör ↗</button></div>';
  }
  function gozlemAc(no, g, el) {
    var w = null; try { w = window.open('about:blank', '_blank'); } catch (x) {}   // tıklama anında açılır (açılır pencere engeli)
    if (el) el.disabled = true;
    rpc('ogretmen_gozlem', { p_token: token, p_no: no }).then(function (r) {
      if (r === null) { if (w) w.close(); return oturumBitti(); }
      if (!r || r.hata || !r.token) throw 0;
      try {
        var eski = localStorage.getItem('eh-cl-oturum'), e = eski ? JSON.parse(eski) : null;
        if (e && e.gozlem) rpc('ogrenci_cikis', { p_token: e.token }).catch(function () {});   // önceki simülasyon kapanır
        else if (e) localStorage.setItem('eh-gozlem-onceki', eski);                             // bu tarayıcıdaki gerçek oturum, çıkışta geri gelir
        localStorage.setItem('eh-cl-oturum', JSON.stringify({ tur: 'ogrenci', token: r.token, ad: r.ad, ad_soyad: r.ad_soyad, sinif: r.sinif,
          gorunum: g === 'veli' ? 'veli' : 'ogrenci', gozlem: true, bas: Date.now(), donus: location.pathname + location.hash }));
      } catch (x) { if (w) w.close(); throw x; }
      if (w) w.location.href = '/'; else location.href = '/';
    }).catch(function () { if (w) try { w.close(); } catch (x) {} alert('Simülasyon açılamadı. Bağlantını kontrol edip yeniden dene.'); })
      .then(function () { if (el) el.disabled = false; });
  }
  $app.addEventListener('click', function (e) {
    var sn = e.target.closest && e.target.closest('[data-sonucno]');
    if (sn) { e.preventDefault(); return git('/analiz/ogrenci/' + sn.dataset.sonucno); }
    var b = e.target.closest && e.target.closest('[data-gozlem]');
    if (b) { e.preventDefault(); e.stopPropagation(); gozlemAc(b.dataset.no, b.dataset.gozlem, b); }
  });
  function gozlemSayfa(g) {
    var veli = g === 'veli';
    var siniflar = Array.from(new Set(OGRENCI.map(function (o) { return o.sinif; }).filter(Boolean))).sort();
    if (GZ.sinif !== 'hepsi' && siniflar.indexOf(GZ.sinif) < 0) GZ.sinif = 'hepsi';
    $app.innerHTML = '<div class="og-filtre og-alt-sekme">' + [['/gozlem/veli', 'veli', '👨‍👩‍👧 Veli gözünden'], ['/gozlem/ogrenci', 'ogrenci', '🎒 Öğrenci gözünden']].map(function (s) {
        return '<button data-gsek="' + s[0] + '" class="' + (g === s[1] ? 'on' : '') + '">' + s[2] + '</button>'; }).join('') + '</div>' +
      '<div class="cl-baslik"><h1>' + (veli ? '👨‍👩‍👧 Veli gözünden' : '🎒 Öğrenci gözünden') + '</h1><p>' +
      (veli ? 'Bir öğrenci seçin: site yeni sekmede, o öğrencinin velisi giriş yapmış gibi açılır. Veli ana sayfada sınav sonuçlarını ve dönem raporunu (Veli Portalı), LGS ilerlemesini ve çocuğunun çalışma takibini görür.'
            : 'Bir öğrenci seçin: site yeni sekmede, o öğrenci giriş yapmış gibi açılır. Öğrenci yalnız kendi sınıfını görür: bu haftanın LGS seti, konu anlatımları, alıştırmalar, sınava hazırlık, ödev gönder.') + '</p></div>' +
      '<div class="cl-panel eh-cam" style="margin-top:4px;font-size:14px;line-height:1.5">👁 <b>Simülasyonda hiçbir şey kaydedilmez:</b> Veli girişleri listesine yazılmaz; alıştırma sonuçları, LGS cevapları ve kelime tekrarı sunucuda geri alınır; ödev gönderilemez. ' +
      'Sayfanın altındaki mor çubuktan veli/öğrenci gözü arasında geçebilir ya da çıkabilirsiniz. Simülasyon 4 saat sonra kendiliğinden kapanır.</div>' +
      '<div class="og-filtre">' + ['hepsi'].concat(siniflar).map(function (s) { return '<button data-gs="' + esc(s) + '" class="' + (s === GZ.sinif ? 'on' : '') + '">' + esc(szAd(s)) + '</button>'; }).join('') + '</div>' +
      '<div style="margin-top:12px"><input id="gz-ara" type="search" placeholder="Ad ya da okul no ile ara" autocomplete="off" value="' + esc(GZ.ara) + '" style="font:inherit;font-size:15px;width:100%;max-width:360px;padding:10px 14px;border-radius:12px;border:1.5px solid rgba(28,53,99,.18);background:#fff"></div>' +
      '<div class="og-kutu eh-cam"><table class="og-tablo"><thead><tr><th>Öğrenci</th><th>Sınıf</th><th></th></tr></thead><tbody id="gz-liste"></tbody></table></div>';
    var ciz = function () {
      var a = trKucuk(GZ.ara);
      var l = OGRENCI.filter(function (o) { return (GZ.sinif === 'hepsi' || o.sinif === GZ.sinif) && (!a || trKucuk(o.ad).indexOf(a) >= 0 || noSade(o.no).indexOf(noSade(a)) === 0); })
        .sort(function (x, y) { return String(x.sinif || '~').localeCompare(String(y.sinif || '~'), 'tr') || String(x.ad).localeCompare(String(y.ad), 'tr'); });
      document.getElementById('gz-liste').innerHTML = l.length ? l.map(function (o) {
        return '<tr><td>' + kisi(o.no, o.ad, '<b>' + esc(o.ad) + '</b> <span class="sol">' + esc(noSade(o.no)) + '</span>') + '</td><td>' + (esc(sinifYaz(o.sinif)) || '<span class="sol">—</span>') + '</td>' +
          '<td style="text-align:right"><button type="button" class="og-gz-ac" data-gozlem="' + g + '" data-no="' + esc(noSade(o.no)) + '">' + (veli ? '👨‍👩‍👧 Velisi olarak aç ↗' : '🎒 Öğrenci olarak aç ↗') + '</button></td></tr>';
      }).join('') : '<tr><td colspan="3" class="sol">Bu aramaya uyan öğrenci yok.</td></tr>';
    };
    ciz();
    $app.querySelectorAll('[data-gsek]').forEach(function (b) { b.onclick = function () { history.replaceState(history.state, '', adres(b.dataset.gsek)); yonlendir(); }; });
    $app.querySelectorAll('[data-gs]').forEach(function (b) { b.onclick = function () { GZ.sinif = b.dataset.gs; gozlemSayfa(g); }; });
    var ara = document.getElementById('gz-ara');
    ara.oninput = function () { GZ.ara = ara.value; ciz(); };
  }

  // ---------- 💌 Mesajlar: öğrencilere hazır ya da kendi yazdığı mesaj (araclar/mesaj_sema.sql) ----------
  // Öğrenci siteye girince her sayfada "Eray Hocam'dan mesajın var" penceresi (ortak/oturum.js); okudu mu, tepkisi ne, burada görünür.
  // Kime: sınıf seç → durumuna göre hızlı seçim (Sınıf listesi verisi: ogretmen_sinif_takip). Metindeki {ad} öğrencinin adı olur.
  var MESAJ_HAZIR = [
    { tur: 'tebrik', ad: '🎉 Tebrik', uyan: ['hafta', 'lgs_bitti'], m: [
      'Tebrikler {ad}! Bu hafta sitede çok güzel çalıştın, emeğini görüyorum. Böyle devam! 🌟',
      'Bravo {ad}! Düzenli çalışman meyvesini veriyor. Bu tempoyu koru! 💪',
      '{ad}, çalışma kâğıtlarındaki sonuçların harika. Seninle gurur duyuyorum! 👏',
      '{ad}, bu haftanın LGS setini bitirdin, süpersin! Gelecek hafta da seni bekliyorum. 🧭'] },
    { tur: 'hatirlatma', ad: '⏰ Hatırlatma', uyan: ['once', 'lgs_cozmedi'], m: [
      '{ad}, bu hafta seni sitede göremedim. Günde 10 dakika bile çok şey değiştirir. Hadi bir tema seç ve başla! 📚',
      'Seni özledim {ad}! Kelime kartlarıyla kısa bir tekrar yapmaya ne dersin? 🙂',
      '{ad}, bu haftanın LGS setini henüz çözmedin. Soruların seni bekliyor, sen yaparsın! 🧭'] },
    { tur: 'ilk_adim', ad: '🚀 İlk adım', uyan: ['girdi'], m: [
      'Hoş geldin {ad}! Siteye girdiğini gördüm. Şimdi Alıştırmalar\'dan kendi temanı seçip ilk çalışmanı yapabilirsin. 🚀',
      '{ad}, ilk adımı attın! Sıradaki adım: bir kelime çalışması ya da çalışma kâğıdı. Sonuçlarını ben de görüyorum. 😊'] },
    { tur: 'hos_geldin', ad: '👋 Hoş geldin', uyan: ['hic'], m: [
      'Hoş geldin {ad}! Sitemize girdiğine çok sevindim. Burada konu anlatımları, alıştırmalar ve sınava hazırlık seni bekliyor. Keyifli çalışmalar! 👋'] },
    { tur: 'duyuru', ad: '📣 Duyuru', uyan: [], m: [
      '{ad}, yazılı yaklaşıyor! Sınava Hazırlık bölümündeki denemeleri çözmeyi unutma. Başarılar! 🍀',
      'Yeni ders videoları eklendi {ad}! Videolar bölümünden konu anlatımlarını izleyebilirsin. 🎬',
      'Hafta sonu kısa bir tekrar için harika bir zaman {ad}. Kelime Tekrarı seni bekliyor! ✨',
      '{ad}, ödevini Ödev Gönder bölümünden yüklemeyi unutma. 📸'] }
  ];
  var MS = { sinif: null, secili: {}, metin: '', tur: null, hizli: null, ara: '', kisi: null }, MS_GIDEN = null, MS_SABLON = null, MS_BILGI = '', MS_HOCA_TEPKI = ['👍', '👏', '❤️', '🌟', '💪', '😊', '😂', '🙏', TK];
  // 20.12.2026: Mesajlar üç ekran — 💬 Sohbetler (öğrenci öğrenci konuşma, WhatsApp gibi) · 📣 Toplu mesajlar · ✍️ Toplu mesaj yaz
  function msAltSekme(hangi) {
    var bek = MS_GIDEN ? shOzet().filter(function (k) { return k.bekliyor; }).length : 0;
    return '<div class="og-filtre og-alt-sekme">' + [['/mesaj', 'sohbet', '💬 Sohbetler'], ['/mesaj/toplu', 'toplu', '📣 Toplu mesajlar'], ['/mesaj/yeni', 'yeni', '✍️ Toplu mesaj yaz']].map(function (s) {
      return '<button data-mssek="' + s[0] + '" class="' + (hangi === s[1] ? 'on' : '') + '">' + s[2] + (s[1] === 'sohbet' && bek ? ' <span class="og-d kirmizi" title="Yanıtınızı bekleyen öğrenci">' + bek + '</span>' : '') + '</button>'; }).join('') + '</div>';
  }
  function msSekmeBagla() { $app.querySelectorAll('[data-mssek]').forEach(function (b) { b.onclick = function () { if (b.dataset.mssek !== '/mesaj/yeni') MS_GIDEN = null; history.replaceState(history.state, '', adres(b.dataset.mssek)); window.scrollTo(0, 0); yonlendir(); }; }); }
  // Bir öğrencinin mesaj için durumu: alıştırma + LGS (hızlı seçim anahtarları)
  function msDurum(o) {
    var k = [], d = stDurum('alistirma', o);
    k.push(d.k);
    if (o.lgs && o.lgs.durum === 'aktif') k.push(o.lgs.bu_hafta === 'bitti' ? 'lgs_bitti' : 'lgs_cozmedi');
    return { k: k, d: d };
  }
  var MS_HIZLI = [['hafta', 'Bu hafta çalışanlar', 'yesil'], ['once', 'Bu hafta çalışmayanlar', 'mavi'], ['girdi', 'Girdi, hiç çalışmadı', 'sari'], ['hic', 'Siteye hiç girmedi', 'kirmizi'],
                  ['lgs_bitti', 'LGS\'yi bu hafta bitirenler', 'yesil'], ['lgs_cozmedi', 'LGS\'yi bu hafta çözmeyenler', 'turuncu']];
  // Sunucudaki _ad_duzgun ile aynı: "ZEYNEP" → "Zeynep" (Türkçe I/İ)
  function msAd(ad) { var a = String(ad || '').trim().split(/\s+/)[0] || ''; return a ? a.charAt(0).toLocaleUpperCase('tr') + a.slice(1).toLocaleLowerCase('tr') : ''; }
  function msOnizle(m, ad) { return String(m || '').split('{ad}').join(msAd(ad)); }
  function mesajYeni(kisiNo) {
    if (!ST || Date.now() - ST_ZAMAN > 120000 || MS_SABLON === null) {
      $app.innerHTML = msAltSekme('yeni') + '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return Promise.all([ST && Date.now() - ST_ZAMAN <= 120000 ? ST : rpc('ogretmen_sinif_takip', { p_token: token }), rpc('ogretmen_sablonlar', { p_token: token })]).then(function (r) {
        if (r[0] === null || r[1] === null) return oturumBitti();
        ST = r[0]; ST_ZAMAN = Date.now(); MS_SABLON = r[1] || []; mesajYeni(kisiNo);
      }).catch(function () { $app.innerHTML = '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var hepsi = (ST.ogrenciler || []).filter(function (o) { return !disari(o); });   // dışarıdan öğrenciyle yazışma yok
    if (kisiNo && MS.kisi !== kisiNo) {   // öğrenci ayrıntısından "Mesaj gönder": yalnız o öğrenci seçili gelir
      var ok = hepsi.filter(function (o) { return noSade(o.no) === noSade(kisiNo); })[0];
      MS.kisi = kisiNo; MS.secili = {}; MS.hizli = null;
      if (ok) { MS.sinif = stSinif(ok); MS.secili[ok.no] = true; }
    }
    var siniflar = Array.from(new Set(hepsi.map(stSinif))).sort(function (a, b) { return a === 'diger' ? 1 : b === 'diger' ? -1 : a.localeCompare(b, 'tr', { numeric: true }); });
    if (MS.sinif && MS.sinif !== 'hepsi' && siniflar.indexOf(MS.sinif) < 0) MS.sinif = null;
    var L = hepsi.filter(function (o) { return MS.sinif === 'hepsi' || stSinif(o) === MS.sinif; }).map(function (o) { var x = msDurum(o); return { o: o, k: x.k, d: x.d }; });
    var say = {}; L.forEach(function (x) { x.k.forEach(function (k) { say[k] = (say[k] || 0) + 1; }); });
    var secSay = Object.keys(MS.secili).length;
    var secAd = hepsi.filter(function (o) { return MS.secili[o.no]; });
    var a = trKucuk(MS.ara);
    var G = L.filter(function (x) { return !a || trKucuk(x.o.ad).indexOf(a) >= 0 || noSade(x.o.no).indexOf(noSade(a)) === 0; })
      .sort(function (x, y) { return String(x.o.sinif || '~').localeCompare(String(y.o.sinif || '~'), 'tr') || String(x.o.ad).localeCompare(String(y.o.ad), 'tr'); });
    var kime = '<div class="og-kutu eh-cam og-ms-adim"><h3>1 · Kime?</h3>' +
      '<div class="og-filtre" style="margin-top:8px">' + siniflar.map(function (s) { return '<button data-mss="' + esc(s) + '" class="' + (s === MS.sinif ? 'on' : '') + '">' + esc(stSinifAdi(s)) + '</button>'; }).join('') +
        '<button data-mss="hepsi" class="' + (MS.sinif === 'hepsi' ? 'on' : '') + '">Bütün sınıflar</button></div>' +
      (MS.sinif ? '<div class="og-filtre"><span class="sol" style="align-self:center;font-weight:750;font-size:14px">Hızlı seç:</span><button data-msh="hepsi" class="' + (MS.hizli === 'hepsi' ? 'on' : '') + '">Hepsi (' + L.length + ')</button>' +
          MS_HIZLI.filter(function (h) { return say[h[0]]; }).map(function (h) { return '<button data-msh="' + h[0] + '" class="' + (MS.hizli === h[0] ? 'on' : '') + '"><span class="og-nokta ' + h[2] + '"></span>' + h[1] + ' (' + say[h[0]] + ')</button>'; }).join('') +
          (secSay ? '<button data-msh="temizle">✕ Seçimi temizle</button>' : '') + '</div>' +
        '<div style="margin-top:10px"><input id="ms-ara" type="search" placeholder="Ad ya da okul no ile ara" autocomplete="off" value="' + esc(MS.ara) + '" class="og-ms-ara"></div>' +
        '<div class="og-ms-liste">' + (G.length ? G.map(function (x) {
          var o = x.o;
          return '<label class="og-ms-kisi' + (MS.secili[o.no] ? ' on' : '') + '"><input type="checkbox" data-msno="' + esc(o.no) + '"' + (MS.secili[o.no] ? ' checked' : '') + '>' +
            foto(o.no, o.ad) + '<span class="ad"><b>' + esc(o.ad) + '</b><span class="sol">' + esc(stSinifAdi(stSinif(o))) + ' · ' + esc(noSade(o.no)) + '</span></span>' + stRozet(x.d) + '</label>';
        }).join('') : '<p class="sol" style="padding:8px">Öğrenci yok.</p>') + '</div>'
        : '<p class="sol" style="margin:10px 2px 0">Önce bir sınıf seçin.</p>') +
      '</div>';
    // hazır mesajlar: seçilen hızlı gruba uyan tür önce
    var turler = MESAJ_HAZIR.slice().sort(function (x, y) { var u = function (t) { return MS.hizli && t.uyan.indexOf(MS.hizli) >= 0 ? 0 : 1; }; return u(x) - u(y); });
    var ornekAd = secAd[0] ? secAd[0].ad : 'Ayşe';
    var hazir = '<div class="og-kutu eh-cam og-ms-adim"><h3>2 · Mesaj</h3><p class="sol" style="margin:4px 0 0;font-size:13.5px">Hazır bir mesaja dokunun (aşağıda düzenleyebilirsiniz) ya da kendiniz yazın. <b>{ad}</b> her öğrencinin kendi adı olur' + (secSay > 1 ? ' (örneklerde ' + esc(msAd(ornekAd)) + ' görünüyor; her öğrenciye kendi adıyla gider)' : '') + '.</p>' +
      turler.map(function (t) {
        var uygun = MS.hizli && t.uyan.indexOf(MS.hizli) >= 0;
        return '<details class="og-ms-tur"' + (uygun || (!MS.hizli && t.tur === 'tebrik') ? ' open' : '') + '><summary>' + t.ad + (uygun ? ' <span class="og-d yesil">seçtiğiniz gruba uygun</span>' : '') + '</summary>' +
          t.m.map(function (m) { return '<button type="button" class="og-ms-hazir' + (MS.metin === m ? ' on' : '') + '" data-mstur="' + t.tur + '" data-msm="' + esc(m) + '">' + emo(msOnizle(m, ornekAd)) + '</button>'; }).join('') + '</details>';
      }).join('') +
      (MS_SABLON.length ? '<details class="og-ms-tur" open><summary>⭐ Kendi kaydettiklerim</summary>' + MS_SABLON.map(function (s) {
        return '<div class="og-ms-kendi"><button type="button" class="og-ms-hazir' + (MS.metin === s.metin ? ' on' : '') + '" data-mstur="" data-msm="' + esc(s.metin) + '">' + emo(msOnizle(s.metin, ornekAd)) + '</button>' +
          '<button type="button" class="og-kucuk" data-mssil="' + s.id + '" title="Kaydettiklerimden sil">✕</button></div>'; }).join('') + '</details>' : '') +
      '<textarea id="ms-metin" rows="4" placeholder="Mesajınızı yazın… Örn: Tebrikler {ad}! 🌟">' + esc(MS.metin) + '</textarea>' +
      '<div class="og-filtre" style="margin-top:8px"><button type="button" id="ms-ad">+ {ad}</button>' + ['🌟', '👏', '💪', '📚', '🧭', '🍀', '🙂', TK].map(function (e) { return '<button type="button" data-mse="' + e + '" aria-label="' + emoAd(e) + '">' + emo(e) + '</button>'; }).join('') +
        '<button type="button" id="ms-kaydet">⭐ Kaydettiklerime ekle</button>' + msSayac(MS.metin) + '</div>' +
      '<div class="og-ms-onizle" id="ms-onizle"' + (MS.metin.trim() ? '' : ' hidden') + '><span class="sol">' + (secSay > 1 ? 'Örnek: ' + esc(msAd(ornekAd)) + ' şöyle görecek (seçili ' + secSay + ' öğrencinin her biri kendi adıyla görür):' : esc(msAd(ornekAd)) + ' şöyle görecek:') + '</span><div class="kart"><b>💌 Eray Hocam</b><p id="ms-onizle-metin">' + emo(msOnizle(MS.metin, ornekAd)) + '</p></div></div>' +
      '</div>';
    var gonder = '<div class="og-ms-gonder eh-cam"><span>' + (secSay ? '<b>' + secSay + '</b> öğrenci seçili' + (secSay <= 4 ? ': ' + secAd.map(function (o) { return esc(msAd(o.ad)); }).join(', ') : '') : '<span class="sol">Kimse seçilmedi</span>') + '</span>' +
      '<button type="button" id="ms-gonder" class="og-gz-ac"' + (secSay && MS.metin.trim() && MS.metin.trim().length <= MS_SINIR ? '' : ' disabled') + '>💌 Gönder</button></div>';
    $app.innerHTML = msAltSekme('yeni') + '<div class="cl-baslik"><h1>✍️ Toplu mesaj yaz</h1><p>Birden çok öğrenciye aynı mesaj; her biri kendi adıyla görür. Tek bir öğrenciye yazmak için 💬 Sohbetler\'den onu seçin. Kimin gördüğünü 📣 Toplu mesajlar\'da görürsünüz.</p></div>' +
      kime + hazir + gonder;
    msSekmeBagla();
    $app.querySelectorAll('[data-mss]').forEach(function (b) { b.onclick = function () { MS.sinif = b.dataset.mss; MS.hizli = null; MS.ara = ''; mesajYeni(); }; });
    $app.querySelectorAll('[data-msh]').forEach(function (b) {
      b.onclick = function () {
        var h = b.dataset.msh;
        if (h === 'temizle') { MS.secili = {}; MS.hizli = null; return mesajYeni(); }
        MS.hizli = h; MS.secili = {};
        L.forEach(function (x) { if (h === 'hepsi' || x.k.indexOf(h) >= 0) MS.secili[x.o.no] = true; });
        var t = MESAJ_HAZIR.filter(function (t) { return t.uyan.indexOf(h) >= 0; })[0];   // gruba uygun ilk hazır mesaj, metin boşsa
        if (t && !MS.metin.trim()) { MS.metin = t.m[h === 'lgs_bitti' ? 3 : h === 'lgs_cozmedi' ? 2 : 0] || t.m[0]; MS.tur = t.tur; }
        mesajYeni();
      };
    });
    $app.querySelectorAll('[data-msno]').forEach(function (c) { c.onchange = function () { if (c.checked) MS.secili[c.dataset.msno] = true; else delete MS.secili[c.dataset.msno]; MS.hizli = null; mesajYeni(); }; });
    var ara = document.getElementById('ms-ara');
    if (ara) ara.oninput = function () { MS.ara = ara.value; var p = ara.selectionStart; mesajYeni(); var y = document.getElementById('ms-ara'); y.focus(); try { y.setSelectionRange(p, p); } catch (x) {} };
    var $m = document.getElementById('ms-metin');
    var guncelle = function () {
      MS.metin = $m.value;
      document.getElementById('ms-sayac').outerHTML = msSayac(MS.metin);
      document.getElementById('ms-onizle').hidden = !MS.metin.trim();
      document.getElementById('ms-onizle-metin').innerHTML = emo(msOnizle(MS.metin, ornekAd));
      document.getElementById('ms-gonder').disabled = !(secSay && MS.metin.trim() && MS.metin.trim().length <= MS_SINIR);
      $app.querySelectorAll('.og-ms-hazir').forEach(function (b) { b.classList.toggle('on', b.dataset.msm === MS.metin); });
    };
    $m.oninput = function () { MS.tur = null; guncelle(); };
    var ekle = function (s) { var p = $m.selectionStart == null ? $m.value.length : $m.selectionStart, q = $m.selectionEnd == null ? p : $m.selectionEnd; $m.value = $m.value.slice(0, p) + s + $m.value.slice(q); $m.focus(); $m.setSelectionRange(p + s.length, p + s.length); MS.tur = null; guncelle(); };
    document.getElementById('ms-ad').onclick = function () { ekle('{ad}'); };
    $app.querySelectorAll('[data-mse]').forEach(function (b) { b.onclick = function () { ekle(b.dataset.mse); }; });
    $app.querySelectorAll('.og-ms-hazir').forEach(function (b) { b.onclick = function () { $m.value = b.dataset.msm; MS.tur = b.dataset.mstur || null; guncelle(); $m.focus(); }; });
    document.getElementById('ms-kaydet').onclick = function () {
      var t = $m.value.trim(); if (!t) return;
      if (t.length > MS_SINIR) return alert('Mesaj çok uzun (' + t.length + ' karakter). En çok ' + MS_SINIR + ' karakter kaydedilebilir.');
      rpc('ogretmen_sablon_kaydet', { p_token: token, p_metin: t }).then(function (id) { if (id === null) throw 0; MS_SABLON = null; mesajYeni(); }).catch(function () { alert('Kaydedilemedi.'); });
    };
    $app.querySelectorAll('[data-mssil]').forEach(function (b) {
      b.onclick = function () { if (!confirm('Bu mesaj kaydettiklerinizden silinsin mi?')) return; rpc('ogretmen_sablon_sil', { p_token: token, p_id: +b.dataset.mssil }).then(function () { MS_SABLON = null; mesajYeni(); }); };
    });
    document.getElementById('ms-gonder').onclick = function () {
      var nolar = Object.keys(MS.secili), t = MS.metin.trim();
      if (!nolar.length || !t) return;
      if (t.length > MS_SINIR) return alert('Mesaj çok uzun (' + t.length + ' karakter). En çok ' + MS_SINIR + ' karakter gönderilebilir; ' + (t.length - MS_SINIR) + ' karakter kısaltın.');
      if (!confirm(nolar.length + ' öğrenciye gönderilsin mi?' + (nolar.length > 1 ? ' Her öğrenci kendi adıyla görür.\n\nÖrnek (' + msAd(ornekAd) + '):' : '') + '\n\n' + msOnizle(t, ornekAd))) return;
      var el = this; el.disabled = true; el.textContent = 'Gönderiliyor…';
      rpc('ogretmen_mesaj_gonder', { p_token: token, p_nolar: nolar, p_metin: t, p_tur: MS.tur }).then(function (n) {
        if (n === null) return oturumBitti();
        if (!n) throw 0;
        MS.secili = {}; MS.metin = ''; MS.tur = null; MS.hizli = null; MS.kisi = null; MS_GIDEN = null;
        MS_BILGI = '✓ ' + n + ' öğrenciye gönderildi. Siteye girdiklerinde görecekler.';
        history.replaceState(history.state, '', adres('/mesaj/toplu')); yonlendir();
      }).catch(function () { el.disabled = false; el.textContent = '💌 Gönder'; alert('Gönderilemedi. Bağlantınızı kontrol edip yeniden deneyin.'); });
    };
  }
  // Mesaj sınırı (sunucuda da 1200). Kutu metni KESMEZ: aşınca sayaç kırmızı uyarı olur, Gönder kapanır.
  var MS_SINIR = 1200;
  function msSayac(m) {
    var n = String(m || '').trim().length, fazla = n - MS_SINIR;
    var renk = fazla > 0 ? '#dc2626' : n > MS_SINIR - 150 ? '#b45309' : '';
    return '<span class="sol" id="ms-sayac" style="align-self:center;font-size:13px' + (renk ? ';color:' + renk + ';font-weight:700' : '') + '">' +
      (fazla > 0 ? '⚠️ Mesaj çok uzun: ' + fazla + ' karakter kısaltın (' + n + '/' + MS_SINIR + ')' : n + '/' + MS_SINIR) + '</span>';
  }
  // ---------- 💬 Sohbetler (20.12.2026): her öğrenciyle konuşma tek yerde, sırayla (veri: ogretmen_mesajlar, sunucu aynı) ----------
  // Bir satır (ogrenci_mesaj) en çok iki baloncuk olur: sizin mesajınız (yon 'hoca') ve öğrencinin ona cevabı; yon 'ogrenci' satırı
  // öğrencinin kendiliğinden yazdığıdır (yazı cevap sütununda). Son baloncuk öğrencidense ve emojiyle karşılık yoksa "yanıt bekliyor".
  function shOlaylar(L) {
    var O = [];
    L.forEach(function (m) {
      if (m.yon !== 'ogrenci') O.push({ kim: 'hoca', m: m, z: m.gonderildi });
      if (m.cevap) O.push({ kim: 'ogr', m: m, z: m.cevap_zaman || m.gonderildi, kendi: m.yon === 'ogrenci' });
    });
    return O.sort(function (a, b) { return (Date.parse(a.z) || 0) - (Date.parse(b.z) || 0); });
  }
  function shOzet() {
    var K = {}, grup = {};
    MS_GIDEN.forEach(function (m) { if (m.yon !== 'ogrenci') grup[m.gonderildi] = (grup[m.gonderildi] || 0) + 1; });
    MS_GIDEN.forEach(function (m) { var n = noSade(m.no); (K[n] = K[n] || { no: n, ad: m.ad, sinif: m.sinif, L: [] }).L.push(m); });
    return Object.keys(K).map(function (n) {
      var k = K[n]; k.O = shOlaylar(k.L); k.grup = grup;
      var son = k.son = k.O[k.O.length - 1];
      k.bekliyor = !!son && son.kim === 'ogr' && !son.m.hoca_tepki;
      k.gormedi = !!son && son.kim === 'hoca' && !son.m.okundu;
      k.yeni = k.L.some(function (m) { return m.cevap_yeni; });
      return k;
    }).filter(function (k) { return k.son; }).sort(function (a, b) { return (b.bekliyor - a.bekliyor) || ((Date.parse(b.son.z) || 0) - (Date.parse(a.son.z) || 0)); });
  }
  function shKisa(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  var SH_TASLAK = {};
  function mesajSohbet(kisiNo) {
    if (!MS_GIDEN || MS_SABLON === null) {
      $app.innerHTML = msAltSekme('sohbet') + '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return Promise.all([MS_GIDEN ? MS_GIDEN : rpc('ogretmen_mesajlar', { p_token: token, p_gun: 120 }), MS_SABLON !== null ? MS_SABLON : rpc('ogretmen_sablonlar', { p_token: token })]).then(function (r) {
        if (r[0] === null || r[1] === null) return oturumBitti();
        MS_GIDEN = r[0] || []; MS_SABLON = r[1] || []; mesajSohbet(kisiNo);
      }).catch(function () { $app.innerHTML = msAltSekme('sohbet') + '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    if (!ST && !MS.stIstendi) {   // "yeni sohbet" aramasında bütün sınıf listesi (arka planda)
      MS.stIstendi = true;
      rpc('ogretmen_sinif_takip', { p_token: token }).then(function (r) { if (r) { ST = r; ST_ZAMAN = Date.now(); var a = document.getElementById('sh-ara'); if (a && a.value) a.oninput(); } }).catch(function () {}).then(function () { MS.stIstendi = false; });
    }
    var K = shOzet(), acik = kisiNo ? noSade(kisiNo) : null, k = null;
    if (acik) {
      k = K.filter(function (x) { return x.no === acik; })[0];
      if (!k) { var o = mpKisiBul(acik); k = { no: acik, ad: o ? o.ad : '', sinif: o ? (o.sinif || o.sube || '') : '', L: [], O: [], grup: {} }; }
    }
    var siniflar = Array.from(new Set(K.map(function (x) { return x.sinif || '?'; }))).sort(function (a, b) { return a.localeCompare(b, 'tr', { numeric: true }); });
    if (MS.ss && siniflar.indexOf(MS.ss) < 0) MS.ss = null;
    var say = function (f) { return K.filter(function (x) { return (!MS.ss || (x.sinif || '?') === MS.ss) && f(x); }).length; };
    var sf = MS.sf || 'hepsi';
    var cip = function (key, ad, n, renk) { return '<button data-shsf="' + key + '" class="' + (sf === key ? 'on' : '') + '">' + ad + ' <span class="og-ms-say' + (renk && n ? ' ' + renk : '') + '">' + n + '</span></button>'; };

    var liste = '<div class="og-sh-liste">' +
      '<input id="sh-ara" type="search" class="og-ms-ara" placeholder="Öğrenci ara · yeni sohbet başlat" autocomplete="off" value="' + esc(MS.sa || '') + '">' +
      '<div class="og-filtre og-sh-sf">' + cip('hepsi', 'Hepsi', say(function () { return true; })) + cip('bekle', '✏️ Yanıt bekleyen', say(function (x) { return x.bekliyor; }), 'kirmizi') +
        cip('gormedi', '⏳ Görmeyen', say(function (x) { return x.gormedi; })) + '</div>' +
      (siniflar.length > 1 ? '<div class="og-filtre og-sh-sf"><button data-shss="" class="' + (!MS.ss ? 'on' : '') + '">Bütün şubeler</button>' + siniflar.map(function (s) { return '<button data-shss="' + esc(s) + '" class="' + (MS.ss === s ? 'on' : '') + '">' + esc(s) + '</button>'; }).join('') + '</div>' : '') +
      '<div id="sh-satirlar"></div></div>';

    var akis = '', yazKutu = '';
    if (k) {
      var gun = '';
      akis = k.O.length ? k.O.map(function (e, i) {
        var m = e.m, d = new Date(e.z), g = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }), ayrac = '';
        if (g !== gun) { gun = g; ayrac = '<div class="og-sh-gun"><span>' + esc(g) + '</span></div>'; }
        var saat = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        if (e.kim === 'hoca') {
          var n = k.grup[m.gonderildi] || 1;
          return ayrac + '<div class="og-sh-b hoca"><div class="m" data-msac>' + emo(m.metin) + '</div><div class="alt">' + (n > 1 ? '<span title="Aynı anda ' + n + ' öğrenciye gönderildi">📣 toplu · ' + n + ' kişi</span> · ' : '') + saat + ' · ' +
            (m.okundu ? '<span class="ok" title="Gördü: ' + esc(tarih(m.okundu)) + '">✓✓ gördü' + (m.okuyan === 'veli' ? ' (veli)' : '') + '</span>' : '<span title="Siteye girince görecek">✓ henüz görmedi</span>') +
            ' <button type="button" class="og-sh-kucuk" data-shgerial="' + m.id + '" title="Bu mesajı sil (öğrencinin ekranından da kalkar)">Sil</button></div>' +
            (m.tepki ? '<div class="og-sh-tp" title="' + esc(msAd(k.ad)) + ' tepki verdi">' + emo(m.tepki) + '</div>' : '') + '</div>';
        }
        var sonMu = i === k.O.length - 1, acikTp = sonMu && !m.hoca_tepki;
        return ayrac + '<div class="og-sh-b ogr' + (m.cevap_yeni ? ' yeni' : '') + '"><div class="m" data-msac>' + emo(m.cevap) + '</div><div class="alt">' + saat +
            (e.kendi ? ' · kendiliğinden yazdı' : '') + (m.cevap_gorunum === 'veli' ? ' · veli görünümünden' : '') + (m.cevap_yeni ? ' <span class="og-d kirmizi">yeni</span>' : '') +
            ' <button type="button" class="og-sh-kucuk" data-shtpac="' + m.id + '" title="Emojiyle karşılık ver">☺ Karşılık</button>' +
            ' <button type="button" class="og-sh-kucuk" data-shsil="' + m.id + '" data-shkendi="' + (e.kendi ? 1 : '') + '" title="Bu yazıyı sil">Sil</button></div>' +
            (m.hoca_tepki ? '<div class="og-sh-tp sizin" title="Sizin karşılığınız · ' + (m.hoca_tepki_goruldu ? 'gördü' : 'henüz görmedi') + '">' + emo(m.hoca_tepki) + '</div>' : '') +
          '</div>' +
          '<div class="og-ms-htepki og-sh-tepki" data-mshid="' + m.id + '"' + (acikTp ? '' : ' hidden') + '><span>Emojiyle karşılık:</span>' + MS_HOCA_TEPKI.map(function (t) {
            return '<button type="button" data-msht="' + t + '" class="' + (m.hoca_tepki === t ? 'on' : '') + '" aria-label="' + emoAd(t) + '">' + emo(t) + '</button>'; }).join('') +
            '<em>' + (m.hoca_tepki ? (m.hoca_tepki_goruldu ? '✓ gördü' : 'iletildi, henüz görmedi') : 'ya da aşağıdan yazın') + '</em></div>';
      }).join('') : '<p class="og-sh-bos">' + esc(msAd(k.ad) || 'Bu öğrenci') + ' ile henüz mesajlaşmadınız. İlk mesajı aşağıdan yazın.</p>';
      var kisa = msAd(k.ad) || 'öğrenci';
      yazKutu = '<div class="og-sh-yaz">' +
        '<div class="og-mp-turler" id="sh-turler"></div><div class="og-mp-hazirlar" id="sh-hazirlar" hidden></div>' +
        '<div class="og-sh-kutu"><textarea id="sh-metin" rows="2" placeholder="' + esc(mpYe(kisa)) + ' yazın…" title="Ctrl+Enter ile de gönderebilirsiniz">' + esc(SH_TASLAK[k.no] || '') + '</textarea>' +
          '<button type="button" class="og-gz-ac" id="sh-gonder">Gönder</button></div>' +
        '<div class="og-mp-emo">' + ['🌟', '👏', '💪', '📚', '🧭', '🍀', '🙂', TK].map(function (e) { return '<button type="button" data-she="' + e + '" aria-label="' + emoAd(e) + '">' + emo(e) + '</button>'; }).join('') + '<span id="sh-sayac" style="margin-left:auto"></span></div>' +
      '</div>';
    }
    var sohbet = k ? '<div class="og-sh-sohbet">' +
        '<div class="og-sh-bas"><button type="button" class="og-sh-geri" data-shgeri aria-label="Sohbetlere dön">‹</button>' + foto(k.no, k.ad || k.no) +
          '<span class="ad"><b>' + esc(k.ad || ('No ' + k.no)) + '</b><span class="sol">' + (k.sinif ? esc(k.sinif) + ' · ' : '') + 'No ' + esc(k.no) + '</span></span>' +
          (k.L.length ? '<button type="button" class="og-sh-kucuk og-sh-sohbetsil" data-shtumsil title="Bu öğrenciyle bütün mesajlaşmayı sil">🗑<span> Sohbeti sil</span></button>' : '') +
          '<button type="button" class="og-sh-kucuk" data-shogr="' + esc(k.no) + '">Öğrenci sayfası ›</button></div>' +
        '<div class="og-sh-akis" id="sh-akis">' + akis + '</div>' + yazKutu + '</div>'
      : '<div class="og-sh-sohbet bos"><p>💬 Soldan bir öğrenci seçin.<br><span class="sol">Yeni sohbet için yukarıdaki kutuya adını yazın.</span></p></div>';

    $app.innerHTML = msAltSekme('sohbet') + (MS_BILGI ? '<p class="og-ms-bilgi">' + esc(MS_BILGI) + '</p>' : '') +
      '<div class="og-sh' + (k ? ' acik' : '') + '">' + liste + sohbet + '</div>';
    MS_BILGI = '';
    msSekmeBagla();

    // --- liste (arama ve süzgeç yalnız bu kısmı yeniden çizer; yazarken odak kaçmaz)
    var $sat = document.getElementById('sh-satirlar'), $ara = document.getElementById('sh-ara');
    var satir = function (x) {
      var s = x.son, on = k && x.no === k.no, oz;
      if (!s) oz = '<span class="sol">yeni sohbet</span>';
      else if (s.kim === 'hoca') oz = 'Siz: ' + emo(shKisa(s.m.metin, 60)) + (s.m.okundu ? ' <span class="ok">✓✓</span>' : ' <span class="sol">· görmedi</span>');
      else oz = (s.kendi ? '✉️ ' : '✏️ ') + emo(shKisa(s.m.cevap, 60));
      return '<button type="button" class="og-sh-satir' + (on ? ' on' : '') + (x.bekliyor ? ' bekle' : '') + '" data-shno="' + esc(x.no) + '">' + foto(x.no, x.ad || x.no) +
        '<span class="g"><span class="u"><b>' + esc(x.ad || ('No ' + x.no)) + '</b><span class="sol">' + esc(x.sinif || '') + '</span>' + (s ? '<span class="z">' + esc(tarih(s.z)) + '</span>' : '') + '</span>' +
        '<span class="a">' + oz + '</span></span>' + (x.bekliyor ? '<span class="og-sh-nokta" title="Yanıtınızı bekliyor"></span>' : '') + '</button>';
    };
    var listeCiz = function () {
      var a = trKucuk(MS.sa || '');
      var uy = function (x) { return !a || trKucuk(x.ad || '').indexOf(a) >= 0 || noSade(x.no).indexOf(noSade(a)) === 0; };
      var L = K.filter(function (x) { return (!MS.ss || (x.sinif || '?') === MS.ss) && (sf === 'hepsi' || (sf === 'bekle' ? x.bekliyor : x.gormedi)) && uy(x); });
      var html = L.map(satir).join('');
      if (a) {   // aramaya uyan, henüz sohbeti olmayan öğrenciler
        var var_ = {}; K.forEach(function (x) { var_[x.no] = 1; });
        var Y = [], gor = {};
        (OGRENCI || []).concat(ST && ST.ogrenciler || []).forEach(function (o) { var n = noSade(o.no); if (var_[n] || gor[n]) return; gor[n] = 1; var x = { no: n, ad: o.ad, sinif: o.sinif || o.sube || '' }; if (uy(x) && !OGR_HESAP.test(n) && !disari(n)) Y.push(x); });
        Y.sort(function (x, y) { return String(x.ad).localeCompare(String(y.ad), 'tr'); });
        if (Y.length) html += '<div class="og-sh-ara-bas">Yeni sohbet başlat</div>' + Y.slice(0, 30).map(satir).join('');
      }
      $sat.innerHTML = html || '<p class="og-sh-bos">' + (a ? 'Bu ada uyan öğrenci yok.' : sf === 'bekle' ? 'Yanıt bekleyen öğrenci yok. 🎉' : sf === 'gormedi' ? 'Herkes son mesajınızı gördü. 🎉' : 'Henüz mesaj yok. Yukarıya bir öğrencinin adını yazıp sohbet başlatın.') + '</p>';
      $sat.querySelectorAll('[data-shno]').forEach(function (b) { b.onclick = function () { if (k && b.dataset.shno === k.no) return; git('/mesaj/kisi/' + b.dataset.shno); }; });
      fotoDoldur();
    };
    listeCiz();
    $ara.oninput = function () { MS.sa = $ara.value; listeCiz(); };
    $app.querySelectorAll('[data-shsf]').forEach(function (b) { b.onclick = function () { MS.sf = b.dataset.shsf; mesajSohbet(kisiNo); }; });
    $app.querySelectorAll('[data-shss]').forEach(function (b) { b.onclick = function () { MS.ss = b.dataset.shss || null; mesajSohbet(kisiNo); }; });
    if (MS_GIDEN.some(function (m) { return m.cevap_yeni; }) && !MS_GIDEN.gorIstendi) { MS_GIDEN.gorIstendi = true; rpc('ogretmen_cevap_goruldu', { p_token: token }).catch(function () {}); }   // bu ekranda "yeni" kalır
    if (!k) return;

    // --- sohbet
    var $akis = document.getElementById('sh-akis');
    var enAlt = function () { $akis.scrollTop = $akis.scrollHeight; if (getComputedStyle($akis).overflowY === 'visible') { var y = document.querySelector('.og-sh-yaz'); if (y) y.scrollIntoView({ block: 'end' }); } };
    $app.querySelector('[data-shgeri]').onclick = function () { geri('/mesaj'); };
    $app.querySelector('[data-shogr]').onclick = function () { git('/ogrenci/' + this.dataset.shogr); };
    $akis.querySelectorAll('[data-msac]').forEach(function (p) { if (p.scrollHeight > p.clientHeight + 2) { p.classList.add('uzun'); p.title = 'Tamamını görmek için dokunun'; p.onclick = function () { p.classList.toggle('acik'); }; } });
    var bul = function (id) { return MS_GIDEN.filter(function (x) { return x.id === id; })[0]; };
    var yenile = function () { MS_GIDEN = null; mesajSohbet(k.no); };
    $akis.querySelectorAll('[data-shtpac]').forEach(function (b) { b.onclick = function () { var r = $akis.querySelector('[data-mshid="' + b.dataset.shtpac + '"]'); if (r) r.hidden = !r.hidden; }; });
    // emojiyle karşılık: tek dokunuş, aynısına yeniden dokununca kalkar; öğrenci girince bildirim olarak görür
    $akis.querySelectorAll('[data-mshid]').forEach(function (r) {
      var id = +r.dataset.mshid, m = bul(id), bilgi = r.querySelector('em');
      r.querySelectorAll('[data-msht]').forEach(function (b) {
        b.onclick = function () {
          var t = m.hoca_tepki === b.dataset.msht ? '' : b.dataset.msht, once = m.hoca_tepki, onceG = m.hoca_tepki_goruldu;
          r.querySelectorAll('[data-msht]').forEach(function (x) { x.classList.toggle('on', x.dataset.msht === t); x.disabled = true; });
          bilgi.textContent = 'Gönderiliyor…';
          rpc('ogretmen_cevap_tepki', { p_token: token, p_id: id, p_tepki: t }).then(function (d) {
            if (d === null) return oturumBitti();
            m.hoca_tepki = t || null; m.hoca_tepki_goruldu = null; mesajSohbet(k.no);
          }).catch(function () {
            m.hoca_tepki = once; m.hoca_tepki_goruldu = onceG; bilgi.textContent = 'İletilemedi, yeniden deneyin';
            r.querySelectorAll('[data-msht]').forEach(function (x) { x.classList.toggle('on', x.dataset.msht === once); x.disabled = false; });
          });
        };
      });
    });
    $akis.querySelectorAll('[data-shgerial]').forEach(function (b) {
      b.onclick = function () {
        var m = bul(+b.dataset.shgerial);
        if (!confirm('Bu mesaj silinsin mi? ' + (msAd(k.ad) || 'Öğrenci') + ' de artık göremez.' + (m && m.cevap ? '\n\nÖğrencinin bu mesaja yazdığı cevap da silinir.' : ''))) return;
        rpc('ogretmen_mesaj_sil', { p_token: token, p_id: +b.dataset.shgerial }).then(yenile).catch(function () { alert('Silinemedi.'); });
      };
    });
    var $tum = $app.querySelector('[data-shtumsil]');
    if ($tum) $tum.onclick = function () {   // bütün sohbet: bu öğrencinin bütün satırları silinir (öğrenci de göremez)
      var idler = k.L.map(function (m) { return m.id; });
      if (!confirm((msAd(k.ad) || 'Bu öğrenci') + ' ile bütün mesajlaşma silinsin mi? (' + idler.length + ' mesaj)\n\nSizin mesajlarınız da öğrencinin yazdıkları da silinir; öğrenci de artık göremez. Geri alınamaz.')) return;
      $tum.disabled = true; $tum.textContent = 'Siliniyor…';
      Promise.all(idler.map(function (id) { return rpc('ogretmen_mesaj_sil', { p_token: token, p_id: id }); })).then(function (r) {
        if (r.some(function (x) { return x === null; })) return oturumBitti();
        MS_GIDEN = null; MS_BILGI = '✓ ' + (msAd(k.ad) || 'Öğrenci') + ' ile sohbet silindi.'; delete SH_TASLAK[k.no]; git('/mesaj');
      }).catch(function () { MS_GIDEN = null; alert('Bazı mesajlar silinemedi. Bağlantınızı kontrol edip yeniden deneyin.'); mesajSohbet(k.no); });
    };
    $akis.querySelectorAll('[data-shsil]').forEach(function (b) {
      b.onclick = function () {
        var kendi = !!b.dataset.shkendi;
        if (!confirm(kendi ? 'Öğrencinin bu mesajı silinsin mi? (Kendi ekranından da kalkar.)' : 'Bu cevap silinsin mi? (Öğrenci bu mesaja yeniden cevap yazamaz.)')) return;
        rpc(kendi ? 'ogretmen_mesaj_sil' : 'ogretmen_cevap_sil', { p_token: token, p_id: +b.dataset.shsil }).then(yenile).catch(function () { alert('Silinemedi.'); });
      };
    });

    // --- yazma kutusu: hazır mesajlar (tür düğmesine dokununca açılır), emoji, Gönder
    var $m = document.getElementById('sh-metin'), $g = document.getElementById('sh-gonder'), tur = null, sekme = null;
    var guncelle = function () {
      SH_TASLAK[k.no] = $m.value;
      var t = $m.value.trim();
      document.getElementById('sh-sayac').innerHTML = t.length > MS_SINIR - 150 ? msSayac($m.value).replace('id="ms-sayac"', '') : '';
      $g.disabled = !t || t.length > MS_SINIR;
      $m.style.height = 'auto'; $m.style.height = Math.min($m.scrollHeight + 2, 220) + 'px';
    };
    var hazirCiz = function () {
      var sek = MESAJ_HAZIR.map(function (t) { return [t.tur, t.ad]; });
      if (MS_SABLON && MS_SABLON.length) sek.push(['kendi', '⭐ Kaydettiklerim']);
      document.getElementById('sh-turler').innerHTML = '<span class="sol" style="font-size:12.5px;align-self:center">Hazır:</span>' + sek.map(function (s) { return '<button type="button" data-sht="' + s[0] + '" class="' + (sekme === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('');
      var $h = document.getElementById('sh-hazirlar');
      var L = !sekme ? [] : sekme === 'kendi' ? (MS_SABLON || []).map(function (x) { return { m: x.metin, tur: '' }; })
        : (MESAJ_HAZIR.filter(function (t) { return t.tur === sekme; })[0] || { m: [] }).m.map(function (m) { return { m: m, tur: sekme }; });
      $h.hidden = !L.length;
      $h.innerHTML = L.map(function (x) { return '<button type="button" class="og-ms-hazir" data-shm="' + esc(x.m) + '" data-shmtur="' + x.tur + '">' + emo(msOnizle(x.m, k.ad)) + '</button>'; }).join('');
      $app.querySelectorAll('[data-sht]').forEach(function (b) { b.onclick = function () { sekme = sekme === b.dataset.sht ? null : b.dataset.sht; hazirCiz(); }; });
      $h.querySelectorAll('[data-shm]').forEach(function (b) { b.onclick = function () { $m.value = msOnizle(b.dataset.shm, k.ad); tur = b.dataset.shmtur || null; sekme = null; hazirCiz(); guncelle(); $m.focus(); }; });
    };
    hazirCiz(); guncelle();
    $m.oninput = function () { tur = null; guncelle(); };
    $app.querySelectorAll('[data-she]').forEach(function (b) { b.onclick = function () {
      var s = b.dataset.she, p = $m.selectionStart == null ? $m.value.length : $m.selectionStart, q = $m.selectionEnd == null ? p : $m.selectionEnd;
      $m.value = $m.value.slice(0, p) + s + $m.value.slice(q); $m.focus(); $m.setSelectionRange(p + s.length, p + s.length); guncelle(); }; });
    var gonder = function () {
      var t = $m.value.trim(); if (!t || t.length > MS_SINIR || $g.disabled) return;
      $g.disabled = true; $g.textContent = 'Gönderiliyor…';
      rpc('ogretmen_mesaj_gonder', { p_token: token, p_nolar: [k.no], p_metin: t, p_tur: tur }).then(function (n) {
        if (n === null) return oturumBitti();
        if (!n) throw 0;
        delete SH_TASLAK[k.no]; yenile();
      }).catch(function () { $g.disabled = false; $g.textContent = 'Gönder'; alert('Gönderilemedi. Bağlantınızı kontrol edip yeniden deneyin.'); });
    };
    $g.onclick = gonder;
    $m.onkeydown = function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); gonder(); } };
    enAlt();
    if (window.matchMedia('(min-width: 900px)').matches) setTimeout(function () { $m.focus({ preventScroll: true }); }, 30);
  }

  // 📣 Toplu mesajlar: aynı anda gönderilenler bir kart (okuma çubuğu, kim gördü, geri al) + şube süzgeci. Öğrenciye dokununca sohbeti açılır.
  function mesajToplu() {
    if (!MS_GIDEN) {
      $app.innerHTML = msAltSekme('toplu') + '<p class="cl-yukleniyor">Yükleniyor…</p>';
      return rpc('ogretmen_mesajlar', { p_token: token, p_gun: 120 }).then(function (d) {
        if (d === null) return oturumBitti();
        MS_GIDEN = d || []; mesajToplu();
      }).catch(function () { $app.innerHTML = msAltSekme('toplu') + '<p class="cl-yukleniyor">Yüklenemedi. Sayfayı yenile.</p>'; });
    }
    var siraAd = function (x, y) { return String(x.sinif || '~').localeCompare(String(y.sinif || '~'), 'tr', { numeric: true }) || String(x.ad || '').localeCompare(String(y.ad || ''), 'tr'); };
    var kac = {}; MS_GIDEN.forEach(function (m) { if (m.yon !== 'ogrenci') kac[m.gonderildi] = (kac[m.gonderildi] || 0) + 1; });
    var HT = MS_GIDEN.filter(function (m) { return m.yon !== 'ogrenci' && kac[m.gonderildi] > 1; });   // tek kişiye gidenler Sohbetler'de
    var siniflar = Array.from(new Set(HT.map(function (m) { return m.sinif || '?'; }))).sort(function (a, b) { return a.localeCompare(b, 'tr', { numeric: true }); });
    if (MS.gs && siniflar.indexOf(MS.gs) < 0) MS.gs = null;
    var T = HT.filter(function (m) { return !MS.gs || (m.sinif || '?') === MS.gs; });
    var gruplar = [], g = {};   // aynı anda gönderilenler bir grup (sunucuda aynı işlemde: aynı zaman damgası)
    T.forEach(function (m) { var a = m.gonderildi; if (!g[a]) { g[a] = { zaman: a, liste: [] }; gruplar.push(g[a]); } g[a].liste.push(m); });
    var html = gruplar.length ? gruplar.map(function (G, gi) {
      var L = G.liste, ilk = L[0], ayni = L.every(function (m) { return m.metin === ilk.metin; });
      var cv = L.filter(function (m) { return m.cevap; }).sort(siraAd), ok = L.filter(function (m) { return m.okundu && !m.cevap; }).sort(siraAd), gor = L.filter(function (m) { return !m.okundu; }).sort(siraAd);
      var okSay = L.filter(function (m) { return m.okundu; }).length, yuzde = Math.round(okSay * 100 / L.length);
      var tepkiOzet = {}; L.forEach(function (m) { if (m.tepki) tepkiOzet[m.tepki] = (tepkiOzet[m.tepki] || 0) + 1; });
      var gSinif = Array.from(new Set(L.map(function (m) { return m.sinif || '?'; }))).sort();
      var cip = function (m) { return '<span class="og-ms-cip" title="' + esc((m.okundu ? 'Gördü: ' + tarih(m.okundu) : 'Henüz görmedi') + (m.okuyan === 'veli' ? ' (veli görünümü)' : '') + ' · dokununca sohbet açılır') + '" data-shno="' + esc(noSade(m.no)) + '">' + foto(m.no, m.ad || m.no) + '<span>' + esc(msAd(m.ad) || m.no) + (MS.gs || gSinif.length < 2 ? '' : ' <i>' + esc(m.sinif || '') + '</i>') + '</span>' + (m.tepki ? emo(m.tepki) : '') + '<button type="button" class="og-ms-cip-x" data-msgerial="' + m.id + '" title="Yalnız bu öğrenciden sil" aria-label="Sil">✕</button></span>'; };
      var kume = function (baslik, L2, renk) { return L2.length ? '<div class="og-ms-kume"><div class="og-ms-kume-bas"><span class="og-nokta ' + renk + '"></span>' + baslik + ' (' + L2.length + ')</div><div class="og-ms-cipler">' + L2.map(cip).join('') + '</div></div>' : ''; };
      return '<div class="og-kutu eh-cam og-ms-grup"><div class="ust"><span class="sol">' + tarih(G.zaman) + '</span>' +
          '<span><b>' + L.length + '</b> öğrenci · ' + esc(gSinif.join(', ')) + '</span></div>' +
        '<p class="metin kisa" data-msac>' + emo(ilk.metin) + (L.length > 1 && !ayni ? ' <span class="sol" style="font-size:12.5px">(örnek: ' + esc(msAd(ilk.ad)) + '; her öğrenci kendi adıyla gördü)</span>' : '') + '</p>' +
        '<div class="og-ms-ilerle" title="' + okSay + ' / ' + L.length + ' gördü"><span style="width:' + yuzde + '%"></span></div>' +
        '<div class="og-ms-ozet"><span class="og-d yesil">✓ ' + okSay + ' / ' + L.length + ' gördü</span>' +
          (gor.length ? '<span class="og-d gri">⏳ ' + gor.length + ' görmedi</span>' : '') +
          (cv.length ? '<span class="og-d mavi">✏️ ' + cv.length + ' cevap</span>' : '') +
          (Object.keys(tepkiOzet).length ? '<span class="og-ms-tepkiler">' + Object.keys(tepkiOzet).map(function (e) { return emo(e) + '<small>' + tepkiOzet[e] + '</small>'; }).join(' ') + '</span>' : '') + '</div>' +
        '<details class="og-ms-katla"' + (gruplar.length === 1 ? ' open' : '') + '><summary>Kim gördü, kim görmedi?</summary>' +
          kume('✏️ Cevap yazanlar', cv, 'mavi') + kume('✓ Gördü', ok, 'yesil') + kume('⏳ Henüz görmedi', gor, 'kirmizi') +
          (L.length > 1 ? '<div class="og-filtre"><button type="button" data-msgrupsil="' + gi + '">🗑 Bu mesajı ' + (MS.gs ? esc(MS.gs) + ' şubesindekilerin' : 'herkesin') + ' ekranından sil</button></div>' : '') +
        '</details></div>';
    }).join('') : '<div class="cl-panel eh-cam" style="margin-top:16px">' + (HT.length ? 'Bu şubeye toplu mesaj yok.' : 'Henüz toplu mesaj göndermediniz. ✍️ Toplu mesaj yaz\'dan başlayın. (Tek bir öğrenciye yazdıklarınız 💬 Sohbetler\'de.)') + '</div>';

    $app.innerHTML = msAltSekme('toplu') + '<div class="cl-baslik"><h1>📣 Toplu mesajlar</h1><p>Son 120 gün. Bir öğrencinin adına dokununca onunla sohbet açılır; ✕ mesajı yalnız ondan siler. Cevaplar 💬 Sohbetler\'de.</p></div>' +
      (MS_BILGI ? '<p class="og-ms-bilgi">' + esc(MS_BILGI) + '</p>' : '') +
      '<div class="og-filtre">' + (siniflar.length > 1 ? '<span class="sol" style="align-self:center;font-weight:750;font-size:14px">Şube:</span><button data-msgs="" class="' + (!MS.gs ? 'on' : '') + '">Hepsi</button>' +
        siniflar.map(function (s) { return '<button data-msgs="' + esc(s) + '" class="' + (MS.gs === s ? 'on' : '') + '">' + esc(s) + '</button>'; }).join('') : '') +
        '<button id="ms-yenile" style="margin-left:auto">↻ Yenile</button></div>' +
      html;
    MS_BILGI = '';
    msSekmeBagla();
    document.getElementById('ms-yenile').onclick = function () { MS_GIDEN = null; mesajToplu(); };
    $app.querySelectorAll('[data-msgs]').forEach(function (b) { b.onclick = function () { MS.gs = b.dataset.msgs || null; mesajToplu(); }; });
    $app.querySelectorAll('[data-msac]').forEach(function (p) {   // uzun metin 3 satır; dokununca tamamı
      if (p.scrollHeight > p.clientHeight + 2) { p.classList.add('uzun'); p.title = 'Tamamını görmek için dokunun'; p.onclick = function () { p.classList.toggle('acik'); }; }
    });
    var sil = function (idler) {
      return Promise.all(idler.map(function (id) { return rpc('ogretmen_mesaj_sil', { p_token: token, p_id: id }); })).then(function () { MS_GIDEN = null; mesajToplu(); }).catch(function () { alert('Geri alınamadı.'); });
    };
    $app.querySelectorAll('[data-msgerial]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); if (confirm('Bu mesaj bu öğrenciden silinsin mi? Artık göremez.')) sil([+b.dataset.msgerial]); }; });
    $app.querySelectorAll('.og-ms-cip[data-shno]').forEach(function (c) { c.onclick = function () { git('/mesaj/kisi/' + c.dataset.shno); }; });
    $app.querySelectorAll('[data-msgrupsil]').forEach(function (b) {
      b.onclick = function () { var L = gruplar[+b.dataset.msgrupsil].liste; if (confirm('Bu mesaj ' + L.length + ' öğrenciden silinsin mi? Artık göremezler.')) sil(L.map(function (m) { return m.id; })); };
    });
  }

  // ---------- ↩ tarayıcının Geri tuşu: her ekranın kendi adresi (#/lgs, #/lgs/123, #/ogrenci/123, #/veli …) ----------
  // Ekrana geçiş history.pushState ile; Geri tuşu (popstate) bir önceki ekranı çizer ve kaydırma yerini geri getirir. Sayfa noindex: Google'a etkisi yok.
  var KAYDIR = {};
  function rota() { return (location.hash || '').replace(/^#/, '') || '/'; }
  function adres(r) { return r === '/' ? location.pathname : '#' + r; }
  function git(r) {
    KAYDIR[rota()] = window.scrollY;
    history.pushState({ og: 1 }, '', adres(r));
    window.scrollTo(0, 0); yonlendir();
  }
  function geri(ust) {   // sayfadaki "‹ …" bağlantısı: içeriden geldiysek tarayıcının Geri'si gibi, doğrudan açıldıysa üst ekrana
    if (history.state && history.state.og) { history.back(); return; }
    history.replaceState(null, '', adres(ust)); yonlendir();
  }
  function yonlendir(geriDondu) {
    if (!token) return;
    var r = rota(), m;
    sekmeCiz(r);
    if ((m = /^\/(alistirma|veli|lgs)\/sinif(?:\/([^\/]+))?$/.exec(r))) sinifTakip(m[1], m[2] ? decodeURIComponent(m[2]) : null);
    else if ((m = /^\/lgs\/(\w+)$/.exec(r))) {
      if (LGS) lgsOgrenci(m[1]);
      else rpc('lgs_ogretmen_ozet', { p_token: token, p_sinif: LGS_SINIF }).then(function (o) { if (o === null) return oturumBitti(); LGS = o; lgsOgrenci(m[1]); });
    }
    else if (r === '/lgs') lgs();
    else if (r === '/mesaj') mesajSohbet();
    else if (r === '/mesaj/giden') { history.replaceState(history.state, '', adres('/mesaj')); yonlendir(); }   // eski adres (bildirim maili)
    else if (r === '/mesaj/toplu') mesajToplu();
    else if (r === '/mesaj/yeni') mesajYeni();
    else if ((m = /^\/mesaj\/kisi\/(\w+)$/.exec(r))) mesajSohbet(m[1]);
    else if ((m = /^\/gozlem(?:\/(veli|ogrenci))?$/.exec(r))) gozlemSayfa(m[1] || 'veli');
    else if ((m = /^\/ogrenci\/(\w+)$/.exec(r))) ogrenci(m[1]);
    else if ((m = /^\/veli\/(\w+)$/.exec(r))) girisKisi(m[1]);
    else if (r === '/veli') girisTakip();
    else if (r === '/online') online();
    else if (r === '/online-ogretmen') onlineOgretmen();
    else if (r === '/online-ziyaretci') onlineZiyaretci();
    else if ((m = /^\/onay(?:\/(ogretmen|veli))?$/.exec(r))) onaylar(m[1] || 'ogretmen');
    else if (r === '/sitede') sitede();
    else if (r === '/tatil') tatil();
    else if (r === '/plan') yaziliPlan();
    else if (r === '/hazirlik') hazirlik();
    else if (r === '/deneme') denemeHazirlik();
    else if (r === '/gorev') kisiselGorev();
    else if ((m = /^\/hazirlik\/(\w+)$/.exec(r))) hazirlikKisi(m[1]);
    else if (r === '/son') sonEtkinlikler();
    else if (r === '/ziyaret') ziyaretler(30);
    else if (r === '/analiz') analiz();
    else if ((m = /^\/analiz\/sube\/([^\/]+)(?:\/(genel|kazanim))?$/.exec(r))) analizSube(decodeURIComponent(m[1]), m[2] || '');
    else if ((m = /^\/analiz\/ogrenci\/(\w+)(?:\/(deneme|okul|konu))?$/.exec(r))) analizOgrenci(m[1], m[2] || '');
    else if (r === '/alistirma') liste();
    else if (r === '/alistirma/misafir') misafirler();
    else if ((m = /^\/alistirma\/misafir\/(\w+)$/.exec(r))) misafirKisi(m[1]);
    else panel();
    if (geriDondu && KAYDIR[r] != null) { var y = KAYDIR[r]; setTimeout(function () { window.scrollTo(0, y); }, 0); }
  }
  window.addEventListener('popstate', function () { yonlendir(true); });

  cekmeceKur(); araKur(); menuCiz();
  if (token) ana(); else girisGoster();
})();
