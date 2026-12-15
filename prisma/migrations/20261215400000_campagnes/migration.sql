-- AlterTable
ALTER TABLE "prospects" ADD COLUMN     "dernier_envoi" TIMESTAMP(3),
ADD COLUMN     "envois" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "jeton" TEXT;
-- prospects deja importes : un jeton unique chacun avant de rendre la colonne obligatoire
UPDATE "prospects" SET "jeton" = md5(random()::text || "id" || clock_timestamp()::text) WHERE "jeton" IS NULL;
ALTER TABLE "prospects" ALTER COLUMN "jeton" SET NOT NULL;

-- CreateTable
CREATE TABLE "modeles_email" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "cle" TEXT NOT NULL,
    "objet" TEXT NOT NULL,
    "corps" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "modeles_email_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "modeles_email_business_id_cle_key" ON "modeles_email"("business_id", "cle");

-- CreateIndex
CREATE UNIQUE INDEX "prospects_jeton_key" ON "prospects"("jeton");

-- AddForeignKey
ALTER TABLE "modeles_email" ADD CONSTRAINT "modeles_email_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

