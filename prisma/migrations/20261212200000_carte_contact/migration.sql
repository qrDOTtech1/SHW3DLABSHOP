-- AlterTable
ALTER TABLE "services" ADD COLUMN     "contact_abonnement_cents" INTEGER,
ADD COLUMN     "contact_mois_inclus" INTEGER;

-- AlterTable
ALTER TABLE "short_links" ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'lien',
ADD COLUMN     "modifiable_jusquau" TIMESTAMP(3),
ADD COLUMN     "profil" JSONB;

