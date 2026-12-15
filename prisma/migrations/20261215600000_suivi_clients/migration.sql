-- AlterEnum
ALTER TYPE "EmailType" ADD VALUE 'suivi_parrainage';

-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "jeton_email" TEXT,
ADD COLUMN     "refus_emails" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "suivi_envoye_le" TIMESTAMP(3);

-- clients existants : un jeton chacun avant de rendre la colonne obligatoire
UPDATE "customers" SET "jeton_email" = md5(random()::text || "id" || clock_timestamp()::text) WHERE "jeton_email" IS NULL;
ALTER TABLE "customers" ALTER COLUMN "jeton_email" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "customers_jeton_email_key" ON "customers"("jeton_email");

