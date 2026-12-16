-- AlterEnum
ALTER TYPE "EmailType" ADD VALUE 'post_google';

-- CreateTable
CREATE TABLE "posts_google" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "fiche" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "lien_cta" TEXT,
    "image_url" TEXT,
    "publier_le" TIMESTAMP(3) NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'programme',
    "buffer_ids" JSONB,
    "erreur" TEXT,
    "publie_le" TIMESTAMP(3),
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "posts_google_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "posts_google_statut_publier_le_idx" ON "posts_google"("statut", "publier_le");

-- CreateIndex
CREATE INDEX "posts_google_business_id_idx" ON "posts_google"("business_id");

-- AddForeignKey
ALTER TABLE "posts_google" ADD CONSTRAINT "posts_google_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

