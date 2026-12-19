// Transition entre les pages et arrivee des blocs. Tout disparait si la personne a demande moins d'animations.
(function () {
  var mq = matchMedia("(max-width:820px),(orientation:portrait)"), blocs = [].slice.call(document.querySelectorAll("#impression .textes section>div,#recit .bloc:not(.grand)>div"));
  if (blocs.length) { var fondre = function () { blocs.forEach(function (b) { var y = b.getBoundingClientRect().top / innerHeight; b.style.opacity = mq.matches ? Math.min(1, Math.max(0, (y - .24) / .1)) : ""; }); }; addEventListener("scroll", fondre, { passive: true }); addEventListener("resize", fondre); fondre(); }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var v = document.getElementById("volet"), cle = "shw-volet"; function lire() { try { var x = sessionStorage.getItem(cle); sessionStorage.removeItem(cle); return x; } catch (e) { return null; } }
  if (lire()) { v.classList.add("arrive"); setTimeout(function () { v.className = "volet"; }, 520); }
  addEventListener("pageshow", function (e) { if (e.persisted) v.className = "volet"; });
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a[href]"); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target === "_blank") return;
    var h = a.getAttribute("href"); if (!/^(?:[A-Z-]+\.html|\/(?:(?:solution|services|pourquoi-shw3d|configurateur|cartes-nfc|ville|creation-site|exemples-sites|produits\/[\w-]+|b\/[\w-]+)(?=$|[?#])|$))/.test(h) || a.pathname === location.pathname) return;
    e.preventDefault(); try { sessionStorage.setItem(cle, "1"); } catch (x) { /* stockage refuse */ } v.className = "volet part"; setTimeout(function () { location.href = a.href; }, 300); });
  var o = new IntersectionObserver(function (l) { l.forEach(function (x) { if (x.isIntersecting) { x.target.classList.remove("attend"); o.unobserve(x.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".cascade").forEach(function (x) { if (x.getBoundingClientRect().top > innerHeight) { x.classList.add("attend"); o.observe(x); } });
})();
