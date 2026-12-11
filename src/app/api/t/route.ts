import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

const TYPES = ["vue", "produit", "config_ouvert", "modele", "police", "picto", "couleur", "zoom", "vue_photo",
  "commande_debut", "offre_vue", "logo_methode"] as const;

const schema = z.object({
  type: z.enum(TYPES), path: z.string().max(200).optional(), produit: z.string().max(64).optional(),
  modele: z.string().max(40).optional(), objet: z.string().max(20).optional(), valeur: z.number().int().optional(),
  detail: z.string().max(60).optional(), source: z.string().max(120).nullable().optional(),
  appareil: z.enum(["mobile", "ordinateur"]).optional(), nouvelle: z.boolean().optional(),
});

/** Événement d'audience anonyme (aucune IP ni identifiant stocké ; l'IP ne sert qu'à limiter le débit en mémoire). */
export async function POST(request: Request) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (!rateLimit(`t:${ip}`, 240, 3600_000)) return new NextResponse(null, { status: 204 });
  const p = schema.safeParse(await request.json().catch(() => null));
  if (!p.success) return new NextResponse(null, { status: 204 });
  const d = p.data;
  await db.event.create({
    data: {
      type: d.type, path: d.path ?? null, produit: d.produit ?? null, modele: d.modele ?? d.detail ?? null,
      objet: d.objet ?? null, valeur: d.valeur ?? null, source: d.source ?? null, appareil: d.appareil ?? null,
      nouvelle: Boolean(d.nouvelle),
    },
  }).catch(() => null);
  return new NextResponse(null, { status: 204 });
}
