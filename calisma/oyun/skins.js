/* Eray Hocam — görünüm (Glass), renk tonları ve ⚡ hız modu.
   · Seçilen tema localStorage 'eray:skin' içinde; <html data-skin="…"> olarak uygulanır (skins.css).
   · Logo her yerde asıl resim (logo.png); eski SVG logo değiştirme kodu 2026-11-05'te kaldırıldı.
   · Yeni tema eklemek: SKINS listesine bir satır + skins.css'e o temanın bloğu. */
(() => {
  // 2026-10-27: yalnızca Glass (ve renk tonları) kaldı; pastel = altta yatan temel renkler (seçilmez). Öteki temalar ve CSS'leri silindi.
  const SKINS = [['pastel', 'Glass', 'Frosted glass']];
  const get = () => { try { const k = JSON.parse(localStorage.getItem('eray:skin')); return SKINS.some(s => s[0] === k) ? k : 'pastel'; } catch { return 'pastel'; } };
  const apply = (k) => { document.documentElement.dataset.skin = k; };
  apply(get());
  // görünüm her yerde Glass (_ana_ekran/tasarim.js + skins.css html[data-head="glass"]); Brand card / Centered 2026-10-27'de çıkarıldı
  // Glass renk tonları: <html data-gtone="…"> (tasarim.css); bu bilgisayarda hatırlanır
  // 2026-12-16: Clay (Kil, yumuşak 3B pastel) eklendi ve varsayılan oldu; Glass tonları Look'ta seçilebilir kalır
  const TONES = [['clay', 'Clay', 'Soft 3D pastel', 'linear-gradient(135deg,#eef1fa,#c9d0f5 60%,#7c8cff)'], ['aurora', 'Aurora', 'Purple & green', 'linear-gradient(135deg,#7c3aed,#10b981)'], ['frost', 'Frost', 'Misted glass', 'linear-gradient(135deg,#7dd3fc,#c4b5fd 55%,#5eead4)'],
    ['ocean', 'Ocean', 'Blue & teal', 'linear-gradient(135deg,#1d4ed8,#14b8a6)'], ['sunset', 'Sunset', 'Orange & pink', 'linear-gradient(135deg,#f97316,#db2777)']];
  const toneGet = () => { try { const k = JSON.parse(localStorage.getItem('eray:glassTone')); return TONES.some(t => t[0] === k) ? k : 'clay'; } catch { return 'clay'; } };
  // bir kez: önceden Glass tonu seçilmiş tahtalar da Clay'e geçer (sonra Look'tan istenen seçilir)
  try { if (!localStorage.getItem('eray:clayV1')) { localStorage.setItem('eray:clayV1', '1'); localStorage.removeItem('eray:glassTone'); } } catch {}
  document.documentElement.dataset.gtone = toneGet();
  document.documentElement.dataset.head = 'glass';

  // ⚡ Hız modu: yavaş tahtada buzlu cam / bulanıklık / animasyonlar kapanır (<html data-fast="1">, skins.css)
  //   'eray:fast' = auto (varsayılan: ilk açılışta ölçülür) | on (hep hızlı) | off (hep bütün efektler) · ölçüm sonucu 'eray:fastAuto' = { slow, fps, t }
  const FAST = [['auto', 'Automatic', 'Measured on this board'], ['on', 'Fast', 'No glass blur or animations'], ['off', 'Full effects', 'Everything on']];
  const jget = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
  const fastGet = () => { const k = jget('eray:fast', 'auto'); return FAST.some(f => f[0] === k) ? k : 'auto'; };
  const fastOn = () => fastGet() === 'on' || (fastGet() === 'auto' && !!jget('eray:fastAuto', {}).slow);
  const fastApply = () => { document.documentElement.dataset.fast = fastOn() ? '1' : ''; };
  fastApply();
  // otomatik ölçüm: açılıştan 2 sn sonra ~1.5 sn boyunca kare sayılır (haftada bir yenilenir); 4 çekirdekten az + 40 fps altı = yavaş
  function measure() {
    const old = jget('eray:fastAuto', null);
    if (fastGet() !== 'auto' || (old && Date.now() - old.t < 7 * 864e5)) return;
    setTimeout(() => {
      let n = 0; const t0 = performance.now();
      const step = (t) => { n++; if (t - t0 < 1500) requestAnimationFrame(step); else {
        const fps = Math.round(n / ((t - t0) / 1000)), weak = (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 4) <= 2;
        try { localStorage.setItem('eray:fastAuto', JSON.stringify({ slow: fps < 40 || weak, fps, t: Date.now() })); } catch {}
        fastApply();
      } };
      requestAnimationFrame(step);
    }, 2000);
  }
  if (document.readyState === 'complete') measure(); else addEventListener('load', measure);
  const fastSet = (k) => { try { localStorage.setItem('eray:fast', JSON.stringify(k)); if (k === 'auto') localStorage.removeItem('eray:fastAuto'); } catch {} fastApply(); if (k === 'auto') measure(); };

  // seçici penceresi
  function picker() {
    const cur = get();
    const ov = document.createElement('div'); ov.className = 'lookov';
    ov.innerHTML = `<div class="lookcard"><h2>🎨 Look</h2><p>Colours for the whole app; this computer remembers your choice.</p>
      <h3 class="lookh">Colours</h3><div class="tonegrid">${TONES.map(([k, name, tag, bg]) => `
        <button data-tone="${k}" class="toneopt${k === toneGet() ? ' on' : ''}"><span class="tp" style="background:${bg}"></span><b>${name}</b><small>${tag}</small></button>`).join('')}</div>
      <h3 class="lookh">⚡ Speed</h3><div class="tonegrid">${FAST.map(([k, name, tag]) => `
        <button data-fast="${k}" class="toneopt${k === fastGet() ? ' on' : ''}"><b>${name}</b><small>${k === 'auto' ? (fastOn() ? 'Now: fast (slow board)' : 'Now: full effects') : tag}</small></button>`).join('')}</div>
      <button class="lookclose">Close</button></div>`;
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) { if (e.target === ov) ov.remove(); return; }
      if (b.dataset.fast) { fastSet(b.dataset.fast); ov.querySelectorAll('button[data-fast]').forEach(o => o.classList.toggle('on', o === b)); return; }
      if (b.dataset.tone) { try { localStorage.setItem('eray:glassTone', JSON.stringify(b.dataset.tone)); } catch {}
        document.documentElement.dataset.gtone = b.dataset.tone; ov.querySelectorAll('.toneopt').forEach(o => o.classList.toggle('on', o === b)); return; }
      ov.remove();
    });
    document.body.append(ov);
  }
  const name = () => SKINS.find(s => s[0] === get())[1];
  window.ErayLook = { SKINS, get, apply, picker, name, TONES, toneGet, FAST, fastGet, fastSet, fastOn };
})();
