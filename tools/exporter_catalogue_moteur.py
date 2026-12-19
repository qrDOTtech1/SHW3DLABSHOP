#!/usr/bin/env python
"""Exporte du moteur SHW 3DLAB ce dont le configurateur a besoin (source unique, rien de recopie a la main) :

    src/lib/nfc-moteur.json          polices vendables (nom, largeur moyenne), pictogrammes, modeles (couleurs, police,
                                     pictogramme, forme, face du texte... pour carte / porte-cle / porte-cartes)
    public/nfc-apercus/police-*.png  echantillon de chaque police, rendu avec le VRAI fichier de police du moteur
    public/nfc-apercus/picto-*.png   chaque pictogramme, dessine depuis la VRAIE geometrie du moteur

    python tools/exporter_catalogue_moteur.py [--moteur ../ATELIER-3D]
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
RACINE = ICI.parent
ECHANTILLON = "Studio Martin"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--moteur", default=str((RACINE.parent / "ATELIER-3D").resolve()))
    args = ap.parse_args()
    sys.path.insert(0, args.moteur)
    from PIL import Image, ImageDraw, ImageFont
    from atelier.produits import cartes_nfc as cn, cartes_nfc_modeles as mo, pictos as P
    from atelier.produits.porte_cles import POLICES

    sortie = RACINE / "public" / "nfc-apercus"
    sortie.mkdir(parents=True, exist_ok=True)

    # ---------------------------------------------------------------- polices
    polices = {}
    for k, nom in cn.polices_permises().items():
        f = ImageFont.truetype(POLICES[k], 64)
        x0, y0, x1, y1 = f.getbbox(ECHANTILLON)
        im = Image.new("RGBA", (x1 - x0 + 16, y1 - y0 + 16), (0, 0, 0, 0))
        ImageDraw.Draw(im).text((8 - x0, 8 - y0), ECHANTILLON, font=f, fill=(20, 20, 20, 255))
        im.save(sortie / f"police-{k}.png", optimize=True)
        cap = f.getbbox("H")
        hauteur_cap = cap[3] - cap[1]
        texte = "Garage Lefevre Martin"
        polices[k] = {"nom": nom, "largeur": round(f.getlength(texte) / len(texte) / hauteur_cap, 3)}   # largeur / capitale
    # ---------------------------------------------------------------- pictogrammes
    pictos = {}
    for k, nom in P.PICTOS.items():
        try:
            g = P.picto(k)
        except Exception:
            continue
        n, marge = 96, 6
        im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        polys = list(getattr(g, "geoms", [g]))
        tr = lambda x, y: (marge + (x + 0.5) * (n - 2 * marge), marge + (0.5 - y) * (n - 2 * marge))
        for p in polys:
            d.polygon([tr(*c) for c in p.exterior.coords], fill=(20, 20, 20, 255))
            for h in p.interiors:
                d.polygon([tr(*c) for c in h.coords], fill=(0, 0, 0, 0))
        im.save(sortie / f"picto-{k}.png", optimize=True)
        pictos[k] = nom
    # ---------------------------------------------------------------- modeles
    modeles = {}
    for k, m in mo.MODELES.items():
        par_objet = {}
        for objet in ("carte", "porte_cle", "support", "presentoir"):
            q = mo.appliquer({"objet": objet}, k, cn.defauts(objet))
            par_objet[objet] = {
                "police": q["police"], "police2": q.get("police2"), "logo": q.get("logo"), "picto": q.get("logo_picto") or "",
                "forme": q.get("forme"), "texte_face": q.get("texte_face"), "texte_lignes": q.get("texte_lignes"),
                "largeur": q.get("largeur"), "hauteur": q.get("hauteur"),
                "couleurs": q.get("couleurs"),            # « details » : 2 corps, exige un AMS / CFS (atelier de Hugo)
            }
            if objet in ("porte_cle", "support", "presentoir"):   # le QR tient-il (reglages par defaut, lien court) ?
                ex = (m.get("exemple_presentoir") if objet == "presentoir" else None) or m["exemple"]
                inf = cn.infos({**q, **{k: ex[k] for k in ("nom",) if k in ex}, "qr": 1, "sans_nfc": False,
                                "lien": "https://shw3d.pro/r/AB12CDE"})
                par_objet[objet]["qr_tient"] = bool(inf.get("qr")) and not any(
                    r.startswith("Le qr code ne tient pas") for r in inf.get("remarques") or [])
            if objet == "presentoir":                          # nom d'exemple : un etablissement
                par_objet[objet]["nom_exemple"] = (m.get("exemple_presentoir") or {}).get("nom") or m["exemple"]["nom"]
        modeles[k] = {"nom": m["nom"], "idee": m["idee"], "couleurs": m["couleurs"],
                      "exemple": {x: m["exemple"][x] for x in ("nom", "ligne2", "ligne3")}, **par_objet}
    souvenirs = {k: {"nom": m["nom"], "idee": m["idee"], "couleurs": m["couleurs"], "exemple": m["exemple"], "champs": list(m["champs"]),
                     "police": m["police"], "police2": m["police2"], "largeur": m["dims"][0], "hauteur": m["dims"][1], "largeur_texte": m["largeur_texte"]}
                 for k, m in cn.SOUV.MODELES.items()}       # carte souvenir : prete, pas encore en vente
    cat = {"polices": polices, "pictos": pictos, "modeles": modeles, "souvenirs": souvenirs,
           "formats": {k: {"nom": v[0], "largeur": v[1], "hauteur": v[2], "coins": v[3]} for k, v in cn.FORMATS.items() if v[1]},
           "formes": {k: {"nom": v[0], "largeur": v[1], "hauteur": v[2], "anneau": v[3], "anneau_type": v[4]} for k, v in cn.FORMES.items()
                      if k != "contour_logo"},
           "plaques": {k: {"nom": v[0], "largeur": v[1], "hauteur": v[2]} for k, v in cn.PLAQUES.items()},
           "variantes": {k: {"nom": v[0], "phrase": v[1], "etoiles": bool(v[2])} for k, v in cn.VARIANTES.items()},
           "pastilles": {k: {"nom": v[0], "forme": v[1], "taille": v[2], "epaisseur": v[3]} for k, v in cn.PASTILLES.items()},
           "regles": {"CAP_NOM_MIN": cn.CAP_NOM_MIN, "CAP_MIN": cn.CAP_MIN, "POLICE_MIN": cn.POLICE_MIN,
                      "ESPACE_LETTRES": list(getattr(cn, "ESPACE_LETTRES", (0.0, 0.0))),
                      "CAP_CARTE": list(getattr(cn, "CAP_CARTE", (cn.CAP_NOM_MIN, cn.CAP_MIN)))}}
    (RACINE / "src" / "lib" / "nfc-moteur.json").write_text(json.dumps(cat, ensure_ascii=False, indent=1), encoding="utf-8")
    # largeur REELLE de chaque lettre (milliemes de la hauteur de capitale ; 0 : la police ne sait pas la dessiner). legibilite() s'en
    # sert pour n'accepter que des textes que le moteur sait loger. Des mesures seulement, jamais le dessin des lettres.
    from atelier.noyau.marque_pages import _police
    lettres = [chr(c) for c in range(32, 127)] + [chr(c) for c in range(160, 384)] + list("‘’“”–—…•€")
    larg = {}
    for k in cn.polices_permises():
        chemin = cn._chemin_police(k)
        jeu, cmap, em = _police(chemin)
        cap = cn._capitale(chemin)
        larg[k] = [round(jeu[cmap[ord(c)]].width / cap * 1000) if ord(c) in cmap else (round(em / 3 / cap * 1000) if c.isspace() else 0) for c in lettres]
    (RACINE / "src" / "lib" / "nfc-largeurs.json").write_text(json.dumps({"lettres": "".join(lettres), "largeurs": larg}, ensure_ascii=False,
                                                                         separators=(",", ":")), encoding="utf-8")
    print(f"{len(polices)} polices, {len(pictos)} pictogrammes, {len(modeles)} modeles exportes")


if __name__ == "__main__":
    main()
