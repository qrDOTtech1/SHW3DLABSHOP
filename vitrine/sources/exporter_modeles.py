"""Exporte la VRAIE géométrie imprimable (moteur SHW 3DLAB, lu sans rien y écrire) en binaire compact pour le web.
   python exporter_modeles.py <ATELIER-3D> <dossier de sortie>
Format d'un corps : positions int16 (centièmes de mm) + indices uint16/uint32, décrits dans modeles.json."""
import sys, json, base64, time
from pathlib import Path
sys.dont_write_bytecode = True
sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, sys.argv[1])
import numpy as np
from atelier.produits import cartes_nfc as cn, cartes_nfc_modeles as mo

VOULU = {
  "carte":      ("carte", "restaurant", {}),
  "carte_meca": ("carte", "mecanique", {"nom": "Garage Ouest"}),
  "presentoir": ("presentoir", "restaurant", {"nom": "Le Bistrot du Port", "ligne2": cn.VARIANTES["avis"][1], "ligne3": "", "monte": 1}),
  "porte_cle":  ("porte_cle", "coiffure", {"nom": "Léa"}),
}
sortie = Path(sys.argv[2]); sortie.mkdir(exist_ok=True)
for cle, (objet, modele, plus) in VOULU.items():
    t = time.time()
    m = mo.MODELES[modele]
    q = mo.appliquer({"objet": objet, **m["exemple"], "lien": "https://shw3d.pro", **{k: v for k, v in plus.items() if k in ("nom", "ligne2", "ligne3")}}, modele, cn.defauts(objet))
    q.update(apercu=False, **plus)
    try:
        ms = cn.generer(q)
    except Exception as e:
        print(cle, "ECHEC", e); continue
    inf = ms[0].metadata["infos"]
    b = np.array([x.bounds for x in ms]); c = (b[:, 0].min(0) + b[:, 1].max(0)) / 2; c[2] = b[:, 0, 2].min()
    corps = []
    for x in ms:
        x.merge_vertices()
        v = np.round((x.vertices - c) * 100).astype("<i2")
        v, inv = np.unique(v, axis=0, return_inverse=True); f = inv.reshape(-1)[x.faces]
        f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
        large = len(v) > 65535
        corps.append({"nom": x.metadata["nom"], "v": base64.b64encode(v.tobytes()).decode(),
                      "i": base64.b64encode(f.astype("<u4" if large else "<u2").tobytes()).decode(), "g": large})
    d = {"couleurs": [k[1] for k in m["couleurs"]], "corps": corps, "couche": inf["reglages"].get("hauteur_couche"),
         "epaisseur": inf["reglages"]["epaisseur"]}
    (sortie / f"{cle}.json").write_text(json.dumps(d), encoding="utf-8")
    print(cle, f"{time.time()-t:.1f}s", [(len(x.vertices), len(x.faces), x.bounds.round(2).tolist()) for x in ms], (sortie / f"{cle}.json").stat().st_size // 1024, "Ko")
    print("   ", {k: v for k, v in inf.items() if k not in ("reglages", "impression", "remarques")}.__str__()[:900])
    print("   impression", str(inf["impression"])[:900]); print("   rem", str(inf.get("remarques"))[:400])
