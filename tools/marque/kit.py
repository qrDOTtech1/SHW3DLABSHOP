"""Kit de marque SHW / SHWork : toutes les images utiles (logos HD, avatars, bannieres reseaux, web, signature).

    python tools/marque/kit.py [dossier]      (defaut : Bureau/SHW-KIT-MARQUE)
Part des memes traces que la plaquette (generer_marque.py) : aucun logo redessine a la main.
"""
from __future__ import annotations

import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from shapely import affinity
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parent))
import generer_marque as G  # noqa: E402

ORANGE, NOIR, BLANC, FOND = G.ORANGE, G.NOIR, G.BLANC, G.FOND_SOMBRE
ICI = Path(__file__).parent
BRAND = ICI.parent.parent / "public" / "brand"


def rendu(couches, largeur):
    return G.png(couches, largeur, marge=0)


def coller(toile, couches, cx, cy, largeur=None, hauteur=None):
    """Pose un groupe de traces centre en (cx, cy), a la largeur (ou hauteur) voulue."""
    tout = unary_union([g for g, _ in couches])
    x0, y0, x1, y1 = tout.bounds
    if hauteur and not largeur:
        largeur = int(hauteur * (x1 - x0) / (y1 - y0))
    im = rendu(couches, int(largeur))
    toile.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))


