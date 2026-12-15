-- CreateTable
CREATE TABLE "prospects" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "nom" TEXT NOT NULL DEFAULT '',
    "entreprise" TEXT NOT NULL DEFAULT '',
    "metier" TEXT NOT NULL DEFAULT '',
    "ville" TEXT NOT NULL DEFAULT '',
    "code_postal" TEXT NOT NULL DEFAULT '',
    "telephone" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "site" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "statut" TEXT NOT NULL DEFAULT 'a_contacter',
    "prochaine_action" TIMESTAMP(3),
    "montant_cents" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prospects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prospect_actions" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "resume" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prospect_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "prospects_business_id_statut_idx" ON "prospects"("business_id", "statut");

-- CreateIndex
CREATE INDEX "prospects_business_id_prochaine_action_idx" ON "prospects"("business_id", "prochaine_action");

-- CreateIndex
CREATE INDEX "prospect_actions_prospect_id_created_at_idx" ON "prospect_actions"("prospect_id", "created_at");

-- AddForeignKey
ALTER TABLE "prospects" ADD CONSTRAINT "prospects_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospect_actions" ADD CONSTRAINT "prospect_actions_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

