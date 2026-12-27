/* Eray Hocam · Games — 🗝️ Kaçış Odası (2026-12-27, yeni oyun). Stil: kacis.css · İçerik: tema kelimeleri, cümleleri, groups + riddles (_araclar/grup_kaynak.py)
   · Odada dört eşya var; her birinin bulmacası ayrı türden: tablo = farklı olanı bul, kitaplık = bilmece, sandık = harfleri sırala, mektup = cümleyi kur. Sıradaki öğrenci eşyayı kendi seçer.
   · Çözülen eşya bir ipucu kartı verir: "bisiklet = 7". Dört kart tamamlanınca kapıda dört İngilizce kelime çıkar, rakamları girilir, kapı açılır.
   · Harf ve cümle bulmacasında ikinci yanlış dokunuş yanlış sayılır; ötekilerde tek hak vardır. Yanlışta doğrusu gösterilir, aynı eşyaya sonra yeni soru gelir.
   · Bütün sınıf: her eşyada 2 bulmaca + 4 rakam, 6 yanlış hakkı. İki takım: iki ayrı oda, eşya başına 1 bulmaca + 4 rakam; sıra her turda eşit (önce başlayan değişir), önce çıkan kazanır.
   · İki takımın aynı tür soruları aynı uzunluktadır. Süre isteğe bağlıdır: sınıfça bitince oyun biter, takımda tur tamamlanır, çok ilerleyen kazanır.
   · Resim (yoksa çizim): kacis/sahne.jpg (16:10; eşyaların yeri kacis.css'te) */
