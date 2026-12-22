-- Listas de afazeres: "Hoje" (diária), "Casa" e uma lista por trabalho.
-- `hidden` = o usuário fechou a lista (não aparece no Painel até reabrir).
CREATE TABLE IF NOT EXISTS todo_lists (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  kind       ENUM('daily','home','work') NOT NULL,
  name       VARCHAR(40) NOT NULL,
  hidden     TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_todo_lists_user_kind_name (user_id, kind, name),
  CONSTRAINT fk_todo_lists_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- `day` = dia (local do usuário) em que a tarefa foi planejada; NULL na lista "Casa" (sem data).
CREATE TABLE IF NOT EXISTS todo_items (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  list_id    INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  title      VARCHAR(120) NOT NULL,
  day        DATE NULL,
  done_at    DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_todo_items_list (list_id, day),
  CONSTRAINT fk_todo_items_list FOREIGN KEY (list_id) REFERENCES todo_lists (id) ON DELETE CASCADE,
  CONSTRAINT fk_todo_items_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
