"""Boitiers peaufines (SHW3D-MARCHE/appareils) -> maillages web : python exporter_appareils.py"""
import json, base64, sys
from pathlib import Path
import numpy as np, trimesh
sys.stdout.reconfigure(encoding="utf-8")
ici = Path(__file__).resolve().parent; A = ici.parents[1] / "appareils"
def gravure(cle, d):
    """Fonds des gravures du logo (triangles, repère de la base) : teintés en orange sur les images."""
    import numpy as np, trimesh
    base = trimesh.load(Path(__file__).resolve().parents[2] / "appareils" / cle / "base.stl", force="mesh"); c, n = base.triangles_center, base.face_normals
    if cle == "apex":
        N = np.array([0.0, .99886309, -.04767087]); k = (n @ N > .995) & (abs(c @ N - (73.534 - .6)) < .06); ep = np.tile(N * .03, (len(c), 3, 1))
        D = np.array([0.0, -.99886274, .04767828]); u, v = c[:, 0], c[:, 2]   # dos : SHW puis APEX, sans la grille a carres
        zone = ((u > 35.5) & (u < 95.7) & (v > 10.6) & (v < 27.5)) | ((u > 46.3) & (u < 85.6) & (v > .4) & (v < 10.6)); kd = (n @ D > .995) & (abs(c @ D - (28.867 - .5)) < .06) & zone; ep[kd] = D * .03; print("  dont dos", int(kd.sum()), c[kd].min(0).round(1), c[kd].max(0).round(1)); k = k | kd
    else:
        N = np.array([0.0, 0, -1]); k = (n @ N > .995) & (abs(c[:, 2] - .6) < .06) & (c[:, 1] > -.5) & (c[:, 1] < 7.5) & (abs(c[:, 0]) < 21); ep = np.tile(N * .03, (len(c), 3, 1))
    print(cle, "triangles de gravure", int(k.sum())); return [round(float(x), 2) for x in (base.triangles[k] + ep[k]).ravel()]

for cle in ("apex", "homedeck"):
    d = json.loads((ici / f"appareil-{cle}.json").read_text(encoding="utf-8")); corps = []
    for f in d["fichiers"]:
        m = trimesh.load(A / cle / f, force="mesh"); m.merge_vertices(); v, inv = np.unique(np.round(m.vertices * 100).astype("<i2"), axis=0, return_inverse=True); t = inv.reshape(-1)[m.faces]
        t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; corps.append({"nom": f, "v": base64.b64encode(v.tobytes()).decode(), "i": base64.b64encode(t.astype("<u4").tobytes()).decode(), "g": True}); print(cle, f, len(v), len(t))
    (ici / "modeles" / f"{cle}.json").write_text(json.dumps({"couleurs": [], "epaisseur": 0, "corps": corps, "matrices": d["matrices"], "ecran": d["ecran"], "bouton": d.get("bouton"), "led": d.get("led"), "gravure": gravure(cle, d)}), encoding="utf-8")
