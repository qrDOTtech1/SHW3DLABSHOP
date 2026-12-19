// npm i && npm run construire : fabrique public/demo-sites/*.js, la police, et src/lib/demo-site/gabarits.json.
// À relancer après toute modification d'une scène, d'un récit ou d'une version 2D. Aucune IA, aucun appel réseau.
import { readFileSync, writeFileSync, readdirSync, rmSync, copyFileSync } from "fs";
import { createHash } from "crypto";
import { execFileSync } from "child_process";
import { transformSync } from "esbuild";
const ICI = import.meta.dirname, SORTIE = `${ICI}/../public/demo-sites`;
execFileSync("node", ["generer.mjs"], { cwd: `${ICI}/deux-d`, stdio: "inherit" }); execFileSync("node", ["generer.mjs"], { cwd: ICI, stdio: "inherit" });
for (const f of readdirSync(SORTIE)) if (/\.js$/.test(f)) rmSync(`${SORTIE}/${f}`);
const poser = (nom, texte) => { const f = `${nom}.${createHash("sha256").update(texte).digest("hex").slice(0, 10)}.js`; writeFileSync(`${SORTIE}/${f}`, texte); return `/demo-sites/${f}`; };
copyFileSync(`${ICI}/node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2`, `${SORTIE}/bricolage.woff2`);
const un = (h, a, b) => { const n = h.split(a).length - 1; if (n !== 1) throw new Error(`${n} fois : ${String(a).slice(0, 70)}`); return h.split(a).join(b); };
const gabarits = {};
for (const f of readdirSync(`${ICI}/recits`)) {
  const metier = f.replace(".mjs", ""); let h = readFileSync(`${ICI}/${metier}.html`, "utf8");
  const nom = /<title>(.*?)<\/title>/.exec(h)[1], titre = /<h1>(.*?)<\/h1>/.exec(h)[1];
  const scene = poser(`${metier}.3d`, readFileSync(`${ICI}/${metier}.bundle.js`, "utf8"));
  // Scripts sortis de la page (politique de sécurité sans script intégré)
  const scripts = []; h = h.replace(/<script>([\s\S]*?)<\/script>/g, (_, s) => { scripts.push(s); return ""; });
  let js = `const TEL=document.documentElement.dataset.tel||"";\n{${scripts[0]}}\n${scripts[1]}\n`;
  js = un(js, "document.getElementById('sms').href='sms:0123456789?body='+", "document.getElementById('sms').href=!TEL?'#fin':'sms:'+TEL+'?body='+");
  js = js.replace(new RegExp(`'${metier}\\.bundle\\.js\\?v=[^']*'`), JSON.stringify(scene));
  js += `document.querySelector('.cmp input').addEventListener('input',e=>e.target.parentNode.style.setProperty('--p',e.target.value+'%'));
{const u=document.documentElement.dataset.mesure,d=new Set(),n=e=>{if(u&&!d.has(e)){d.add(e);navigator.sendBeacon(u,new URLSearchParams({e}))}},H=document.documentElement;
setTimeout(()=>n(H.dataset.version==='3d'?'3d':'2d'),14000);
addEventListener('scroll',()=>{const h=document.getElementById('histoire');if(H.dataset.version==='3d'&&!d.has('passe')&&h.getBoundingClientRect().bottom<innerHeight*1.3)n('fin')},{passive:true});
document.querySelectorAll('.racc a[href^="#"]').forEach(a=>a.addEventListener('click',()=>{if(!d.has('fin'))n('passe')}))}`;
  const page = poser(metier, transformSync(js, { minify: true, target: "es2020" }).code);
  h = un(h, ` oninput="this.parentNode.style.setProperty('--p',this.value+'%')"`, "");
  h = h.replace(/<link rel="preconnect"[^>]*>|<link href="https:\/\/fonts[^>]*>/g, "").replace("<style>", `<style>@font-face{font-family:"Bricolage Grotesque";src:url(/demo-sites/bricolage.woff2) format("woff2");font-weight:200 800;font-display:swap}`);
  h = un(h, '<html lang="fr">', '<html lang="fr"{{DONNEES}}>'); h = un(h, 'content="noindex,nofollow"', 'content="noindex,nofollow,noarchive"');
  h = un(h, "<span>Exemple réalisé par SHW3D. Entreprise fictive.</span>", "<span>{{AVIS}}</span>");
  h = h.replace(/<section class="fin" id="fin">[\s\S]*?<\/section>/, "{{FIN}}"); if (!h.includes("{{FIN}}")) throw new Error("bloc final absent");
  h = un(h, "</body>", `<script src="${page}" defer></script></body>`);
  h = h.replaceAll(nom, "{{NOM}}").replaceAll("à Vincennes", "{{A_VILLE}}").replaceAll("01 23 45 67 89", "{{TEL}}").replaceAll("0123456789", "{{TELN}}");
  if (/Vincennes|googleapis|on(click|input|load)=/.test(h)) throw new Error(`${metier} : reste à remplacer`);
  gabarits[metier] = { nom, titre, html: h };
}
writeFileSync(`${ICI}/../src/lib/demo-site/gabarits.json`, JSON.stringify(gabarits)); console.log(Object.keys(gabarits).length, "gabarits");
