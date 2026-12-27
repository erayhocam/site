/* Eray Hocam · Games — 🧩 Eksik Parça (2026-12-27 yenileme). oyun.html'deki eski kodun yerine geçer. Stil: parca.css
   · Cümledeki boşluğa doğru parça konur (dokun ya da sürükle). Her doğru cevap gizli resimden bir yapboz parçası açar; resim çalışma kâğıtlarından gelir (gizli_resim.js).
   · Karma'da 12 cümle = 12 parça. Tek konuda 6 cümle (her biri 2 parça); konuda 5 cümle varsa 10 parçalık resim.
   · Tek öğrenci / bütün sınıf (her cümlede yeni öğrenci): yanlış cümle sonda bir kez daha gelir (yarım puan). Kontrol düğmesi yok, cevap hemen değerlendirilir.
   · İki takım: aynı cümle iki yanda, önce doğru koyan parçayı alır. Yanlış koyan takım o cümlede kilitlenir, öteki takım tek başına dener. Çok parça toplayan kazanır. */
(function () {
  const G = window.THEME_GAMES; if (!G) return;
  const { $, esc, el, karistir, ad, bekle, sigdir, yerTorbasi, ucanYazi, parcacik, yildiz, resim, salla, satir } = OY;
  const ekran = $('#screen-piece-game'), AD = ['Kırmızı takım', 'Mavi takım'], K = ['k', 'm'], RENK = ['#c8102e', '#2f7df6'];
  const havuz = (id) => G.sentences.filter(s => id === 'all' || s.t === id);
  ekran.classList.add('oy-tam-ekran');
  ekran.innerHTML = '<div class="kb-ust"></div><div class="pr-cumle"><p></p><div class="pr-not"></div></div><div class="pr-orta"><div class="pr-sik k"></div><div class="pr-tahta"></div><div class="pr-sik m"></div></div>';
  const ust = $('.kb-ust', ekran), panel = $('.pr-cumle', ekran), cumle = $('p', panel), not = $('.pr-not', panel), orta = $('.pr-orta', ekran), tahta = $('.pr-tahta', ekran), SIK = [$('.pr-sik.k', ekran), $('.pr-sik.m', ekran)];
  let O = null, sonResim = '';
  const canli = (o) => o === O && !o.bitti;

  const takimAc = OY.takimKur({ id: 'screen-piece-kur2', baslik: 'Eksik Parça: iki takım', acik: 'İki takımın sıradaki oyuncuları tahtanın iki yanında durur. Boşluğa doğru parçayı önce koyan, resimden parça kazanır.',
    adlar: ['generatePieceTeamsAuto', 'replaceSinglePieceStudent', 'startPieceMatch'], geri: 'screen-piece-kur', basla: (k, m) => basla({ ...kur.secilen(), kim: 'takim', T: [k, m] }) });
  const kur = OY.kurulum({ mod: 'piece', baslik: 'Eksik Parça', renk: '#0f766e', konular: (id) => havuz(id).length,
    kimler: [['tek', '👤 Tek öğrenci', 'Bütün resmi bir öğrenci açar'], ['sinif', '👥 Bütün sınıf', 'Her cümlede sıradaki öğrenci'], ['takim', '🔴🔵 İki takım', 'Aynı anda yarış, 3 kişilik takımlar']], basla: (s) => (s.kim === 'takim' ? takimAc() : basla(s)) });

  // ---------- yapboz ----------
  // bir kenar: ortasında dişi (s = 1 dışa, -1 içe, 0 düz). Yön ters çevrilince işaret de ters çevrilir, aynı eğri çıkar
  function kenar(x, y, dx, dy, s, t) {
    const L = Math.hypot(dx, dy), u = [dx / L, dy / L], n = [u[1], -u[0]], m = L / 2, p = (a, b) => `${(x + u[0] * a + n[0] * b * s).toFixed(1)} ${(y + u[1] * a + n[1] * b * s).toFixed(1)}`;
    return s ? `L${p(m - .45 * t, 0)}C${p(m - .2 * t, .35 * t)} ${p(m - .8 * t, 1.1 * t)} ${p(m, 1.1 * t)}C${p(m + .8 * t, 1.1 * t)} ${p(m + .2 * t, .35 * t)} ${p(m + .45 * t, 0)}L${p(L, 0)}` : `L${p(L, 0)}`;
  }
  function yapboz(o) {
    const { C, R } = o, W = 800, H = 600, w = W / C, h = H / R, t = Math.min(w, h) * .2, is = () => (Math.random() < .5 ? 1 : -1);
    const yat = Array.from({ length: R + 1 }, (_, r) => Array.from({ length: C }, () => (r && r < R ? is() : 0))), dik = Array.from({ length: R }, () => Array.from({ length: C + 1 }, (_, c) => (c && c < C ? is() : 0)));
    o.yol = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const x = c * w, y = r * h; o.yol.push(`M${x} ${y}${kenar(x, y, w, 0, yat[r][c], t)}${kenar(x + w, y, 0, h, dik[r][c + 1], t)}${kenar(x + w, y + h, -w, 0, -yat[r + 1][c], t)}${kenar(x, y + h, 0, -h, -dik[r][c], t)}Z`); }
    o.merkez = (i) => [(i % C + .5) * w, (Math.floor(i / C) + .5) * h];
    tahta.innerHTML = `<svg viewBox="-6 -6 812 612"><defs>${o.yol.map((d, i) => `<clipPath id="prk${i}"><path d="${d}"/></clipPath>`).join('')}</defs><rect x="-6" y="-6" width="812" height="612" rx="16" fill="#0f3d3a"/>
      ${o.yol.map((d, i) => `<path class="pr-bos" d="${d}"/><text x="${o.merkez(i)[0]}" y="${o.merkez(i)[1]}">?</text>`).join('')}<g class="pr-taslar"></g></svg>`;
  }
  function tasKoy(o, i, renk, nereden) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), [x, y] = o.merkez(i); o.acik.add(i);
    g.innerHTML = `${o.resim ? `<image href="${o.resim}" width="800" height="600" preserveAspectRatio="xMidYMid slice" clip-path="url(#prk${i})"/>` : `<path d="${o.yol[i]}" fill="hsl(${i * 47 % 360} 70% 62%)"/>`}<path class="pr-cizgi" d="${o.yol[i]}" style="stroke:${renk}"/>`;
    $('.pr-taslar', tahta).append(g);
    if (!nereden || document.documentElement.dataset.fast === '1') return;
    const s = $('svg', tahta).getBoundingClientRect(), a = nereden.getBoundingClientRect(), k = 812 / s.width, X = (a.left + a.width / 2 - s.left) * k - 6 - x, Y = (a.top + a.height / 2 - s.top) * k - 6 - y; g.style.transformOrigin = `${x}px ${y}px`;
    g.animate([{ transform: `translate(${X}px, ${Y}px) scale(.35) rotate(-20deg)` }, { transform: `translate(${X * .3}px, ${Y * .3 - 40}px) scale(1.2) rotate(6deg)`, offset: .7 }, { transform: 'none' }], { duration: 750, easing: 'ease-out' });
  }
  async function resimSec() {
    const L = karistir((window.GIZLI_RESIM || {})[`${EG.grade}-${EG.no}`] || []).sort((a, b) => (a === sonResim) - (b === sonResim));
    for (const x of L.slice(0, 3)) { const [k, n] = x.split(':'); const i = await resim(`gizli/${k}/r-${n}.jpg`); if (i) { sonResim = x; return i.src; } }
    return '';
  }

  // ---------- oyun ----------
  function cubuk(o) {
    const parca = `<div class="kb-say">🧩 ${o.acik.size}<small>/ ${o.C * o.R}</small></div>`;
    if (o.T) {
      const kart = (t) => { const T = o.T[t]; return `<div class="kb-tk ${K[t]}${o.bitti ? '' : ' aktif'}"><i>${T.parca}</i><span>${AD[t]}<b>${esc(ad(T.uye[o.no % 3]))}</b></span></div>`; };
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${kart(0)}<div class="kb-say">Cümle ${Math.min(o.no + 1, o.Q.length)}<small>/ ${o.Q.length}</small></div>${kart(1)}<button class="kb-son" data-a="bitir">Bitir</button>`;
    } else ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${OY.kimKart(o.st)}<div class="kb-say kb-seri${o.seri > 1 ? ' var' : ''}">🔥 ${o.seri}</div>${parca}<div class="kb-say">🏆 ${o.puan}<small>puan</small></div>${o.kim === 'sinif' ? OY.YOK_PAS : ''}<button class="kb-son" data-a="bitir">Bitir</button>`;
  }
  OY.ustDugme(ust, () => O, 'Oyun şimdi bitsin mi? Resmin kalanı açılacak.', { bitir: (o) => (o.son ? bitir(o) : final(o)), pas: (o) => { if (o.dur) return; playSound('select'); OY.siradaki(o); cubuk(o); } });

  async function basla({ konu, kim, T }) {
    const L = karistir(havuz(konu)), n = L.length; if (!n) return alert('Bu konuda cümle bulunamadı!');
    if (kim !== 'takim' && !OY.ogrenci()) return;
    lastGameMode = 'piece'; resetSessionHardWords(); if (O) O.bitti = true;
    const [C, R] = n >= 6 ? [4, 3] : [5, 2], q = n >= 12 ? 12 : n >= 6 ? 6 : n;
    const o = O = { kim, konu, C, R, per: Math.max(1, Math.floor(C * R / q)), Q: L.slice(0, q).map(s => ({ s })), ilkN: q, no: 0, T: T ? T.map(uye => ({ uye, parca: 0, dogru: 0, yanlis: 0 })) : null, st: T ? null : currentStudent, katilan: new Set(T ? [] : [currentStudent.id]),
      acik: new Set(), sira: karistir([...Array(C * R).keys()]), puan: 0, seri: 0, enSeri: 0, ilk: 0, ikinci: 0, kisi: {}, dur: true, bitti: false, yer: yerTorbasi(), resim: '' };
    ekran.classList.toggle('takim', !!T); cumle.innerHTML = ''; not.innerHTML = ''; panel.className = 'pr-cumle'; ekran.classList.remove('final'); tahta.classList.remove('tam'); SIK.forEach(d => { d.innerHTML = ''; d.classList.remove('kilit'); }); yapboz(o); cubuk(o); showScreen('screen-piece-game');
    const hazir = resimSec().then(r => { o.resim = r; });
    OY.perde(ekran, { baslik: 'Eksik Parça', renk: '#0f766e', dugme: 'Başla', tek: kim === 'tek' ? { mod: 'piece', degis: (s) => { o.st = s; o.katilan = new Set([s.id]); cubuk(o); }, birak: () => { o.bitti = true; } } : null,
      kural: T ? [['🧩', 'Boşluğa doğru parçayı önce koyan kazanır'], ['🔒', 'Yanlış koyan o cümlede kilitlenir'], ['🖼️', 'Çok parça toplayan takım kazanır']] : [['🧩', 'Boşluğa doğru parçayı koy'], ['🖼️', 'Her doğru, gizli resimden parça açar'], ['🔁', 'Yanlış cümle sonda bir kez daha gelir']] },
      async () => { if (!T) EGKura.basladi(); await hazir; if (canli(o) && !o.son) { playSound('select'); sor(o); } });
  }
  window.startPieceSoloGame = () => basla({ ...kur.secilen(), kim: 'tek' });

  const yaz = () => { sigdir(cumle, Math.round(innerHeight * .078), 18); };
  function sikBoyla() {
    const S = [...ekran.querySelectorAll('.pr-parca span')]; if (!S.length) return;
    S.forEach(s => sigdir(s, Math.round(innerHeight * .058), 14)); const m = Math.min(...S.map(s => parseFloat(s.style.fontSize))); S.forEach(s => { s.style.fontSize = m + 'px'; });
  }
  addEventListener('resize', () => { if (O && !O.bitti && ekran.offsetParent !== null) { yaz(); sikBoyla(); } });
  function sor(o) {
    if (!canli(o) || o.son) return; if (o.no >= o.Q.length) return final(o);
    const { s, tekrar } = o.Q[o.no]; o.kilit = [false, false]; if (o.kim === 'sinif' && o.no) OY.siradaki(o);
    const y = o.yer(), S = karistir(s.o).slice(0, 3); S.splice(y, 0, s.correct); o.sik = S;
    panel.className = 'pr-cumle'; cumle.innerHTML = `${s.before ? `<span>${esc(s.before)}</span> ` : ''}<i class="pr-yuva">${s.h ? esc(s.h) : '?'}</i>${/^[.,?!]/.test(s.after) ? '' : ' '}<span>${esc(s.after)}</span>`;
    not.innerHTML = tekrar ? '<b>🔁 Kaçan parça: ikinci deneme</b>' : s.h ? 'Boşluktaki kelimenin doğru biçimini koy' : 'Boşluğa uyan parçayı koy';
    (o.T ? SIK : [SIK[1]]).forEach((d, t) => { d.classList.remove('kilit'); d.innerHTML = S.map((x, i) => `<button class="pr-parca" data-t="${o.T ? t : 0}" data-i="${i}"><span>${esc(x)}</span></button>`).join(''); });
    cubuk(o); yaz(); sikBoyla(); o.dur = false;
  }

  // dokunma ve sürükleme: iki takım aynı anda basabilsin diye her parmak ayrı izlenir
  const tut = new Map();
  orta.addEventListener('pointerdown', (e) => { const b = e.target.closest('.pr-parca'); if (!b || !O || O.dur || O.kilit[b.dataset.t]) return; if (b.hasPointerCapture?.(e.pointerId)) b.releasePointerCapture(e.pointerId); tut.set(e.pointerId, { b, x: e.clientX, y: e.clientY, h: false }); });
  addEventListener('pointermove', (e) => { const t = tut.get(e.pointerId); if (!t) return; const dx = e.clientX - t.x, dy = e.clientY - t.y; if (!t.h && Math.hypot(dx, dy) < 16) return; t.h = true; t.b.classList.add('tutuldu'); t.b.style.transform = `translate(${dx}px, ${dy}px)`; });
  const birak = (e) => {
    const t = tut.get(e.pointerId); if (!t) return; tut.delete(e.pointerId); t.b.classList.remove('tutuldu'); t.b.style.transform = '';
    if (e.type === 'pointercancel' || !t.b.isConnected) return; const r = panel.getBoundingClientRect(); if (t.h && e.clientY > r.bottom + 30) return;   // boşluğun uzağına bırakıldı
    if (O) cevap(O, +t.b.dataset.t, +t.b.dataset.i, t.b);
  };
  addEventListener('pointerup', birak); addEventListener('pointercancel', birak);

  const kisi = (o, st, p, ok) => { const k = o.kisi[st.id] ||= { d: 0, p: 0 }; o.oynadi = true; k.p += p; if (ok) k.d++; };
  async function cevap(o, t, i, b) {
    if (!canli(o) || o.dur || o.kilit[t]) return;
    const { s, tekrar } = o.Q[o.no], dogru = o.sik[i] === s.correct, st = o.T ? o.T[t].uye[o.no % 3] : o.st, x = students.find(z => z.id === st.id), yuva = $('.pr-yuva', cumle);
    if (dogru) {
      o.dur = true; b.classList.add('dogru'); yuva.textContent = s.correct; yuva.className = 'pr-yuva dogru'; yaz(); not.innerHTML = `<b>✓</b> ${esc(s.tr)}`; panel.classList.add('iyi');
      const p = tekrar ? 5 : 10; if (o.T) { o.T[t].dogru++; } else { o.puan += p; if (tekrar) o.ikinci++; else o.ilk++; o.seri++; o.enSeri = Math.max(o.enSeri, o.seri); }
      kisi(o, st, p, true); if (x) { x.score.plus++; x.pieceScore = (x.pieceScore || 0) + p; saveData(); }
      playSound('success'); speakEnglish(s.full); for (let j = 0; j < o.per && o.sira.length; j++) { tasKoy(o, o.sira.shift(), o.T ? RENK[t] : '#fff', b); if (o.T) o.T[t].parca++; }
      cubuk(o); ucanYazi(tahta, o.per > 1 ? `🧩 ${o.per} parça` : '🧩 1 parça', 'arti'); await bekle(2300); if (canli(o)) { o.no++; sor(o); } return;
    }
    b.classList.add('yanlis'); playSound('fail'); salla(b, 10); if (o.T) o.T[t].yanlis++; else o.seri = 0; kisi(o, st, 0); if (x) { x.score.minus++; saveData(); }
    if (o.T) { o.kilit[t] = true; SIK[t].classList.add('kilit'); if (!o.kilit[1 - t]) { not.innerHTML = `<b style="color:${t ? '#ffd0d6' : '#cfe0ff'}">${AD[1 - t]} deneyebilir</b>`; return; } }
    // doğrusu gösterilir; öğretmen anlatır, Devam ile geçilir
    o.dur = true; if (!o.T && !tekrar) o.Q.push({ s, tekrar: true }); cubuk(o); panel.classList.add('kotu'); yuva.textContent = s.correct; yuva.className = 'pr-yuva dogru'; ekran.querySelectorAll('.pr-parca').forEach(d => { if (o.sik[d.dataset.i] === s.correct) d.classList.add('dogru'); });
    not.innerHTML = `<b>💡</b> ${esc(s.why)}<button>Devam ➜</button>`; yaz(); $('button', not).onclick = () => { if (canli(o)) { o.no++; sor(o); } };
  }

  // ---------- resim tamamlanır, konuşulur, sonuç ----------
  async function final(o) {
    if (!canli(o) || o.son) return; o.son = true; o.dur = true; o.eksik = o.C * o.R - o.acik.size;
    if (o.T && o.T[0].parca !== o.T[1].parca) { o.T[o.T[0].parca > o.T[1].parca ? 0 : 1].uye.forEach(u => { const s = students.find(x => x.id === u.id); if (s) s.pieceWins = (s.pieceWins || 0) + 1; }); saveData(); }
    SIK.forEach(d => { d.innerHTML = ''; }); while (o.sira.length) tasKoy(o, o.sira.shift(), '#fff'); tahta.classList.add('tam'); cubuk(o); playSound('victory'); parcacik(tahta, '#ffd60a', 34);
    ekran.classList.add('final'); panel.className = 'pr-cumle'; cumle.textContent = o.resim ? 'Resimde ne görüyorsun? İngilizce anlat.' : 'Yapboz tamamlandı!'; not.innerHTML = `${!o.resim ? '' : o.eksik ? `${o.eksik} parça açılmadan kaldı, resmin tamamı bu.` : 'Bütün parçalar bulundu!'}<button>Sonuç ➜</button>`; yaz();
    $('button', not).onclick = () => { if (canli(o)) bitir(o); };
  }
  function bitir(o) {
    if (o.bitti) return; o.bitti = true; let govde;
    const res = o.resim ? `<img class="pr-kucuk" src="${o.resim}" alt="">` : '';
    if (o.T) {
      const g = o.T[0].parca === o.T[1].parca ? -1 : o.T[0].parca > o.T[1].parca ? 0 : 1;
      const uye = (t) => OY.uyeler(o.T[t].uye.map(s => [s, `✅ ${o.kisi[s.id]?.d || 0}`]));
      govde = `<div style="font-size:1.8em;font-weight:900;color:${g < 0 ? '#1f2340' : g ? '#1553b5' : '#a30d26'}">${g < 0 ? '🤝 Berabere!' : `🏆 ${AD[g]} kazandı!`}</div>${res}<div class="kb-iki" style="margin:0 0 10px"><div><h3 style="color:#a30d26">🔴 Kırmızı: ${o.T[0].parca} parça</h3>${uye(0)}</div><div><h3 style="color:#1553b5">🔵 Mavi: ${o.T[1].parca} parça</h3>${uye(1)}</div></div>`;
    } else {
      const r = o.ilk / o.ilkN, L = Object.entries(o.kisi).filter(([, k]) => k.p).sort((a, b) => b[1].p - a[1].p).slice(0, 3).map(([id, k]) => [students.find(s => s.id === id), `🏆 ${k.p}`]).filter(([s]) => s);
      govde = `${yildiz(r >= .75 ? 3 : r >= .5 ? 2 : o.ilk + o.ikinci ? 1 : 0)}<div style="font-size:1.7em;font-weight:900">${!o.resim ? 'Yapboz bitti' : o.eksik ? 'Resim ortaya çıktı' : '🖼️ Resmi tamamladın!'}</div><div style="color:#5b6080;margin-bottom:10px">${o.kim === 'sinif' ? `${o.katilan.size} öğrenci birlikte açtı` : esc(ad(o.st))} · ${esc(OY.konuAdi(o.konu))}</div>${res}
        <table>${satir('✅ İlk denemede', `${o.ilk} / ${o.ilkN}`)}${satir('🔁 İkinci denemede', o.ikinci)}${satir('🔥 En uzun seri', o.enSeri)}</table><div class="kb-toplam">${o.puan} puan</div>${o.kim === 'sinif' && L.length ? `<div style="margin-top:12px;font-weight:900">En çok puan toplayanlar</div>${OY.uyeler(L)}` : ''}`;
    }
    $('#result-summary').innerHTML = `<div class="kb-rapor" style="max-width:${o.T ? 820 : 640}px">${govde}${o.T ? '<button class="btn-primary" style="margin:12px 8px 0 0" onclick="startPieceMatch()">🔁 Rövanş</button>' : ''}<button class="btn-success" style="margin:12px 0 0" onclick="chooseGameMode('piece')">🧩 Yeni oyun</button></div>`;
    renderRandomAlfQuote(); renderSessionHardWords(); showScreen('screen-result');
  }
  window.confirmExitPieceGame = function () {
    if (O && !O.bitti && !confirm('Eksik Parça bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; showScreen('screen-game-selection');
  };
  window.EGParca = { durum: () => O };
})();
