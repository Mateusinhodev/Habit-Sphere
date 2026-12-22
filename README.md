# Habit Sphere

Plataforma de hábitos baseada em **tempo investido**. Cada **área da vida** (Estudo, Saúde, Esportes, Entretenimento…) vira uma esfera num universo pessoal: hábitos e atividades avulsas dentro dela a fazem crescer com tempo e constância; áreas abandonadas encolhem.

**Stack:** React 19 + TypeScript + Vite + Tailwind 4 + React Query + Zustand · Node 22 + Express 5 + TypeScript · MySQL 8 · Redis · Docker + Nginx.

```
habit-sphere/
├── backend/            API REST (Express + TS)
│   ├── sql/migrations/ migrações SQL versionadas (rodam sozinhas ao iniciar a API)
│   ├── src/domain/     regras puras: sequência, crescimento, conquistas, datas
│   ├── src/services/   estatísticas, cronômetro/registro manual, dashboard, relatórios
│   ├── src/routes/     auth, hábitos, insights
│   └── tests/          unitários (domínio) + integração (API contra MySQL real)
├── frontend/           SPA React
│   └── src/            pages, components, api (React Query), store (Zustand), lib
├── docker-compose.yml  mysql + redis + backend + web (Nginx)
└── .env.example
```

## Rodando com Docker

```bash
cp .env.example .env        # troque as senhas e o JWT_SECRET
docker compose up --build
```

App em **http://localhost:8080** (Nginx serve o front e encaminha `/api/*` para a API).

## Rodando em desenvolvimento

Precisa de MySQL 8 e Redis locais (ou `docker compose up mysql redis`, que expõe só na rede interna — publique as portas se for usar assim).

```bash
# 1) API
cd backend
cp .env.example .env
npm install
npm run migrate      # cria as tabelas
npm run seed         # opcional: usuário demo@habitsphere.dev / demo12345 com 60 dias de histórico
npm run dev          # http://localhost:3333

# 2) Web (outro terminal)
cd frontend
npm install
npm run dev          # http://localhost:5173  (proxy /api -> :3333)
```

## Testes

```bash
cd backend  && npm test                       # unitários do domínio
cd backend  && RUN_INTEGRATION=1 DATABASE_URL=mysql://habit:habit@127.0.0.1:3306/habit_sphere npm test   # + API contra MySQL
cd frontend && npm test && npm run build      # utilitários + typecheck + build
```

## API

Todas as rotas (exceto `/auth/*` e `/health`) exigem `Authorization: Bearer <token>`. Erros seguem `{ "error": { "code", "message" } }`.

| Método | Rota | O que faz |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Cadastro e login (JWT 7 dias). Login tem limite de tentativas via Redis |
| GET | `/auth/me` | Usuário atual |
| GET/POST | `/habits` | Lista / cria (máx. 10 ativos) |
| PATCH/DELETE | `/habits/:id` | Edita / **exclui definitivamente** (apaga o histórico). `times` = horários do dia (`["08:00","19:30"]`, até 6; vazio/`null` = sem horário) |
| GET/POST | `/areas` | Lista / cria áreas da vida (máx. 12) |
| PATCH/DELETE | `/areas/:id` | Edita / exclui (só se estiver vazia; senão 409 `AREA_NOT_EMPTY`) |
| GET/POST | `/activities` | Atividades avulsas (sem meta), cada uma numa área |
| PATCH/DELETE | `/activities/:id` | Edita / exclui (apaga o tempo registrado) |
| POST | `/activities/:id/timer/start` · `/timer/stop` · `/manual` | Igual aos hábitos |
| POST | `/habits/:id/timer/start` · `/timer/stop` | Inicia / pausa o cronômetro (progresso parcial fica salvo) |
| POST | `/habits/:id/manual` | Registro manual `{ startedAt, endedAt }` |
| GET | `/todos` | Listas fixas **Trabalho**, **Pessoal** e **Casa** com as tarefas pendentes (e as concluídas hoje) |
| PATCH | `/todos/lists/:id` | Fecha/reabre a lista `{ hidden }` |
| POST | `/todos/lists/:id/items` | Cria tarefa `{ title, dueDay?, tag? }` (`tag` = nome do trabalho, só em Trabalho) |
| PATCH/DELETE | `/todos/items/:id` | Conclui/desfaz `{ done }`, muda título, prazo e etiqueta / exclui |
| GET | `/dashboard` | Resumo do dia + hábitos + cronômetro ativo |
| GET | `/universe` | Tamanho/estatísticas de cada esfera |
| GET | `/reports?period=daily\|weekly\|monthly&date=AAAA-MM-DD` | Relatórios |
| GET | `/achievements` | Conquistas e progresso |

## Regras de negócio (decisões tomadas)

O documento original deixa alguns pontos em aberto. Estas são as escolhas feitas — todas concentradas em `backend/src/domain/` e fáceis de ajustar:

