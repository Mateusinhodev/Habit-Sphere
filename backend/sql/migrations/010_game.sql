-- Gamificação: XP ganho (cada evento só vale uma vez), loja de recompensas e resgates.
CREATE TABLE IF NOT EXISTS xp_events (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  kind        VARCHAR(24) NOT NULL,
  ref         VARCHAR(64) NOT NULL,
  xp          INT UNSIGNED NOT NULL,
  day         DATE NOT NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_xp_event (user_id, kind, ref),
  KEY idx_xp_user_day (user_id, day),
  CONSTRAINT fk_xp_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS rewards (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  name        VARCHAR(60) NOT NULL,
  icon        VARCHAR(16) NOT NULL DEFAULT 'gift',
  cost        INT UNSIGNED NOT NULL,
  notes       VARCHAR(200) NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_rewards_user (user_id),
  CONSTRAINT fk_rewards_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- nome, ícone e custo ficam copiados: apagar ou mudar a recompensa não altera o que já foi resgatado
CREATE TABLE IF NOT EXISTS reward_redemptions (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  reward_id   INT UNSIGNED NULL,
  name        VARCHAR(60) NOT NULL,
  icon        VARCHAR(16) NOT NULL,
  cost        INT UNSIGNED NOT NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  used_at     DATETIME(3) NULL,
  PRIMARY KEY (id),
  KEY idx_redeem_user (user_id, used_at),
  CONSTRAINT fk_redeem_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_redeem_reward FOREIGN KEY (reward_id) REFERENCES rewards (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- quem já usava o app ganha as recompensas de exemplo (novos usuários recebem no cadastro)
INSERT INTO rewards (user_id, name, icon, cost)
SELECT u.id, d.name, d.icon, d.cost FROM users u CROSS JOIN (
  SELECT 'Coca-Cola gelada' AS name, 'soda' AS icon, 150 AS cost
  UNION ALL SELECT 'Sobremesa', 'icecream', 200
  UNION ALL SELECT '1h de videogame', 'game', 300
  UNION ALL SELECT 'X-tudo', 'sandwich', 500
  UNION ALL SELECT 'Sessão de filme', 'movie', 600
  UNION ALL SELECT 'Pizza', 'pizza', 700
  UNION ALL SELECT 'Rolê com os amigos', 'party', 900
  UNION ALL SELECT 'Dia de folga', 'palmtree', 2000
) d;
