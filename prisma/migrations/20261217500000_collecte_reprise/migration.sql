-- AlterTable
ALTER TABLE "regles_collecte" ADD COLUMN     "cycle_debut" TIMESTAMP(3),
ADD COLUMN     "echecs_cycle" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "essais_ville" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "prochaine_ville" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "runs_collecte" ADD COLUMN     "ville" TEXT;

