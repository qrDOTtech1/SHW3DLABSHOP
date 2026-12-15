-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "avoir_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "code_parrain" TEXT;

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "avoir_utilise_cents" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "parrainages" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "parrain_id" TEXT NOT NULL,
    "filleul_id" TEXT NOT NULL,
    "booking_id" TEXT NOT NULL,
    "remise_cents" INTEGER NOT NULL,
    "credit_cents" INTEGER NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'en_attente',
    "valide_le" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parrainages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "parrainages_booking_id_key" ON "parrainages"("booking_id");

-- CreateIndex
CREATE INDEX "parrainages_business_id_statut_idx" ON "parrainages"("business_id", "statut");

-- CreateIndex
CREATE INDEX "parrainages_parrain_id_statut_idx" ON "parrainages"("parrain_id", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "customers_code_parrain_key" ON "customers"("code_parrain");

-- AddForeignKey
ALTER TABLE "parrainages" ADD CONSTRAINT "parrainages_parrain_id_fkey" FOREIGN KEY ("parrain_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parrainages" ADD CONSTRAINT "parrainages_filleul_id_fkey" FOREIGN KEY ("filleul_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parrainages" ADD CONSTRAINT "parrainages_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- type d'email du parrainage
ALTER TYPE "EmailType" ADD VALUE IF NOT EXISTS 'parrainage_valide';
