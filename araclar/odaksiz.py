"""Çalışma kâğıtlarından bilgi kutusunu (Grammar Focus / Remember!) çıkarır, bölüm harflerini A, B, C… yeniden sıralar (22.12.2026).
Kullanıcı: kâğıtlar yalnız alıştırma içersin. calisma_aktar.py her aktarımda odaksiz()'i çağırır (yalnız ws ve wb; dil bilgisi kâğıtları gr aynen kalır).
Adın altındaki "Focus: …" konu satırı da görünmez (hidden): metin veride kalır, çünkü calisma.js, kagit_pdf.py ve kagit_adlari.py
yeni tarz kâğıtları "Focus: New style" yazısından tanır, konu adlarını buradan alır.
  python -I -X utf8 araclar/odaksiz.py          var olan calisma/veri/*/ks/w*.json dosyalarını düzeltir"""
import glob, json, os, re

KUTU = re.compile(r'<div class="wsec"[^>]*><h3><i>[A-Z]</i>(?:<span class="emo">[^<]*</span>)?(?:Grammar Focus|Remember!)</h3><table class="gram">(?:(?!</table>).)*</table></div>', re.S)


def odaksiz(html):
    html = html.replace('<div class="wfocus">', '<div hidden class="wfocus">')
    yeni, n = KUTU.subn("", html)
    if not n:
        return html, 0
    harf = {}

    def bas(m):
        harf[m.group(1)] = chr(65 + len(harf))
        return f"<h3><i>{harf[m.group(1)]}</i>"
    i = yeni.find('<div class="key">')
    kagit, anahtar = (yeni[:i], yeni[i:]) if i > 0 else (yeni, "")
    kagit = re.sub(r"<h3><i>([A-Z])</i>", bas, kagit)
    anahtar = re.sub(r'(<div class="ksec"><b>)([A-Z])(\.</b>)', lambda m: m.group(1) + harf[m.group(2)] + m.group(3), anahtar)
    return kagit + anahtar, n


if __name__ == "__main__":
    os.chdir(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "calisma", "veri"))
    say = 0
    for f in sorted(glob.glob("*/ks/w*.json")):
        W = json.load(open(f, encoding="utf-8"))
        eski = W["html"]
        W["html"], n = odaksiz(eski)
        if W["html"] != eski:
            say += 1
            json.dump(W, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        assert not re.search(r'class="gram"|Grammar Focus|Remember!', W["html"]), f
    print(say, "kâğıt düzeltildi")
