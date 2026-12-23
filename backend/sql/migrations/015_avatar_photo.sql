-- Avatar com foto: a imagem (JPEG, PNG ou WebP ja reduzida pelo navegador) fica na propria conta como data URL.
-- O avatar de personagem foi removido, entao a coluna da migracao 014 sai.
ALTER TABLE users DROP COLUMN avatar_char, ADD COLUMN avatar_photo MEDIUMTEXT NULL;
