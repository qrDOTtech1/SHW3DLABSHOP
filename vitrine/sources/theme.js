// Sombre par défaut, clair au choix ; appliqué avant le premier affichage, donc sans éclair blanc.
(function () {
  var h = document.documentElement, t = "sombre"; try { t = localStorage.getItem("theme") === "light" ? "clair" : t; /* même réglage que le reste du site */ } catch (e) { /* stockage refusé */ }
  h.dataset.theme = t === "clair" ? "clair" : "sombre";
  // qui passe en premier : Hugo a la premiere visite, puis chacun son tour
  var q = "hugo"; try { q = sessionStorage.getItem("shw-premier"); if (!q) { q = localStorage.getItem("shw-premier") === "hugo" ? "steven" : "hugo"; localStorage.setItem("shw-premier", q); sessionStorage.setItem("shw-premier", q); } } catch (e) { q = "hugo"; } h.dataset.premier = q;
  function dire() { var b = document.getElementById("theme"); if (b) b.setAttribute("aria-label", h.dataset.theme === "clair" ? "Passer en mode sombre" : "Passer en mode clair"); }
  addEventListener("DOMContentLoaded", function () { dire();
    var bt = document.getElementById("theme"); if (bt) bt.onclick = function () { h.dataset.theme = h.dataset.theme === "clair" ? "sombre" : "clair"; dire(); try { localStorage.setItem("theme", h.dataset.theme === "clair" ? "light" : "dark"); } catch (e) { /* stockage refusé */ } };
    var m = document.getElementById("menu"); if (!m) return;
    document.addEventListener("click", function (e) { if (!e.target.closest("#menu") || e.target.closest("#menu a")) m.open = false; });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && m.open) { var d = m.contains(document.activeElement); m.open = false; if (d) m.querySelector("summary").focus(); } });
    m.addEventListener("focusout", function (e) { if (e.relatedTarget && !m.contains(e.relatedTarget)) m.open = false; });
  });
})();
