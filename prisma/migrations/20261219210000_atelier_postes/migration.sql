CREATE TABLE "atelier_postes" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "empreinte" TEXT NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "autorise_le" TIMESTAMP(3),
    "vu_le" TIMESTAMP(3),
    CONSTRAINT "atelier_postes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "atelier_postes_code_key" ON "atelier_postes"("code");
CREATE UNIQUE INDEX "atelier_postes_empreinte_key" ON "atelier_postes"("empreinte");
