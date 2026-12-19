-- Carte souvenir (particuliers) : sa propre categorie de produit. Seule dans sa migration : PostgreSQL interdit
-- d'utiliser une valeur d'enum dans la transaction qui l'ajoute (le produit est cree ensuite, au demarrage).
ALTER TYPE "ServiceCategory" ADD VALUE IF NOT EXISTS 'souvenir';
