#!/usr/bin/env python
"""MARQUE SHW : logos vectoriels propres, generes depuis la reference SHWork fournie par Steven.

Source unique de tous les logos (site SHW3D et appli SHW 3DLAB) :
    tools/marque/reference_shwork.png   la reference (SHWork + SUPER HIGH WORK)
    -> vectorisation de la SILHOUETTE (contour sombre sur fond blanc : le bord le plus net de l'image), lettres =
       silhouette rentree d'une epaisseur constante (liseré regulier), slogan vectorise a part ;
    -> monogramme SHW (coupe apres le W, comme atelier/noyau/logo.py) ; SHW3D = monogramme + « 3D » Arial Black
       incline de 12° (meme regle que le logo SHW 3DLAB du moteur).

Sorties :
    SHW3DLABSHOP/public/brand/*.svg|png|ico     logos et icones du site
    SHW3DLABSHOP/tools/marque/planche.html      planche de marque (couleurs, logos clair / sombre, icones)
    --3dlab <dossier ATELIER-3D>                remplace aussi les images de l'appli (web/logo_shw.png, shw_icone.png,
                                                favicon.png, shw_tray.png, shw3dlab.ico) et la source du moteur de
                                                gravure (data/logo_shwork_src.png) par la version propre.

    python tools/marque/generer_marque.py [--3dlab ../ATELIER-3D]
"""
from __future__ import annotations

import argparse
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely import affinity
from shapely.geometry import Polygon
from shapely.ops import unary_union

ICI = Path(__file__).resolve().parent
RACINE = ICI.parent.parent
ORANGE, NOIR, GRIS, BLANC, FOND_SOMBRE = "#ff6410", "#1d1d1f", "#2b2b2b", "#f4f2ee", "#121214"
LISERE = 10.5                                  # epaisseur du liseré sombre (px de la reference, ~0,44 % de la largeur)


# ------------------------------------------------------------------ vectorisation
def tracer(masque, sur=3, flou=1.0, aire=300.0, simpl=0.9):
    a = cv2.resize(masque.astype(np.float32), None, fx=sur, fy=sur, interpolation=cv2.INTER_CUBIC)
    a = cv2.GaussianBlur(a, (0, 0), flou * sur)
    m = (a > 0.5).astype(np.uint8) * 255
    cs, hi = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    polys = []
    for i, c in enumerate(cs):
        if hi[0][i][3] != -1 or len(c) < 8:
            continue
        trous, j = [], hi[0][i][2]
        while j != -1:
            if len(cs[j]) >= 8:
                trous.append(cs[j][:, 0, :].astype(float) / sur)
            j = hi[0][j][0]
        p = Polygon(c[:, 0, :].astype(float) / sur, trous).buffer(0)
        if p.area > aire:
            polys.append(p)
    return unary_union(polys).simplify(simpl)


def marque_shwork():
    im = np.array(Image.open(ICI / "reference_shwork.png").convert("RGB")).astype(np.float32)
    H, W = im.shape[:2]
    fond = np.clip((im.mean(2) - 170) / 60, 0, 1)
    haut = np.zeros((H, W)); haut[: int(H * 0.72)] = 1
    silhouette = tracer((1 - fond) * haut, flou=1.2)
    slogan = tracer((1 - fond) * (1 - haut), flou=0.8, simpl=0.6)
    lettres = silhouette.buffer(-LISERE, join_style=1, quad_segs=12)
    return silhouette, lettres, slogan


def monogramme(silhouette, lettres):
    """SHW : les lettres avant le « o » (silhouette : S, H en deux traits, W, puis o, r, k = les 3 dernieres formes)."""
    formes = sorted(getattr(silhouette, "geoms", [silhouette]), key=lambda p: p.bounds[0])
    limite = formes[-3].bounds[0]                     # bord gauche du « o »
    garder = lambda g: unary_union([p for p in getattr(g, "geoms", [g]) if p.centroid.x < limite])
    return garder(silhouette), garder(lettres)


