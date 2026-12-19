// Lecteur des petits films d'ouverture, montés sur un rythme de 120 battements par minute.
// o = { fin: battement de la frappe finale, duree: fin du film, coupes: changements de plan, cle: mémoire du jour (une date, rien d'autre), scene: nom de la scène 3D, tour(premier), debut(), apres() }
window.SHW_FILM = function (o) {
  var D = document, $ = function (i) { return D.getElementById(i); }, intro = $("intro"), plans = [].slice.call(intro.querySelectorAll(".plan")), TEMPO = .5, t0 = 0, vuA = 0, debutA = 0, anime = 0, deja = 0, premier = D.documentElement.dataset.premier;
  var S = window.S_FILM = SHW_SCENE(intro), ph = $("pl-hugo"), ps = $("pl-steven"), h0 = ps && [+ps.dataset.de, +ps.dataset.a], h1 = ph && [+ph.dataset.de, +ph.dataset.a]; S.temps = -1;
  function ordre() { if (ph) { var h = premier === "hugo" ? h0 : h1, s = premier === "hugo" ? h1 : h0; ph.dataset.de = h[0]; ph.dataset.a = h[1]; ps.dataset.de = s[0]; ps.dataset.a = s[1]; } if (o.tour) o.tour(premier); }
  ordre();
  function image() {
    // l'horloge du film : un blocage du navigateur ne fait pas sauter d'images, et le premier plan attend la 3D (4 s au plus)
    var n = performance.now(), ecart = n - vuA, b, f = null; vuA = n; if (!son && ecart > 80) t0 += ecart - 17;
    b = (n - t0) / 1000 / TEMPO; if (S.mode === "attente" && n - debutA < 4000 && b > .6) { t0 = n - .6 * 1000 * TEMPO; b = .6; } S.temps = b; if (b >= o.duree) { finir(); return; }
    plans.forEach(function (p) { var la = b >= +p.dataset.de && b < +p.dataset.a; p.classList.toggle("on", la); if (la && p.dataset.film !== undefined) f = p.dataset.film; });
    $("film").classList.toggle("on", f !== null); $("cf").className = "cf" + (f === null || S.mode !== "3d" ? "" : " on " + f); $("avancee").style.width = b / o.duree * 100 + "%"; anime = requestAnimationFrame(image);
  }
  function jouer() { cancelAnimationFrame(anime); if (deja && ph) { premier = premier === "hugo" ? "steven" : "hugo"; ordre(); } deja = 1; intro.classList.remove("fini"); if (o.debut) o.debut(); t0 = vuA = debutA = performance.now(); if (son) rythme(); image(); }
  function finir() {
    if (intro.classList.contains("fini")) return; var fo = intro.contains(D.activeElement) && D.activeElement.id !== "son"; cancelAnimationFrame(anime); S.temps = -1; plans.forEach(function (p) { p.classList.remove("on"); }); $("film").classList.remove("on"); $("cf").className = "cf"; intro.classList.add("fini"); taire();
    son = false; muet(); if (o.apres) o.apres(); if (fo) $("revoir").focus({ preventScroll: true });
  }
  $("passer").onclick = finir; D.querySelector(".saut").addEventListener("click", finir);
  function charger() { if (S.mode === "attente" && !S.t) S.lancer(S, o.scene); }   // intro déjà vue aujourd'hui : sa 3D ne se charge que si on la redemande
  $("revoir").onclick = function () { charger(); jouer(); $("passer").focus({ preventScroll: true }); };
  D.addEventListener("keydown", function (e) { if (e.key === "Escape") finir(); });

  /* ---- le son : une boucle originale, fabriquée par le navigateur, seulement si on la demande ---- */
  var son = false, ac = null, sortie = null;
  function muet() { $("son").setAttribute("aria-pressed", son); $("son").textContent = son ? "Couper le son" : "Avec le son"; }
  function taire() { if (sortie) { sortie.gain.cancelScheduledValues(ac.currentTime); sortie.gain.setTargetAtTime(0, ac.currentTime, .06); sortie = null; } }
  function rythme() {
    taire(); ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); var g = sortie = ac.createGain(), d = ac.currentTime + .03; g.gain.value = .5; g.connect(ac.destination);
    var bruit = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate), x = bruit.getChannelData(0); for (var i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    function frappe(t, f0, f1, dur, v, type) { var o = ac.createOscillator(), e = ac.createGain(); o.type = type || "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .6); e.gain.setValueAtTime(v, t); e.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(e).connect(g); o.start(t); o.stop(t + dur); }
    function souffle(t, dur, v, f, type) { var s = ac.createBufferSource(), h = ac.createBiquadFilter(), e = ac.createGain(); s.buffer = bruit; h.type = type || "highpass"; h.frequency.value = f; e.gain.setValueAtTime(v, t); e.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(h).connect(e).connect(g); s.start(t); s.stop(t + dur); }
    function basse(t, n, dur) { var o = ac.createOscillator(), h = ac.createBiquadFilter(), e = ac.createGain(); o.type = "sawtooth"; o.frequency.value = 55 * Math.pow(2, n / 12); h.type = "lowpass"; h.frequency.setValueAtTime(900, t); h.frequency.exponentialRampToValueAtTime(180, t + dur); e.gain.setValueAtTime(.28, t); e.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(h).connect(e).connect(g); o.start(t); o.stop(t + dur); }
    var LIGNE = [0, null, 0, 3, null, 0, 5, null, 0, null, 7, 5, null, 3, null, -2];
    for (var b = 0; b < o.fin; b += .5) { var t = d + b * TEMPO, n = LIGNE[(b * 2) % 16]; if (b % 2 === 0 || b % 4 === 2.5) frappe(t, 150, 42, .24, .95); if (b % 2 === 1) souffle(t, .17, .5, 1500, "bandpass"); souffle(t, .045, .16, 7000); if (n !== null) basse(t, n, .23); }
    o.coupes.forEach(function (b) { souffle(d + b * TEMPO, .28, .4, 3000); }); frappe(d + o.fin * TEMPO, 110, 28, 1.1, 1.1); souffle(d + o.fin * TEMPO, .29, .6, 800, "bandpass");
  }
  $("son").onclick = function () { son = !son; muet(); if (son) { deja = 0; charger(); jouer(); } else taire(); };

  /* ---- chargement ---- */
  S.lancer = function (Z, nom, retard) { Z.partir(retard); SHW_MOTEUR().then(function () { return SHW_SCENES[nom](Z); }).catch(function (e) { console.warn(e); Z.abandon("erreur 3D"); }); };
  // une fois par jour et par navigateur : on ne retient que la date. Stockage refusé : pas d'intro automatique, sinon elle reviendrait à chaque page
  var directe = S.mode === "2d" || location.hash.length > 1; if (!directe) try { var d = new Date(), jour = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); directe = localStorage.getItem(o.cle) === jour; if (!directe) { localStorage.setItem(o.cle, jour); directe = localStorage.getItem(o.cle) !== jour; } } catch (e) { directe = true; }
  if (!directe) { S.lancer(S, o.scene, performance.now()); var parti = false, go = function () { if (!parti) { parti = true; if (!intro.classList.contains("fini")) jouer(); } }; intro.classList.remove("fini"); if (o.debut) o.debut(); S.quand(go); setTimeout(go, 600); }   // 3D prête ou non, on n'attend pas plus
  if (S.raison === "animations réduites") { $("revoir").hidden = $("son").hidden = true; }
  S.finir = finir; return S;
};
