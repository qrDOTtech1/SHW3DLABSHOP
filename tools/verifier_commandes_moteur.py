#!/usr/bin/env python
"""Passe dans le VRAI moteur 3DLAB les commandes d'essai du test de fabrication : chaque article doit être fabricable.

    PARITE_SORTIE=<dossier> npx vitest run tests/fabrication.test.ts        -> <dossier>/commandes.json
    python tools/verifier_commandes_moteur.py <dossier>/commandes.json [filtre]

N'imprime rien, n'envoie rien. Variable : SHW3DLAB_PATH (défaut ../ATELIER-3D)."""
import json
import os
import sys
import time
from pathlib import Path

sys.stdout.reconfigure(encoding="utf8")
sys.path.insert(0, os.environ.get("SHW3DLAB_PATH") or str(Path(__file__).resolve().parents[2] / "ATELIER-3D"))
from atelier.boutique import shw3d as B  # noqa: E402
from atelier.produits import cartes_nfc as cn, cartes_nfc_modeles as mo  # noqa: E402


def main() -> int:
    cas = json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))
    filtre, vus, rates = (sys.argv[2] if len(sys.argv) > 2 else ""), set(), 0
    for nom, d in cas.items():
        if filtre not in nom:
            continue
        for art, n, libelle in B.articles(d, 1):
            cle = json.dumps(art, sort_keys=True)
            if cle in vus:
                continue
            vus.add(cle)
            t = time.time()
            try:
                ms = cn.generer(B.params_moteur(cn, mo, art))
                inf = ms[0].metadata["infos"]
                pb = [] if all(m.is_watertight for m in ms) else ["maillage ouvert"]
                if art.get("qr") and not inf.get("qr") and art.get("outil") not in ("jauge", "pied") and not art.get("bi_tag"):   # la puce seule suffit
                    pb.append("QR demandé mais absent")
                pb += [r for r in inf["remarques"] if "incomplets" in r] + B.a_reprendre(inf)
            except Exception as e:
                pb = [f"REFUS : {e}"]
            rates += bool(pb)
            print(f"{'ECHEC' if pb else 'ok   '} {nom} / {libelle} x{n} ({time.time() - t:.1f} s) {' ; '.join(pb)}", flush=True)
    print(f"{rates} article(s) en échec sur {len(vus)}")
    return 1 if rates else 0


if __name__ == "__main__":
    sys.exit(main())
