-- CreateTable
CREATE TABLE "courriels" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "sens" TEXT NOT NULL,
    "resend_id" TEXT,
    "message_id" TEXT,
    "in_reply_to" TEXT,
    "thread_key" TEXT NOT NULL,
    "de" TEXT NOT NULL,
    "de_nom" TEXT NOT NULL DEFAULT '',
    "a" TEXT[],
    "cc" TEXT[],
    "objet" TEXT NOT NULL DEFAULT '',
    "texte" TEXT NOT NULL DEFAULT '',
    "html" TEXT NOT NULL DEFAULT '',
    "lu" BOOLEAN NOT NULL DEFAULT false,
    "archive" BOOLEAN NOT NULL DEFAULT false,
    "etoile" BOOLEAN NOT NULL DEFAULT false,
    "a_recuperer" BOOLEAN NOT NULL DEFAULT false,
    "spf" TEXT,
    "dkim" TEXT,
    "dmarc" TEXT,
    "pieces" JSONB,
    "recu_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "courriels_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "courriels_resend_id_key" ON "courriels"("resend_id");

-- CreateIndex
CREATE INDEX "courriels_business_id_recu_le_idx" ON "courriels"("business_id", "recu_le");

-- CreateIndex
CREATE INDEX "courriels_business_id_thread_key_idx" ON "courriels"("business_id", "thread_key");

-- AddForeignKey
ALTER TABLE "courriels" ADD CONSTRAINT "courriels_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

