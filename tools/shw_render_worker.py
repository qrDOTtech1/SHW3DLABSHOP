#!/usr/bin/env python
"""Photos du configurateur SHW3D, calculees avec le moteur de rendu boutique de SHW 3DLAB.

Le chemin normal des rendus a la demande est l'extension 3DLAB `server/ext/boutique_shw3d.py` (onglet Atelier).
Ce script sert a :
    --bibliotheque DIR   pre-rendre la bibliotheque public/nfc-photos (modele x objet x couleurs x vues)
    (sans option)        boucle de rendu de secours, sans 3DLAB ouvert (cle ATELIER_API_KEY, SHOP_URL)

Une seule source pour les reglages : atelier/boutique/shw3d.py du depot 3DLAB (params_moteur, couleurs_de, Client).
A lancer avec le Python qui a les dependances de 3DLAB. Variables : SHW3DLAB_PATH (defaut ../ATELIER-3D).
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import traceback
from pathlib import Path

ICI = Path(__file__).resolve().parent
OBJETS = ("carte", "porte_cle", "support", "presentoir", "souvenir")
VUES = ("trois_quarts", "face", "dessus", "detail", "situation", "dos")   # rendus a la demande
VUES_BIB = ("trois_quarts", "face", "dessus", "detail", "situation")       # bibliotheque (photos du modele)
VUES_INV = ("trois_quarts", "face")                  # couleurs inversees : les 2 vues principales suffisent
TAILLE = (1000, 750)


def moteur(chemin: str):
    sys.path.insert(0, chemin)
    from atelier.produits import cartes_nfc as cn, cartes_nfc_modeles as mo
    from atelier import rendu_boutique as RB
    from atelier.boutique import shw3d as B
    return cn, mo, RB, B


def photos(cn, RB, B, q, cols, vues) -> dict[str, bytes]:
    if q.get("objet") == "presentoir":                 # photo du presentoir MONTE (debout dans son socle)
        q = {**q, "monte": 1}
    ms = cn.generer(q)
    ms, cols, coupe = cn.pour_photo(ms, list(cols))      # tranches de couleur (QR au verso en pause manuelle)
    return {v: B.png_vers_jpeg(RB.rendre(ms, cols, vue=v, fond="blanc", taille=TAILLE, coupe_z=coupe), 82) for v in vues}


def bibliotheque(args) -> None:
    cn, mo, RB, B = moteur(args.moteur)
    out = Path(args.bibliotheque)
    out.mkdir(parents=True, exist_ok=True)
    noms_cles = json.loads((ICI.parent / "src" / "lib" / "nfc-noms-cles.json").read_text(encoding="utf-8"))
    n = 0
    for objet in ((args.objet,) if args.objet else OBJETS):
        if objet == "souvenir":                            # carte souvenir : ses propres modeles
            for cle, m in cn.SOUV.MODELES.items():
                cols = [c[1] for c in m["couleurs"]]
                for prefixe, c, vues in (("", cols, VUES_BIB), ("inv-", cols[::-1], VUES_INV)):
                    if not args.force and all((out / f"souvenir-{cle}-{prefixe}{v}.jpg").exists() for v in vues):
                        continue
                    q = {"objet": "souvenir", "souvenir": cle, "lien": "https://shw3d.pro/r/ab12cde", "qr_clair": B.qr_clair_de(*c)}
                    for v, data in photos(cn, RB, B, q, c, vues).items():
                        (out / f"souvenir-{cle}-{prefixe}{v}.jpg").write_bytes(data); n += 1
                print(f"[biblio] souvenir/{cle} ok", flush=True)
            continue
        for cle, m in mo.MODELES.items():
            cible = [out / f"{objet}-{cle}-{v}.jpg" for v in VUES_BIB] + [out / f"{objet}-{cle}-inv-{v}.jpg" for v in VUES_INV]
            if not args.force and all(f.exists() for f in cible):
                continue
            ex = dict(m["exemple"])
            if objet == "porte_cle" and cle in noms_cles:
                ex["nom"] = noms_cles[cle]                 # meme nom court que le configurateur (nomExemple)
            if objet == "presentoir":                      # un etablissement, la phrase de la variante « avis »
                ex = {"nom": (m.get("exemple_presentoir") or {}).get("nom") or ex["nom"],
                      "ligne2": cn.VARIANTES["avis"][1], "ligne3": ""}
            q = mo.appliquer({"objet": objet, **ex, "lien": "https://shw3d.pro"}, cle, cn.defauts(objet))
            q["apercu"] = False
            cols = [c[1] for c in m["couleurs"]]
            if q.get("couleurs") in ("hauteur", "details"):   # QR lisible tel quel, comme sur la commande (params_moteur)
                q["qr_clair"] = B.qr_clair_de(cols[0], cols[1])
            t0 = time.time()
            try:
                for v, data in photos(cn, RB, B, q, cols, VUES_BIB).items():
                    (out / f"{objet}-{cle}-{v}.jpg").write_bytes(data); n += 1
                qi = {**q, "qr_clair": B.qr_clair_de(cols[1], cols[0])} if q.get("qr_clair") else q
                for v, data in photos(cn, RB, B, qi, cols[::-1], VUES_INV).items():
                    (out / f"{objet}-{cle}-inv-{v}.jpg").write_bytes(data); n += 1
                print(f"[biblio] {objet}/{cle} ok ({time.time() - t0:.1f}s)", flush=True)
                if objet == "presentoir":                  # autres usages : leur phrase, leurs etoiles (2 vues)
                    for var, (_, phrase, etoiles) in cn.VARIANTES.items():
                        if var == "avis":
                            continue
                        qv = {**q, "variante": var, "ligne2": phrase, "etoiles": etoiles}
                        for v, data in photos(cn, RB, B, qv, cols, VUES_INV).items():
                            (out / f"{objet}-{cle}-v{var}-{v}.jpg").write_bytes(data); n += 1
                    print(f"[biblio] {objet}/{cle} variantes ok", flush=True)
            except Exception as e:
                print(f"[biblio] {objet}/{cle} ECHEC : {e}", flush=True)
    print(f"[biblio] {n} photos ecrites dans {out}", flush=True)


def boucle(args) -> None:
    cn, mo, RB, B = moteur(args.moteur)
    cl = B.Client(args.site, os.environ.get("ATELIER_API_KEY", ""))
    print(f"[rendus] moteur {args.moteur} -> {cl.url} (Ctrl+C pour arreter)", flush=True)
    while True:
        try:
            job = cl.prochain_rendu()
        except B.ErreurBoutique as e:
            print(f"[rendus] {e}", flush=True); time.sleep(30); continue
        if not job:
            time.sleep(3); continue
        try:
            d = job["params"]
            cl.rendu_fait(job["hash"], photos(cn, RB, B, B.params_moteur(cn, mo, d), B.couleurs_de(d), VUES))
            print(f"[rendus] {job['hash'][:10]} {d.get('objet')}/{d.get('modele')} ok", flush=True)
        except Exception as e:
            traceback.print_exc()
            try:
                cl.rendu_rate(job["hash"], str(e))
            except Exception:
                pass


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--site", default=os.environ.get("SHOP_URL", "https://shw3d.pro"))
    ap.add_argument("--moteur", default=os.environ.get("SHW3DLAB_PATH", str((ICI.parent.parent / "ATELIER-3D").resolve())))
    ap.add_argument("--bibliotheque", metavar="DIR")
    ap.add_argument("--objet", choices=OBJETS)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    bibliotheque(args) if args.bibliotheque else boucle(args)


if __name__ == "__main__":
    main()
