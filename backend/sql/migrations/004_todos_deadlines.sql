-- Afazeres v2: listas fixas Pessoal, Casa e Trabalho. Cada tarefa tem prazo (due_day) e,
-- no Trabalho, uma etiqueta com o nome do trabalho (tag).

ALTER TABLE todo_items ADD COLUMN due_day DATE NULL AFTER title;
ALTER TABLE todo_items ADD COLUMN tag VARCHAR(40) NULL AFTER due_day;
ALTER TABLE todo_items ADD COLUMN done_day DATE NULL AFTER done_at;

-- o antigo "dia planejado" vira o prazo
UPDATE todo_items SET due_day = day WHERE day IS NOT NULL;

ALTER TABLE todo_items ADD KEY idx_todo_items_list_due (list_id, due_day);
ALTER TABLE todo_items DROP INDEX idx_todo_items_list;
ALTER TABLE todo_items DROP COLUMN day;

-- "Hoje" vira "Pessoal"
ALTER TABLE todo_lists MODIFY kind ENUM('daily','home','work','personal') NOT NULL;
UPDATE todo_lists SET kind = 'personal', name = 'Pessoal' WHERE kind = 'daily';
ALTER TABLE todo_lists MODIFY kind ENUM('home','work','personal') NOT NULL;

-- uma única lista "Trabalho" por usuário: as listas por trabalho viram etiquetas nas tarefas
INSERT IGNORE INTO todo_lists (user_id, kind, name) SELECT DISTINCT user_id, 'work', 'Trabalho' FROM todo_lists WHERE kind = 'work';

UPDATE todo_items i
  JOIN todo_lists l ON l.id = i.list_id AND l.kind = 'work' AND l.name <> 'Trabalho'
  JOIN todo_lists b ON b.user_id = l.user_id AND b.kind = 'work' AND b.name = 'Trabalho'
   SET i.tag = l.name, i.list_id = b.id;

DELETE FROM todo_lists WHERE kind = 'work' AND name <> 'Trabalho';
