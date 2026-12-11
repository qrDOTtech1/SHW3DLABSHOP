-- AlterEnum
ALTER TYPE "ServiceCategory" ADD VALUE 'card_holder';

-- AlterTable
ALTER TABLE "services" ADD COLUMN     "code" TEXT,
ADD COLUMN     "compare_at_cents" INTEGER,
ADD COLUMN     "with_nfc" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "gift_label" TEXT,
ADD COLUMN     "offer_discount_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "offer_label" TEXT;

-- AlterTable
ALTER TABLE "nfc_renders" ADD COLUMN     "photo_detail" BYTEA,
ADD COLUMN     "photo_situation" BYTEA;

-- CreateTable
CREATE TABLE "offers" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "service_id" TEXT,
    "min_quantity" INTEGER,
    "min_total_cents" INTEGER,
    "discount_percent" INTEGER,
    "gift_label" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL,
    "path" TEXT,
    "produit" TEXT,
    "modele" TEXT,
    "objet" TEXT,
    "valeur" INTEGER,
    "source" TEXT,
    "appareil" TEXT,
    "nouvelle" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "offers_business_id_idx" ON "offers"("business_id");

-- CreateIndex
CREATE INDEX "events_type_created_at_idx" ON "events"("type", "created_at");

-- CreateIndex
CREATE INDEX "events_created_at_idx" ON "events"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "services_business_id_code_key" ON "services"("business_id", "code");

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

