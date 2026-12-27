/* Eray Hocam · Games — 🔐 Şifreli Kelime (2026-12-27, yeni oyun). Stil: sifre.css
   · Kasanın şifresi temadaki tek sözcüklü bir İngilizce kelimedir. İlk harfi açıktır; 5 denemede bulunursa kasa açılır.
   · Denemeden sonra harfler boyanır: yeşil doğru yerde, sarı kelimede var ama yeri başka, gri kelimede yok.
   · Türkçesi baştan yazar ya da (zor) iki denemeden sonra açılır.
   · Bütün sınıf: 6 kasa, her denemede kuranın sıradaki öğrencisi. İki takım: aynı kasayı sırayla denerler, bulan takım kasayı alır; kasaları sırayla bir o takım bir öteki başlatır.
   · Yanlış deneme öğrencinin puanını kırmaz (deneme oyunun parçası); açılamayan kasanın kelimesi zorlanılanlara yazılır ve sonra yeniden gelir.
   · Resim (yoksa çizim): sifre/sahne.jpg */
(function () {
  if (!window.THEME_GAMES) return;
  const { $, esc, el, ad, bekle, temaKelimeleri, ucanYazi, parcacik, yildiz, resim, salla, satir, TAKIM, takimKart } = OY;
  const KASA = 6, HAK = 5, ACILIR = 2, HARF = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const ekran = OY.yeniEkran('screen-sifre', `<div class="kb-ust"></div><div class="sf-orta"><div class="sf-kapi"><div class="sf-zemin"></div><div class="sf-izgara"></div></div>
    <div class="sf-yan"><div class="sf-kim"></div><div class="sf-ipucu"><small></small><b></b></div><div class="sf-tus">${HARF.map((s, i) => `<div>${i === 2 ? '<button data-h="sil" class="gen">⌫</button>' : ''}${[...s].map(h => `<button data-h="${h}">${h}</button>`).join('')}${i === 2 ? '<button data-h="dene" class="gen dene">Dene</button>' : ''}</div>`).join('')}</div></div></div>`);
  const ust = $('.kb-ust', ekran), kapi = $('.sf-kapi', ekran), izgara = $('.sf-izgara', ekran), kimEl = $('.sf-kim', ekran), ipucu = $('.sf-ipucu', ekran), tus = $('.sf-tus', ekran);
  let O = null, cikan = []; const canli = (o) => o === O && !o.bitti;
  resim('sifre/sahne.jpg').then(i => { if (i) { $('.sf-zemin', ekran).replaceChildren(i); kapi.classList.add('resimli'); } });

  const takimAc = OY.takimKur({ id: 'screen-sifre-kur2', baslik: 'Şifreli Kelime: iki takım', acik: 'Takımlar aynı kasayı sırayla dener. Şifreyi bulan takım kasayı alır.',
    adlar: ['generateSifreTeamsAuto', 'replaceSingleSifreStudent', 'startSifreMatch'], geri: 'screen-sifre-kur', basla: (k, m) => basla({ ...kur.secilen(), kim: 'takim', T: [k, m] }) });
  const kur = OY.kurulum({ mod: 'sifre', baslik: 'Şifreli Kelime', renk: '#0e7490', secim: [{ ad: 'ipucu', baslik: 'Türkçesi', L: [['acik', 'Baştan görünür', 'Anlamına bak, İngilizcesini yaz'], ['gizli', 'Sonradan açılır', `Zor: ${ACILIR} denemeden sonra görünür`]] }],
    kimler: [['sinif', '👥 Bütün sınıf', `${KASA} kasayı birlikte açın`], ['takim', '🔴🔵 İki takım', 'Şifreyi önce bulan kasayı alır']], basla: (s) => (s.kim === 'takim' ? takimAc() : basla(s)) });

  // şifre olabilen kelimeler: tek sözcük, 4–8 harf; tema azsa 3–10 harf ve "movie theater / cinema" gibi kayıtların tek sözcüklü yarısı. Türkçesiyle aynı yazılanlar (tsunami) ve Türkçesi bir ek olanlar (than) alınmaz
  function havuz() {
    const uygun = (w) => /^[a-z]+$/i.test(w.en) && !/^[…\-.]/.test(w.tr) && !w.tr.toLocaleLowerCase('tr').split(/[^\p{L}]+/u).includes(w.en.toLowerCase()), T = temaKelimeleri(), H = T.filter(uygun), al = (a, b) => H.filter(w => w.en.length >= a && w.en.length <= b), L = al(4, 8);
    if (L.length >= 12) return L;
    const Y = T.filter(w => / \/ /.test(w.en) && !/ \/ /.test(w.tr)).flatMap(w => w.en.split(' / ').map(en => ({ ...w, en, asil: w }))).filter(w => uygun(w) && !H.some(x => x.en === w.en)); H.push(...Y); return al(3, 10);
  }
  // kasayı başlatan takım önde başlar: iki takım eşit sayıda kasa başlatmadan bitirilirse öğretmene söylenir
  const yarimMi = (o) => (!o.T ? '' : (o.asama === 'bitti' ? '' : 'Bu kasa henüz bitmedi.\n') + (o.no % 2 ? `${TAKIM.ad[1 - o.ilk]} bir kasa az başlattı.\n` : ''));
  const oynayan = (o) => (o.T ? o.T[o.sira].uye[o.T[o.sira].i % 3] : o.st);
  function cubuk(o) {
    if (o.T) {
      const kart = (t) => { const T = o.T[t]; return takimKart(t, T.kasa, { L: T.uye, hepsi: [...o.T[0].uye, ...o.T[1].uye], simdi: T.uye[T.i % 3] }, !o.bitti && o.sira === t); };
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${kart(0)}<div class="kb-say">Kasa ${Math.min(o.no, o.N)}<small>/ ${o.N}</small></div>${kart(1)}<button class="kb-son" data-a="bitir">Bitir</button>`;
    } else ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${OY.kimKart(o.st)}<div class="kb-say">🔓 ${o.acilan}<small>açıldı</small></div><div class="kb-say">Kasa ${Math.min(o.no, o.N)}<small>/ ${o.N}</small></div>${OY.YOK_PAS}<button class="kb-son" data-a="bitir">Bitir</button>`;
    const st = oynayan(o), k = Math.min(HAK, o.D.length + 1); kimEl.className = 'sf-kim ' + (o.T ? TAKIM.k[o.sira] : ''); kimEl.innerHTML = `<img src="${avatarOf(st)}" alt=""><b>${esc(ad(st))}</b><span>${o.asama === 'yaz' ? (k === HAK ? 'Son deneme!' : `${k}. deneme`) : ''}</span>`;
    const g = o.w && (o.ipucu === 'acik' || o.D.length >= ACILIR || o.asama === 'bitti'); ipucu.classList.toggle('kapali', !g); ipucu.firstChild.textContent = g ? 'Türkçesi' : 'Türkçesi gizli'; const b = ipucu.lastChild; b.textContent = !o.w ? '' : g ? o.w.tr : `${ACILIR - o.D.length} deneme sonra açılır`; OY.sigdir(b, Math.round(innerHeight * .1), 16);
  }
  // harflerin rengi: önce doğru yerdekiler, sonra kalan harflerden yeri başka olanlar (aynı harf fazladan boyanmaz)
  function boya(soz, sifre) {
    const R = Array(sifre.length).fill('yok'), kalan = {}; [...sifre].forEach((h, i) => { if (soz[i] === h) R[i] = 'tam'; else kalan[h] = (kalan[h] || 0) + 1; });
    [...soz].forEach((h, i) => { if (R[i] !== 'tam' && kalan[h]) { R[i] = 'var'; kalan[h]--; } }); return R;
  }
  function ciz(o) {
    const n = o.sifre.length, bil = Array(n).fill(''); bil[0] = o.sifre[0]; o.D.forEach(d => d.R.forEach((r, i) => { if (r === 'tam') bil[i] = d.soz[i]; }));
    izgara.style.setProperty('--n', n); izgara.innerHTML = Array.from({ length: HAK }, (_, r) => { const d = o.D[r], yaz = r === o.D.length && o.asama === 'yaz'; return Array.from({ length: n }, (_, i) => (d ? `<i class="${d.R[i]}">${d.soz[i]}</i>` : yaz && o.yazi[i] ? `<i class="yazi">${o.yazi[i]}</i>` : yaz ? `<i class="sirada${i === o.yazi.length ? ' imlec' : ''}">${bil[i] || ''}</i>` : '<i></i>')).join(''); }).join('');
    const K = {}; o.D.forEach(d => d.R.forEach((r, i) => { const h = d.soz[i]; if (r === 'tam' || (r === 'var' && K[h] !== 'tam') || !K[h]) K[h] = r; })); if (!K[o.sifre[0]]) K[o.sifre[0]] = 'tam';
    tus.querySelectorAll('button').forEach(b => { const h = b.dataset.h; if (h.length === 1) b.className = K[h] || ''; else if (h === 'dene') b.disabled = !(o.asama === 'yaz' && o.yazi.length === n); }); boyla(o);
  }
  function boyla(o) { const n = o.sifre.length, a = Math.floor(Math.min((kapi.clientWidth - 60) / n, (kapi.clientHeight - 60) / HAK)) - 8; izgara.style.setProperty('--k', Math.max(20, a) + 'px'); }
  addEventListener('resize', () => { if (O?.sifre && ekran.offsetParent !== null) { boyla(O); if (!O.bitti) cubuk(O); const b = $('.sf-acildi b', ekran); if (b) OY.sigdir(b, Math.round(innerHeight * .15), 20); } });
  OY.ustDugme(ust, () => O, (o) => `${yarimMi(o)}Şifreli Kelime şimdi bitsin mi?${o.T ? ' Çok kasa açan takım kazanır.' : ''}`, { bitir: (o) => bitir(o), pas: (o) => { if (o.asama !== 'yaz') return; playSound('select'); OY.siradaki(o); o.yazi = o.sifre[0]; cubuk(o); ciz(o); } });

  function basla({ kim, ipucu: ip, T }) {
    const L = havuz(); if (L.length < 3) return alert('Bu temada şifre olacak kelime yetmiyor!');
    if (!T && !OY.ogrenci()) return;
    lastGameMode = 'sifre'; resetSessionHardWords(); if (O) { O.bitti = true; cikan = O.cikan; }
    const ilk = Math.random() < .5 ? 0 : 1, N = Math.min(KASA, L.length);
    const o = O = { kim, ipucu: ip, kaynak: OY.kelimeKaynagi(L, cikan), kisi: {}, bitti: false, asama: 'perde', no: 0, N, acilan: 0, deneme: 0, cikan: [], D: [], yazi: '', sifre: '', w: null,
      T: T ? T.map(uye => ({ uye, i: 0, kasa: 0, dogru: 0, yanlis: 0 })) : null, ilk, sira: ilk, st: T ? null : currentStudent, katilan: new Set(T ? [] : [currentStudent.id]) };
    izgara.innerHTML = ''; tus.querySelectorAll('button').forEach(b => { if (b.dataset.h.length === 1) b.className = ''; }); showScreen('screen-sifre'); cubuk(o);
    OY.perde(ekran, { baslik: 'Şifreli Kelime', renk: '#0e7490', dugme: 'Başla', alt: T ? `🎲 İlk kasayı <span style="color:${TAKIM.koyu[ilk]}">${TAKIM.ad[ilk]}</span> başlatıyor` : `${N} kasa, her kasada ${HAK} deneme`,
      kural: [['🔐', 'Şifre bir İngilizce kelime, ilk harfi açık'], ['⌨️', T ? 'Takımlar sırayla dener, bulan kasayı alır' : 'Kelimeyi yaz, Dene düğmesine bas'], ['', '<span class="sf-renk"><i class="tam">a</i> yeri doğru</span><span class="sf-renk"><i class="var">a</i> yeri başka</span><span class="sf-renk"><i class="yok">a</i> kelimede yok</span>']] },
      () => { if (!canli(o)) return; if (!T) EGKura.basladi(); playSound('select'); yeniKasa(o); });
  }
  function yeniKasa(o) {
    o.no++; o.w = o.kaynak.al(); o.cikan.push(o.w.en); o.sifre = o.w.en.toLowerCase(); o.D = []; o.yazi = o.sifre[0]; if (o.T) o.sira = o.no % 2 ? o.ilk : 1 - o.ilk; o.asama = 'yaz'; $('.sf-acildi', ekran)?.remove(); cubuk(o); ciz(o);
  }
  function bas(o, h) {
    if (!canli(o) || o.asama !== 'yaz') return;
    if (h === 'sil') { if (o.yazi.length > 1) { o.yazi = o.yazi.slice(0, -1); ciz(o); } }
    else if (h === 'dene') { if (o.yazi.length === o.sifre.length) dene(o); }
    else if (o.yazi.length < o.sifre.length) { o.yazi += h; playSound('select'); ciz(o); }
  }
  tus.addEventListener('click', (e) => { const h = e.target.closest('button')?.dataset.h; if (h && O) bas(O, h); });
  // öğretmen bilgisayarın klavyesiyle de yazabilir
  addEventListener('keydown', (e) => { if (!O || O.bitti || !ekran.classList.contains('active') || $('.pt-perde', ekran) || $('#eg-yok') || e.ctrlKey || e.altKey || e.metaKey) return; const h = e.key === 'Enter' ? 'dene' : e.key === 'Backspace' ? 'sil' : e.key === 'ı' || e.key === 'İ' ? 'i' : e.key.toLowerCase(); if (O.asama === 'bitti' && h === 'dene') { const d = $('.sf-acildi', ekran); if (d && d.style.pointerEvents !== 'none') { e.preventDefault(); $('button', d).click(); } return; } if (O.asama !== 'yaz') return; if (h === 'dene' || h === 'sil' || /^[a-z]$/.test(h)) { e.preventDefault(); if (!e.repeat || h === 'sil') bas(O, h); } });

  async function dene(o) {
    const st = oynayan(o), soz = o.yazi, ok = soz === o.sifre, k = o.kisi[st.id] ||= { d: 0, y: 0 }, s = students.find(x => x.id === st.id); o.D.push({ soz, R: boya(soz, o.sifre) }); o.deneme++; k[ok ? 'd' : 'y']++; if (ok && s) { s.score.plus++; saveData(); }
    const T = o.T?.[o.sira]; if (T) T[ok ? 'dogru' : 'yanlis']++; const son = ok || o.D.length >= HAK; o.asama = son ? 'bitti' : 'bak'; ciz(o); const S = [...izgara.children].slice((o.D.length - 1) * o.sifre.length, o.D.length * o.sifre.length);
    if (document.documentElement.dataset.fast !== '1') S.forEach((d, i) => d.animate([{ transform: 'rotateX(90deg)' }, { transform: 'none' }], { duration: 260, delay: i * 90, fill: 'backwards' }));
    playSound(ok ? 'depot' : 'pop'); await bekle(350 + S.length * 90); if (!canli(o)) return;
    if (son) return kasaBitti(o, ok);
    await bekle(500); if (!canli(o)) return;
    if (o.T) { T.i++; o.sira = 1 - o.sira; } else OY.siradaki(o); o.yazi = o.sifre[0]; o.asama = 'yaz'; cubuk(o); ciz(o);
  }
  async function kasaBitti(o, ok) {
    if (ok) { o.acilan++; if (o.T) o.T[o.sira].kasa++; } else o.kaynak.yanlis(o.w); recordWordResult(o.w.asil || o.w, ok); cubuk(o); playSound(ok ? 'success' : 'fail'); speakEnglish(o.w.en);
    const d = el('sf-acildi' + (ok ? '' : ' kapali'), `<small>${ok ? (o.T ? `🔓 Kasa ${TAKIM.ad[o.sira]} tarafında!` : '🔓 Kasa açıldı!') : '🔒 Kasa açılmadı'}</small><b>${esc(o.w.en)}</b><span>${esc(o.w.tr)}</span><button>${o.no >= o.N ? 'Sonuç' : 'Sıradaki kasa'} ➜</button>`); if (o.T && ok) d.style.background = TAKIM.koyu[o.sira];
    kapi.append(d); OY.sigdir($('b', d), Math.round(innerHeight * .15), 26); if (ok) parcacik(d, '#ffd60a', 36); OY.kilit(d, 700);
    $('button', d).onclick = () => { if (!canli(o) || !d.isConnected) return; d.remove(); if (o.no >= o.N) return bitir(o); if (o.T) o.T[o.sira].i++; else OY.siradaki(o); yeniKasa(o); };
  }

  function bitir(o) {
    if (o.bitti) return; o.bitti = true; $('.sf-acildi', ekran)?.remove(); playSound('victory');
    if (o.T) {
      const [a, b] = o.T, g = a.kasa === b.kasa ? -1 : a.kasa > b.kasa ? 0 : 1;
      return OY.sonuc(OY.takimRapor({ T: o.T, g, kisi: o.kisi, alt: `Kasalar: ${a.kasa} – ${b.kasa}`, puan: o.T.map(x => `${x.kasa} kasa`),
        dugme: '<button class="btn-primary" style="margin:12px 8px 0 0" onclick="startSifreMatch()">🔁 Rövanş</button><button class="btn-success" style="margin:12px 0 0" onclick="chooseGameMode(\'sifre\')">🔐 Yeni oyun</button>' }));
    }
    const y = o.acilan >= o.N - 1 ? 3 : o.acilan >= Math.ceil(o.N / 2) ? 2 : o.acilan ? 1 : 0;
    OY.sonuc(`<div class="kb-rapor">${yildiz(y)}<div style="font-size:1.7em;font-weight:900;color:${o.acilan ? '#15803d' : '#1f2340'}">${o.acilan === o.N ? '🏆 Bütün kasalar açıldı!' : o.acilan ? `🔓 ${o.acilan} kasa açıldı` : 'Kasa açılmadı'}</div><div style="color:#5b6080;margin-bottom:10px">${o.N - 1} kasa üç yıldız.</div>
      <table>${satir('🔐 Kasalar', `${o.acilan} / ${o.N}`)}${satir('⌨️ Deneme', o.deneme)}</table><button class="btn-primary" style="margin:16px 8px 0 0" onclick="EGSifre.yine()">🔁 Yeni kasalar</button><button class="btn-success" style="margin:16px 0 0" onclick="chooseGameMode('sifre')">⚙️ Seçimi değiştir</button></div>`);
  }
  window.confirmExitSifre = function () {
    if (O && !O.bitti && !confirm('Şifreli Kelime bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; $('.sf-acildi', ekran)?.remove(); showScreen('screen-game-selection');
  };
  window.EGSifre = { durum: () => O, boya, havuz, yine: () => basla({ kim: 'sinif', ipucu: O?.ipucu || 'acik' }) };
})();
