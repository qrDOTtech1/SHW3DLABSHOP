-- AlterTable
ALTER TABLE "short_links" ADD COLUMN     "business_id" TEXT,
ADD COLUMN     "code_reclamation" TEXT,
ADD COLUMN     "customer_id" TEXT,
ADD COLUMN     "lot" TEXT,
ADD COLUMN     "premier_scan" TIMESTAMP(3),
ADD COLUMN     "reclamee_le" TIMESTAMP(3),
ADD COLUMN     "stats_desactivees" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "short_link_scans" (
    "id" TEXT NOT NULL,
    "short_link_id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "appareil" TEXT NOT NULL,

    CONSTRAINT "short_link_scans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "short_link_scans_short_link_id_at_idx" ON "short_link_scans"("short_link_id", "at");

-- CreateIndex
CREATE INDEX "short_links_lot_idx" ON "short_links"("lot");

-- CreateIndex
CREATE INDEX "short_links_customer_id_idx" ON "short_links"("customer_id");

-- AddForeignKey
ALTER TABLE "short_link_scans" ADD CONSTRAINT "short_link_scans_short_link_id_fkey" FOREIGN KEY ("short_link_id") REFERENCES "short_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

