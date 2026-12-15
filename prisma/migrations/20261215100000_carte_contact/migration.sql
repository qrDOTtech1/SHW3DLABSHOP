-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EmailType" ADD VALUE 'carte_recontact';
ALTER TYPE "EmailType" ADD VALUE 'carte_fin_essai';
ALTER TYPE "EmailType" ADD VALUE 'carte_config_demande';

-- AlterTable
ALTER TABLE "short_links" ADD COLUMN     "abonnement" TEXT,
ADD COLUMN     "stripe_subscription_id" TEXT,
ADD COLUMN     "suspendu" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "short_link_stats" (
    "short_link_id" TEXT NOT NULL,
    "jour" DATE NOT NULL,
    "action" TEXT NOT NULL,
    "n" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "short_link_stats_pkey" PRIMARY KEY ("short_link_id","jour","action")
);

-- CreateTable
CREATE TABLE "contact_demandes" (
    "id" TEXT NOT NULL,
    "short_link_id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "coordonnee" TEXT NOT NULL,
    "message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_demandes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contact_demandes_short_link_id_created_at_idx" ON "contact_demandes"("short_link_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "short_links_stripe_subscription_id_key" ON "short_links"("stripe_subscription_id");

-- AddForeignKey
ALTER TABLE "short_link_stats" ADD CONSTRAINT "short_link_stats_short_link_id_fkey" FOREIGN KEY ("short_link_id") REFERENCES "short_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_demandes" ADD CONSTRAINT "contact_demandes_short_link_id_fkey" FOREIGN KEY ("short_link_id") REFERENCES "short_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

