#!/usr/bin/env python
"""Compare la regle du site (legibilite) au VRAI moteur 3DLAB, sur des textes tires au hasard autour de la limite.

    TEXTES_SORTIE=<fichier.json> npx vitest run tests/textes.test.ts
    python tools/verifier_textes_moteur.py <fichier.json> [part] [nombre de parts] [--tout]

Echec (code 1) si un seul texte accepte par le site est refuse par le moteur. N'imprime rien, n'envoie rien."""
import json
import os
import sys
from collections import Counter
from pathlib import Path

sys.stdout.reconfigure(encoding="utf8", line_buffering=True)
sys.path.insert(0, os.environ.get("SHW3DLAB_PATH") or str(Path(__file__).resolve().parents[2] / "ATELIER-3D"))
from atelier.boutique import shw3d as B  # noqa: E402
from atelier.produits import cartes_nfc as cn, cartes_nfc_modeles as mo  # noqa: E402


def main() -> int:
    part, n = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (0, 1)
    c = Counter()
    for x in json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))[part::n]:
        site = not x["refus"]
        if not site and "--tout" not in sys.argv:          # seuls les textes ACCEPTES peuvent donner une commande infabricable
            c["refuse par le site (non verifie)"] += 1
            continue
        try:
            pb = cn.controler(B.params_moteur(cn, mo, x["reglages"]))["bloquants"]
        except ValueError as e:
            pb = [str(e)]
        c[("accepte" if site else "refuse") + " / " + ("refuse par le moteur" if pb else "fabrique")] += 1
        if site and pb:
            r = x["reglages"]
            print("ECHEC", x["cas"], "|", r["nom"], "|", r["ligne2"], "|", r["ligne3"], "|", r["police"], "|", pb[0][:110])
    print(json.dumps(dict(c), ensure_ascii=False))
    return 1 if c["accepte / refuse par le moteur"] else 0


if __name__ == "__main__":
    sys.exit(main())
