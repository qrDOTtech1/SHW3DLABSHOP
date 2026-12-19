"""Mise en page du moteur 3DLAB -> modeles/gabarits-*.json, rejouee dans le navigateur par compose.js.

    python exporter_gabarits.py C:/.../ATELIER-3D        (lecture seule ; lancer avec le python de DAVINBOT-V2)

On n'exporte que des REGLAGES et les dessins faits par nous (formes, pictogrammes, souvenirs). Jamais de contour de
lettre : les polices Windows ne se publient pas, seules des mesures (chasse, hauteur et largeur de chaque lettre) sont reprises pour que l'ecriture
libre de remplacement prenne exactement la meme place. Motifs et outils : calcules par motifs.js et compose.js.
"""
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])
import numpy as np  # noqa: E402
from atelier.boutique import shw3d  # noqa: E402,F401  (verifie que le moteur est complet)
from atelier.noyau.logo import monogramme_polygone  # noqa: E402
from atelier.noyau.marque_pages import _police  # noqa: E402
from atelier.produits import cartes_nfc as cn, cartes_nfc_modeles as mo, cartes_nfc_souvenir as so, pictos as pic  # noqa: E402

ICI = Path(__file__).resolve().parent
SORTIE = ICI.parent / "modeles"
TOL = 0.03                                   # mm : rien de visible, deux a cinq fois moins de points
LATIN = [chr(c) for c in range(33, 127)] + [chr(c) for c in range(161, 256)] + list("ŒœŸ‘’“”–—…•€")
catalogue = json.loads((ICI.parents[2] / "src/lib/nfc-moteur.json").read_text(encoding="utf8"))


def geoms(g):
    return [x for x in getattr(g, "geoms", [g]) if not x.is_empty and x.geom_type == "Polygon"]


def polys(g, tol=TOL, k=1, n=2):
    f = lambda v: round(float(v) * k, n) if n else int(round(float(v) * k))
    g = g.simplify(tol)
    return [[[[f(x), f(y)] for x, y in a.coords[:-1]] for a in (p.exterior, *p.interiors)] for p in geoms(g)]


def ecrire(nom, d):
    f = SORTIE / f"gabarits-{nom}.json"
    f.write_text(json.dumps(d, separators=(",", ":"), ensure_ascii=False), encoding="utf8")
    print(f.name, round(f.stat().st_size / 1024, 1), "Ko")


class Trace:
    """Remplace les solides du moteur : note les profils extrudes au lieu de les construire."""

    def __init__(self, t=None, p=None, l=0.0, axe="x", x=0.0, y=0.0):
        self.o = {"t": t, "p": p, "l": l, "axe": axe, "x": x, "y": y}

    def translate(self, d):
        o = self.o
        return Trace(o["t"], o["p"], o["l"], o["axe"], o["x"] + d[0], o["y"] + d[1])

    def __xor__(self, _): return self
    def __sub__(self, _): return self
    def __add__(self, _): return self
    def is_empty(self): return False


def capter(fn):
    """Appelle fn() avec les outils 3D remplaces -> (retour, groupes d'unions : matiere d'abord, creux ensuite)."""
    avant = {k: getattr(cn, k) for k in ("_profil_yz", "_profil_xz", "_prisme", "_union", "_plaque")}
    unions = []

    def union(s):
        unions.append([x.o for x in s if x.o["p"]])
        return Trace()
    prof = lambda t: lambda p, *a: Trace(t, polys(p), a[0] if t == "yz" else [a[0], a[1]], "x")
    cn._profil_yz, cn._profil_xz, cn._union = prof("yz"), prof("xz"), union
    cn._prisme = lambda *a: Trace()
    cn._plaque = lambda c, e, *a: (Trace(), c)
    try:
        return fn(), unions
    finally:
        for k, v in avant.items():
            setattr(cn, k, v)


def solides(groupe):
    return [{"plan": o["t"], "poly": o["p"][0], "l": o["l"], **({"x": round(o["x"], 2)} if o["x"] else {})} for o in groupe]


# ------------------------------------------------------------------ reglages par objet et par modele
def reglages_modeles(objet):
    base = cn.defauts(objet)
    out = {}
    for cle in catalogue["modeles"]:
        q = mo.appliquer({"objet": objet}, cle, base)
        q = {k: v for k, v in q.items() if k != "modele" and base.get(k, "?") != v}
        propre = mo.tous()[cle].get(objet, {})
        impose = [k for k in mo.IDENTITE if k in propre]          # ce que le modele impose malgre l'identite du client
        for k in mo.IDENTITE:
            if k not in impose:
                q.pop(k, None)
        out[cle] = {"q": q, **({"impose": impose} if impose else {})}
    for k in ("nom", "ligne2", "ligne3", "lien"):
        base.pop(k, None)
    return {"defauts": base, "modeles": out}


def support():
    d = reglages_modeles("support")
    d["supports"] = {}
    for f, (_, w, h, r) in cn.FORMATS.items():
        if w is None:
            continue
        for ori in ("paysage", "portrait"):
            q = cn.reglages({"objet": "support", "format": f, "orientation": ori})
            pl, u = capter(lambda: cn._plan_support(q, []))
            W, D = pl["dims"]
            d["supports"][f"{f}|{ori}"] = {"w": round(W, 2), "d": round(D, 2), "t": q["tablette"], "e": pl["e"], "coins": 6.0,
                                           "h": pl["info"]["hauteur_mm"], "corps": solides(u[0]), "creux": solides(u[1]),
                                           "cartes": {**pl["info"]["cartes"], "bas": [round(float(x), 2) for x in pl["info"]["cartes"]["bas"]]}}
    return d


