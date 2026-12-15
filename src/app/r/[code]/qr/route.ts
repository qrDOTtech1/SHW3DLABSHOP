import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { appUrl } from "@/lib/stripe";

/** QR code de la carte : SVG par défaut, PNG haute définition avec ?format=png (impression, réimpression). */
export async function GET(r: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[a-z0-9]{4,16}$/.test(code)) return new NextResponse("introuvable", { status: 404 });
  const url = appUrl(`/r/${code}`);
  const cache = "public, max-age=31536000, immutable";
  if (new URL(r.url).searchParams.get("format") === "png") {
    const png = await QRCode.toBuffer(url, { type: "png", width: 1200, margin: 2, errorCorrectionLevel: "M" });
    return new NextResponse(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": cache,
      "Content-Disposition": `inline; filename="qr-${code}.png"` } });
  }
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return new NextResponse(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": cache } });
}
