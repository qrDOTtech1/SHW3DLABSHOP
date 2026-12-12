-- AlterTable
ALTER TABLE "services" ADD COLUMN     "option_braille" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "option_led" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "outil" TEXT;

