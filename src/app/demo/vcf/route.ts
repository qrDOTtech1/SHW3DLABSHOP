import { NextResponse } from "next/server";
import { vcard } from "@/lib/contact";
import { DEMO } from "@/lib/demo";

/** « Ajouter aux contacts » de la carte de démonstration. */
export function GET() {
  return new NextResponse(vcard(DEMO, "https://shw3d.pro/demo"), {
    headers: { "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": 'attachment; filename="demo-shw3d.vcf"' },
  });
}
