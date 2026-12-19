// Démo, pages autonomes :  node construire.mjs <dossier contenant node_modules> [pages]            -> ../PAGE.html
// Site shw3d.pro :         node construire.mjs <dossier contenant node_modules> --site <dépôt>     -> vitrine/pages/*.html et public/vitrine/*
//   Le serveur n'envoie que le texte ; moteur 3D, modèles, images et polices sont des fichiers à nom unique, gardés par le navigateur.
import { createRequire } from "node:module"; import path from "node:path"; import fs from "node:fs"; import zlib from "node:zlib"; import { fileURLToPath, pathToFileURL } from "node:url"; import { createHash } from "node:crypto";
const ici = path.dirname(fileURLToPath(import.meta.url)), nm = path.resolve(process.argv[2]), req = createRequire(path.join(nm, "x.js"));
const esbuild = req("esbuild"), sharp = req("sharp"), subsetFont = req("subset-font");
const mo = await import(pathToFileURL(path.join(nm, "node_modules/meshoptimizer/index.js")));
await Promise.all([mo.MeshoptEncoder.ready, mo.MeshoptSimplifier.ready]);
const SITE = process.argv[3] === "--site" ? path.resolve(process.argv[4]) : null;
const site = SITE ? path.join(SITE, "public") : path.join(ici, "../../../SHW3DLABSHOP/public"), cache = path.join(nm, "cache"); fs.mkdirSync(cache, { recursive: true });
const texteDe = (f) => fs.readFileSync(path.join(ici, f), "utf8").replace(/\r\n/g, "\n");   // git écrit des fins de ligne Windows sur ce PC : les pages et leurs empreintes ne doivent pas en dépendre
const b64 = (b) => Buffer.from(b).toString("base64");
const PAGES = ["accueil", "configurateur", "pourquoi", "services", "ville", "boutique", "solution", "carte-nfc"], SERVEUR = ["produit", "creation-site", "exemples-sites", "texte", "outil-avis", "creer"] /* écrites par le serveur : site seulement */, nums = SITE ? [...PAGES, ...SERVEUR].filter(complete) : process.argv.slice(3).length ? process.argv.slice(3) : [...PAGES, "parcours"];
/** « creer » (nouveau configurateur) est fait de plusieurs modules : s'il en manque un, la page n'est pas construite et l'ancien parcours garde la main. */
function complete(n) {
  if (n !== "creer") return true;
  const manque = ["creer.html", ...["creer.css", "fabrication.css", "fabrication.js", "page.js", "etat.js", "reseau.js", "catalogue.js", "compose.js", "logo.js", "ecritures.js", "scene.js"].map((f) => "creer/" + f)].filter((f) => !fs.existsSync(path.join(ici, f)));
  if (manque.length) { console.warn("page creer NON construite, il manque :", manque.join(", ")); fs.rmSync(path.join(SITE, "vitrine/pages/creer.html"), { force: true }); }   // une page d'avant viserait des fichiers effacés
  return !manque.length;
}
const MIME = { webp: "image/webp", svg: "image/svg+xml", woff2: "font/woff2" }, ecrits = new Set(), dehors = SITE && path.join(SITE, "public/vitrine");
if (SITE) { fs.rmSync(dehors, { recursive: true, force: true }); fs.mkdirSync(dehors, { recursive: true }); fs.mkdirSync(path.join(SITE, "vitrine/pages"), { recursive: true }); }
/** Un fichier : recopié dans la page pour la démo, déposé à part avec un nom unique pour le site. */
function adresse(buf, nom, ext) {
  if (!SITE) return `data:${MIME[ext]};base64,` + b64(buf);
  const f = `${nom.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.${createHash("sha256").update(buf).digest("hex").slice(0, 10)}.${ext}`; if (!ecrits.has(f)) { fs.writeFileSync(path.join(dehors, f), buf); ecrits.add(f); } return "/vitrine/" + f;
}