(function () {
  const TG = window.THEME_GAMES; if (!TG?.riddles || !TG.groups) return;
  const { $, esc, el, ad, bekle, karistir, temaKelimeleri, ucanYazi, parcacik, yildiz, resim, salla, satir, TAKIM, takimKart } = OY;
  const HAK = 6, KOD = 4, DAKIKA = 10, ESYA = {
    tablo: { ad: 'Tablo', is: 'Farklı olanı bul', im: '🖼️' }, kitaplik: { ad: 'Kitaplık', is: 'Bilmeceyi çöz', im: '📚' },
    sandik: { ad: 'Sandık', is: 'Harfleri sırala', im: '🧰' }, mektup: { ad: 'Mektup', is: 'Cümleyi kur', im: '✉️' } };
  const kitap = (x, y, L) => L.map(([w, h, r]) => { const s = `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" rx="3" fill="${r}"/><path d="M${x + 4} ${y - h + 14}h${w - 8}" stroke="#fff" stroke-opacity=".55" stroke-width="4"/>`; x += w + 3; return s; }).join('');
  const R = ['#c8102e', '#1553b5', '#15803d', '#b45309', '#7e22ce', '#0e7490'], raf = (y, k) => kitap(34, y, Array.from({ length: 11 }, (_, i) => [20 + (i * 7 + k * 5) % 11, 74 + (i * 13 + k * 9) % 24, R[(i + k) % 6]]));
  const CIZ = {
    tablo: '<svg viewBox="0 0 400 260"><rect width="400" height="260" rx="10" fill="#8a5a24"/><rect x="12" y="12" width="376" height="236" rx="6" fill="#d9a441"/><rect x="30" y="30" width="340" height="200" fill="#9fd8f7"/><circle cx="300" cy="78" r="24" fill="#ffe27a"/><path d="M30 180l80-84 62 62 54-46 144 118H30z" fill="#4f8f6b"/><path d="M30 205q90-32 170-4t170-8v37H30z" fill="#2f7df6"/><path d="M150 196h84l-14 22h-56z" fill="#a8432d"/><path d="M190 194v-62l40 54z" fill="#fff"/></svg>',
    kitaplik: `<svg viewBox="0 0 400 440"><rect width="400" height="440" rx="10" fill="#6d4018"/><rect x="20" y="20" width="360" height="400" fill="#41250d"/>${raf(136, 0)}${raf(268, 2)}${raf(400, 4)}<path d="M20 138h360v14H20zM20 270h360v14H20zM20 402h360v18H20z" fill="#8a5a24"/></svg>`,
    sandik: '<svg viewBox="0 0 420 290"><ellipse cx="210" cy="272" rx="200" ry="16" fill="#000" opacity=".22"/><path d="M20 130Q20 20 130 20h160q110 0 110 110z" fill="#a4642a"/><rect x="20" y="126" width="380" height="140" rx="10" fill="#8a4f1d"/><path d="M20 122h380v22H20z" fill="#5b3310"/><path d="M70 28h26v238H70zM324 28h26v238h-26z" fill="#d9a441"/><rect x="172" y="104" width="76" height="84" rx="12" fill="#ffc83d" stroke="#8a5a00" stroke-width="5"/><circle cx="210" cy="138" r="11" fill="#5b3310"/><path d="M204 142h12l5 28h-22z" fill="#5b3310"/></svg>',
    mektup: '<svg viewBox="0 0 460 300"><ellipse cx="230" cy="288" rx="215" ry="11" fill="#000" opacity=".2"/><path d="M36 120h34v166H36zM390 120h34v166h-34z" fill="#6d4018"/><path d="M12 96h436v32H12z" fill="#a4642a"/><path d="M70 128h320v44H70z" fill="#8a4f1d"/><circle cx="230" cy="150" r="8" fill="#ffc83d"/><path d="M136 26h176v72H136z" fill="#fff8e7" stroke="#d3bd8e" stroke-width="4"/><path d="M136 26l88 44 88-44" fill="none" stroke="#d3bd8e" stroke-width="5"/><circle cx="224" cy="70" r="13" fill="#c8102e"/><path d="M356 98h40l-6-34h-28z" fill="#1553b5"/><path d="M374 66l24-60 10 8-24 54z" fill="#fff"/></svg>',
    kapi: '<svg viewBox="0 0 300 570"><rect width="300" height="570" rx="8" fill="#5b3310"/><rect class="isik" x="22" y="22" width="256" height="548" fill="#fff3b8"/><g class="kanat"><rect x="22" y="22" width="256" height="548" fill="#1f6f63"/><g fill="none" stroke="#144a42" stroke-width="7"><rect x="50" y="52" width="200" height="190" rx="8"/><rect x="50" y="352" width="200" height="180" rx="8"/></g><rect x="180" y="262" width="78" height="72" rx="10" fill="#1f2340"/><g fill="#5eead4"><circle cx="202" cy="284" r="6"/><circle cx="219" cy="284" r="6"/><circle cx="236" cy="284" r="6"/><circle cx="202" cy="304" r="6"/><circle cx="219" cy="304" r="6"/><circle cx="236" cy="304" r="6"/></g><circle cx="62" cy="298" r="15" fill="#ffc83d"/></g></svg>' };
  const ekran = OY.yeniEkran('screen-kacis', `<div class="kb-ust"></div><div class="kc-orta"><div class="kc-alan"><div class="kc-oda"><div class="kc-zemin"><i></i></div>
    <button class="kc-esya kapi" data-e="kapi">${CIZ.kapi}</button>${Object.keys(ESYA).map(e => `<button class="kc-esya ${e}" data-e="${e}">${CIZ[e]}<em></em></button>`).join('')}<div class="kc-serit"></div></div></div>
    <div class="kc-yan"><h3>Kapının ipuçları</h3><div class="kc-ipuclari"></div></div></div>`);
  const ust = $('.kb-ust', ekran), oda = $('.kc-oda', ekran), serit = $('.kc-serit', ekran), yan = $('.kc-ipuclari', ekran);
  let O = null; const canli = (o) => o === O && !o.bitti, zaman = (s) => OY.zaman(Math.max(0, Math.ceil(s)));
  resim('kacis/sahne.jpg').then(i => { if (i) { $('.kc-zemin', ekran).replaceChildren(i); oda.classList.add('resimli'); const k = $('.kc-esya.kapi', oda), y = el('kc-kanat'); y.style.backgroundImage = `url("${i.src}")`; k.append(el('kc-isik'), y); } });

  const takimAc = OY.takimKur({ id: 'screen-kacis-kur2', baslik: 'Kaçış Odası: iki takım', acik: 'İki takım, iki ayrı oda. Kapıyı önce açan takım kazanır.',
    adlar: ['generateKacisTeamsAuto', 'replaceSingleKacisStudent', 'startKacisMatch'], geri: 'screen-kacis-kur', basla: (k, m) => basla({ ...kur.secilen(), kim: 'takim', T: [k, m] }) });
  const kur = OY.kurulum({ mod: 'kacis', baslik: 'Kaçış Odası', renk: '#1f6f63', secim: [{ ad: 'sure', baslik: 'Süre', L: [['yok', 'Süresiz', 'Acele etmeden çöz'], ['var', `${DAKIKA} dakika`, 'Süre bitmeden çık']] }],
    kimler: [['sinif', '👥 Bütün sınıf', `Birlikte çıkın, ${HAK} yanlış hakkı`], ['takim', '🔴🔵 İki takım', 'Odadan önce çıkan kazanır']], basla: (s) => (s.kim === 'takim' ? takimAc() : basla(s)) });

  // ---------- sorular ----------
  // al(): sıradaki soru (bitince baştan). cift(): iki takım için aynı uzunlukta iki ayrı soru; biri oynayana, eşi öteki takımın aynı sıradaki hakkına ayrılır
  function kaynak(L, boy = () => 0) {
    let K = karistir(L), son = []; const doldur = (dis) => { K = [...K, ...karistir(L.filter(x => !K.includes(x) && !dis.includes(x)))]; };
    const esi = () => { for (const x of K) { const y = K.find(k => k !== x && boy(k) === boy(x)); if (y) return [x, y]; } return null; };
    return { boy, geri(x) { K.push(x); }, al() { if (!K.length) doldur(son); const x = K.shift(); son = [x]; return x; },
      cift(bekleyen) { let c = esi(); if (!c) { doldur([...son, ...bekleyen]); c = esi(); } if (!c) { doldur([]); c = esi() || [K[0], [...K.slice(1)].sort((a, b) => Math.abs(boy(a) - boy(K[0])) - Math.abs(boy(b) - boy(K[0])))[0] || K[0]]; } K = K.filter(x => !c.includes(x)); return son = c; } };
  }
  const diz = (parca, sirali) => { let D, n = 0; do D = karistir(parca); while (n++ < 50 && D.every((x, i) => x === sirali[i])); return D; };
  function soruYap(o, tur) {
    const t = o.T ? o.sira : 0, K = o.K[tur]; let x; if (!o.T) x = K.al(); else if (o.es[tur][t].length) x = o.es[tur][t].shift(); else { const c = K.cift([...o.es[tur][1 - t], o.es[tur].son]); x = c[0]; o.es[tur][1 - t].push(c[1]); } o.es[tur].son = x; o.boy[tur][t].push(K.boy(x));
    if (tur === 'sandik') { const w = x.en.toLowerCase(), H = [...w], n = H.length >= 7 ? 1 : 0; return { tur, x, w: x.asil || x, soru: x.tr, yollar: [H], dizi: H.slice(0, n), parca: diz(H.slice(n), H.slice(n)), hak: 2, oku: x.en }; }
    if (tur === 'mektup') return { tur, x, soru: x.tr, yollar: window.EGTren.dizilisler(x.w), dizi: [], parca: diz(x.w, x.w), son: (x.full.match(/[.?!]$/) || ['.'])[0], hak: 2, oku: x.full };
    const yer = o.yer(), koy = (D, a) => { D = karistir(D); D.splice(yer, 0, a); return D; };
    if (tur === 'kitaplik') return { tur, x, w: temaKelimeleri().find(k => k.en.toLowerCase() === x.a.toLowerCase()), soru: x.s, sik: koy(x.o, x.a), a: x.a, hak: 1, oku: x.s.replace('____', x.a) };
    const h = karistir(TG.groups).find(g => g !== x && !(g.e || []).some(e => (x.e || []).includes(e)) && !g.w.some(w => x.w.some(v => v[0] === w[0]))), f = karistir(h.w)[0], U = karistir(x.w).slice(0, 3);
    return { tur, x, soru: 'Üçü aynı gruptan. Farklı olan kelime hangisi?', tr: true, sik: koy(U.map(w => w[0]), f[0]), a: f[0], hak: 1, oku: f[0], not: `Üçü: ${x.tr}`, w: { en: f[0], tr: f[1] } };
  }
  // odanın şifresi: birbirine karışmayan dört kelime, dört ayrı rakam
  function odaKur(kullanilan, n) {
    const uy = OY.sorulur(temaKelimeleri()).filter(w => w.en.length <= 16 && w.tr.length <= 24 && !/^[…\-.]/.test(w.tr)), L = []; for (const w of [...karistir(uy.filter(x => !kullanilan.has(x.en))), ...karistir(uy)]) if (L.length < KOD && !L.includes(w) && !L.some(x => OY.ayri(x, w) || x.tr === w.tr || x.en === w.en)) L.push(w);
    if (L.length < KOD) return null; L.forEach(w => kullanilan.add(w.en)); const D = karistir([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, KOD), ip = L.map((w, i) => ({ w, rakam: D[i] })), E = Object.keys(ESYA);
    return { esya: Object.fromEntries(E.map((e, i) => [e, { kalan: n, ip: ip[i] }])), kod: karistir(ip), girilen: 0, adim: 0 };
  }

  // ---------- çizim ----------
  const oynayan = (o) => (o.T ? o.T[o.sira].uye[o.T[o.sira].i % 3] : o.st), odasi = (o) => o.oda[o.T ? o.sira : 0], hepsi = (o) => KOD * o.n + KOD;
  function cubuk(o) {
    const sure = o.sure === null ? '' : `<div class="kb-say kc-sure${o.sure < 60 ? ' az' : ''}">⏱️ <b>${zaman(o.sure)}</b></div>`;
    if (o.T) { const kart = (t) => { const T = o.T[t]; return takimKart(t, o.oda[t].adim, { L: T.uye, hepsi: [...o.T[0].uye, ...o.T[1].uye], simdi: T.uye[T.i % 3] }, !o.bitti && o.sira === t); };
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${kart(0)}<div class="kb-say">🏁 ${hepsi(o)}<small>adım</small></div>${sure}${kart(1)}<button class="kb-son" data-a="bitir">Bitir</button>`;
    } else ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${OY.kimKart(o.st)}<div class="kb-say">🏁 ${o.oda[0].adim}<small>/ ${hepsi(o)}</small></div><div class="kb-say">❤️ ${HAK - o.hata}<small>hak</small></div>${sure}${OY.YOK_PAS}<button class="kb-son" data-a="bitir">Bitir</button>`;
  }
  function ciz(o) {
    const d = odasi(o); oda.dataset.t = o.T ? TAKIM.k[o.sira] : '';
    ekran.querySelectorAll('.kc-esya').forEach(b => { const e = b.dataset.e; if (e === 'kapi') { b.classList.toggle('hazir', o.asama === 'kapi'); return; } const x = d.esya[e]; b.classList.toggle('bitti', !x.kalan); $('em', b).innerHTML = `${ESYA[e].ad} ${x.kalan ? '🔒'.repeat(x.kalan) : '✅'}`; });
    yan.innerHTML = Object.keys(ESYA).map(e => { const x = d.esya[e]; return x.kalan ? `<div><i>${ESYA[e].im}</i><b>?</b></div>` : `<div class="acik"><i>${esc(x.ip.w.tr)}</i><b>${x.ip.rakam}</b></div>`; }).join(''); yan.querySelectorAll('.acik i').forEach(i => OY.sigdir(i, Math.round(innerHeight * .042), 13));
    const st = oynayan(o); serit.innerHTML = o.asama === 'sec' ? `<img src="${avatarOf(st)}" alt=""><span><b>${esc(ad(st))}</b>, bir eşya seç</span>` : ''; serit.hidden = o.asama !== 'sec';
  }
  function panel(o, simge, baslik, ic) {
    $('.kc-panel', oda)?.remove(); const st = oynayan(o), p = el('kc-panel', `<div class="kc-bas"><img src="${avatarOf(st)}" alt=""><b>${esc(ad(st))}</b><span>${simge} ${baslik}</span></div>${ic}`); oda.append(p); OY.kilit(p, 350); return p;
  }
  function soruAc(o) {
    const s = o.s, E = ESYA[s.tur], p = panel(o, E.im, E.is, `<div class="kc-soru">${esc(s.soru)}</div>` + (s.sik ? `<div class="kc-sik">${s.sik.map((t, i) => `<button data-i="${i}">${esc(t)}</button>`).join('')}</div>` : `<div class="kc-yuva ${s.tur}"></div><div class="kc-parca ${s.tur}">${s.parca.map((t, i) => `<button data-p="${i}">${esc(t)}</button>`).join('')}</div>`) + '<div class="kc-not"></div>');
    p.dataset.tur = s.tur; if (!s.sik) yuva(o); else if (s.tur === 'kitaplik') $('.kc-soru', p).innerHTML = esc(s.soru).replace('____', '<u></u>'); boyla();
  }
  function yuva(o, sinif = '') {
    const s = o.s, d = $('.kc-yuva', oda), n = s.yollar[0].length; if (!d) return; d.style.setProperty('--n', n);
    d.innerHTML = s.tur === 'sandik' ? Array.from({ length: n }, (_, i) => `<i class="${s.dizi[i] ? 'dolu ' + sinif : i === s.dizi.length ? 'simdi' : ''}">${esc(s.dizi[i] || '')}</i>`).join('') : `<span class="${sinif}">${s.dizi.length ? esc(s.dizi.join(' ')) : ''}${s.dizi.length === n ? s.son : '<s></s>'}</span>`; boyla();
  }
  function boyla() {
    const p = $('.kc-panel', oda); if (!p || ekran.offsetParent === null) return; const h = innerHeight, s = $('.kc-soru', p); if (s) OY.sigdir(s, Math.round(h * (p.dataset.tur === 'kitaplik' ? .058 : .066)), 16);
    const S = [...p.querySelectorAll('.kc-sik button')]; if (S.length) { S.forEach(b => OY.sigdir(b, Math.round(h * .056), 15)); const m = Math.min(...S.map(b => parseFloat(b.style.fontSize))); S.forEach(b => { b.style.fontSize = m + 'px'; }); }
    const y = $('.kc-yuva.mektup span', p); if (y) OY.sigdir(y, Math.round(h * .055), 16);
    const P = $('.kc-parca', p); if (P) for (let f = Math.round(h * (p.dataset.tur === 'sandik' ? .062 : .05)); f > 14; f--) { P.style.fontSize = f + 'px'; if (P.scrollHeight <= P.clientHeight && P.scrollWidth <= P.clientWidth) break; }
    p.querySelectorAll('.kc-kelime b').forEach(b => OY.sigdir(b, Math.round(h * .05), 15));
  }
  addEventListener('resize', () => { if (O && ekran.offsetParent !== null) { boyla(); if (!O.bitti) ciz(O); } });
  OY.ustDugme(ust, () => O, (o) => `${OY.eksikHak(o)}Kaçış Odası şimdi bitsin mi?${o.T ? ' Çok ilerleyen takım kazanır.' : ''}`,
    { bitir: (o) => bitir(o), pas: (o) => { if (!['sec', 'coz', 'kapi'].includes(o.asama)) return; playSound('select'); OY.siradaki(o); cubuk(o); if (o.asama === 'coz') { const s = o.s; if (!s.sik) { const n = s.tur === 'sandik' && s.yollar[0].length >= 7 ? 1 : 0; s.dizi = s.dizi.slice(0, n); s.hak = 2; } soruAc(o); } else if (o.asama === 'kapi') kapiAc(o); ciz(o); } });

  // ---------- akış ----------
  function basla({ kim, sure, T }) {
    const H = window.EGSifre?.havuz?.() || [], C = TG.sentences.filter(s => s.w.length >= 4 && s.w.length <= 8), G = TG.groups.filter(g => g.w.length >= 3), kul = new Set(), n = T ? 1 : 2;
    const odalar = (T ? [0, 1] : [0]).map(() => odaKur(kul, n)); if (H.length < 3 || C.length < 4 || odalar.some(x => !x)) return alert('Bu temada Kaçış Odası için yeterli içerik yok!');
    if (!T && !OY.ogrenci()) return;
    lastGameMode = 'kacis'; resetSessionHardWords(); if (O) O.bitti = true; const ilk = Math.random() < .5 ? 0 : 1, bos = () => [[], []];
    const o = O = { kim, n, oda: odalar, kisi: {}, bitti: false, asama: 'perde', hata: 0, dogru: 0, yanlis: 0, s: null, yer: OY.yerTorbasi(), K: { sandik: kaynak(H, w => w.en.length), mektup: kaynak(C, s => s.w.length), kitaplik: kaynak(TG.riddles), tablo: kaynak(G) }, boy: { sandik: bos(), mektup: bos(), kitaplik: bos(), tablo: bos() }, es: { sandik: bos(), mektup: bos(), kitaplik: bos(), tablo: bos() },
      sureli: sure === 'var', sure: sure === 'var' ? DAKIKA * 60 : null, turNo: 0, T: T ? T.map(uye => ({ uye, i: 0, dogru: 0, yanlis: 0 })) : null, ilk, sira: ilk, st: T ? null : currentStudent, katilan: new Set(T ? [] : [currentStudent.id]) };
    $('.kc-panel', oda)?.remove(); oda.classList.remove('acildi'); showScreen('screen-kacis'); cubuk(o); ciz(o);
    OY.perde(ekran, { baslik: 'Kaçış Odası', renk: '#1f6f63', dugme: 'Başla', alt: T ? `🎲 <span style="color:${TAKIM.koyu[ilk]}">${TAKIM.ad[ilk]}</span> başlıyor` : `${hepsi(o)} adım, ${HAK} yanlış hakkı${o.sureli ? `, ${DAKIKA} dakika` : ''}`,
      kural: [['🔎', 'Bir eşya seç, bulmacasını çöz'], ['🗝️', 'Çözülen eşya bir rakam verir'], ['🚪', T ? 'Dört rakamla kapıyı önce açan kazanır' : 'Dört rakamı kapıya gir, odadan çık']] },
      () => { if (!canli(o)) return; if (!T) EGKura.basladi(); playSound('select'); siraAc(o); saat(o); });
  }
  function saat(o) {
    if (o.sure === null) return; let t = performance.now(); (function tik() { if (!canli(o)) return; const y = performance.now(); if (ekran.offsetParent !== null) o.sure -= Math.min(2, (y - t) / 1000); t = y; const b = $('.kc-sure', ust); if (b) { $('b', b).textContent = zaman(o.sure); b.classList.toggle('az', o.sure < 60); }
      if (o.sure <= 0) { o.sure = 0; o.sureBitti = true; playSound('fail'); if (!o.T && ['sec', 'coz', 'kapi'].includes(o.asama)) { OY.birak(); return bitir(o); } if (o.T) OY.duyuru(ekran, 'Süre bitti!', 'Bu tur tamamlanınca oyun biter', 2000); return; } setTimeout(tik, 500); })();
  }
  // sırası gelen öğrenci: eşya seçer ya da (dört kart tamamsa) kapıya rakam girer
  function siraAc(o) { const d = odasi(o); $('.kc-panel', oda)?.remove(); o.s = null; o.asama = Object.values(d.esya).some(x => x.kalan) ? 'sec' : 'kapi'; cubuk(o); ciz(o); if (o.asama === 'kapi') kapiAc(o); }
  function kapiAc(o) {
    const d = odasi(o); panel(o, '🚪', 'Sıradaki kelimenin rakamını gir', `<div class="kc-kapi"><div class="kc-kelime">${d.kod.map((x, i) => `<p class="${i < d.girilen ? 'tamam' : i === d.girilen ? 'simdi' : ''}"><b>${esc(x.w.en)}</b><i>${i < d.girilen ? x.rakam : ''}</i></p>`).join('')}</div><div class="kc-tus">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(r => `<button data-r="${r}">${r}</button>`).join('')}</div></div>`); boyla();
  }
  oda.addEventListener('click', (e) => {
    const b = e.target.closest('button'), o = O; if (!b || !o || !canli(o)) return; const { e: es, i, p, r } = b.dataset;
    if (es) { if (o.asama !== 'sec' || es === 'kapi' || !odasi(o).esya[es].kalan) { if (o.asama === 'sec') { salla(b, 6); if (es === 'kapi') OY.duyuru(oda, 'Kapı kilitli', 'Önce dört eşyanın rakamını bul', 1500); } return; } o.asama = 'coz'; o.s = soruYap(o, es); playSound('select'); ciz(o); return soruAc(o); }
    if (o.asama === 'coz' && i) return sonuclandir(o, o.s.sik[i] === o.s.a, b);
    if (o.asama === 'coz' && p) return parcaBas(o, b);
    if (o.asama === 'kapi' && r) return rakamBas(o, b, +r);
  });
  function parcaBas(o, b) {
    const s = o.s, x = s.parca[+b.dataset.p], ayni = (a, c) => a.toLowerCase() === c.toLowerCase(), D = s.yollar.filter(y => [...s.dizi, x].every((k, j) => ayni(k, y[j])));
    if (b.classList.contains('gitti') || b.classList.contains('yanlis')) return;   // yanlış parçaya çift dokunma iki hakkı yakmasın
    if (D.length) { s.dizi.push(x); b.classList.add('gitti'); playSound('select'); const tam = s.dizi.length === s.yollar[0].length; yuva(o, tam ? 'dogru' : ''); if (tam) { s.oku = s.tur === 'mektup' ? s.dizi.join(' ') + s.son : s.oku; sonuclandir(o, true, $('.kc-yuva', oda)); } return; }
    s.hak--; salla(b, 10); if (!s.hak) return sonuclandir(o, false, b); playSound('fail'); b.classList.add('yanlis'); OY.kilit($('.kc-parca', oda), 450); setTimeout(() => b.classList.remove('yanlis'), 700); const n = $('.kc-not', oda); if (n) n.textContent = s.tur === 'sandik' ? 'Bu harf değil. Bir hakkın daha var.' : 'Sıradaki parça bu değil. Bir hakkın daha var.';
  }
  function isle(o, ok, w) {
    const st = oynayan(o), s = students.find(x => x.id === st.id), k = o.kisi[st.id] ||= { d: 0, y: 0 }; k[ok ? 'd' : 'y']++; o[ok ? 'dogru' : 'yanlis']++; if (o.T) o.T[o.sira][ok ? 'dogru' : 'yanlis']++; else if (!ok) o.hata++; if (ok) odasi(o).adim++; if (s) { s.score[ok ? 'plus' : 'minus']++; saveData(); } if (w) recordWordResult(w, ok);
  }
  async function sonuclandir(o, ok, b) {
    const s = o.s, E = odasi(o).esya[s.tur], not = $('.kc-not', oda); o.asama = 'bak'; isle(o, ok, s.w); if (!ok && !o.T) o.K[s.tur].geri(s.x); cubuk(o); playSound(ok ? 'success' : 'fail'); $('.kc-panel', oda).classList.add('kapali');
    if (s.sik) { oda.querySelectorAll('.kc-sik button').forEach(d => { if (s.sik[d.dataset.i] === s.a) d.classList.add('dogru'); }); if (!ok) { b.classList.add('yanlis'); salla(b, 10); } const u = $('.kc-soru u', oda); if (u) { u.textContent = s.a; u.className = 'dolu'; boyla(); } }
    else if (!ok) { b.classList.add('yanlis'); s.dizi = [...s.yollar[0]]; yuva(o, 'dogru'); }
    not.textContent = s.not || (ok || s.sik ? '' : 'Doğrusu bu.'); if (ok) { parcacik(b, '#ffc61a', 16); ucanYazi(b, 'Doğru!', 'arti'); } speakEnglish(s.oku);
    if (ok) E.kalan--; await bekle(ok ? (s.tur === 'mektup' || s.not ? 2100 : 1500) : 2900); if (!canli(o)) return;
    if (ok && !E.kalan) { $('.kc-panel', oda)?.remove(); ciz(o); const kart = yan.children[Object.keys(ESYA).indexOf(s.tur)]; kart.classList.add('yeni'); parcacik(kart, '#ffc61a', 14); playSound('depot'); OY.duyuru(oda, `${esc(E.ip.w.tr)} = ${E.ip.rakam}`, 'Kapının bir rakamı bulundu', 1900); await bekle(1900); if (!canli(o)) return; }
    ilerle(o);
  }
  async function rakamBas(o, b, r) {
    const d = odasi(o), x = d.kod[d.girilen], ok = r === x.rakam; o.asama = 'bak'; isle(o, ok, x.w); cubuk(o); playSound(ok ? 'success' : 'fail'); $('.kc-panel', oda).classList.add('kapali');
    if (ok) { const p = $('.kc-kelime p.simdi', oda); p.className = 'tamam'; $('i', p).textContent = r; d.girilen++; if (d.girilen === KOD) d.kacti = true; parcacik(p, '#ffc61a', 12); speakEnglish(x.w.en); } else { b.classList.add('yanlis'); salla(b, 10); }
    await bekle(ok ? 1300 : 1500); if (!canli(o)) return;
    if (d.kacti) { $('.kc-panel', oda)?.remove(); oda.classList.add('acildi'); playSound('depot'); OY.duyuru(oda, 'Kapı açıldı!', '', 2200); await bekle(2300); if (!canli(o)) return; oda.classList.remove('acildi'); }
    ilerle(o);
  }
  function ilerle(o) {
    if (!o.T) { if (o.oda[0].kacti || o.hata >= HAK || o.sureBitti) return bitir(o); OY.siradaki(o); return siraAc(o); }
    o.T[o.sira].i++; o.turNo++; const cift = o.turNo % 2 === 0, k = o.oda.findIndex(d => d.kacti);
    if (cift ? k >= 0 || o.sureBitti : k >= 0 && o.oda[1 - k].adim < hepsi(o) - 1) return bitir(o);   // öteki takım bu turda yetişemeyecekse beklenmez
    const once = Math.floor(o.turNo / 2) % 2 ? 1 - o.ilk : o.ilk; o.sira = cift ? once : 1 - once; siraAc(o); if (k >= 0) OY.duyuru(ekran, 'Son hak!', `${TAKIM.ad[o.sira]} da çıkarsa berabere`, 2000);
  }

  function bitir(o) {
    if (o.bitti) return; o.bitti = true; playSound('victory'); $('.kc-panel', oda)?.remove(); oda.classList.remove('acildi');
    if (o.T) {
      const [a, b] = o.oda.map(d => d.adim), g = a === b ? -1 : a > b ? 0 : 1, H = hepsi(o);
      return OY.sonuc(OY.takimRapor({ T: o.T, g, kisi: o.kisi, alt: o.oda.every(d => d.kacti) ? 'İki takım da aynı turda çıktı' : o.oda.some(d => d.kacti) ? 'Odadan önce çıktı' : `Kapı açılmadan bitti: ${a} – ${b} adım`, puan: o.oda.map(d => (d.kacti ? '🚪 çıktı' : `${d.adim} / ${H} adım`)),
        dugme: '<button class="btn-primary" style="margin:12px 8px 0 0" onclick="startKacisMatch()">🔁 Rövanş</button><button class="btn-success" style="margin:12px 0 0" onclick="chooseGameMode(\'kacis\')">🗝️ Yeni oyun</button>' }));
    }
    const d = o.oda[0], kac = d.kacti, kalan = HAK - o.hata, y = !kac ? 0 : kalan >= 4 ? 3 : kalan >= 2 ? 2 : 1;
    OY.sonuc(`<div class="kb-rapor">${yildiz(y)}<div style="font-size:1.7em;font-weight:900;color:${kac ? '#15803d' : '#1f2340'}">${kac ? '🚪 Kapı açıldı, çıktın!' : 'Kapı bu kez açılmadı'}</div><div style="color:#5b6080;margin-bottom:10px">${kac ? `${kalan} yanlış hakkı kaldı` : o.sureBitti ? 'Süre bitti' : o.hata >= HAK ? 'Yanlış hakkı bitti' : 'Oyun yarıda bitti'}${o.sureli && kac ? `, ${zaman(o.sure)} süre kaldı` : ''}</div>
      <table>${satir('🏁 Adım', `${d.adim} / ${hepsi(o)}`)}${satir('✅ Doğru', o.dogru)}${satir('❌ Yanlış', o.yanlis)}</table><button class="btn-primary" style="margin:16px 8px 0 0" onclick="EGKacis.yine()">🔁 Yeni oda</button><button class="btn-success" style="margin:16px 0 0" onclick="chooseGameMode('kacis')">⚙️ Seçimi değiştir</button></div>`);
  }
  window.confirmExitKacis = function () {
    if (O && !O.bitti && !confirm('Kaçış Odası bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; showScreen('screen-game-selection');
  };
  window.EGKacis = { durum: () => O, soruYap, yine: () => basla({ kim: 'sinif', sure: O?.sureli ? 'var' : 'yok' }) };
})();
