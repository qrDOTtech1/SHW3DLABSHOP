-- Anciens produits de la première version, en doublon avec la gamme actuelle (une seule fois).
UPDATE "services" SET "is_active" = false
  WHERE "name" IN ('Carte de visite NFC personnalisée', 'Porte-clé NFC personnalisé')
    AND ("code" IS NULL OR "code" NOT IN ('carte-nfc-pro', 'porte-cle-nfc', 'carte-bi-tag', 'porte-cle-bi-tag'));
