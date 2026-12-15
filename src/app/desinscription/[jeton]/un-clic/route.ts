import { NextResponse } from "next/server";
import { desinscrire } from "@/lib/campagne";

/** Desinscription en un clic depuis la messagerie (en-tete List-Unsubscribe-Post, RFC 8058). */
export async function POST(_r: Request, { params }: { params: Promise<{ jeton: string }> }) {
  await desinscrire((await params).jeton);
  return new NextResponse("ok");
}
