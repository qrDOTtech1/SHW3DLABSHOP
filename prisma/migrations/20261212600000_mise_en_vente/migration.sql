-- Mise en vente (une seule fois) : gamme Bi Tag, cartes-outils, braille et puce lumineuse.
UPDATE "services" SET "is_active" = true
  WHERE "code" IN ('carte-bi-tag', 'porte-cle-bi-tag', 'carte-aimantee', 'carte-regle', 'carte-peigne', 'carte-jauge');
UPDATE "services" SET "option_braille" = true WHERE "category" IN ('nfc', 'keychain');
UPDATE "services" SET "option_led" = true WHERE "category" IN ('nfc', 'keychain') AND "with_nfc" = true AND "bi_tag" = false;
