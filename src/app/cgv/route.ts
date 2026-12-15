import { NextResponse } from "next/server";
import { SITE } from "@/lib/seo";

/** Adresse courte : /cgv -> /legal/cgv. */
export function GET() {
  return NextResponse.redirect(`${SITE}/legal/cgv`, 308);
}
