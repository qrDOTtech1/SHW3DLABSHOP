"""Grandes images des produits pour Google (données produit, plan du site, flux), faites par le moteur 3DLAB, lu sans rien y écrire :
python tools/photos_google.py <ATELIER-3D> <sortie> [codes,séparés]
Mêmes objets, textes et couleurs que les fiches (listes de vitrine/sources). Ce sont des rendus : jamais présentés comme des photos de clients."""
import re, sys, tempfile, shutil, time
from pathlib import Path
sys.dont_write_bytecode = True; sys.stdout.reconfigure(encoding="utf-8"); sys.path.insert(0, sys.argv[1])
from PIL import Image
from atelier import rendu_boutique as RB
from atelier.boutique import shw3d as B
from atelier.produits import cartes_nfc as cn, cartes_nfc_modeles as mo, cartes_nfc_souvenir as so
ici = Path(__file__).resolve().parent.parent
src = (ici / "vitrine/sources/photos_transparentes.py").read_text(encoding="utf-8")
env = {"mo": mo}; exec(src[src.index("NOIR, BLANC"):src.index("SEULES =")], env)          # la liste des objets montrés sur les fiches
L, OR = {x[0]: x for x in env["L"]}, env["OR"]
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
# code produit -> (objet de la fiche, début du nom de fichier, montrer le dos)
P = {"presentoir-avis": ("presentoir", "presentoir-avis-google-nfc", False), "carte-nfc-pro": ("carte-pro", "carte-de-visite-nfc-personnalisee", False), "carte-bi-tag": ("bi-tag-recto", "carte-nfc-deux-faces-contact-avis", True),
     "carte-nfc-essentiel": ("essentiel", "carte-de-visite-nfc-simple", False), "porte-cle-nfc": ("porte-cle", "porte-cle-nfc-personnalise", False), "porte-cle-bi-tag": ("porte-cle-bi-tag", "porte-cle-nfc-deux-faces", True),
     "support-cartes-nfc": ("support", "support-cartes-de-visite-nfc", False), "carte-qr": ("carte-qr", "carte-de-visite-qr-code", True), "carte-aimantee": ("aimantee", "carte-de-visite-aimantee-nfc", False),
     "carte-peigne": ("peigne", "carte-de-visite-barbier-peigne", False), "carte-regle": ("regle", "carte-de-visite-regle", False), "carte-jauge": ("jauge", "carte-de-visite-jauge-percage", False),
     "carte-pied": ("pied", "carte-de-visite-pied-a-coulisse", False), "carte-denudeur": ("denudeur", "carte-de-visite-electricien-denudeur", False), "carte-souvenir": ("souvenir:chanson", "carte-souvenir-chanson-personnalisee", False)}
VUES = [("fond-clair", "trois_quarts", (1600, 1200)), ("carre", "trois_quarts", (1400, 1400)), ("en-situation", "situation", (1600, 900)), ("de-face", "dessus", (1600, 1200)), ("detail", "detail", (1600, 1200))]

def matiere(cle):
    if cle.startswith("souvenir:"):
        k = cle[9:]; m = so.MODELES[k]; cols = [c[1] for c in m["couleurs"]]; d = {"objet": "souvenir", "souvenir": k, **m["exemple"], "lien": "https://shw3d.pro"}; objet = "souvenir"
    else:
        _, objet, modele, t, cols, _, plus = L[cle]; cols = list(cols or [c[1] for c in mo.MODELES[modele]["couleurs"]])
        d = {"objet": objet, "modele": modele, **t, "lien": "https://shw3d.pro", "qr": 0, **plus}
        if plus.get("bi_tag"): d["lien_verso"] = "https://shw3d.pro"
        if cle == "carte-qr": d |= {"qr": 1, "sans_nfc": 1}
        if objet == "presentoir":
            for k in ("ligne2", "ligne3", "qr"): d.pop(k)
    d["couleurs_filament"] = {"fond": {"hex": cols[0]}, "accent": {"hex": cols[1]}}
    q = B.params_moteur(cn, mo, d)
    if objet == "presentoir": q["monte"] = 1
    ms = cn.generer(q); ms, c2, z = cn.pour_photo(ms, cols)
    return ms, c2, z, objet

for code in (sys.argv[3].split(",") if len(sys.argv) > 3 else P):
    cle, nom, dos = P[code]; t0 = time.time(); m = None
    for suffixe, vue, taille in VUES + ([("dos", "dos", (1600, 1200))] if dos else []):
        f = out / f"{nom}-{suffixe}.jpg"
        if f.exists(): continue
        try:
            m = m or matiere(cle); ms, c2, z, objet = m
            v = "face" if vue == "dessus" and objet in ("presentoir", "support") else vue
            tmp = Path(tempfile.mkdtemp())
            im = Image.open(RB.rendre(ms, c2, vue=v, fond="blanc", taille=taille, coupe_z=z, dossier=tmp, finitions=["soie" if c == OR else "pla" for c in c2])).convert("RGB")
            assert im.size == taille, im.size; im.save(f, quality=86, optimize=True, progressive=True); shutil.rmtree(tmp, ignore_errors=True)
            print(code, suffixe, f.stat().st_size // 1024, "Ko", round(time.time() - t0), "s", flush=True)
        except Exception as e: print(code, suffixe, "ECHEC", type(e).__name__, str(e)[:300], flush=True)
