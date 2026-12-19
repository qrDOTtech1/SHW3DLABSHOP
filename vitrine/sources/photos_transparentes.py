"""Photos produits détourées (fond transparent), faites par le moteur 3DLAB : python photos_transparentes.py <ATELIER-3D> <sortie> [k/n]
Rien n'est écrit dans ATELIER-3D : le cache de rendu est redirigé."""
import sys, tempfile, traceback
from pathlib import Path
sys.dont_write_bytecode = True; sys.stdout.reconfigure(encoding="utf-8"); sys.path.insert(0, sys.argv[1])
from atelier.produits import cartes_nfc as cn, cartes_nfc_modeles as mo
from atelier import rendu_boutique as RB
from atelier.boutique import shw3d as B
from PIL import Image
out = Path(sys.argv[2]); out.mkdir(exist_ok=True); tmp = Path(tempfile.mkdtemp())
k, n = (int(x) for x in (sys.argv[3] if len(sys.argv) > 3 else "0/1").split("/"))
NOIR, BLANC, CREME, BORD, OR, ORANGE, ANTH, NUIT, SAPIN = "#1d1d1f", "#f4f2ee", "#efe6d2", "#6d1f2c", "#c9a227", "#f26b1d", "#3a3d42", "#1f2a44", "#1f5f3f"
T = lambda nom, l2="", l3="06 00 00 00 00": {"nom": nom, "ligne2": l2, "ligne3": l3}
L = [  # clé, objet, modèle, textes, couleurs, vue, réglages en plus
  ("presentoir", "presentoir", "restaurant", T("Le Bistrot du Port"), (CREME, BORD), "trois_quarts", {}),
  ("presentoir-instagram", "presentoir", "fleuriste", T("Fleurs de Saison"), (BLANC, "#7d9a6f"), "trois_quarts", {"variante": "instagram"}),
  ("presentoir-rdv", "presentoir", "coiffure", T("Salon Élégance"), (NOIR, OR), "trois_quarts", {"variante": "rdv"}),
  ("presentoir-wifi", "presentoir", "commerce", T("La Boutique"), (BLANC, "#ff6f61"), "trois_quarts", {"variante": "wifi"}),
  ("carte-pro", "carte", "mecanique", T("Garage Ouest", "Mécanique auto", "05 00 00 00 00"), (ORANGE, ANTH), "trois_quarts", {}),
  ("bi-tag", "carte", "coiffure", T("Atelier Léa", "Coiffure"), (SAPIN, OR), "dos", {"bi_tag": 1}),
  ("bi-tag-recto", "carte", "coiffure", T("Atelier Léa", "Coiffure"), (SAPIN, OR), "trois_quarts", {"bi_tag": 1}),
  ("essentiel", "carte", "tech", T("Studio Thomas", "Développement"), ("#1f6feb", "#1f6feb"), "trois_quarts", {"unicolore": 1}),
  ("porte-cle", "porte_cle", "coiffure", T("Léa"), ("#c0603a", CREME), "trois_quarts", {}),
  ("porte-cle-btp", "porte_cle", "btp", T("Ouest"), ("#f5c400", NOIR), "trois_quarts", {}),
  ("porte-cle-goutte", "porte_cle", "sante", T("Sophie"), ("#2fa39a", BLANC), "trois_quarts", {}),
  ("porte-cle-hexagone", "porte_cle", "mecanique", T("Ouest"), (ORANGE, ANTH), "trois_quarts", {}),
  ("porte-cle-bi-tag", "porte_cle", "commerce", T("Léa"), ("#00b4b0", BLANC), "dos", {"bi_tag": 1}),
  ("support", "support", "restaurant", T("Chez Marius", "Cuisine de saison"), (CREME, BORD), "trois_quarts", {}),
  ("support-btp", "support", "btp", T("Rénov Ouest", "Électricité"), ("#f5c400", NOIR), "trois_quarts", {}),
  ("carte-btp", "carte", "btp", T("Rénov Ouest", "Électricité"), ("#f5c400", NOIR), "trois_quarts", {}),
  ("carte-qr", "carte", "commerce", T("Petite Boutique", "Mode · Cadeaux"), ("#ff6f61", BLANC), "trois_quarts", {}),
  ("carte-qr-dos", "carte", "commerce", T("Petite Boutique", "Mode · Cadeaux"), ("#ff6f61", BLANC), "dos", {"qr": 1, "sans_nfc": 1}),
  ("aimantee", "carte", "outil_aimant", T("Plomberie Ouest", "Dépannage"), (BLANC, "#1f6feb"), "trois_quarts", {"outil": "aimant"}),
  ("peigne", "carte", "outil_peigne", T("Atelier Léa", "Coiffure · Barbier"), (NUIT, OR), "trois_quarts", {"outil": "peigne"}),
  ("regle", "carte", "outil_regle", T("Rénov Ouest", "Menuiserie"), ("#f5c400", NOIR), "trois_quarts", {"outil": "regle"}),
  ("jauge", "carte", "outil_jauge", T("Garage Ouest", "Mécanique"), ("#8a8d91", NOIR), "trois_quarts", {"outil": "jauge"}),
  ("pied", "carte", "outil_pied", T("Garage Ouest", "05 00 00 00 00", ""), (ORANGE, NOIR), "trois_quarts", {"outil": "pied"}),
  ("denudeur", "carte", "outil_denudeur", T("Élec Ouest", "06 00 00 00 00", ""), (BLANC, "#1f6feb"), "trois_quarts", {"outil": "denudeur"}),
] + [("metier-" + m, "carte", m, T(*t), None, "dessus", {}) for m, t in {
  "coiffure": ("Atelier Léa", "Coiffure · Barbier"), "mecanique": ("Garage Ouest", "Mécanique auto"), "avocat": ("Maître Claire", "Avocate"), "immobilier": ("Agence du Port", "Conseil immobilier"),
  "restaurant": ("Chez Marius", "Cuisine de saison"), "btp": ("Rénov Ouest", "Électricité"), "sante": ("Cabinet Sophie", "Kinésithérapie"), "photo": ("Studio Inès", "Photographe"),
  "coach": ("Coach Karim", "Coach sportif"), "tech": ("Studio Thomas", "Développement"), "fleuriste": ("Rose & Sauge", "Artisan fleuriste"), "architecte": ("Atelier Camille", "Architecture"), "commerce": ("Petite Boutique", "Mode · Cadeaux")}.items()]
