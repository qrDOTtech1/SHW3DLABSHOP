-- AlterTable
ALTER TABLE "short_links" ADD COLUMN     "archive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "libelle" TEXT,
ADD COLUMN     "offre_jusquau" TIMESTAMP(3),
ADD COLUMN     "proprietaire_interne" TEXT,
ADD COLUMN     "usage" TEXT;