def texte_incline(texte, hauteur_cap, police="C:/Windows/Fonts/ariblk.ttf", inclinaison=12.0):
    """Texte en Arial Black incline (comme « 3DLAB » du logo SHW 3DLAB), vectorise, capitales = hauteur_cap px."""
    f = ImageFont.truetype(police, 400)
    x0, y0, x1, y1 = f.getbbox(texte)
    im = Image.new("L", (x1 - x0 + 40, y1 - y0 + 40), 0)
    ImageDraw.Draw(im).text((20 - x0, 20 - y0), texte, font=f, fill=255)
    g = tracer(np.array(im) / 255.0, sur=2, flou=0.6, simpl=0.4)
    cap = f.getbbox("H")
    k = hauteur_cap / (cap[3] - cap[1])
    g = affinity.scale(g, k, k, origin=(0, 0))
    return affinity.skew(g, xs=-inclinaison, origin=(0, g.bounds[3]))      # y vers le bas : penche vers la droite


# ------------------------------------------------------------------ sorties
def chemin(g) -> str:
    def anneau(c):
        return "M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in list(c.coords)[:-1]) + "Z"
    return "".join(anneau(p.exterior) + "".join(anneau(h) for h in p.interiors) for p in getattr(g, "geoms", [g]))


def svg(couches, marge=12.0, fond=None) -> str:
    tout = unary_union([g for g, _ in couches])
    x0, y0, x1, y1 = tout.bounds
    x0, y0, w, h = x0 - marge, y0 - marge, x1 - x0 + 2 * marge, y1 - y0 + 2 * marge
    rect = f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{w:.1f}" height="{h:.1f}" fill="{fond}"/>' if fond else ""
    corps = "".join(f'<path fill-rule="evenodd" fill="{c}" d="{chemin(g)}"/>' for g, c in couches)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.1f} {y0:.1f} {w:.1f} {h:.1f}">{rect}{corps}</svg>'


def svg_icone(g, cote=512.0, part=0.78, rayon=0.22) -> str:
    """Icone : monogramme orange centre sur un carre noir arrondi."""
    x0, y0, x1, y1 = g.bounds
    k = cote * part / max(x1 - x0, y1 - y0)
    g = affinity.translate(affinity.scale(g, k, k, origin=(0, 0)), 0, 0)
    gx0, gy0, gx1, gy1 = g.bounds
    g = affinity.translate(g, (cote - (gx1 - gx0)) / 2 - gx0, (cote - (gy1 - gy0)) / 2 - gy0)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {cote:.0f} {cote:.0f}">'
            f'<rect width="{cote:.0f}" height="{cote:.0f}" rx="{cote * rayon:.0f}" fill="{NOIR}"/>'
            f'<path fill-rule="evenodd" fill="{ORANGE}" d="{chemin(g)}"/></svg>')


