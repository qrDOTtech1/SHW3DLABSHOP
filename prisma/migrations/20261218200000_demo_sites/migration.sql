-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EmailType" ADD VALUE 'demo_interesse';
ALTER TYPE "EmailType" ADD VALUE 'demo_alerte';

-- CreateTable
CREATE TABLE "demo_sites" (
    "id" TEXT NOT NULL,
    "jeton" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "siren" TEXT NOT NULL,
    "nom" TEXT NOT NULL DEFAULT '',
    "metier" TEXT NOT NULL DEFAULT '',
    "ville" TEXT NOT NULL DEFAULT '',
    "code_postal" TEXT NOT NULL DEFAULT '',
    "telephone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL,
    "email_page" TEXT NOT NULL DEFAULT '',
    "site_actuel" TEXT NOT NULL DEFAULT '',
    "defauts" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preuve" TEXT NOT NULL DEFAULT '',
    "statut" TEXT NOT NULL DEFAULT 'trouve',
    "motif" TEXT NOT NULL DEFAULT '',
    "message" TEXT NOT NULL DEFAULT '',
    "rappel" TEXT NOT NULL DEFAULT '',
    "valide_le" TIMESTAMP(3),
    "valide_manuel" BOOLEAN NOT NULL DEFAULT false,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "envoye_le" TIMESTAMP(3),
    "relance_le" TIMESTAMP(3),
    "vu_le" TIMESTAMP(3),
    "reponse_le" TIMESTAMP(3),
    "expire_le" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "demo_sites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "demo_envois" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "demo_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "resultat" TEXT NOT NULL DEFAULT 'ok',
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "demo_envois_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "demo_examens" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "siren" TEXT NOT NULL,
    "domaine" TEXT,
    "resultat" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "demo_examens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "demo_reglages" (
    "business_id" TEXT NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT false,
    "etape" INTEGER NOT NULL DEFAULT 0,
    "page" INTEGER NOT NULL DEFAULT 1,
    "essais" INTEGER NOT NULL DEFAULT 0,
    "verrou" TIMESTAMP(3),
    "dernier_passage" TIMESTAMP(3),
    "erreur" TEXT,
    "erreur_envoi" TEXT,
    "arret_le" TIMESTAMP(3),
    "arret_motif" TEXT,
    "reprise_le" TIMESTAMP(3),

    CONSTRAINT "demo_reglages_pkey" PRIMARY KEY ("business_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "demo_sites_jeton_key" ON "demo_sites"("jeton");

-- CreateIndex
CREATE INDEX "demo_sites_business_id_statut_idx" ON "demo_sites"("business_id", "statut");

-- CreateIndex
CREATE INDEX "demo_sites_business_id_email_idx" ON "demo_sites"("business_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "demo_sites_business_id_siren_key" ON "demo_sites"("business_id", "siren");

-- CreateIndex
CREATE INDEX "demo_envois_business_id_cree_le_idx" ON "demo_envois"("business_id", "cree_le");

-- CreateIndex
CREATE INDEX "demo_envois_demo_id_idx" ON "demo_envois"("demo_id");

-- CreateIndex
CREATE INDEX "demo_examens_business_id_domaine_idx" ON "demo_examens"("business_id", "domaine");

-- CreateIndex
CREATE UNIQUE INDEX "demo_examens_business_id_siren_key" ON "demo_examens"("business_id", "siren");

-- AddForeignKey
ALTER TABLE "demo_sites" ADD CONSTRAINT "demo_sites_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demo_envois" ADD CONSTRAINT "demo_envois_demo_id_fkey" FOREIGN KEY ("demo_id") REFERENCES "demo_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demo_examens" ADD CONSTRAINT "demo_examens_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demo_reglages" ADD CONSTRAINT "demo_reglages_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

