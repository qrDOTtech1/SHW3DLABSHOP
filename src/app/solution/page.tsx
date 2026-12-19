import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
/** Page de la nouvelle vitrine seulement : si elle est éteinte, retour à l'accueil (redirection temporaire). */
export default function Page() { redirect("/"); }
