-- 002: áreas da vida (o "universo"), atividades avulsas e hábitos ligados a uma área.
-- Obs.: a exclusão de áreas com itens é barrada pela API (rota DELETE /areas/:id); o CASCADE no banco permite apagar uma conta inteira.
-- Migra os dados existentes: cada categoria de hábito vira uma área.

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE areas (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  name       VARCHAR(40)  NOT NULL,
  color      VARCHAR(16)  NOT NULL,
  icon       VARCHAR(16)  NOT NULL,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_areas_user_name (user_id, name),
  CONSTRAINT fk_areas_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- nomes antigos alinhados às áreas padrão
UPDATE habits SET category = 'Estudo' WHERE category = 'Aprendizado';

-- áreas padrão para todos os usuários (ignora as que já existem pelo nome)
INSERT IGNORE INTO areas (user_id, name, color, icon) SELECT id, 'Estudo', 'violet', '📚' FROM users;
INSERT IGNORE INTO areas (user_id, name, color, icon) SELECT id, 'Saúde', 'coral', '💪' FROM users;
INSERT IGNORE INTO areas (user_id, name, color, icon) SELECT id, 'Esportes', 'teal', '⚽' FROM users;
INSERT IGNORE INTO areas (user_id, name, color, icon) SELECT id, 'Entretenimento', 'pink', '🎮' FROM users;
INSERT IGNORE INTO areas (user_id, name, color, icon) SELECT id, 'Trabalho', 'sky', '💼' FROM users;
INSERT IGNORE INTO areas (user_id, name, color, icon) SELECT id, 'Bem-estar', 'mint', '🧘' FROM users;

-- as demais categorias existentes viram áreas do usuário
INSERT IGNORE INTO areas (user_id, name, color, icon)
SELECT user_id, category, MIN(color), MIN(icon) FROM habits GROUP BY user_id, category;

ALTER TABLE habits ADD COLUMN area_id INT UNSIGNED NULL AFTER user_id;
UPDATE habits h JOIN areas a ON a.user_id = h.user_id AND a.name = h.category SET h.area_id = a.id;
ALTER TABLE habits
  MODIFY area_id INT UNSIGNED NOT NULL,
  ADD KEY idx_habits_area (area_id),
  ADD CONSTRAINT fk_habits_area FOREIGN KEY (area_id) REFERENCES areas (id) ON DELETE CASCADE,
  DROP COLUMN category,
  DROP COLUMN color;

-- atividades avulsas: sem meta nem agenda, só tempo dedicado a uma área
CREATE TABLE activities (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  area_id    INT UNSIGNED NOT NULL,
  name       VARCHAR(40)  NOT NULL,
  icon       VARCHAR(16)  NOT NULL,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_activities_user (user_id),
  KEY idx_activities_area (area_id),
  CONSTRAINT fk_activities_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_activities_area FOREIGN KEY (area_id) REFERENCES areas (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE activity_days (
  activity_id   INT UNSIGNED NOT NULL,
  day           DATE NOT NULL,
  user_id       INT UNSIGNED NOT NULL,
  seconds       INT UNSIGNED NOT NULL DEFAULT 0,
  timer_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (activity_id, day),
  KEY idx_activity_days_user_day (user_id, day),
  CONSTRAINT fk_activity_days_activity FOREIGN KEY (activity_id) REFERENCES activities (id) ON DELETE CASCADE,
  CONSTRAINT fk_activity_days_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- uma sessão pertence a um hábito OU a uma atividade (o limite de 1 cronômetro por usuário continua valendo)
ALTER TABLE habit_sessions
  MODIFY habit_id INT UNSIGNED NULL,
  ADD COLUMN activity_id INT UNSIGNED NULL AFTER habit_id,
  ADD KEY idx_sessions_activity_time (activity_id, started_at),
  ADD CONSTRAINT fk_sessions_activity FOREIGN KEY (activity_id) REFERENCES activities (id) ON DELETE CASCADE,
  ADD CONSTRAINT ck_session_target CHECK ((habit_id IS NULL) <> (activity_id IS NULL));

SET FOREIGN_KEY_CHECKS = 1;
