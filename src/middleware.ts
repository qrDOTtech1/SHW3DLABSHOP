import { NextResponse, type NextRequest } from "next/server";
import { verifySession, SESSION_COOKIE } from "@/lib/session";
import { jetonAgentValide } from "@/lib/acces-agent";

/** Guards the shop back-office (/dashboard) by checking the signed session cookie. */
export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isProtected =
    path.startsWith("/dashboard");
  if (!isProtected) return NextResponse.next();

  if (jetonAgentValide(request.headers.get("x-agent-token"))) {
    console.log("[acces-agent]", request.method, path);
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const profileId = token ? await verifySession(token) : null;

  if (!profileId) {
    const url = request.nextUrl.clone();
    // aucun lien vers la connexion : l'accès au back-office se fait par l'adresse secrète /acces/<ADMIN_LOGIN_SLUG>
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
