import { NextResponse } from "next/server";
import { Webhook } from "svix";
import { enregistrerRecu } from "@/lib/courriels-serveur";
import { incidentEnvoi } from "@/lib/demo-site/serveur";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Webhook Resend « email.received » : chaque email reçu sur une adresse @shw3d.pro (MX catch-all).
 * Signature Svix vérifiée sur le corps BRUT ; idempotent sur l'id Resend.
 */
export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "webhook non configuré" }, { status: 401 });

  const brut = await request.text();
  let evt: { type?: string; data?: Record<string, unknown> };
  try {
    new Webhook(secret).verify(brut, {
      "svix-id": request.headers.get("svix-id") ?? "",
      "svix-timestamp": request.headers.get("svix-timestamp") ?? "",
      "svix-signature": request.headers.get("svix-signature") ?? "",
    });
    evt = JSON.parse(brut) as typeof evt;     // svix v2 : verify() valide sans renvoyer le contenu
  } catch {
    return NextResponse.json({ error: "signature invalide" }, { status: 401 });
  }

  if ((evt.type === "email.bounced" || evt.type === "email.complained") && Array.isArray(evt.data?.to)) {
    for (const a of evt.data.to) if (typeof a === "string") await incidentEnvoi(a, evt.type === "email.complained");
    return NextResponse.json({ ok: true });
  }
  if (evt.type !== "email.received" || !evt.data || typeof evt.data.email_id !== "string") {
    return NextResponse.json({ ok: true, ignore: evt.type ?? null });
  }
  try {
    const id = await enregistrerRecu(evt.data as Parameters<typeof enregistrerRecu>[0]);
    return NextResponse.json({ ok: true, id, doublon: id === null });
  } catch (e) {
    console.error("[resend/inbound]", e);
    // 500 : Resend renverra l'événement plus tard
    return NextResponse.json({ error: "enregistrement impossible" }, { status: 500 });
  }
}
