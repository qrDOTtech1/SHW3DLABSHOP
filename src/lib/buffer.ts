/**
 * Adaptateur Buffer (API GraphQL publique, https://developers.buffer.com).
 *
 * Vérifié dans la documentation Buffer (guides authentication, your-first-post, hosting-media, référence) :
 * - point d'entrée unique POST https://api.buffer.com, corps JSON { query, variables },
 *   en-tête `Authorization: Bearer <clé>` (clé personnelle créée dans publish.buffer.com → Settings → API) ;
 * - `createPost(input: CreatePostInput!)` renvoie l'union `PostActionSuccess { post }` | `MutationError { message }` ;
 *   champs utilisés : text, channelId, schedulingType (automatic), mode (shareNow), assets, metadata.google ;
 * - Google Business : `metadata.google = { type: whats_new, detailsWhatsNew: { button, link } }`
 *   (enum PostTypeGoogleBusiness : whats_new | offer | event ; GoogleBusinessPostActionType : book | call | learn_more | none | order | shop | signup) ;
 * - les médias doivent être hébergés chez Buffer : POST https://uploads.buffer.com/uploads/url { url, metadata: { name, organizationId } }
 *   avec `Prefer: wait=30` → 200 (asset prêt) ou 202 (status processing, à suivre par la requête `assets`), puis
 *   `assets: [{ image: { id } }]` dans createPost. Une clé créée avant le 3 décembre 2026 n'a pas les droits
 *   assets:read / assets:write : il faut alors en créer une nouvelle.
 *
 * TODO (non confirmé par la documentation) : `metadata.google` est marqué « @deprecated: pending proposal for specific
 * GBP post types » dans la référence ; il reste le seul champ documenté aujourd'hui. Si Buffer le remplace, n'adapter
 * que `metadataGoogle()` ci-dessous.
 */

const API = "https://api.buffer.com";
const UPLOAD_URL = "https://uploads.buffer.com/uploads/url";

export type BoutonGoogle = "book" | "call" | "learn_more" | "none" | "order" | "shop" | "signup";

export class ErreurBuffer extends Error {}

function cle(): string {
  const k = process.env.BUFFER_API_KEY?.trim();
  if (!k) throw new ErreurBuffer("BUFFER_API_KEY absente");
  return k;
}