def png(couches, largeur, marge=12.0, fond=None, carre=False, rayon=0.0, fond_carre=None) -> Image.Image:
    """Rendu anti-creneles (dessin 4x puis reduction). carre=True : icone carree centree (fond_carre arrondi)."""
    tout = unary_union([g for g, _ in couches])
    x0, y0, x1, y1 = tout.bounds
    S = 4
    if carre:
        cote = largeur * S
        k = cote * 0.78 / max(x1 - x0, y1 - y0)
        dx, dy = (cote - (x1 - x0) * k) / 2 - x0 * k, (cote - (y1 - y0) * k) / 2 - y0 * k
        W, H = cote, cote
    else:
        k = (largeur * S - 2 * marge * S) / (x1 - x0)
        W, H = largeur * S, int((y1 - y0) * k + 2 * marge * S)
        dx, dy = marge * S - x0 * k, marge * S - y0 * k
    im = Image.new("RGBA", (W, H), fond or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if fond_carre:
        d.rounded_rectangle((0, 0, W - 1, H - 1), radius=int(rayon * W), fill=fond_carre)
    for g, c in couches:
        calque = Image.new("L", (W, H), 0)
        dc = ImageDraw.Draw(calque)
        for p in getattr(g, "geoms", [g]):
            dc.polygon([(x * k + dx, y * k + dy) for x, y in p.exterior.coords], fill=255)
            for t in p.interiors:
                dc.polygon([(x * k + dx, y * k + dy) for x, y in t.coords], fill=0)
        im.paste(Image.new("RGBA", (W, H), c), (0, 0), calque)
    return im.resize((W // S, H // S), Image.LANCZOS)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--3dlab", dest="lab")
    args = ap.parse_args()
    sil, let, slo = marque_shwork()
    msil, mlet = monogramme(sil, let)
    cap = mlet.bounds[3] - mlet.bounds[1]
    trois_d = texte_incline("3D", cap)
    gap = cap * 0.16
    trois_d = affinity.translate(trois_d, msil.bounds[2] + gap - trois_d.bounds[0], mlet.bounds[3] - trois_d.bounds[3])

    logos = {
        # SHWork : complet (mot + slogan), mot seul ; clair = liseré sombre, sombre = sans liseré, slogan clair
        "shwork": [(sil, NOIR), (let, ORANGE), (slo, GRIS)],
        "shwork-sombre": [(let, ORANGE), (slo, BLANC)],
        "shwork-mot": [(sil, NOIR), (let, ORANGE)],
        "shwork-mot-sombre": [(let, ORANGE)],
        # SHW3D : monogramme SHW + 3D
        "shw3d": [(msil, NOIR), (mlet, ORANGE), (trois_d, NOIR)],
        "shw3d-sombre": [(mlet, ORANGE), (trois_d, BLANC)],
        "shw-monogramme": [(msil, NOIR), (mlet, ORANGE)],
    }
    out = RACINE / "public" / "brand"
    out.mkdir(parents=True, exist_ok=True)
    for nom, couches in logos.items():
        (out / f"{nom}.svg").write_text(svg(couches), encoding="utf-8")
        png(couches, 1200).save(out / f"{nom}.png", optimize=True)
    # icone : monogramme orange sur carre noir arrondi (appli, favicon, ecran d'accueil)
    icone = [(mlet, ORANGE)]
    (out / "shw-icone.svg").write_text(svg_icone(mlet), encoding="utf-8")
    for taille, nom in ((512, "shw-icone.png"), (192, "icone-192.png"), (180, "apple-touch-icon.png"), (64, "favicon-64.png"), (32, "favicon-32.png")):
        png(icone, taille, carre=True, rayon=0.22, fond_carre=NOIR).save(out / nom, optimize=True)
    png(icone, 256, carre=True, rayon=0.22, fond_carre=NOIR).save(out / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print("site : logos SVG/PNG + icones dans", out)

    if args.lab:
        lab = Path(args.lab)
        w = lab / "web"
        png(logos["shwork-mot"], 406, marge=4).save(w / "logo_shw.png", optimize=True)
        png(icone, 256, carre=True, rayon=0.22, fond_carre=NOIR).save(w / "shw_icone.png", optimize=True)
        png(icone, 64, carre=True, rayon=0.22, fond_carre=NOIR).save(w / "favicon.png", optimize=True)
        png(icone, 64, carre=True, rayon=0.22, fond_carre=NOIR).save(w / "shw_tray.png", optimize=True)
        png(icone, 256, carre=True, rayon=0.22, fond_carre=NOIR).save(w / "shw3dlab.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
        # source du moteur de gravure : lettres orange + slogan gris, SANS liseré (logo.py separe orange / gris)
        src = png([(let, ORANGE), (slo, GRIS)], 900, marge=8)
        fond_blanc = Image.new("RGBA", src.size, (255, 255, 255, 255))
        fond_blanc.alpha_composite(src)
        fond_blanc.convert("RGB").save(lab / "data" / "logo_shwork_src.png", optimize=True)
        print("3DLAB : web/logo_shw.png, shw_icone.png, favicon.png, shw_tray.png, shw3dlab.ico, data/logo_shwork_src.png")


if __name__ == "__main__":
    main()
