import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { pagesActives } from "@/lib/vitrine/etat";

export const dynamic = "force-dynamic";

/** Railway n'envoie les visiteurs vers une nouvelle version que si cette route répond 200 : on ne dit oui que quand la base répond
 *  et que l'accueil et la boutique se sont vraiment affichés une fois (ce qui réchauffe aussi l'interrupteur de la vitrine). */
let servi = false;
export async function GET() {
  try {
    await Promise.race([db.$queryRaw`SELECT 1`, new Promise((_, ko) => setTimeout(() => ko(new Error("base trop lente")), 4000))]);
    if (!servi) {
      // nouvelle vitrine allumée : /services ne doit plus renvoyer vers l'accueil (vu une seconde après la mise en ligne du 19/12)
      const services = (await pagesActives()).includes("services") ? ["/services"] : [];
      for (const c of [...services, "/", `/b/${process.env.SHOP_SLUG?.trim() || "shw-3dlab"}`]) {
        const r = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}${c}`, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000) });
        await r.arrayBuffer();
        if (r.status !== 200) throw new Error(`${c} répond ${r.status}`);
      }
      servi = true;
    }
    return NextResponse.json({ ok: true, env: process.env.APP_ENV ?? "unknown" });
  } catch (e) {
    console.error("[sante]", (e as Error).message);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
