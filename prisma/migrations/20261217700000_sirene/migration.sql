-- AlterTable
ALTER TABLE "prospects" ADD COLUMN     "siret" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "prospects_business_id_siret_key" ON "prospects"("business_id", "siret");

