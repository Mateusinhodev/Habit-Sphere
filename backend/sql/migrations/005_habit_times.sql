-- Horários do dia de cada hábito (lista de 'HH:MM' no fuso do usuário). A quantidade de horários
-- é a quantidade de vezes ao dia. NULL = hábito sem horário definido (sem lembretes).
ALTER TABLE habits ADD COLUMN times JSON NULL AFTER weekdays;
