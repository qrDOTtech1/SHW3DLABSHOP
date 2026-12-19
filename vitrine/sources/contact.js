// Formulaire de demande : le sujet change l'exemple, les liens de la page le choisissent d'avance (#contact-reparation…).
(function () {
  var D = document, $ = function (i) { return D.getElementById(i); }, f = $("demande"), m = f.elements.message, EX = {
    appareil: "Exemple : un boîtier à l'entrée qui affiche la température de la cave et m'alerte sur mon téléphone.", reparation: "Exemple : le clip du bac de mon lave-vaisselle a cassé, il mesure 4 cm environ.",
    impression: "Exemple : 20 supports de téléphone à mes couleurs, j'ai déjà le fichier.", site: "Exemple : je suis plombier à Vannes, mon site date et ne marche pas sur téléphone.",
    carte: "Exemple : 12 cartes pour mon équipe, avec un nom différent sur chacune.", autre: "Racontez, même en deux lignes." };
  function choisir(s) { if (!EX[s]) s = "autre"; f.elements.sujet.value = s; m.placeholder = EX[s]; }
  function aller(s, doux) { choisir(s); $("contact").scrollIntoView({ behavior: doux ? "smooth" : "instant" }); }
  f.addEventListener("change", function (e) { if (e.target.name === "sujet") choisir(e.target.value); if (e.target.type === "file") { var n = e.target.files.length; $("f-nom").textContent = n ? (n === 1 ? e.target.files[0].name : n + " fichiers ajoutés") : "Ajouter une photo, un croquis ou un fichier 3D"; } });
  D.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("[data-sujet]"); if (a) choisir(a.dataset.sujet); });
  function lire() { var h = /^#contact-(\w+)/.exec(location.hash); if (!h) return; if (h[1] === "souvenir") { aller("autre"); if (!m.value) m.value = "Un objet souvenir : "; } else aller(h[1]); }
  function faute(c) { var v = c.value.trim(), t = !v ? { message: "Dites-nous au moins en deux mots ce qu'il vous faut.", nom: "Il nous manque votre nom.", email: "Il nous faut votre email pour vous répondre." }[c.name] : c.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "Cet email semble incomplet." : ""; $("e-" + c.name).textContent = t; c.setAttribute("aria-invalid", !!t); return t; }
  ["message", "nom", "email"].forEach(function (n) { f.elements[n].addEventListener("input", function () { if (this.getAttribute("aria-invalid") === "true") faute(this); }); });
  f.addEventListener("submit", function (e) { e.preventDefault(); var k = ["message", "nom", "email"].filter(function (n) { return faute(f.elements[n]); }); if (k.length) { f.elements[k[0]].focus(); return; }
    if (location.protocol === "file:") { merci(); return; } envoyer(); });
  var arrive = Date.now();
  function envoyer() { var b = f.querySelector("[type=submit]"), d = new FormData(f), poids = 0; d.append("duree", Date.now() - arrive); [].forEach.call(f.elements.fichiers.files, function (x) { poids += x.size; }); $("e-envoi").textContent = "";
    if (f.elements.fichiers.files.length > 5 || poids > 10e6) { $("e-envoi").textContent = "Cinq fichiers et 10 Mo au maximum. Retirez-en un, ou envoyez-les par email."; return; } b.disabled = true; b.textContent = "Envoi en cours…";
    fetch("/api/demande", { method: "POST", body: d }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw Error(j.error || ""); merci(); }); }).catch(function (x) { $("e-envoi").textContent = (x.message && !/fetch|network/i.test(x.message) ? x.message : "L'envoi n'a pas abouti.") + " Votre message est toujours là : réessayez, ou écrivez à steven@shw3d.pro."; }).then(function () { b.disabled = false; b.textContent = "Envoyer ma demande"; }); }
  function merci() {
    $("merci-txt").textContent = "Merci " + f.elements.nom.value.trim() + ". On vous répond à " + f.elements.email.value.trim() + ", en général le jour même."; f.hidden = true; $("merci").hidden = false; $("merci").focus({ preventScroll: true }); $("contact").scrollIntoView({ behavior: "smooth", block: "start" }); }
  $("encore").onclick = function () { m.value = ""; f.elements.fichiers.value = ""; $("f-nom").textContent = "Ajouter une photo, un croquis ou un fichier 3D"; f.hidden = false; $("merci").hidden = true; choisir(base); m.focus(); };
  var base = $("contact").dataset.base || "autre"; choisir(base); lire(); addEventListener("hashchange", lire); if (/^#contact-/.test(location.hash)) addEventListener("load", function () { setTimeout(lire, 60); });
})();
