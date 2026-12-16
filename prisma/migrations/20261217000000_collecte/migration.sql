-- AlterTable
ALTER TABLE "prospects" ADD COLUMN     "archive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "horaires" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "osm_id" TEXT,
ADD COLUMN     "regle_id" TEXT,
ADD COLUMN     "vu_osm_le" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "regles_collecte" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "metier" TEXT NOT NULL DEFAULT '',
    "tags" TEXT NOT NULL DEFAULT '',
    "zone_type" TEXT NOT NULL DEFAULT 'villes',
    "villes" TEXT NOT NULL DEFAULT '',
    "centre" TEXT NOT NULL DEFAULT '',
    "rayon_km" INTEGER,
    "frequence" TEXT NOT NULL DEFAULT 'hebdomadaire',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "enrichir_emails" BOOLEAN NOT NULL DEFAULT true,
    "dernier_run" TIMESTAMP(3),
    "derniere_erreur" TEXT,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "regles_collecte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "runs_collecte" (
    "id" TEXT NOT NULL,
    "regle_id" TEXT NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fin" TIMESTAMP(3),
    "ajouts" INTEGER NOT NULL DEFAULT 0,
    "majs" INTEGER NOT NULL DEFAULT 0,
    "archives" INTEGER NOT NULL DEFAULT 0,
    "emails" INTEGER NOT NULL DEFAULT 0,
    "erreur" TEXT,

    CONSTRAINT "runs_collecte_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "regles_collecte_business_id_idx" ON "regles_collecte"("business_id");

-- CreateIndex
CREATE INDEX "runs_collecte_regle_id_debut_idx" ON "runs_collecte"("regle_id", "debut");

-- CreateIndex
CREATE INDEX "prospects_regle_id_idx" ON "prospects"("regle_id");

-- CreateIndex
CREATE UNIQUE INDEX "prospects_business_id_osm_id_key" ON "prospects"("business_id", "osm_id");

-- AddForeignKey
ALTER TABLE "prospects" ADD CONSTRAINT "prospects_regle_id_fkey" FOREIGN KEY ("regle_id") REFERENCES "regles_collecte"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regles_collecte" ADD CONSTRAINT "regles_collecte_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "runs_collecte" ADD CONSTRAINT "runs_collecte_regle_id_fkey" FOREIGN KEY ("regle_id") REFERENCES "regles_collecte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

