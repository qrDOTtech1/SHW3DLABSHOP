-- AlterTable
ALTER TABLE "services" ADD COLUMN     "option_grattoir" BOOLEAN NOT NULL DEFAULT false;

UPDATE "services" SET "option_grattoir" = true WHERE "category" = 'nfc';