def fond(W, H, traits=True):
    """Fond sombre de la marque : degrade leger et traits obliques orange (la coupe du S et du H)."""
    im = Image.new("RGBA", (W, H), FOND)
    d = ImageDraw.Draw(im)
    for i in range(H):                                   # degrade vertical tres doux
        t = i / H
        c = int(18 + 10 * (1 - abs(t - 0.45) * 2))
        d.line([(0, i), (W, i)], fill=(c, c, c + 2, 255))
    if traits:
        calque = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        dc = ImageDraw.Draw(calque)
        e = max(2, H // 120)
        dec = H * 0.22                                   # inclinaison des traits, gardes sur les bords
        for x, a in [(0.02, 90), (0.055, 50), (0.085, 28), (0.895, 28), (0.925, 50), (0.96, 90)]:
            x0 = int(W * x - (dec if x > 0.5 else 0))
            dc.polygon([(x0, H), (x0 + e * 3, H), (x0 + e * 3 + dec, 0), (x0 + dec, 0)], fill=(255, 100, 16, a))
        im.alpha_composite(calque)
    return im


def slogan(hauteur_cap):
    """« Super High Work » en Arial Black incline : « Super High » clair, « Work » orange."""
    a = G.texte_incline("Super High", hauteur_cap)
    b = G.texte_incline("Work", hauteur_cap)
    ha = G.texte_incline("H", hauteur_cap)                # aligner sur le haut des capitales (S, H, W)
    b = affinity.translate(b, a.bounds[2] + hauteur_cap * 0.36 - b.bounds[0], a.bounds[1] - b.bounds[1])
    del ha
    return [(a, BLANC), (b, ORANGE)]


def enregistrer(im, chemin):
    chemin.parent.mkdir(parents=True, exist_ok=True)
    (im.convert("RGB") if chemin.suffix == ".jpg" else im).save(chemin, quality=92, optimize=True)
    print("  ", chemin.relative_to(chemin.parents[1]), im.size)


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / "OneDrive" / "Bureau" / "SHW-KIT-MARQUE"
    out.mkdir(parents=True, exist_ok=True)
    sil, let, slo = G.marque_shwork()
    msil, mlet = G.monogramme(sil, let)
    cap = mlet.bounds[3] - mlet.bounds[1]
    trois_d = G.texte_incline("3D", cap)
    trois_d = affinity.translate(trois_d, msil.bounds[2] + cap * 0.16 - trois_d.bounds[0], mlet.bounds[3] - trois_d.bounds[3])
    txt = slogan(200)

    # 1. Logos : vectoriels d'origine + PNG haute definition
    for f in BRAND.glob("*"):
        if f.suffix in (".svg",) or f.stem.startswith(("shwork", "shw3d", "shw-")):
            (out / "1-logos").mkdir(parents=True, exist_ok=True)
            shutil.copy(f, out / "1-logos" / f.name)
    hd = {
        "shwork-HD": [(sil, NOIR), (let, ORANGE), (slo, G.GRIS)], "shwork-sombre-HD": [(let, ORANGE), (slo, BLANC)],
        "shwork-mot-HD": [(sil, NOIR), (let, ORANGE)], "shw-monogramme-HD": [(msil, NOIR), (mlet, ORANGE)],
        "shw3d-HD": [(msil, NOIR), (mlet, ORANGE), (trois_d, NOIR)], "shw3d-sombre-HD": [(mlet, ORANGE), (trois_d, BLANC)],
        "super-high-work-sombre-HD": txt,
    }
    for nom, c in hd.items():
        enregistrer(G.png(c, 3000, marge=40), out / "1-logos" / f"{nom}.png")

    # 2. Avatars (photo de profil : YouTube, Instagram, TikTok, Facebook, LinkedIn) - lettres dans le cercle visible
    for nom, fond_c, lettres in (("avatar-shw-noir", NOIR, ORANGE), ("avatar-shw-orange", ORANGE, NOIR)):
        im = Image.new("RGBA", (800, 800), fond_c)
        coller(im, [(mlet, lettres)], 400, 400, largeur=520)
        enregistrer(im, out / "2-reseaux" / f"{nom}-800.png")
    filigrane = Image.new("RGBA", (150, 150), (0, 0, 0, 0))     # filigrane des videos YouTube (transparent)
    coller(filigrane, [(mlet, ORANGE)], 75, 75, largeur=130)
    enregistrer(filigrane, out / "2-reseaux" / "youtube-filigrane-150.png")

    # 3. Bannieres : juste « Super High Work », dans la zone visible partout
    #    YouTube 2560x1440 : zone sure 1546x423 au centre (tous les ecrans)
    yt = fond(2560, 1440)
    coller(yt, txt, 1280, 720, largeur=1300)
    enregistrer(yt, out / "3-bannieres" / "youtube-banniere-2560x1440.png")
    for nom, W, H, larg in (("facebook-couverture", 1640, 624, 1000), ("linkedin-banniere", 1584, 396, 900),
                            ("x-twitter-banniere", 1500, 500, 900), ("twitch-banniere", 1200, 480, 760)):
        im = fond(W, H)
        coller(im, txt, W / 2, H / 2, largeur=larg)
        enregistrer(im, out / "3-bannieres" / f"{nom}-{W}x{H}.png")

    # 4. Web : image de partage (Open Graph) et icones
    og = fond(1200, 630)
    coller(og, [(let, ORANGE)], 600, 270, largeur=720)
    coller(og, txt, 600, 470, largeur=520)
    enregistrer(og, out / "4-web" / "partage-og-1200x630.png")
    for f in ("favicon.ico", "favicon-32.png", "favicon-64.png", "apple-touch-icon.png", "icone-192.png", "shw-icone.png", "shw-icone.svg"):
        if (BRAND / f).exists():
            (out / "4-web").mkdir(parents=True, exist_ok=True)
            shutil.copy(BRAND / f, out / "4-web" / f)
    ic = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    ImageDraw.Draw(ic).rounded_rectangle((0, 0, 511, 511), radius=112, fill=NOIR)
    coller(ic, [(mlet, ORANGE)], 256, 256, largeur=400)
    enregistrer(ic, out / "4-web" / "icone-app-512.png")

    # 5. Signature email
    sig = Image.new("RGBA", (600, 160), (255, 255, 255, 0))
    coller(sig, [(sil, NOIR), (let, ORANGE), (slo, G.GRIS)], 300, 80, hauteur=120)
    enregistrer(sig, out / "5-email" / "signature-600x160.png")
    print("Kit :", out)


if __name__ == "__main__":
    main()
