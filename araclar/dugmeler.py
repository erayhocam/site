"""Sitedeki düğmelerin ortak biçimi (28.12.2026 kullanıcı: "tıklanabilir gibi durmuyor, basit yazı gibi").

seo_sayfalar.sayfa() her sayfanın gövdesini bicimle()'den geçirir: .cl-dugme içindeki baştaki emoji, beyaz karede 3B simgeye
(<span class="i">) döner ve düğme konusuna göre renk sınıfı alır (d-mavi, d-bronz…); baştaki ← / sondaki → ayrı ok olur (<span class="o">).
Stil: calisma/calisma.css "düğmeler". Yeni emoji gerekirse IKON'a ekle; listede olmayan emoji kendi hâliyle karede görünür.
calisma.js gibi tarayıcıda çizilen düğmelerde aynı kalıp elle yazılır: <span class="i" aria-hidden="true">📘</span>Konuyu Oku
Düğme yazısında her kelimenin baş harfi büyük (kullanıcı kuralı)."""
import re

S, B, O = "/calisma/simge/", "/calisma/bolum/", "/ortak/simge/"
IKON = {"📘": (S + "kitap.webp", "mavi"), "📕": (S + "kitap.webp", "mercan"), "📖": (B + "kelime.webp", "yesil"), "📚": (S + "dersler.webp", "mor"),
        "🔤": (S + "yazarak.webp", "mor"), "📝": (B + "kagit.webp", "bronz"), "✏": (S + "yonerge.webp", "bronz"), "✍": (S + "yonerge.webp", "bronz"),
        "🎮": (B + "oyun.webp", "mor"), "🎬": (S + "televizyon.webp", "mercan"), "▶": (S + "televizyon.webp", "mercan"), "📃": (S + "televizyon.webp", "mercan"),
        "📄": (O + "pdf.svg", "mercan"), "🖨": (O + "yazdir.svg", "mavi"), "📊": (S + "siralama.webp", "mor"), "👨": (S + "aile.webp", "bronz"),
        "🖥": ("/ortak/ikon/ogretmen-tahta.webp", "mavi"), "🎯": (None, "mercan")}
_DUGME = re.compile(r'<(a|button)\b([^>]*?\bclass=")(cl-dugme[^"]*)("[^>]*)>(.*?)</\1>', re.S)
_EMOJI = re.compile(r"^([\U0001F000-\U0001FAFF\u2300-\u23FF\u25B6\u2600-\u27BF][\uFE0F\u200D\u2640\u2642\U0001F000-\U0001FAFF]*)\s*")


def _ic(m):
    et, bas, sinif, son, ic = m.groups()
    if 'class="i"' in ic or 'class="o"' in ic:
        return m.group(0)
    ic, on, arka = ic.strip(), "", ""
    if ic.startswith(("← ", "↑ ")):
        on, ic = f'<span class="o" aria-hidden="true">{ic[0]}</span>', ic[2:]
    if ic.endswith(" →"):
        ic, arka = ic[:-2], '<span class="o" aria-hidden="true">→</span>'
    e = _EMOJI.match(ic)
    if e:
        yol, renk = IKON.get(e.group(1)[0], (None, ""))
        on += ('<span class="i" aria-hidden="true">' + (f'<img src="{yol}" alt="" width="24" height="24" decoding="async">' if yol else e.group(1)) + "</span>")
        ic = ic[e.end():]
        if renk:
            sinif = f"{sinif.strip()} d-{renk}"
    return f"<{et}{bas}{sinif}{son}>{on}<span>{ic}</span>{arka}</{et}>"


def buyut(s):
    """Düğme yazısı: her kelimenin baş harfi büyük ("ve" gibi bağlaçlar hariç). İngilizce kalıp içeren yazıda kullanma."""
    return re.sub(r"(?<![\w'’])[a-zçğıöşü][\wçğıöşü]*", lambda m: m.group(0) if m.group(0) in ("ve", "ile", "ya", "da", "de") else
                  {"i": "İ", "ı": "I"}.get(m.group(0)[0], m.group(0)[0].upper()) + m.group(0)[1:], s)


def bicimle(h):
    return _DUGME.sub(_ic, h)
