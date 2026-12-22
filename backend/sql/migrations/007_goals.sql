-- Mapa de metas do ano: cada meta pertence a uma área da vida e tem um grau de importância.
CREATE TABLE IF NOT EXISTS goals (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  area_id     INT UNSIGNED NOT NULL,
  title       VARCHAR(120) NOT NULL,
  notes       VARCHAR(500) NULL,
  importance  ENUM('high','medium','low') NOT NULL DEFAULT 'medium',
  due_day     DATE NULL,
  done_at     DATETIME(3) NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_goals_user (user_id, done_at),
  CONSTRAINT fk_goals_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_goals_area FOREIGN KEY (area_id) REFERENCES areas (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
