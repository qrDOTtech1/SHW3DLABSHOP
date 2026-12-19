// Outil gratuit : lien et QR code d'avis Google. Tout reste dans le navigateur, aucune requête.
import QR from "qrcode";
import { lienAvis, MOTIFS } from "./lien-avis.mjs";
const $ = (i) => document.getElementById(i), champ = $("lien"), mot = $("mot"), res = $("resultat"), ctl = $("controle"), oui = $("confirmer"); let tour = 0, adresseSvg = "";
const dire = (t, non) => { mot.textContent = t; mot.classList.toggle("non", Boolean(non)); champ.setAttribute("aria-invalid", String(Boolean(non))); };
champ.addEventListener("input", () => { tour++; res.hidden = ctl.hidden = true; dire("Le calcul se fait dans votre navigateur. Le lien collé ne nous est pas envoyé."); });
$("outil").addEventListener("submit", async (e) => {
  e.preventDefault(); const n = ++tour, r = lienAvis(champ.value);
  if (!r.lien) { res.hidden = ctl.hidden = true; dire(MOTIFS[r.motif], true); champ.focus(); return; }
  const o = { errorCorrectionLevel: "M", margin: 4, color: { dark: "#000000", light: "#ffffff" } };
  try {
    const [png, svg] = await Promise.all([QR.toDataURL(r.lien, { ...o, width: 1600 }), QR.toString(r.lien, { ...o, type: "svg" })]);
    if (n !== tour) return;
    if (adresseSvg) URL.revokeObjectURL(adresseSvg); adresseSvg = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    $("image").src = png; $("png").href = png; $("svg").href = adresseSvg; $("essayer").href = r.lien; $("sortie").textContent = r.lien; $("copier").textContent = "Copier le lien";
    res.hidden = Boolean(r.aVerifier); ctl.hidden = !r.aVerifier; oui.disabled = true; $("verifier").href = r.lien;
    dire(r.aVerifier ? "Lien retrouvé. Il reste à le vérifier." : "C'est prêt. Le lien collé est resté dans votre navigateur.");
  } catch { if (n === tour) dire("Le QR code n'a pas pu être créé. Rechargez la page et réessayez.", true); }
});
$("verifier").addEventListener("click", () => { oui.disabled = false; });
oui.addEventListener("click", () => { ctl.hidden = true; res.hidden = false; dire("C'est prêt. Le lien collé est resté dans votre navigateur."); $("png").focus(); });
$("copier").addEventListener("click", async () => {
  const b = $("copier"); try { await navigator.clipboard.writeText($("sortie").textContent); b.textContent = "Lien copié"; }
  catch { getSelection().selectAllChildren($("sortie")); b.textContent = "Lien sélectionné : copiez-le"; }
});
