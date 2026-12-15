import { NextResponse } from "next/server";
import { SITE } from "@/lib/seo";

/** Adresse courte : /confidentialite -> /legal/confidentialite. */
export function GET() {
  return NextResponse.redirect(`${SITE}/legal/confidentialite`, 308);
}
