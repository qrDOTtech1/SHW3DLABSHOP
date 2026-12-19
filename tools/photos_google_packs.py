"""Grandes images des packs, composées à partir des rendus détourés des fiches : python tools/photos_google_packs.py <sortie>"""
import sys
from pathlib import Path
from PIL import Image
out = Path(sys.argv[1]); src = Path(__file__).resolve().parent.parent / "vitrine/sources/photos"
P = {"pack-artisan": ["pack-artisan", "carte-btp", "porte-cle-btp", "support-btp"], "pack-lancement": ["pack-lancement", "carte-pro"]}
N = {"pack-artisan": "pack-carte-nfc-porte-cle-support-artisan", "pack-lancement": "pack-carte-nfc-et-cartes-qr"}
def poser(cle, taille, marge=.07):
    im = Image.open(src / f"{cle}.webp").convert("RGBA"); im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox())
    r = min(taille[0] * (1 - 2 * marge) / im.width, taille[1] * (1 - 2 * marge) / im.height, 1.0); im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    f = Image.new("RGB", taille, "#f6f6f6"); f.paste(im, ((taille[0] - im.width) // 2, (taille[1] - im.height) // 2), im); return f
for code, cles in P.items():
    for s, t in (("fond-clair", (1600, 1200)), ("carre", (1400, 1400)), ("large", (1600, 900))): poser(cles[0], t).save(out / f"{N[code]}-{s}.jpg", quality=86, optimize=True, progressive=True)
    for c in cles[1:]: poser(c, (1600, 1200)).save(out / f"{N[code]}-{c}.jpg", quality=86, optimize=True, progressive=True)
