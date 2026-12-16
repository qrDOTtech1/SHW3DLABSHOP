import { NextResponse } from "next/server";
import { chargerLot, fichiers, prefixe, toutEnZip, TYPES, type NomFichier } from "@/lib/postal-fichiers";

/** Téléchargements d'un lot : etiquettes.pdf, mots.pdf, gabarit-fentes.pdf, cartes.csv, prospects.csv, itineraire.gpx, itineraire.pdf, tout.zip. */
export async function GET(_r: Request, { params }: { params: Promise<{ id: string; fichier: string }> }) {
  const { id, fichier } = await params;
  if (fichier !== "tout.zip" && !(fichier in fichiers)) return new NextResponse("introuvable", { status: 404 });
  const l = await chargerLot(id);
  if (!l) return new NextResponse("introuvable", { status: 404 });
  const corps = fichier === "tout.zip" ? await toutEnZip(l) : await fichiers[fichier as NomFichier](l);
  return new NextResponse(new Uint8Array(corps), { headers: {
    "Content-Type": TYPES[fichier.split(".").pop()!] ?? "application/octet-stream",
    "Content-Disposition": `${fichier.endsWith(".pdf") ? "inline" : "attachment"}; filename="${prefixe(l)}-${fichier}"`,
  } });
}
