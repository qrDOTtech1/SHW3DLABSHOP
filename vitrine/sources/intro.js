// Page des services : neuf secondes de film, puis l'écran de sélection. La présentation des deux ateliers est sur la page « Pourquoi ».
(function () {
  var D = document, $ = function (i) { return D.getElementById(i); }, tous = function (s) { return [].slice.call(D.querySelectorAll(s)); };
  var film = SHW_FILM({ fin: 16, duree: 18.6, coupes: [4, 8, 12], cle: "shw-intro-services", scene: "film" }), atelier = window.S_ATELIER = SHW_SCENE($("atelier"));
  if (atelier.mode === "attente") { var o = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { o.disconnect(); film.lancer(atelier, "atelier"); } }, { rootMargin: "60% 0px" }); o.observe($("atelier")); }
  [["proto", "prototypes"], ["eclate", "eclate"]].forEach(function (c) { var el = $(c[0]), S = window["S_" + c[0].toUpperCase()] = SHW_SCENE(el); if (S.mode !== "attente") return;
    var w = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { w.disconnect(); film.lancer(S, c[1]); } }, { rootMargin: "80% 0px" }); w.observe(el); });
  function allumer(o) { $("proto").classList.toggle("allume", o); $("allumer").setAttribute("aria-pressed", o); $("allumer").textContent = o ? "Éteindre" : "Allumer"; } $("allumer").onclick = function () { allumer(!$("proto").classList.contains("allume")); };
  var v = new IntersectionObserver(function (e) { e.forEach(function (x) { if (x.isIntersecting) { x.target.classList.remove("attend"); v.unobserve(x.target); } }); }, { threshold: .3 }); tous(".attend").forEach(function (x) { if (film.raison === "animations réduites") x.classList.remove("attend"); else v.observe(x); });
  var im = tous("#ecran img"), bs = tous(".onglets button"); bs.forEach(function (b, i) { b.onclick = function () { bs.forEach(function (x, k) { x.setAttribute("aria-pressed", k === i); im[k].classList.toggle("vu", k === i); }); }; });
})();
