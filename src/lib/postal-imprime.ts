import "server-only";
import { db } from "@/lib/db";

/** Lot de courrier imprimé : bouton « Marquer imprimé » de la page du lot et action « imprimé » de 3DLAB. */
export function marquerLotImprime(id: string) {
  return db.lotCourrier.update({ where: { id }, data: { statut: "imprime", imprimeLe: new Date() } });
}