def presentoir():
    d = reglages_modeles("presentoir")
    d["variantes"] = {k: {"phrase": v[1], "etoiles": v[2]} for k, v in cn.VARIANTES.items()}
    d["plaques"] = {}
    for k, (_, w, h) in cn.PLAQUES.items():
        q = cn.reglages({"objet": "presentoir", "plaque": k})
        prof = []
        yz = cn._profil_yz
        cn._profil_yz = lambda p, l: prof.append((polys(p)[0], round(l, 2))) or yz(p, l)
        try:
            _, si = cn._socle(q, w, h, q["epaisseur"])
        finally:
            cn._profil_yz = yz
        d["plaques"][k] = {"w": w, "h": h, "socle": {"profil": prof[0][0], "largeur": prof[0][1], "fente": prof[1][0], "largeur_fente": prof[1][1],
                                                    "profondeur": si["profondeur_mm"], "hauteur": si["hauteur_mm"]}}
    d["socle_angle"], d["socle_cache"] = cn.SOCLE_ANGLE, cn.SOCLE_CACHE
    return d


def souvenir():
    """Le dessin du recto sans les lettres ; chaque ligne garde sa regle (place, largeur, capitales max et min)."""
    d = {"defauts": reglages_modeles("carte")["defauts"], "modeles": {}}
    d["defauts"] = {k: v for k, v in cn.defauts("souvenir").items() if k not in ("nom", "ligne2", "ligne3", "lien")}

    def page(cle, nom):
        f = so._Feuille(None, cn.POLICE_MIN, {})
        lignes = []

        def texte(t, y, largeur, cap_max, cap_min, police, x=0.0, ancre="c"):
            lignes.append({"t": t, "y": y, "l": largeur, "max": cap_max, "min": cap_min, "p": police, "x": x, "a": ancre})
        f.texte = texte
        so._DESSINS[cle](f, {"nom": nom, "ligne2": "@2", "ligne3": "@3", "police": 1, "police2": 2})
        return {"dessin": polys(cn._propre(so.unary_union(f.dessin), 0.2, 0.3)), "lignes": lignes}
    for cle, m in so.MODELES.items():
        o = {"contour": polys(so.contour(cle))[0][0], "trou": so.trou(cle), "q": cn._souvenir(cle), **page(cle, "@nom")}
        for k in m["exemple"]:
            o["q"].pop(k, None)
        if cle == "mariage":                                  # deux prenoms : deux lignes et un « & » entre deux filets
            o["duo"] = page(cle, "@a & @b")
        d["modeles"][cle] = o
    return d


def communs():
    """Constantes, pictogrammes (plus grand cote = 1, en milliemes) et chasses des polices (centiemes de capitale)."""
    d = {k.lower(): getattr(cn, k) for k in ("CAP_NOM_MIN", "CAP_MIN", "CAP_CARTE", "CAP_VERSO_MIN", "ESPACE_LETTRES", "POLICE_MIN", "LOGO_MIN",
                                             "ICONE_MIN", "EP_VERSO", "EP_MIN", "FILS", "JAUGE", "BRAILLE", "FORMATS", "FORMES")}
    d["motifs"] = list(cn._motifs())
    d["pictos"] = {}
    for k in pic.PICTOS:
        d["pictos"][k] = polys(pic.picto(k), 0.0016, 1000, 0)
    m = monogramme_polygone(100.0)
    x0, y0, x1, y1 = m.bounds
    m = cn.affinity.scale(cn._centrer(m), 1 / max(x1 - x0, y1 - y0), 1 / max(x1 - x0, y1 - y0), origin=(0, 0))
    d["pictos"]["monogramme"] = polys(m, 0.0012, 1000, 0)
    d["lettres"] = "".join(LATIN)
    d["ext"] = {}                                             # lettres d'Europe centrale que la police sait imprimer
    d["chasses"], d["h_reel"], d["boites"], d["cotes"] = {}, {}, {}, {}      # h_reel : hauteur dessinee du H / hauteur annoncee par la police
    for p in cn.polices_permises():
        chemin = cn._chemin_police(p)
        jeu, cmap, em = _police(chemin)
        cap = cn._capitale(chemin)
        d["ext"][p] = "".join(chr(c) for c in range(0x100, 0x180) if c in cmap and chr(c) not in LATIN)
        a = lambda c: round(jeu[cmap[ord(c)]].width / cap * 1000) if ord(c) in cmap else 0
        d["h_reel"][p] = round(cn._glyphe(jeu, cmap[ord("H")]).bounds[3] / cap, 4)
        d["chasses"][p] = [a(" ") or round(em / 3 / cap * 1000)] + [a(c) for c in LATIN]
        if "fonts" in str(chemin).lower().replace("\\", "/").split("/")[-2]:      # police Windows : bas et haut, puis gauche et droite de chaque lettre (centiemes)
            b = [cn._glyphe(jeu, cmap[ord(c)]).bounds if ord(c) in cmap else (0, 0, 0, 0) for c in LATIN]
            d["boites"][p] = [round(v / cap * 100) for x in b for v in (x[1], x[3])]
            d["cotes"][p] = [round(v / cap * 100) for x in b for v in (x[0], x[2])]
    return d


if __name__ == "__main__":
    ecrire("communs", communs())
    ecrire("carte", reglages_modeles("carte"))
    ecrire("porte_cle", reglages_modeles("porte_cle"))
    ecrire("support", support())
    ecrire("presentoir", presentoir())
    ecrire("souvenir", souvenir())