SEULES = sys.argv[4].split(",") if len(sys.argv) > 4 else None   # liste de clés, sinon tout
for cle, objet, modele, t, cols, vue, plus in [x for x in L if not SEULES or x[0] in SEULES][k::n]:
    f = out / f"{cle}.webp"
    if f.exists() and f.read_bytes()[-1:] and int.from_bytes(f.read_bytes()[4:8], "little") + 8 == f.stat().st_size: continue
    try:
        cols = cols or tuple(c[1] for c in mo.MODELES[modele]["couleurs"])
        d = {"objet": objet, "modele": modele, **t, "lien": "https://shw3d.pro", "qr": 0, "couleurs_filament": {"fond": {"hex": cols[0]}, "accent": {"hex": cols[1]}}, **plus}
        if objet == "presentoir": d.pop("ligne2"); d.pop("ligne3"); d.pop("qr")
        if plus.get("bi_tag"): d["lien_verso"] = "https://shw3d.pro"
        q = B.params_moteur(cn, mo, d)
        if objet == "presentoir": q["monte"] = 1
        ms = cn.generer(q); ms, c2, coupe = cn.pour_photo(ms, list(cols))
        im = Image.open(RB.rendre(ms, c2, vue=vue, fond="transparent", taille=(2240, 1680), coupe_z=coupe, dossier=tmp, finitions=["soie" if c == OR else "pla" for c in c2])).convert("RGBA")
        im.resize((1520, 1140), Image.LANCZOS).save(f, quality=84, method=6); print(cle, "ok", f.stat().st_size // 1024, "Ko", flush=True)
    except Exception as e: print(cle, "ECHEC", type(e).__name__, str(e)[:300], flush=True)
