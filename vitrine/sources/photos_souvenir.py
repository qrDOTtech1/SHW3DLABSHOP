"""Cartes souvenir détourées, par le moteur 3DLAB (lu sans rien y écrire) : python photos_souvenir.py <ATELIER-3D>"""
import sys, tempfile
from pathlib import Path
sys.dont_write_bytecode = True; sys.stdout.reconfigure(encoding="utf-8"); sys.path.insert(0, sys.argv[1])
from PIL import Image
from atelier import rendu_boutique as RB
from atelier.boutique import shw3d as B
from atelier.produits import cartes_nfc as cn, cartes_nfc_modeles as mo, cartes_nfc_souvenir as so
for cle, m in so.MODELES.items():
    c = [x[1] for x in m["couleurs"]]; q = B.params_moteur(cn, mo, {"objet": "souvenir", "souvenir": cle, **m["exemple"], "lien": "https://shw3d.pro", "couleurs_filament": {"fond": {"hex": c[0]}, "accent": {"hex": c[1]}}})
    ms = cn.generer(q); ms, c2, z = cn.pour_photo(ms, c)
    im = Image.open(RB.rendre(ms, c2, vue="trois_quarts", fond="transparent", taille=(2240, 1680), coupe_z=z, dossier=Path(tempfile.mkdtemp()))).convert("RGBA")
    f = Path(sys.argv[2] if len(sys.argv) > 2 else Path(__file__).parent / "photos") / f"souvenir-{cle}.webp"; im.resize((1520, 1140), Image.LANCZOS).save(f, quality=84, method=6); print(cle, f.stat().st_size // 1024, "Ko")
