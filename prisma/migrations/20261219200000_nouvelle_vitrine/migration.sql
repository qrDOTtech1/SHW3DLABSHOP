-- CreateTable
CREATE TABLE "vitrine_reglages" (
    "id" TEXT NOT NULL,
    "pages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "modifie_par" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vitrine_reglages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "demandes" (
    "id" TEXT NOT NULL,
    "sujet" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "tel" TEXT,
    "message" TEXT NOT NULL,
    "empreinte" TEXT,
    "traitee_le" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "demandes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "demande_fichiers" (
    "id" TEXT NOT NULL,
    "demande_id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "demande_fichiers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "demandes_created_at_idx" ON "demandes"("created_at");

-- CreateIndex
CREATE INDEX "demandes_empreinte_created_at_idx" ON "demandes"("empreinte", "created_at");

-- CreateIndex
CREATE INDEX "demande_fichiers_demande_id_idx" ON "demande_fichiers"("demande_id");

-- AddForeignKey
ALTER TABLE "demande_fichiers" ADD CONSTRAINT "demande_fichiers_demande_id_fkey" FOREIGN KEY ("demande_id") REFERENCES "demandes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

