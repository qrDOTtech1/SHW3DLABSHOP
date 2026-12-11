-- AlterEnum
ALTER TYPE "ServiceCategory" ADD VALUE 'pack';

-- AlterTable
ALTER TABLE "services" ADD COLUMN     "couleurs_max" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "logo_client" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "noms_multiples" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pack_contents" JSONB,
ADD COLUMN     "price_tiers" JSONB,
ADD COLUMN     "surface_imposee" TEXT;

-- CreateTable
CREATE TABLE "short_links" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "booking_id" TEXT,
    "clics" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "short_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "uploads" (
    "id" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "nom" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "uploads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "short_links_code_key" ON "short_links"("code");

