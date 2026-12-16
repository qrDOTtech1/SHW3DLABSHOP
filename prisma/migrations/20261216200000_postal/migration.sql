-- AlterTable
ALTER TABLE "prospects" ADD COLUMN     "adresse" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "carte_code" TEXT,
ADD COLUMN     "distribue_le" TIMESTAMP(3),
ADD COLUMN     "geo_echec" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lat" DOUBLE PRECISION,
ADD COLUMN     "logo_data" BYTEA,
ADD COLUMN     "logo_mime" TEXT,
ADD COLUMN     "lon" DOUBLE PRECISION,
ADD COLUMN     "lot_courrier_id" TEXT,
ADD COLUMN     "lot_ordre" INTEGER,
ADD COLUMN     "tournee_ordre" INTEGER;

-- CreateTable
CREATE TABLE "lots_courrier" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "responsable" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'preparation',
    "lot_cartes" TEXT NOT NULL,
    "cout_cents" INTEGER,
    "depart" TEXT NOT NULL DEFAULT '',
    "mode_tournee" TEXT,
    "filtres" JSONB,
    "logo_mot" BOOLEAN NOT NULL DEFAULT false,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "imprime_le" TIMESTAMP(3),
    "distribue_le" TIMESTAMP(3),
    "clos_le" TIMESTAMP(3),

    CONSTRAINT "lots_courrier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "postal_reglages" (
    "business_id" TEXT NOT NULL,
    "carte_cents" INTEGER NOT NULL DEFAULT 0,
    "papier_cents" INTEGER NOT NULL DEFAULT 0,
    "enveloppe_cents" INTEGER NOT NULL DEFAULT 0,
    "timbre_cents" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "postal_reglages_pkey" PRIMARY KEY ("business_id")
);

-- CreateIndex
CREATE INDEX "lots_courrier_business_id_cree_le_idx" ON "lots_courrier"("business_id", "cree_le");

-- CreateIndex
CREATE INDEX "prospects_lot_courrier_id_idx" ON "prospects"("lot_courrier_id");

-- AddForeignKey
ALTER TABLE "prospects" ADD CONSTRAINT "prospects_lot_courrier_id_fkey" FOREIGN KEY ("lot_courrier_id") REFERENCES "lots_courrier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lots_courrier" ADD CONSTRAINT "lots_courrier_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "postal_reglages" ADD CONSTRAINT "postal_reglages_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

