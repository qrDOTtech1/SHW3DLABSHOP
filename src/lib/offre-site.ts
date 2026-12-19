/** Offre de création de site (prix validés par Steven le 19/12/2026). Pas de TVA facturée : ce sont les prix payés. */
export const OFFRE_SITE = { creation: 290, mois: 19 } as const;
export const PRIX_SITE = `${OFFRE_SITE.creation} € puis ${OFFRE_SITE.mois} € par mois, sans engagement`;
