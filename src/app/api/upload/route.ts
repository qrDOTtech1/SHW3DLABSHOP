import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

const MAX = 2_000_000;
const TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

/** Logo du client (carte Pro) : stocké tel quel, utilisé par l'atelier pour graver le logo. */
export async function POST(request: Request) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (!rateLimit(`upload:${ip}`, 10, 3600_000)) return NextResponse.json({ error: "Trop d'envois, réessayez plus tard." }, { status: 429 });
  const fd = await request.formData().catch(() => null);
  const f = fd?.get("fichier");
  if (!(f instanceof File) || f.size === 0) return NextResponse.json({ error: "Choisissez un fichier." }, { status: 400 });
  if (f.size > MAX) return NextResponse.json({ error: "Fichier trop lourd (2 Mo maximum)." }, { status: 400 });
  if (!TYPES.includes(f.type)) return NextResponse.json({ error: "Format accepté : PNG, JPG, WebP ou SVG." }, { status: 400 });
  const u = await db.upload.create({ data: { mime: f.type, nom: f.name.slice(0, 120), data: Buffer.from(await f.arrayBuffer()) } });
  return NextResponse.json({ id: u.id });
}
