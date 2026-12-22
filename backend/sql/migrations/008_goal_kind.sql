-- Metas viram missões: principal ou secundária no lugar de alta, média e baixa.
ALTER TABLE goals ADD COLUMN kind ENUM('main','side') NOT NULL DEFAULT 'side' AFTER notes;
UPDATE goals SET kind = 'main' WHERE importance = 'high';
ALTER TABLE goals DROP COLUMN importance;
