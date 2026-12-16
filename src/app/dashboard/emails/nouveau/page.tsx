import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { db } from "@/lib/db";
import { DOMAINE, citation, estDuDomaine, htmlEnTexte, prefixer } from "@/lib/courriels";
import { boitesConnues } from "../boites";
import { NoticeReglages } from "../notice";
import { Composer } from "./composer";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;
const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function NouvelEmail({ searchParams }: { searchParams: SP }) {
  const ctx = await requireBusiness();
  const sp = await searchParams;
  const reponse = un(sp.reponse);
  const transfert = un(sp.transfert);
  const boites = (await boitesConnues(ctx.business.id)).map((b) => b.replace(`@${DOMAINE}`, ""));

  let initial = { local: "steven", a: un(sp.a), cc: "", objet: "", message: "", reponse: "" };
  const origine = reponse || transfert
    ? await db.courriel.findFirst({ where: { id: reponse || transfert, businessId: ctx.business.id } })
    : null;
  if (origine) {
    const texte = origine.texte?.trim() ? origine.texte : htmlEnTexte(origine.html || "").replace(/\n{3,}/g, "\n\n").trim();
    // répondre depuis la boîte qui a reçu l'email
    const notreBoite = origine.sens === "recu" ? origine.a.find(estDuDomaine) : origine.de;
    const local = notreBoite ? notreBoite.split("@")[0] : "steven";
    if (reponse) {
      initial = {
        local, a: origine.sens === "recu" ? origine.de : origine.a.join(", "), cc: "",
        objet: prefixer(origine.objet, "Re"),
        message: citation(origine.deNom ? `${origine.deNom} <${origine.de}>` : origine.de, origine.recuLe, texte),
        reponse: origine.id,
      };
    } else {
      const d = origine.recuLe.toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
      initial = {
        local, a: "", cc: "", objet: prefixer(origine.objet, "Fwd"),
        message: `\n\n---------- Email transféré ----------\nDe : ${origine.deNom ? `${origine.deNom} <${origine.de}>` : origine.de}\nDate : ${d}\nObjet : ${origine.objet}\nÀ : ${origine.a.join(", ")}\n\n${texte}`,
        reponse: "",
      };
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <Link href="/dashboard/emails" className="text-sm text-muted-foreground hover:underline">← Emails</Link>
        <h1 className="mt-1 text-xl font-bold">{reponse ? "Répondre" : transfert ? "Transférer" : "Nouvel email"}</h1>
        {transfert && <p className="text-sm text-muted-foreground">Les pièces jointes d&apos;origine ne sont pas renvoyées : téléchargez-les puis ajoutez-les si besoin.</p>}
      </div>
      <NoticeReglages />
      <Composer boites={boites} initial={initial} />
    </div>
  );
}
