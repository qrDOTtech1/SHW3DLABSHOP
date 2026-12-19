import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { posteAutorise } from "@/lib/nfc-render";
import { rateLimit } from "@/lib/rate-limit";
import { SITE } from "@/lib/seo";

export const dynamic = "force-dynamic";
const ATTENTE_MS = 15 * 60_000, LETTRES = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Un poste 3DLAB demande à être relié. Il n'envoie que l'empreinte de son jeton ; rien n'est ouvert avant « Autoriser » dans l'admin. */
export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (!rateLimit(`appairage:${ip}`, 10, 3600_000) || !rateLimit("appairage", 60, 3600_000)) return NextResponse.json({ error: "trop de demandes, réessayez plus tard" }, { status: 429 });
  const b = (await request.json().catch(() => null)) as { nom?: unknown; empreinte?: unknown } | null;
  if (typeof b?.empreinte !== "string" || !/^[0-9a-f]{64}$/.test(b.empreinte)) return NextResponse.json({ error: "demande invalide" }, { status: 400 });
  const nom = (typeof b.nom === "string" ? b.nom : "").replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 40) || "Poste 3DLAB";
  await db.atelierPoste.deleteMany({ where: { autoriseLe: null, creeLe: { lt: new Date(Date.now() - ATTENTE_MS) } } });
  const code = Array.from({ length: 8 }, () => LETTRES[randomInt(LETTRES.length)]).join("").replace(/(.{4})/, "$1-");
  try { await db.atelierPoste.create({ data: { nom, code, empreinte: b.empreinte } }); } catch { return NextResponse.json({ error: "demande déjà reçue" }, { status: 409 }); }
  return NextResponse.json({ code, url: `${SITE}/dashboard/ateliers?code=${code}`, expire: ATTENTE_MS / 1000 });
}

/** Le poste vérifie s'il est autorisé. */
export async function GET(request: Request) {
  const ok = await posteAutorise(request);
  return NextResponse.json({ autorise: ok }, { status: ok ? 200 : 401 });
}
