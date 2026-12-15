import { NextResponse } from "next/server";
import { SITE } from "@/lib/seo";

/** Adresse courte : /mentions-legales -> /legal/mentions-legales. */
export function GET() {
  return NextResponse.redirect(`${SITE}/legal/mentions-legales`, 308);
}
