import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";

/** Pièce jointe d'une demande : admin seulement, toujours téléchargée, jamais affichée dans le site. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireBusiness();
  const f = await db.demandeFichier.findUnique({ where: { id: (await params).id } });
  if (!f) return new NextResponse("Fichier introuvable", { status: 404 });
  return new NextResponse(Buffer.from(f.data), { headers: { "Content-Type": f.mime, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.nom)}` } });
}
