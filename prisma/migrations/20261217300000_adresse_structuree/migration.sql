-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "adresse_cp" TEXT,
ADD COLUMN     "adresse_lat" DOUBLE PRECISION,
ADD COLUMN     "adresse_lon" DOUBLE PRECISION,
ADD COLUMN     "adresse_ville" TEXT;

