import { redirect } from "next/navigation";

/** Raccourci public vers l'espace client de la boutique. */
export default function PortailRaccourci() {
  redirect(`/b/${process.env.SHOP_SLUG?.trim() || "shw-3dlab"}/portail`);
}