function modele(nom) {
  const d = JSON.parse(fs.readFileSync(path.join(ici, "modeles", nom + ".json"), "utf8"));
  if (!d.corps) return d;
  return { couleurs: d.couleurs, epaisseur: d.epaisseur, matrices: d.matrices, ecran: d.ecran, bouton: d.bouton, led: d.led, gravure: d.gravure, corps: d.corps.map((c) => {
    const V = Buffer.from(c.v, "base64"), I = Buffer.from(c.i, "base64"); const v = new Int16Array(V.buffer.slice(V.byteOffset, V.byteOffset + V.length));
    const ib = I.buffer.slice(I.byteOffset, I.byteOffset + I.length); let idx = new Uint32Array(c.g ? new Uint32Array(ib) : new Uint16Array(ib));
    const p = Float32Array.from(v, (x) => x / 100), avant = idx.length / 3;
    [idx] = mo.MeshoptSimplifier.simplify(idx, p, 3, 0, 0.03, ["ErrorAbsolute"]);
    const s = new Int16Array(p.length / 3 * 4); for (let i = 0; i < p.length / 3; i++) for (let k = 0; k < 3; k++) s[i * 4 + k] = v[i * 3 + k];
    const [re, n] = mo.MeshoptEncoder.reorderMesh(idx, true, true), s2 = new Int16Array(n * 4);
    for (let i = 0; i < re.length; i++) if (re[i] !== 0xffffffff) s2.set(s.subarray(i * 4, i * 4 + 4), re[i] * 4);
    console.log("  maillage", nom, avant, "->", idx.length / 3, "triangles");
    return { nv: n, ni: idx.length, v: b64(mo.MeshoptEncoder.encodeVertexBuffer(new Uint8Array(s2.buffer), n, 8)), i: b64(mo.MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer, idx.byteOffset, idx.byteLength), idx.length, 4)) };
  }) };
}
const LATIN = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("") + Array.from({ length: 95 }, (_, i) => String.fromCharCode(161 + i)).join("") + "ÿœŒ«»’‘“”–—…·•°€×Ø→←↑↓✓ ";
async function police(fichier, axes) {
  const f = path.join(nm, "node_modules", fichier), k = path.join(cache, path.basename(f) + "-" + JSON.stringify(axes || 0).replace(/\W/g, "") + ".woff2");
  if (!fs.existsSync(k)) fs.writeFileSync(k, await subsetFont(fs.readFileSync(f), LATIN, { targetFormat: "woff2", variationAxes: axes }));
  return adresse(fs.readFileSync(k), path.basename(f, ".woff2"), "woff2");
}
async function photo(nom, l = 560) {
  const k = path.join(cache, nom.replace(/\W/g, "_") + l + ".webp");
  if (!fs.existsSync(k)) await sharp(path.join(site, nom)).resize(l).webp({ quality: 72 }).toFile(k);
  return adresse(fs.readFileSync(k), path.basename(nom) + "-" + l, "webp");
}
/** Objet et son ombre ; une ombre longue est fondue près de l'objet pour qu'il reste au milieu. */
async function centrer(s) {
  const { data: d, info: { width: w, height: h } } = await sharp(await sharp(s).trim({ background: "#00000000", threshold: 3 }).png().toBuffer()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let bord = 0; for (let y = 0; y < h; y += 2) for (let x = w - 1; x > bord; x--) if (d[(y * w + x) * 4 + 3] > 150) { bord = x; break; }
  const reste = Math.round(bord * .09), l = Math.min(w, bord + reste); if (l < w) for (let y = 0; y < h; y++) for (let x = bord; x < l; x++) d[(y * w + x) * 4 + 3] *= (1 - (x - bord) / reste) ** 1.5;
  return sharp(d, { raw: { width: w, height: h, channels: 4 } }).extract({ left: 0, top: 0, width: l, height: h }).png().toBuffer();
}
async function detoure(nom, l, ombre) {   // photo détourée, marges transparentes coupées ; ombre : on garde aussi l'ombre douce
  const s = path.join(ici, "photos", nom + ".webp"); if (!fs.existsSync(s)) return "data:,";
  const k = path.join(cache, `d_${nom}_${l}${ombre ? "o2" : ""}_${fs.statSync(s).mtimeMs | 0}.webp`);
  if (!fs.existsSync(k)) await sharp(ombre ? await centrer(s) : await sharp(s).trim({ background: "#00000000", threshold: 40 }).png().toBuffer()).resize(l, Math.round(l * .75), { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toFile(k);
  return adresse(fs.readFileSync(k), path.basename(nom) + "-" + l, "webp");
}
async function ecran(nom, l) {   // capture d'un exemple de site
  const k = path.join(cache, `e_${nom}_${l}_${fs.statSync(path.join(ici, "ecrans", nom + ".webp")).size}.webp`);
  if (!fs.existsSync(k)) await sharp(path.join(ici, "ecrans", nom + ".webp")).resize(l).webp({ quality: 74 }).toFile(k);
  return adresse(fs.readFileSync(k), `site-${nom}-${l}`, "webp");
}
async function remplacer(t, re, f) { const m = [...t.matchAll(re)]; for (const x of m) { const v = await f(...x.slice(1)); t = t.split(x[0]).join(v); } return t; }
const alias = { "@": path.join(ici, "../../src") };          // règles de la boutique (nfc-catalog, prix, offres…) : le même code que le serveur
const greffon = { name: "m", setup(b) {
  b.onResolve({ filter: /^marque:/ }, (a) => ({ path: path.join(site, "brand", a.path.slice(7)) }));
  b.onResolve({ filter: /^modele:/ }, (a) => ({ path: a.path.slice(7), namespace: "m" }));
  b.onLoad({ filter: /.*/, namespace: "m" }, (a) => ({ contents: JSON.stringify(modele(a.path)), loader: "json" }));
  // écritures : importées d'office elles restent dans le script ; avec import(), chacune est un fichier à nom unique, téléchargé seulement quand on la choisit (idem pour les gabarits)
  b.onLoad({ filter: /\.woff$/ }, async (a) => ({ contents: await subsetFont(fs.readFileSync(a.path), LATIN, { targetFormat: "sfnt" }), loader: "binary" }));
} };
const { html, METIERS, PRIX, donnees, GALERIE, ECRANS } = await import("./produits.mjs");
const lots = {}; if (SITE) {
  const entrees = nums.flatMap((n) => [...texteDe(`${n}.html`).matchAll(/\{\{code:([^}]+)\}\}/g)].map((m) => m[1]));
  const r = await esbuild.build({ entryPoints: entrees.map((f) => path.join(ici, f)), bundle: true, splitting: true, minify: true, format: "esm", target: "es2022", outdir: dehors, entryNames: "[name].[hash]", chunkNames: "commun.[hash]", metafile: true, loader: { ".svg": "text" }, alias, nodePaths: [path.join(nm, "node_modules")], plugins: [greffon] });
  for (const [f, o] of Object.entries(r.metafile.outputs)) if (o.entryPoint) { const suite = new Set(), suivre = (x) => { for (const i of r.metafile.outputs[x].imports) if (i.kind === "import-statement" && !suite.has(i.path)) { suite.add(i.path); suivre(i.path); } }; suivre(f); const e = path.relative(ici, path.resolve(o.entryPoint)).replace(/\\/g, "/"); if (entrees.includes(e)) lots[e] = { src: "/vitrine/" + path.basename(f), suite: [...suite].map((x) => "/vitrine/" + path.basename(x)) }; }
}
const CHEMINS = { ACCUEIL: "/", BOUTIQUE: "[[boutique]]", SOLUTION: "/solution", SERVICES: "/services", POURQUOI: "/pourquoi-shw3d", CONFIGURATEUR: "/configurateur", "CARTE-NFC": "/cartes-nfc", VILLE: "/ville", "CREATION-SITE": "/creation-site", "EXEMPLES-SITES": "/exemples-sites" };
for (const n of nums) {
  let h = texteDe(`${n}.html`);
  const bundle = async (f) => (await esbuild.build({ entryPoints: [path.join(ici, f)], bundle: true, minify: true, format: "iife", write: false, target: "es2022",
    loader: { ".svg": "text" }, alias, nodePaths: [path.join(nm, "node_modules")], plugins: [greffon] })).outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  let bouton = "";
  while (/\{\{inclure:/.test(h)) h = await remplacer(h, /\{\{inclure:([^}]+)\}\}/g, (f) => texteDe(f));
  h = h.replace(/\{\{bouton:([^|}]+)\|([^\n]+?)\}\}\n/, (_, l, b) => { bouton = `<a class="bt" href="${l}">${b}</a></header>`; return ""; });   // bouton d'en-tête propre à la page
  if (bouton) h = h.replace(/<a class="bt" href="CONFIGURATEUR\.html">[^\n]*<\/header>/, () => bouton);
  h = h.replace("{{barre}}", n === "accueil" ? "" : "plein").replace(`href="${n.toUpperCase()}.html">`, `href="${n.toUpperCase()}.html" aria-current="page">`);
  if (["accueil", "boutique", "solution", "carte-nfc"].includes(n)) { for (const k in html) h = h.replace(`{{${k}}}`, () => SITE ? `[[${k}]]` : html[k]);
    if (h.includes("{{json_images}}")) { const o = {}; for (const k of [...METIERS.map((m) => "metier-" + m[1]), "porte-cle", "pied", "support-btp", "support", "souvenir-chanson", "souvenir-mariage", "souvenir-naissance", "souvenir-voyage", "piece", "presentoir", "pack-artisan", "apex", "homedeck"]) o[k] = await detoure(k, 560); o.site = adresse(fs.readFileSync(path.join(ici, "poses/4-site.webp")), "4-site", "webp"); h = h.replace("{{json_images}}", () => JSON.stringify(o)); } }
  h = h.replace(SITE ? /\{\{demo\}\}[^]*?\{\{\/demo\}\}/g : /\{\{site\}\}[^]*?\{\{\/site\}\}/g, "").replace(/\{\{\/?(?:demo|site)\}\}/g, "");
  if (SITE) { let pre = "";
    h = h.replace(/<script type="text\/plain" id="moteur3d">\{\{code:([^}]+)\}\}<\/script>/g, (_, f) => { pre += [lots[f].src, ...lots[f].suite].map((s) => `<link rel="modulepreload" href="${s}" fetchpriority="low">`).join(""); return `<script type="text/plain" id="moteur3d" data-src="${lots[f].src}"></script>`; }).replace(/<script>\{\{code:([^}]+)\}\}<\/script>/g, (_, f) => `<script type="module" src="${lots[f].src}"></script>`);
    h = h.replace(/<title>[^]*?<\/title>(\s*<meta name="robots" content="noindex">)?/, "[[tete]]").replace("</head>", pre + "</head>").replace(/(href="|")https:\/\/shw3d\.pro\//g, "$1/").replace(/(<a [^>]*href="\/[^"]*"[^>]*?) target="_blank" rel="noopener"/g, "$1");
    h = h.replace(/\b(ACCUEIL|BOUTIQUE|SOLUTION|SERVICES|POURQUOI|CONFIGURATEUR|CARTE-NFC|VILLE|CREATION-SITE|EXEMPLES-SITES)\.html/g, (_, k) => CHEMINS[k]).replace("</body>", "[[mesure]]</body>").replace(/\{\{p:([^}]+)\}\}/g, "[[p:$1]]").replace(/\{\{(\/?cadeau|\/?souvenir|nb|lien-souvenir)\}\}/g, "[[$1]]");
  } else h = h.replace(/\{\{\/?(?:cadeau|souvenir)\}\}/g, "").replace(/\{\{lien-souvenir\}\}/g, "https://shw3d.pro").replace("{{nb}}", "Seize").replace(/\{\{p:([a-z-]+)(?:\+(\d+))?\}\}/g, (_, k, plus) => { if (!(k in PRIX)) throw Error("prix inconnu " + k); return String(plus ? PRIX[k] + +plus : PRIX[k]).replace(".", ","); });
  h = await remplacer(h, /\{\{code:([^}]+)\}\}/g, bundle);
  const axes = (a) => a && Object.fromEntries(a.split(";").map((x) => { const [k, v] = x.split("="); const [i, j] = v.split("-").map(Number); return [k, { min: i, max: j }]; }));
  h = await remplacer(h, /\{\{police:([^|}]+)(?:\|([^}]*))?\}\}/g, (f, a) => police(f, axes(a)));
  h = await remplacer(h, /\{\{photo:([^|}]+)(?:\|(\d+))?\}\}/g, (f, l) => photo(f, l ? +l : 560));
  h = await remplacer(h, /\{\{detoure:([^|}]+)\|(\d+)\}\}/g, (f, l) => detoure(f, +l));
  h = await remplacer(h, /\{\{svg:([^}]+)\}\}/g, (f) => fs.readFileSync(path.join(site, f), "utf8").replace(/<\?xml[^>]*>/, "").replace("<svg ", '<svg aria-hidden="true" focusable="false" '));
  h = await remplacer(h, /\{\{lettres:([^}]+)\}\}/g, (f) => fs.readFileSync(path.join(ici, "logos", f + ".svg"), "utf8").replace("<svg ", '<svg aria-hidden="true" focusable="false" '));
  h = await remplacer(h, /\{\{logo:([^}]+)\}\}/g, (f) => adresse(fs.readFileSync(path.join(ici, "logos", f.includes(".") ? f : f + ".svg")), "logo-" + f.replace(".webp", ""), f.endsWith(".webp") ? "webp" : "svg"));
  h = await remplacer(h, /\{\{pose:([^}]+)\}\}/g, (f) => { const k = path.join(ici, "poses", f + ".webp"); return fs.existsSync(k) ? adresse(fs.readFileSync(k), "vue-" + f, "webp") : "data:,"; });
  h = h.replace(/« /g, "«\u00a0").replace(/ »/g, "\u00a0»").replace(/(\d|\]\]) €/g, "$1\u00a0€").replace(/([a-zéèà]) ([?:!;])(?=[ <])/g, (m, a, b, i) => h.lastIndexOf("<style", i) > h.lastIndexOf("</style", i) || h.lastIndexOf("<script", i) > h.lastIndexOf("</script", i) ? m : a + "\u00a0" + b);
  const reste = h.match(/\{\{[a-z]+:[^}]+\}\}/); if (reste) throw Error("non remplacé " + reste[0]);
  fs.writeFileSync(SITE ? path.join(SITE, "vitrine/pages", `${n}.html`) : path.join(ici, `../${n.toUpperCase()}.html`), h);
  console.log(`page ${n}`, Math.round(h.length / 1024), "Ko, compressé", Math.round(zlib.gzipSync(h).length / 1024), "Ko");
}
if (SITE) {   // ce dont le serveur a besoin pour écrire la gamme : images déjà déposées, textes validés
  const d = { images: {}, metiers: {}, produits: donnees }; for (const p of donnees) d.images[p.i] = { 420: await detoure(p.i, 420), 480: await detoure(p.i, 480), large: await detoure(p.i, 760) };
  d.images.souvenir = { 420: await detoure("souvenir-chanson", 420), 480: await detoure("souvenir-chanson", 480), large: await detoure("souvenir-chanson", 760) };
  d.galerie = {}; for (const [c, vues] of Object.entries(GALERIE)) d.galerie[c] = await Promise.all(vues.map(async ([i, nom, coul, choix]) => ({ nom, coul, choix, grande: await detoure(i, 1300, true), petite: await detoure(i, 420) })));
  d.sites = {}; for (const [m, coul] of Object.entries(ECRANS)) d.sites[m] = { coul, vues: await Promise.all([1, 2, 3].map((i) => ecran(`${m}-${i}`, 1100))), petite: await ecran(`${m}-3`, 560), avant: await ecran(`${m}-1`, 560) };
  for (const [k, m, nom] of METIERS) d.metiers[k] = { modele: m, nom, image: await detoure("metier-" + m, 300) };
  fs.writeFileSync(path.join(SITE, "vitrine/pages/donnees.json"), JSON.stringify(d, null, 1) + "\n");
  const t = fs.readdirSync(dehors).reduce((a, f) => a + fs.statSync(path.join(dehors, f)).size, 0); console.log("fichiers du site", fs.readdirSync(dehors).length, Math.round(t / 1024), "Ko");
}