- **Conclusão:** soma do tempo do dia (cronômetro + manual) ≥ meta. A meta vigente no dia fica gravada em `habit_days.goal_seconds`; editar a meta só afeta de hoje em diante.
- **Um cronômetro por vez** por usuário (hábitos e atividades juntos) (garantido por índice único no banco). Trava de segurança: sessão do cronômetro é limitada a 12 h.
- **Registro manual:** até 16 h, últimos 30 dias, sem futuro e sem sobrepor outro registro do mesmo hábito.
- **Fuso horário:** o "dia" do usuário usa o fuso gravado no cadastro. Uma sessão que cruza a meia-noite conta inteira no dia em que começou.
- **Sequência (streak):** dias agendados perdidos zeram; dias de folga não quebram; o dia de hoje só quebra depois de passar. A sequência geral do painel ("dias seguidos com 100% dos hábitos") só conta o dia em que **todos** os hábitos agendados foram concluídos; atividades avulsas não entram. Dia sem hábito agendado não soma nem quebra, e hoje só quebra depois de acabar.
- **Crescimento da esfera** (`domain/growth.ts`): combina dias concluídos, horas acumuladas, sequência, frequência das últimas 4 semanas e uso do cronômetro (bônus de até 10%). Satura suavemente (nunca passa de 100%).
- **Encolhimento:** depois de 2 dias *agendados* perdidos, a esfera perde 4% por dia perdido, até o piso de 40%. Fins de semana de um hábito de dias úteis não contam.
- **Conquistas:** 6 marcos em `domain/achievements.ts`. "100 sessões com cronômetro" conta *dias concluídos que usaram o cronômetro*. Conquista obtida nunca é revogada.
- **Áreas, hábitos e atividades:** o universo é feito de áreas. Todo hábito e toda atividade pertence a uma área e usa a cor dela. Atividades não têm meta nem dias fixos. Uma área vazia não aparece como esfera.
- **Crescimento da área:** um dia é "ativo" na área com ≥ 10 min somados (hábitos + atividades) ou um hábito concluído. Depois de 2 dias sem atividade, a esfera encolhe como descrito acima.
- **Exclusão é definitiva** (hábito, atividade, área) e pede confirmação em dois passos. Uma área só pode ser excluída quando não tem hábitos nem atividades.
- **Migrações:** `npm run migrate` (ou simplesmente iniciar a API) aplica as pendentes. A 002 converte bancos antigos: categorias viram áreas.
- **Afazeres:** três listas fixas — *Trabalho* (cada tarefa leva o nome do trabalho), *Pessoal* e *Casa*. Cada tarefa pode ter **prazo**. Pendente aparece até ser concluída; com prazo vencido fica marcada como **atrasada** ("atrasada há N dias"). Concluída **some** da lista (fica só em "Concluídas hoje", para desfazer). Cada lista pode ser **fechada** (some do Painel e dos avisos) e reaberta em "Listas fechadas".
- **Horários e vezes ao dia (hábitos):** cada hábito pode ter de 1 a 6 horários no dia (a quantidade de horários é o número de vezes ao dia). A meta diária continua sendo o **total** do dia, não por vez. A *n*-ésima vez conta como feita quando existem *n* sessões do dia (cronômetro ou manual) com pelo menos 1 min. O lembrete de um hábito dispara quando chega o horário da próxima vez ainda não feita, enquanto a meta do dia não estiver cumprida e o cronômetro não estiver rodando; só há um lembrete por hábito (o do primeiro horário pendente). Só em dias agendados do hábito. Os horários seguem o fuso do usuário.
- **Avisos (sino):** o sino no topo lista os hábitos na hora e as tarefas atrasadas e as que vencem hoje ou amanhã (o número vermelho conta atrasadas + hoje). Se o usuário permitir, o navegador também mostra uma notificação uma vez por tarefa/estado/dia. Os avisos do navegador funcionam **com o Habit Sphere aberto em alguma aba** (a lista é atualizada a cada minuto). Aviso com o site fechado exigiria Web Push (service worker + chaves VAPID + envio pelo servidor), ainda não implementado.
- **Cache (Redis):** universo e relatórios por 2 min, invalidado a cada escrita. Se o Redis cair, a API segue funcionando sem cache.

## Deploy

- **Tudo em uma VPS:** `docker compose up -d --build` atrás de um proxy TLS (Caddy/Traefik/Nginx do host) apontando para a porta 8080.
- **Front na Vercel:** build com `VITE_API_URL=https://sua-api.exemplo.com` e adicione o domínio da Vercel em `CORS_ORIGIN` da API (a Vercel não usa o proxy do Nginx).

## Próximos passos sugeridos

Notificações/lembretes, edição de perfil e fuso, recuperação de senha, ranking entre amigos, integração com relógios. O desenho atual (agregado `habit_days` + sessões) já comporta a maioria sem mudar o schema.
