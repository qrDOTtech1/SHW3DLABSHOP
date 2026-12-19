"""Pictogrammes et motifs du moteur 3DLAB -> polygones SVG (mm, Y vers le haut)."""
import sys, json
sys.dont_write_bytecode = True; sys.path.insert(0, sys.argv[1])
from atelier.produits import cartes_nfc as cn
d = {}
for k in ("toque", "ciseaux", "garage", "balance", "casque", "fleur", "appareil_photo", "haltere", "sac", "puce", "maison", "equerre", "coeur_pouls"):
    p, _ = cn._logo_net("picto", k, 11.0, 128, False)
    p = p.simplify(0.02)
    d[k] = [[[ [round(x, 2), round(y, 2)] for x, y in a.coords[:-1]] for a in (g.exterior, *g.interiors)] for g in getattr(p, "geoms", [p])]
    print(k, [round(v, 1) for v in p.bounds], sum(len(r) for g in d[k] for r in g))
open("modeles/pictos.json", "w").write(json.dumps(d, separators=(",", ":")))
