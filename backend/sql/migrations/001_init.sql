-- Habit Sphere — schema MySQL 8
-- Datas/horas de sessões ficam em UTC; `day` é a data local do usuário (fuso em users.timezone).

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(60)  NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  timezone      VARCHAR(64)  NOT NULL DEFAULT 'America/Sao_Paulo',
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS habits (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  name        VARCHAR(40)  NOT NULL,
  category    VARCHAR(30)  NOT NULL,
  color       VARCHAR(16)  NOT NULL,
  icon        VARCHAR(16)  NOT NULL,
  min_minutes SMALLINT UNSIGNED NOT NULL,
  weekdays    JSON         NOT NULL COMMENT 'Array de 0 (domingo) a 6 (sábado)',
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  archived_at DATETIME(3)  NULL,
  PRIMARY KEY (id),
  KEY idx_habits_user (user_id, archived_at),
  CONSTRAINT fk_habits_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Cada trecho de tempo registrado. Cronômetro: ended_at NULL enquanto roda.
CREATE TABLE IF NOT EXISTS habit_sessions (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id      INT UNSIGNED NOT NULL,
  habit_id     INT UNSIGNED NOT NULL,
  source       ENUM('timer','manual') NOT NULL,
  started_at   DATETIME(3) NOT NULL,
  ended_at     DATETIME(3) NULL,
  seconds      INT UNSIGNED NOT NULL DEFAULT 0,
  day          DATE NOT NULL,
  -- garante no máximo um cronômetro rodando por usuário
  running_user INT UNSIGNED GENERATED ALWAYS AS (IF(ended_at IS NULL, user_id, NULL)) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY uq_one_running_timer (running_user),
  KEY idx_sessions_habit_time (habit_id, started_at),
  KEY idx_sessions_user_day (user_id, day),
  -- Sem FK em user_id: MySQL 8 proíbe FK com CASCADE na coluna-base de uma coluna gerada (running_user).
  -- Ao excluir um usuário, as sessões somem em cascata via hábitos/atividades.
  CONSTRAINT fk_sessions_habit FOREIGN KEY (habit_id) REFERENCES habits (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Agregado por hábito/dia. goal_seconds guarda a meta vigente naquele dia.
CREATE TABLE IF NOT EXISTS habit_days (
  habit_id      INT UNSIGNED NOT NULL,
  day           DATE NOT NULL,
  user_id       INT UNSIGNED NOT NULL,
  seconds       INT UNSIGNED NOT NULL DEFAULT 0,
  timer_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  goal_seconds  INT UNSIGNED NOT NULL,
  completed     TINYINT(1) NOT NULL DEFAULT 0,
  updated_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (habit_id, day),
  KEY idx_days_user_day (user_id, day),
  CONSTRAINT fk_days_habit FOREIGN KEY (habit_id) REFERENCES habits (id) ON DELETE CASCADE,
  CONSTRAINT fk_days_user  FOREIGN KEY (user_id)  REFERENCES users (id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id     INT UNSIGNED NOT NULL,
  code        VARCHAR(40)  NOT NULL,
  unlocked_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, code),
  CONSTRAINT fk_ach_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
