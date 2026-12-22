-- Metas pessoais (horário de acordar e de dormir, meta diária de água), registro de sono e de água.
CREATE TABLE IF NOT EXISTS user_settings (
  user_id        INT UNSIGNED NOT NULL,
  wake_time      CHAR(5) NOT NULL DEFAULT '07:00',
  bed_time       CHAR(5) NOT NULL DEFAULT '23:00',
  water_goal_ml  SMALLINT UNSIGNED NOT NULL DEFAULT 2000,
  updated_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id),
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Uma noite de sono por dia: `day` é a data local em que a pessoa acordou.
CREATE TABLE IF NOT EXISTS sleep_logs (
  id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id   INT UNSIGNED NOT NULL,
  day       DATE NOT NULL,
  slept_at  DATETIME(3) NOT NULL,
  woke_at   DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sleep_user_day (user_id, day),
  CONSTRAINT fk_sleep_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS water_logs (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  day        DATE NOT NULL,
  ml         SMALLINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_water_user_day (user_id, day),
  CONSTRAINT fk_water_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
