import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { appUrl } from "@/lib/stripe";

/** QR code de la carte (SVG) : pour la signature email, le fond visio, un flyer… */
export async function GET(_r: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[a-z0-9]{4,16}$/.test(code)) return new NextResponse("introuvable", { status: 404 });
  const svg = await QRCode.toString(appUrl(`/r/${code}`), { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return new NextResponse(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=31536000, immutable" } });
}
