import { readFileSync, writeFileSync, existsSync, readdirSync } from "fs";
import { buildSync } from "esbuild";
// node generer.mjs [metier] : 2D de ../demos-2027/<metier>.html + scène 3D scenes/<metier>.js => <metier>.html + <metier>.bundle.js
const voulu = process.argv[2];
for (const metier of readdirSync("recits").map((f) => f.replace(".mjs", ""))) {
if ((voulu && voulu !== metier) || !existsSync(`scenes/${metier}.js`)) continue;
const recit = (await import(`./recits/${metier}.mjs`)).default;
let h = readFileSync(`deux-d/${metier}.html`, "utf8");
const nom = /<title>(.*?)<\/title>/.exec(h)[1], fond = /fond = "(.*?)"/.exec(readFileSync(`scenes/${metier}.js`, "utf8"))[1];
buildSync({ stdin: { contents: `import {lancer} from "./socle.js";import scene,{fond} from "./scenes/${metier}.js";window.SHW3D_SCENE=(a,b)=>lancer(scene,fond,a,b);`, resolveDir: process.cwd() }, bundle: true, minify: true, format: "iife", outfile: `${metier}.bundle.js` });
const etapes = recit.map(([, t, p]) => [t, p]);
h = h.replace("</head>", `<style>
html:has(.trois){scroll-behavior:auto}#histoire{display:none;position:relative;height:720vh;background:${fond}}.trois #histoire{display:block}.trois .hero{display:none}#scene{position:sticky;top:0;height:100svh;overflow:hidden;touch-action:pan-y;cursor:grab}#scene:active{cursor:grabbing}#scene canvas{position:absolute;inset:0;width:100%;height:100%;display:block}#scene .haut{position:relative;z-index:3;color:#fff}
.et{position:absolute;z-index:2;left:36px;top:50%;width:min(43vw,690px);color:#fff;transform:translateY(calc(-50% + 34px));opacity:0;transition:opacity .4s,transform .6s cubic-bezier(.2,.8,.2,1);pointer-events:none}.et.vu{opacity:1;transform:translateY(-50%)}.et h1,.et h2{font-size:clamp(44px,5.7vw,104px);line-height:.9;font-weight:800;letter-spacing:-.045em;color:#fff}.et p{font-size:22px;font-weight:600;margin-top:24px;max-width:21em;color:#fff}.suite{position:absolute;z-index:3;left:36px;bottom:34px;color:#fff;font-weight:600;transition:opacity .3s}.jauge{position:absolute;z-index:3;left:0;bottom:0;height:6px;width:100%;transform-origin:0 0;transform:scaleX(0);background:var(--v)}
#scene .racc{display:flex;gap:10px;align-items:center}#scene .racc a{display:block;background:rgb(0 0 0/.38);color:#fff;font-size:16px;padding:12px 18px}#scene .racc a:hover{background:#000}#scene .racc .tel{background:#fff;color:#111}#demande,#services{scroll-margin-top:0}
@media(max-width:820px){#scene .haut{flex-wrap:wrap;gap:8px 12px}#scene .racc a{font-size:14px;padding:12px 14px}#scene .racc .tel{display:none}.et{left:22px;right:22px;width:auto;top:128px;transform:translateY(24px)}.et.vu{transform:none}.et h1,.et h2{font-size:12.4vw}.et.clair h2,.et.clair p{color:var(--encre)}.et p{font-size:18px;margin-top:14px}.suite{left:22px;bottom:100px}.trois .mob{z-index:20}}
</style></head>`)
 .replace('<header class="hero">', `<section id="histoire" aria-label="Le métier en images"><div id="scene"><div class="haut"><span>${nom}</span><nav class="racc" aria-label="Raccourcis"><a href="#demande">Passer l'animation</a><a href="#services">Services</a><a class="tel" href="tel:0123456789">01 23 45 67 89</a></nav></div>${etapes.map(([t, p], i) => `<div class="et${i ? "" : " vu"}${recit[i][3] ? " " + recit[i][3] : ""}">${i ? `<h2>${t}</h2>` : `<h1>${t}</h1>`}<p>${p}</p></div>`).join("")}<span class="suite">Faites défiler</span><i class="jauge"></i></div></section><header class="hero">`)
 .replace('<section class="dem">', '<section class="dem" id="demande">').replace('<section class="serv">', '<section class="serv" id="services">')
 .replace("</body>", `<script>(function(){
// La version 2D est affichée tout de suite. La 3D la remplace si elle est prête en moins de 13 secondes et si le visiteur n'a pas commencé.
var DELAI=13000,d=performance.now(),f=/lent/.test(location.hash);function dire(m){document.documentElement.dataset.version=m}dire('2d');
var g=document.createElement('canvas').getContext('webgl2');if(!g||matchMedia('(prefers-reduced-motion:reduce)').matches||(navigator.connection&&navigator.connection.saveData))return;
var touche=false;document.getElementById('jeu').addEventListener('click',function(){touche=true});
var s=document.createElement('script');s.src='${metier}.bundle.js?v=${Date.now().toString(36)}';s.async=true;
s.onload=function(){var go=function(){if(performance.now()-d>DELAI||touche||scrollY>60){dire('2d, 3D trop tardive');return}
 var b=document.body,hi=document.getElementById('histoire');b.classList.add('trois');try{window.__s=window.SHW3D_SCENE(document.getElementById('scene'),hi)}catch(e){b.classList.remove('trois');dire('2d, erreur 3D');console.error(e);return}
 dire('3d');document.documentElement.dataset.ms=Math.round(performance.now()-d);var E=[].slice.call(document.querySelectorAll('.et')),B=${JSON.stringify(recit.map((r) => r[0]))},su=document.querySelector('.suite'),j=document.querySelector('.jauge');
 var m=function(){var r=hi.getBoundingClientRect(),p=Math.min(1,Math.max(0,-r.top/(r.height-innerHeight))),n=0;B.forEach(function(x,i){if(p>=x)n=i});E.forEach(function(e,i){e.classList.toggle('vu',i===n);e.setAttribute('aria-hidden',i!==n)});su.style.opacity=p<.04?1:0;j.style.transform='scaleX('+p+')'};addEventListener('scroll',m,{passive:true});m()};
 f?setTimeout(go,13500):go()};document.head.append(s)})()</script></body>`);
writeFileSync(`${metier}.html`, h); console.log(metier, "ok");
}
