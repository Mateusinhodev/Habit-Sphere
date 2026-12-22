-- Medicamentos e vitaminas (horários, doses tomadas, estoque) e tempo de tela do celular.
CREATE TABLE IF NOT EXISTS meds (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  name        VARCHAR(80) NOT NULL,
  kind        ENUM('medicine','vitamin','supplement') NOT NULL DEFAULT 'medicine',
  dose        VARCHAR(60) NULL COMMENT 'texto livre, ex.: 500 mg ou 1 comprimido',
  times       JSON NOT NULL COMMENT 'horários HH:MM; a quantidade é o número de doses por dia',
  weekdays    JSON NOT NULL COMMENT 'Array de 0 (domingo) a 6 (sábado)',
  start_day   DATE NOT NULL,
  end_day     DATE NULL COMMENT 'último dia do tratamento; NULL = uso contínuo',
  stock       INT UNSIGNED NULL COMMENT 'unidades que restam; cai 1 a cada dose tomada',
  notes       VARCHAR(200) NULL,
  icon        VARCHAR(16) NOT NULL DEFAULT 'pill',
  color       VARCHAR(12) NOT NULL DEFAULT 'violet',
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_meds_user (user_id),
  CONSTRAINT fk_meds_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- cada dose é (medicamento, dia, posição na lista de horários); o horário fica copiado para o histórico
CREATE TABLE IF NOT EXISTS med_doses (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  med_id      INT UNSIGNED NOT NULL,
  day         DATE NOT NULL,
  slot        TINYINT UNSIGNED NOT NULL,
  time        CHAR(5) NOT NULL,
  status      ENUM('taken','skipped') NOT NULL,
  taken_at    DATETIME(3) NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_dose (med_id, day, slot),
  KEY idx_dose_user_day (user_id, day),
  CONSTRAINT fk_dose_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_dose_med FOREIGN KEY (med_id) REFERENCES meds (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- tempo de tela informado pelo usuário (o navegador não consegue ler o celular); guarda a meta vigente no dia
CREATE TABLE IF NOT EXISTS screen_logs (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  day         DATE NOT NULL,
  minutes     SMALLINT UNSIGNED NOT NULL,
  pickups     SMALLINT UNSIGNED NULL,
  apps        JSON NULL COMMENT 'até 5 apps mais usados: [{name, minutes}]',
  goal_min    SMALLINT UNSIGNED NOT NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_screen_day (user_id, day),
  CONSTRAINT fk_screen_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE user_settings ADD COLUMN screen_goal_min SMALLINT UNSIGNED NOT NULL DEFAULT 180;
