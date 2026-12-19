// La page complète (textes, photos, liens, prix) est déjà là : la 3D ne fait que remplacer des images, scène par scène.
(function () {
  var q = new URLSearchParams(location.search);
  function empeche() {
    if (q.has("2d")) return "demandé";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return "animations réduites";
    if (navigator.connection && navigator.connection.saveData) return "économie de données";
    var g = document.createElement("canvas").getContext("webgl2"); if (!g) return "3D non gérée";
    var i = g.getExtension("WEBGL_debug_renderer_info"), n = i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : "", l = g.getExtension("WEBGL_lose_context"); if (l) l.loseContext();
    return /swiftshader|llvmpipe|basic render/i.test(n) ? "pas de carte graphique" : "";
  }
  var non = empeche();
  /** Interrupteur d'une scène : « attente » (image 2D), puis « 3d » si elle est prête en 13 s, sinon « 2d » pour de bon. */
  window.SHW_SCENE = function (el) {
    var S = { mode: "attente", raison: "", cbs: [], t: 0 }, m;
    S.dire = function (x, r) { S.mode = x; S.raison = r || ""; el.dataset.mode = x; S.cbs.forEach(function (f) { f(x); }); };
    S.partir = function (d) { S.t = performance.now() - (d || 0); m = setTimeout(function () { S.abandon("3D pas prête au bout de 13 secondes"); }, Math.max(0, 13000 - (d || 0))); };
    S.pret = function () { if (S.mode !== "attente") return; clearTimeout(m); S.delai = Math.round(performance.now() - S.t); S.dire("3d"); };
    S.abandon = function (r) { if (S.mode === "2d") return; clearTimeout(m); S.dire("2d", r); };
    S.quand = function (f) { S.cbs.push(f); if (S.mode !== "attente") f(S.mode); };
    if (non) S.abandon(non); else el.dataset.mode = "attente"; return S;
  };
  /** Charge le moteur 3D une seule fois, quand la page est affichée. */
  var promesse; window.SHW_MOTEUR = function () { return promesse || (promesse = new Promise(function (ok, ko) {
    function go() { (window.requestIdleCallback || setTimeout)(function () { var m = document.getElementById("moteur3d"); if (m.dataset.src) { import(m.dataset.src).then(ok, ko); return; } var s = document.createElement("script");
      s.src = URL.createObjectURL(new Blob([document.getElementById("moteur3d").textContent], { type: "text/javascript" })); s.onload = ok; s.onerror = ko; document.body.appendChild(s); }, { timeout: 400 }); }
    if (document.readyState === "complete") go(); else addEventListener("load", go); })); };
})();