async function graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cle()}` },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30_000),
  });
  const corps = await r.json().catch(() => null) as { data?: T; errors?: { message: string }[] } | null;
  if (!r.ok) throw new ErreurBuffer(`Buffer HTTP ${r.status}${corps?.errors?.[0] ? ` : ${corps.errors[0].message}` : ""}`);
  if (corps?.errors?.length) throw new ErreurBuffer(`Buffer : ${corps.errors.map((e) => e.message).join(" ; ")}`);
  if (!corps?.data) throw new ErreurBuffer("Réponse Buffer vide");
  return corps.data;
}

/** Organisation Buffer : BUFFER_ORGANIZATION_ID, sinon la première du compte. */
let orgCache: string | null = null;
export async function organisationId(): Promise<string> {
  const env = process.env.BUFFER_ORGANIZATION_ID?.trim();
  if (env) return env;
  if (orgCache) return orgCache;
  const d = await graphql<{ account: { organizations: { id: string; name: string }[] } }>(
    `query { account { organizations { id name } } }`);
  const id = d.account.organizations[0]?.id;
  if (!id) throw new ErreurBuffer("Aucune organisation sur le compte Buffer");
  return (orgCache = id);
}

/** Canaux de l'organisation (pour retrouver les identifiants à mettre dans BUFFER_CHANNEL_IDF / _VANNES). */
export async function listerCanaux(): Promise<{ id: string; name: string; service: string }[]> {
  const organizationId = await organisationId();
  const d = await graphql<{ channels: { id: string; name: string; service: string }[] }>(
    `query Canaux($organizationId: OrganizationId!) { channels(input: { organizationId: $organizationId }) { id name service } }`,
    { organizationId });
  return d.channels;
}

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Héberge l'image chez Buffer à partir de son URL publique ; renvoie l'id d'asset prêt. */
export async function televerserImage(url: string): Promise<string> {
  const organizationId = await organisationId();
  const nom = decodeURIComponent(new URL(url).pathname.split("/").pop() || "image.jpg").slice(0, 100);
  const r = await fetch(UPLOAD_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cle()}`, Prefer: "wait=30" },
    body: JSON.stringify({ url, metadata: { name: nom, organizationId } }),
    signal: AbortSignal.timeout(45_000),
  });
  const a = await r.json().catch(() => null) as { id?: string; status?: string; message?: string; error?: string } | null;
  if (!r.ok || !a?.id) throw new ErreurBuffer(`Envoi de l'image refusé par Buffer (HTTP ${r.status}${a?.message || a?.error ? ` : ${a.message ?? a.error}` : ""})`);
  if (a.status === "ready") return a.id;
  if (a.status === "failed") throw new ErreurBuffer("Buffer n'a pas pu traiter l'image");
  // 202 processing : interroger `assets` (5 s, puis délai doublé, 60 s max entre deux essais, ~2 min au total)
  let delai = 5_000;
  for (let total = 0; total < 120_000; total += delai, delai = Math.min(delai * 2, 60_000)) {
    await attendre(delai);
    const d = await graphql<{ assets: { edges: { node: { id: string; status: string } }[] } }>(
      `query Assets($organizationId: OrganizationId!, $ids: [AssetId!]!) { assets(input: { organizationId: $organizationId, ids: $ids }) { edges { node { id status } } } }`,
      { organizationId, ids: [a.id] });
    const st = d.assets.edges[0]?.node.status;
    if (st === "ready") return a.id;
    if (st === "failed") throw new ErreurBuffer("Buffer n'a pas pu traiter l'image");
  }
  throw new ErreurBuffer("Image toujours en traitement chez Buffer après 2 minutes");
}

function metadataGoogle(lien: string | null, bouton: BoutonGoogle) {
  return { google: { type: "whats_new", detailsWhatsNew: lien ? { button: bouton, link: lien } : { button: "none" } } };
}

/** Publie tout de suite un post « Nouveautés » sur un canal Google Business ; renvoie l'id du post Buffer. */
export async function publierGoogle(a: { channelId: string; texte: string; imageUrl?: string | null; lien?: string | null; bouton?: BoutonGoogle }): Promise<string> {
  const assets = a.imageUrl ? [{ image: { id: await televerserImage(a.imageUrl) } }] : [];
  const d = await graphql<{ createPost: { post?: { id: string }; message?: string } }>(
    `mutation Publier($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess { post { id } }
        ... on MutationError { message }
      }
    }`,
    { input: {
      text: a.texte, channelId: a.channelId, schedulingType: "automatic", mode: "shareNow",
      assets, metadata: metadataGoogle(a.lien ?? null, a.bouton ?? "learn_more"),
    } });
  if (!d.createPost.post?.id) throw new ErreurBuffer(d.createPost.message || "Buffer a refusé le post");
  return d.createPost.post.id;
}

/** Variables d'environnement attendues, et celles qui manquent. */
export function configBuffer() {
  const vars = {
    BUFFER_API_KEY: !!process.env.BUFFER_API_KEY?.trim(),
    BUFFER_CHANNEL_IDF: !!process.env.BUFFER_CHANNEL_IDF?.trim(),
    BUFFER_CHANNEL_VANNES: !!process.env.BUFFER_CHANNEL_VANNES?.trim(),
    ADMIN_EMAIL: !!process.env.ADMIN_EMAIL?.trim(),
    NEXT_PUBLIC_APP_URL: !!process.env.NEXT_PUBLIC_APP_URL?.trim(),
  };
  return { vars, manquantes: Object.entries(vars).filter(([, ok]) => !ok).map(([k]) => k) };
}
