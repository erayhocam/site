/* Eray Hocam · Games — 🕵️ Hata Avcısı (2026-12-27 yenileme). oyun.html'deki eski kodun yerine geçer. Stil: hata.css
   · Her vaka dosyasında bir hatalı cümle. 1) Hatalı kelimeyi bul (dokun ya da büyüteci üstüne götür): ilk incelemede 20, ikincide 10 puan. 2) Üç seçenekten doğrusunu seç: 10 puan.
   · Hatalı parça birden çok kelimeyse her kelime ayrı durur ve herhangi birine dokunmak yeter (uzun kutu ipucu vermesin). Seçeneklerde hatalı biçim yer almaz.
   · Tek dedektif / bütün sınıf (her vakada yeni öğrenci): 10 vaka, puana göre rütbe. İki takım: sırayla vaka; iki yanlış inceleme ya da yanlış düzeltme vakayı öteki takıma devreder (10 puan).
   · Resimler (yoksa çizim): hata/masa.jpg · hata/{kiz,erkek}/{dusun,buldu,cozdu,uzgun}.webp */
(function () {
  const G = window.THEME_GAMES; if (!G) return;
  const { $, esc, el, karistir, ad, bekle, sigdir, yerTorbasi, ucanYazi, parcacik, yildiz, resim, salla, satir } = OY;
  const ekran = $('#screen-detective-game'), AD = ['Kırmızı takım', 'Mavi takım'], K = ['k', 'm'], VAKA = 10;
  const RUTBE = [[0, '🔰', 'Çaylak'], [.25, '🥉', 'Dedektif'], [.55, '🥈', 'Kıdemli Dedektif'], [.8, '🥇', 'Başmüfettiş']];
  const havuz = (id) => G.sentences.filter(s => s.x && (id === 'all' || s.t === id));
  ekran.classList.add('oy-tam-ekran');
  ekran.innerHTML = `<div class="kb-ust"></div><div class="hv-masa"><div class="hv-kisi"><i>🕵️</i></div><div class="hv-dosya"><b class="hv-sekme"></b><div class="hv-kagit"><div class="hv-cumle"></div><div class="hv-tr"></div></div></div>
    <div class="hv-buyutec" title="Kelimenin üstüne götür"><svg viewBox="0 0 200 200"><path d="M128 128l54 54" stroke="#5b3a1e" stroke-width="26" stroke-linecap="round"/><path d="M124 124l18 18" stroke="#c9a227" stroke-width="22"/><circle cx="82" cy="82" r="62" fill="rgba(205,235,255,.55)" stroke="#c9a227" stroke-width="16"/><path d="M48 70a40 40 0 0 1 30-26" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/></svg></div></div><div class="hv-alt"></div>`;
  const ust = $('.kb-ust', ekran), masa = $('.hv-masa', ekran), kisiEl = $('.hv-kisi', ekran), dosya = $('.hv-dosya', ekran), sekme = $('.hv-sekme', ekran), cumle = $('.hv-cumle', ekran), trEl = $('.hv-tr', ekran), buyutec = $('.hv-buyutec', ekran), alt = $('.hv-alt', ekran);
  resim('hata/masa.jpg').then(i => { if (i) { masa.style.backgroundImage = `url(${i.src})`; masa.classList.add('resimli'); } });
  let O = null;
  const canli = (o) => o === O && !o.bitti;
  const POZ = ['dusun', 'buldu', 'cozdu', 'uzgun'];
  async function poz(p) { kisiEl.dataset.poz = p; const R = await OY.resimT(POZ.map(x => `hata/${x}.webp`)); if (kisiEl.dataset.poz === p && R.every(Boolean)) kisiEl.replaceChildren(R[POZ.indexOf(p)]); }

  const takimAc = OY.takimKur({ id: 'screen-detective-kur2', baslik: 'Hata Avcısı: iki takım', acik: 'Takımlar sırayla birer vaka çözer. Çözülemeyen vaka öteki takıma geçer.',
    adlar: ['generateDetectiveTeamsAuto', 'replaceSingleDetectiveStudent', 'startDetectiveTeamGame'], geri: 'screen-detective-kur', basla: (k, m) => basla({ ...kur.secilen(), kim: 'takim', T: [k, m] }) });
  const kur = OY.kurulum({ mod: 'detective', baslik: 'Hata Avcısı', renk: '#334155', konular: (id) => havuz(id).length,
    kimler: [['tek', '👤 Tek dedektif', 'Bütün vakaları bir öğrenci çözer'], ['sinif', '👥 Bütün sınıf', 'Her vakada sıradaki öğrenci'], ['takim', '🔴🔵 İki takım', 'Sırayla vaka, 3 kişilik takımlar']], basla: (s) => (s.kim === 'takim' ? takimAc() : basla(s)) });

  const rutbe = (o) => RUTBE.filter(([r]) => o.puan >= r * o.L.length * 30).length - 1;
  const oyuncu = (o) => (o.T ? o.T[o.yetki].uye[o.T[o.yetki].i % 3] : o.st);
  function cubuk(o) {
    if (o.T) {
      const kart = (t) => { const T = o.T[t], a = !o.bitti && o.yetki === t; return `<div class="kb-tk ${K[t]}${a ? ' aktif' : ''}"><i>${T.puan}</i><span>${AD[t]}${a ? ' · sıra sende' : ''}<b>${esc(a ? ad(oyuncu(o)) : T.uye.map(s => OY.kisaAd(s, T.uye)).join(', '))}</b></span></div>`; };
      ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${kart(0)}${kart(1)}<button class="kb-son" data-a="bitir">Bitir</button>`;
    } else { const [, s, t] = RUTBE[rutbe(o)]; ust.innerHTML = `<button data-a="cik">🎮 Oyunlar</button>${OY.kimKart(o.st)}<div class="kb-say hv-rutbe">${s} ${t}</div><div class="kb-say">🏆 ${o.puan}<small>puan</small></div>${o.kim === 'sinif' ? OY.YOK_PAS : ''}<button class="kb-son" data-a="bitir">Bitir</button>`; }
    sekme.textContent = `Vaka ${Math.min(o.no + 1, o.L.length)} / ${o.L.length}`;
  }
  OY.ustDugme(ust, () => O, 'Soruşturma şimdi bitsin mi?', { bitir: (o) => bitir(o), pas: (o) => { if (o.dur || o.asama === 'son') return; playSound('select'); OY.siradaki(o); cubuk(o); } });

  function basla({ konu, kim, T }) {
    const L = karistir(havuz(konu)); if (!L.length) return alert('Bu konuda cümle bulunamadı!');
    if (kim !== 'takim' && !OY.ogrenci()) return;
    lastGameMode = 'detective'; resetSessionHardWords(); if (O) O.bitti = true;
    if (T && L.length < 6) L.push(...karistir(havuz('all').filter(s => !L.includes(s))).slice(0, 6 - L.length));   // takımın üç üyesine de sıra gelsin: dar konu öteki konulardan tamamlanır
    const n = T ? Math.min(12, L.length - L.length % 2) : Math.min(VAKA, L.length), ilk = Math.random() < .5 ? 0 : 1;   // takımlara eşit sayıda vaka düşer
    const o = O = { kim, konu, L: L.slice(0, n), no: 0, T: T ? T.map(uye => ({ uye, i: 0, puan: 0, cozulen: 0 })) : null, sira: ilk, yetki: ilk, st: T ? null : currentStudent, katilan: new Set(T ? [] : [currentStudent.id]), puan: 0, temiz: 0, cozulen: 0, kisi: {}, dur: true, bitti: false, asama: '', yer: yerTorbasi(3), kelime: [] };
    cumle.innerHTML = ''; trEl.textContent = ''; alt.innerHTML = ''; dosya.className = 'hv-dosya'; $('.hv-damga', dosya)?.remove(); cubuk(o); poz('dusun'); showScreen('screen-detective-game');
    OY.perde(ekran, { baslik: 'Hata Avcısı', renk: '#334155', dugme: 'Soruşturmayı başlat', alt: T ? `İlk vaka: <span style="color:${ilk ? '#1553b5' : '#a30d26'}">${AD[ilk]}</span>` : '', tek: kim === 'tek' ? { mod: 'detective', degis: (s) => { o.st = s; o.katilan = new Set([s.id]); cubuk(o); }, birak: () => { o.bitti = true; } } : null,
      kural: [['🔍', 'Cümledeki hatalı kelimeyi bul'], ['✏️', 'Üç seçenekten doğrusunu seç'], T ? ['🔁', 'Çözülemeyen vaka öteki takıma geçer'] : ['🏅', 'Puan topla, rütbe atla']] }, () => { if (canli(o)) { if (!T) EGKura.basladi(); playSound('select'); vaka(o); } });
  }
  window.startDetectiveSoloGame = () => basla({ ...kur.secilen(), kim: 'tek' });
  window.startDetectiveClassGame = () => basla({ ...kur.secilen(), kim: 'sinif' });

  // ---------- vaka ----------
  function vaka(o) {
    if (!canli(o)) return; if (o.no >= o.L.length) return bitir(o);
    const s = o.s = o.L[o.no]; if (o.kim === 'sinif' && o.no) OY.siradaki(o); if (o.T) o.yetki = o.sira;
    const nokta = (s.after.match(/^[.,?!]+/) || [''])[0], bol = (x) => x.trim().split(/\s+/).filter(Boolean), on = bol(s.before), hatali = bol(s.x), art = bol(s.after.slice(nokta.length)); hatali[hatali.length - 1] += nokta;
    o.nokta = nokta; o.bas = on.length; o.son = on.length + hatali.length; o.kelime = [...on, ...hatali, ...art]; o.hak = 2; o.deger = 20; o.devir = false; o.asama = 'ara'; o.kazanc = 0; o.temizMi = true;
    const L = karistir(s.o.filter(x => x !== s.x)).slice(0, 2); L.splice(o.yer(), 0, s.correct); o.sik = L; o.kapali = [];
    $('.hv-damga', dosya)?.remove(); dosya.className = 'hv-dosya'; cumle.innerHTML = o.kelime.map((w, i) => `<button data-i="${i}">${esc(w)}</button>`).join(''); trEl.textContent = `Anlamı: ${s.tr}`; poz('dusun'); cubuk(o); araYaz(o); boyla(); o.dur = false;
    if (document.documentElement.dataset.fast !== '1') dosya.animate([{ transform: 'translateY(-60%) rotate(-5deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'ease-out' });
  }
  function boyla() {
    sigdir(cumle, Math.round(innerHeight * .082), 20); const S = [...alt.querySelectorAll('.hv-sik span')]; if (!S.length) return;
    S.forEach(x => sigdir(x, Math.round(innerHeight * .06), 16)); const m = Math.min(...S.map(x => parseFloat(x.style.fontSize))); S.forEach(x => { x.style.fontSize = m + 'px'; });
  }
  addEventListener('resize', () => { if (O && !O.bitti && ekran.offsetParent !== null) boyla(); });
  const mesaj = (cls, h) => { alt.className = 'hv-alt ' + cls; alt.innerHTML = h; };
  const araYaz = (o, ek = '') => mesaj('ara', `<div class="hv-mesaj">${ek || 'Bu cümlede bir hata var. Hatalı kelimeye dokun.'}</div><div class="hv-hak">${'🔍'.repeat(o.hak)}<small>${o.hak} inceleme hakkı</small></div>`);
  const suclular = (o) => [...cumle.children].filter((_, i) => i >= o.bas && i < o.son);

  function incele(o, i) {
    if (!canli(o) || o.dur || o.asama !== 'ara') return; const b = cumle.children[i]; if (!b || b.classList.contains('masum')) return;
    if (i >= o.bas && i < o.son) {
      suclular(o).forEach(x => x.classList.add('suclu')); playSound('blast'); parcacik(b, '#c8102e', 12); poz('buldu'); puanVer(o, o.deger, b); return duzeltSor(o, `Hatayı buldun: <b>${esc(o.s.x)}</b>. Doğrusu hangisi?`);
    }
    b.classList.add('masum'); playSound('fail'); poz('uzgun'); salla(b, 9); o.hak--; o.deger = 10; o.temizMi = false; o.oynadi = true; if (!o.T) o.kisi[o.st.id] ||= { p: 0, n: 0 };
    if (o.hak > 0) return araYaz(o, `<b>${esc(o.kelime[i].replace(/[.,?!]+$/, ''))}</b> doğru yazılmış. Bir daha bak.`);
    suclular(o).forEach(x => x.classList.add('suclu')); poz('buldu');
    if (o.T) return devret(o, `Hatalı kelime: <b>${esc(o.s.x)}</b>`);
    duzeltSor(o, `Hatalı kelime buydu: <b>${esc(o.s.x)}</b>. Doğrusu hangisi?`);
  }
  function duzeltSor(o, yazi) {
    o.asama = 'duzelt'; mesaj('duzelt', `<div class="hv-mesaj">${yazi}</div>${o.sik.map((x, i) => `<button class="hv-sik" data-s="${i}" ${o.kapali.includes(i) ? 'disabled' : ''}><span>${esc(x)}</span></button>`).join('')}`); cubuk(o); boyla();
  }
  function devret(o, yazi) { o.devir = true; o.yetki = 1 - o.yetki; playSound('refereeWhistle'); duzeltSor(o, `${yazi}. Vaka <b>${AD[o.yetki]}</b> için: doğrusu hangisi?`); }
  function puanVer(o, p, d) {
    if (!p) return; const st = oyuncu(o), once = o.T ? 0 : rutbe(o), k = o.kisi[st.id] ||= { p: 0, n: 0 }, s = students.find(x => x.id === st.id); k.p += p; if (s) { s.detectiveScore = (s.detectiveScore || 0) + p; saveData(); }
    if (o.T) o.T[o.yetki].puan += p; else o.puan += p; ucanYazi(d, `+${p}`, 'arti'); cubuk(o);
    if (!o.T && rutbe(o) > once) { const [, i, t] = RUTBE[rutbe(o)], x = el('pt-duyuru', `<b style="background:#1f2340">${i} ${t}<small>Yeni rütbe kazandın</small></b>`); masa.append(x); setTimeout(() => x.remove(), 1700); playSound('bossVictory'); }
  }
  async function duzelt(o, i) {
    if (!canli(o) || o.dur || o.asama !== 'duzelt' || o.kapali.includes(i)) return; const b = alt.querySelector(`[data-s="${i}"]`), ok = o.sik[i] === o.s.correct, st = oyuncu(o), s = students.find(x => x.id === st.id);
    if (s) { if (ok) { s.score.plus++; s.detectiveBadges = (s.detectiveBadges || 0) + 1; } else s.score.minus++; saveData(); }
    if (ok) {
      b.classList.add('dogru'); o.oynadi = true; o.kisi[st.id] ||= { p: 0, n: 0 }; o.kisi[st.id].n++; if (o.T) o.T[o.yetki].cozulen++; o.cozulen++; if (o.temizMi && !o.devir) o.temiz++; o.dur = true; puanVer(o, 10, b); playSound('success'); poz('cozdu'); await bekle(500); if (canli(o)) kapat(o, true); return;
    }
    b.classList.add('yanlis'); playSound('fail'); poz('uzgun'); o.temizMi = false; o.oynadi = true; o.kisi[st.id] ||= { p: 0, n: 0 };
    if (o.T && !o.devir) { o.kapali.push(i); o.dur = true; await bekle(1000); if (!canli(o)) return; o.dur = false; return devret(o, `<b>${esc(o.sik[i])}</b> olmadı`); }
    alt.querySelectorAll('.hv-sik').forEach((x, j) => { if (o.sik[j] === o.s.correct) x.classList.add('dogru'); }); o.dur = true; await bekle(1300); if (canli(o)) kapat(o, false);
  }
  function kapat(o, ok) {
    o.asama = 'son'; o.dur = false; const S = suclular(o), y = document.createElement('button'); y.className = 'cozuldu'; y.textContent = o.s.correct + o.nokta; S[0].before(y); S.forEach(x => x.remove()); [...cumle.children].forEach(x => x.classList.remove('masum'));
    const d = el('hv-damga' + (ok ? '' : ' acik'), ok ? 'ÇÖZÜLDÜ' : 'KAPANDI'); $('.hv-kagit', dosya).append(d); speakEnglish(o.s.full);
    mesaj('son' + (ok ? ' iyi' : ''), `<div class="hv-mesaj">💡 ${esc(o.s.why)}</div><button class="hv-devam">${o.no + 1 < o.L.length ? 'Sıradaki vaka ➜' : 'Sonuç ➜'}</button>`); boyla();
    $('.hv-devam', alt).onclick = () => { if (!canli(o) || o.asama !== 'son') return; o.asama = ''; if (o.T) { o.T[o.sira].i++; o.sira = 1 - o.sira; } o.no++; playSound('select'); vaka(o); };
  }

  // dokunma ve büyüteç
  cumle.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b && O) incele(O, +b.dataset.i); });
  alt.addEventListener('click', (e) => { const b = e.target.closest('.hv-sik'); if (b && O) duzelt(O, +b.dataset.s); });
  let tut = null;
  const altta = (e) => { const r = buyutec.getBoundingClientRect(), x = r.left + r.width * .41, y = r.top + r.height * .41; return document.elementsFromPoint(x, y).find(d => d.parentElement === cumle) || document.elementsFromPoint(e.clientX, e.clientY).find(d => d.parentElement === cumle); };   // camın ortası
  buyutec.addEventListener('pointerdown', (e) => { if (!O || O.dur || O.asama !== 'ara' || tut) return; tut = { id: e.pointerId, x: e.clientX, y: e.clientY }; buyutec.setPointerCapture?.(e.pointerId); buyutec.classList.add('tutuldu'); });
  buyutec.addEventListener('pointermove', (e) => { if (!tut || e.pointerId !== tut.id) return; buyutec.style.transform = `translate(${e.clientX - tut.x}px, ${e.clientY - tut.y}px) scale(1.15)`; const h = altta(e); [...cumle.children].forEach(x => x.classList.toggle('bak', x === h)); });
  const birak = (e) => { if (!tut || e.pointerId !== tut.id) return; const h = e.type === 'pointerup' ? altta(e) : null; tut = null; buyutec.classList.remove('tutuldu'); buyutec.style.transform = ''; [...cumle.children].forEach(x => x.classList.remove('bak')); if (h?.dataset.i && O) incele(O, +h.dataset.i); };
  buyutec.addEventListener('pointerup', birak); buyutec.addEventListener('pointercancel', birak);

  // ---------- bitiş ----------
  function bitir(o) {
    if (o.bitti) return; const oynanan = o.no + (o.asama === 'son' ? 1 : 0); o.bitti = true; playSound('victory'); let govde;
    if (o.T) {
      const g = o.T[0].puan === o.T[1].puan ? -1 : o.T[0].puan > o.T[1].puan ? 0 : 1, uye = (t) => OY.uyeler(o.T[t].uye.map(s => [s, `🔍 ${o.kisi[s.id]?.p || 0}`]));
      govde = `<div style="font-size:1.8em;font-weight:900;color:${g < 0 ? '#1f2340' : g ? '#1553b5' : '#a30d26'}">${g < 0 ? '🤝 Berabere!' : `🏆 ${AD[g]} kazandı!`}</div><div style="color:#5b6080;margin-bottom:10px">${oynanan} vaka soruşturuldu, ${o.cozulen} vaka çözüldü</div>
        <div class="kb-iki" style="margin:0 0 10px"><div><h3 style="color:#a30d26">🔴 Kırmızı: ${o.T[0].puan} puan</h3>${uye(0)}</div><div><h3 style="color:#1553b5">🔵 Mavi: ${o.T[1].puan} puan</h3>${uye(1)}</div></div>`;
    } else {
      const r = rutbe(o), L = Object.entries(o.kisi).filter(([, k]) => k.p).sort((a, b) => b[1].p - a[1].p).slice(0, 3).map(([id, k]) => [students.find(s => s.id === id), `🔍 ${k.p}`]).filter(([s]) => s);
      govde = `${yildiz(r)}<div style="font-size:1.7em;font-weight:900">${RUTBE[r][1]} Rütbe: ${RUTBE[r][2]}</div><div style="color:#5b6080;margin-bottom:10px">${o.kim === 'sinif' ? `${o.katilan.size} dedektif çalıştı` : esc(ad(o.st))} · ${esc(OY.konuAdi(o.konu))}</div>
        <table>${satir('📁 Çözülen vaka', `${o.cozulen} / ${o.L.length}`)}${satir('🎯 İlk bakışta çözülen', o.temiz)}</table><div class="kb-toplam">${o.puan} puan</div>${o.kim === 'sinif' && L.length ? `<div style="margin-top:12px;font-weight:900">En iyi dedektifler</div>${OY.uyeler(L)}` : ''}`;
    }
    $('#result-summary').innerHTML = `<div class="kb-rapor" style="max-width:${o.T ? 820 : 640}px">${govde}${o.T ? '<button class="btn-primary" style="margin:12px 8px 0 0" onclick="startDetectiveTeamGame()">🔁 Rövanş</button>' : ''}<button class="btn-success" style="margin:12px 0 0" onclick="chooseGameMode('detective')">🕵️ Yeni soruşturma</button></div>`;
    renderRandomAlfQuote(); renderSessionHardWords(); showScreen('screen-result');
  }
  window.confirmExitDetectiveGame = function () {
    if (O && !O.bitti && !confirm('Hata Avcısı bitsin mi? Oyun menüsüne dönülecek.')) return;
    if (O) O.bitti = true; showScreen('screen-game-selection');
  };
  window.EGHata = { durum: () => O };
})();
