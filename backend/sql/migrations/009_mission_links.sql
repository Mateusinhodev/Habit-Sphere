-- Missão secundária pode ficar ligada a uma missão principal ou a um hobby. Sem ligação, vale só para o ano.
ALTER TABLE goals ADD COLUMN parent_id INT UNSIGNED NULL AFTER area_id;
ALTER TABLE goals ADD COLUMN activity_id INT UNSIGNED NULL AFTER parent_id;
ALTER TABLE goals ADD CONSTRAINT fk_goals_parent FOREIGN KEY (parent_id) REFERENCES goals (id) ON DELETE SET NULL;
ALTER TABLE goals ADD CONSTRAINT fk_goals_activity FOREIGN KEY (activity_id) REFERENCES activities (id) ON DELETE SET NULL;
