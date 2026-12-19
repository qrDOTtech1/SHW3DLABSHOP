"""Carte Bi Tag « Atelier Léa » pour la vue éclatée : vraie géométrie et vraies hauteurs du moteur (lu sans rien y écrire).
   python exporter_bitag.py <ATELIER-3D>"""
import sys, json, base64
from pathlib import Path
sys.dont_write_bytecode = True; sys.stdout.reconfigure(encoding="utf-8"); sys.path.insert(0, sys.argv[1])
import numpy as np
from atelier.produits import cartes_nfc as cn, cartes_nfc_modeles as mo
from atelier.boutique import shw3d as B
q = B.params_moteur(cn, mo, {"objet": "carte", "modele": "coiffure", "nom": "Atelier Léa", "ligne2": "Coiffure", "ligne3": "06 00 00 00 00", "lien": "https://shw3d.pro", "lien_verso": "https://shw3d.pro", "bi_tag": 1, "qr": 0,
    "couleurs_filament": {"fond": {"hex": "#1f5f3f"}, "accent": {"hex": "#c9a227"}}}); q.update(apercu=False)
ms = cn.generer(q); inf = ms[0].metadata["infos"]; b = np.array([x.bounds for x in ms]); c = (b[:, 0].min(0) + b[:, 1].max(0)) / 2; c[2] = b[:, 0, 2].min(); corps = []
for x in ms:
    x.merge_vertices(); v = np.round((x.vertices - c) * 100).astype("<i2"); v, inv = np.unique(v, axis=0, return_inverse=True); f = inv.reshape(-1)[x.faces]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; large = len(v) > 65535
    corps.append({"nom": x.metadata["nom"], "v": base64.b64encode(v.tobytes()).decode(), "i": base64.b64encode(f.astype("<u4" if large else "<u2").tobytes()).decode(), "g": large})
    print(x.metadata["nom"], x.bounds.round(2).tolist(), len(f))
(Path(__file__).parent / "modeles/carte_bitag.json").write_text(json.dumps({"couleurs": ["#1f5f3f", "#c9a227"], "corps": corps, "epaisseur": inf["reglages"]["epaisseur"]}), encoding="utf-8")
print(json.dumps(inf["nfc"], ensure_ascii=False)[:900], "centre", c)
