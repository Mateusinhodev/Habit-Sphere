-- Biblioteca de icones completa (nomes longos como lucide:graduation-cap) e cores livres (hexadecimal)
ALTER TABLE habits MODIFY icon VARCHAR(64) NOT NULL;
ALTER TABLE areas MODIFY icon VARCHAR(64) NOT NULL, MODIFY color VARCHAR(16) NOT NULL;
ALTER TABLE activities MODIFY icon VARCHAR(64) NOT NULL;
ALTER TABLE rewards MODIFY icon VARCHAR(64) NOT NULL DEFAULT 'gift';
ALTER TABLE reward_redemptions MODIFY icon VARCHAR(64) NOT NULL;
ALTER TABLE meds MODIFY icon VARCHAR(64) NOT NULL DEFAULT 'pill', MODIFY color VARCHAR(16) NOT NULL DEFAULT 'violet';
