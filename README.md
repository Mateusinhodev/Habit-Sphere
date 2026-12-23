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
| GET/POST | `/activities` | Hobbies (sem meta nem dias fixos), cada um numa área |
| PATCH/DELETE | `/activities/:id` | Edita / exclui (apaga o tempo registrado) |
| POST | `/activities/:id/timer/start` · `/timer/stop` · `/manual` | Igual aos hábitos |
| POST | `/habits/:id/timer/start` · `/timer/stop` | Inicia / pausa o cronômetro (progresso parcial fica salvo) |
| POST | `/habits/:id/manual` | Registro manual `{ startedAt, endedAt }` |
| GET | `/todos` | Listas fixas **Trabalho**, **Pessoal** e **Casa** com as tarefas pendentes (e as concluídas hoje) |
| PATCH | `/todos/lists/:id` | Fecha/reabre a lista `{ hidden }` |
| POST | `/todos/lists/:id/items` | Cria tarefa `{ title, dueDay?, tag? }` (`tag` = nome do trabalho, só em Trabalho) |
| PATCH/DELETE | `/todos/items/:id` | Conclui/desfaz `{ done }`, muda título, prazo e etiqueta / exclui |
| GET/PATCH | `/settings` | Metas da rotina `{ wakeTime, bedTime, waterGoalMl }` (acordar/dormir em `HH:MM`; água de 500 a 10 000 ml) |
| GET | `/sleep` | Meta, últimas 14 noites e resumo dos últimos 7 dias (média, metas cumpridas, dívida de sono) |
| PUT | `/sleep` | Registra/atualiza a noite `{ sleptAt, wokeAt }` (ISO). Uma noite por dia em que a pessoa acordou |
| DELETE | `/sleep/:id` | Exclui um registro de sono |
| GET/POST | `/water` | Água de hoje (total, meta, registros, últimos 7 dias) / adiciona `{ ml }` (50 a 2000) |
| DELETE | `/water/:id` | Desfaz um registro de água |
| GET/POST | `/goals` | Missões do ano (2027): lista com resumo e `byKind` / cria `{ title, areaId, kind: main\|side, dueDay?, notes?, parentId?, activityId? }` (máx. 120) |
| PATCH/DELETE | `/goals/:id` | Edita, cumpre/reabre `{ done }` / exclui |
| GET | `/dashboard` | Resumo do dia + hábitos + cronômetro ativo |
| GET | `/universe` | Tamanho/estatísticas de cada esfera |
| GET | `/reports?period=daily\|weekly\|monthly\|yearly&date=AAAA-MM-DD` ou `period=custom&from=…&to=…` | Relatório de hábitos, áreas e hobbies (período livre: até 366 dias) |
| GET | `/reports/overview?<mesmos parâmetros>` | Visão geral: hábitos, horários, sono, água, afazeres e missões, série diária e comparação com o período anterior de mesmo tamanho |
| GET | `/reports/scorecard` | Placar de hoje, da semana e do mês |
| GET | `/game/profile` | Nível, XP, moedas, XP por fonte, regras e últimos ganhos (a primeira chamada paga o XP de todo o histórico) |
| GET/POST/PATCH/DELETE | `/game/rewards[/:id]` | Loja: recompensas que o próprio usuário cria, com preço em moedas (máx. 30) |
| POST | `/game/rewards/:id/redeem` | Troca moedas por uma recompensa (débito atômico; 409 se faltar saldo) |
| POST/DELETE | `/game/redemptions/:id[/use]` | Marca como usada ou desfaz o resgate (só se ainda não foi usado) |
| GET | `/achievements` | Conquistas e progresso |
| GET/POST/PATCH/DELETE | `/meds[/:id]` | Medicamentos, vitaminas e suplementos: horários (1 a 8 por dia), dias da semana, início/fim do tratamento, estoque (máx. 20) |
| GET | `/meds/today?date=` | Doses do dia (hoje ou um dia passado) com situação: tomada, pulada, na hora, atrasada, a seguir |
| POST/DELETE | `/meds/:id/doses` | Marca a dose (`{slot, status: taken\|skipped, day?}`) ou desfaz o registro (`?slot=&day=`) |
| GET | `/meds/history?days=` | Adesão por dia e por medicamento (7 a 180 dias) e sequência de dias completos |
| GET | `/screen?days=` | Tempo de tela: registros, meta, médias, dias na meta, sequência e apps mais usados |
| PUT / DELETE | `/screen`, `/screen/:day` | Registra (ou corrige) o tempo de tela de um dia / apaga o registro |

## Regras de negócio (decisões tomadas)

O documento original deixa alguns pontos em aberto. Estas são as escolhas feitas — todas concentradas em `backend/src/domain/` e fáceis de ajustar:

- **Conclusão:** soma do tempo do dia (cronômetro + manual) ≥ meta. A meta vigente no dia fica gravada em `habit_days.goal_seconds`; editar a meta só afeta de hoje em diante.
- **Um cronômetro por vez** por usuário (hábitos e hobbies juntos) (garantido por índice único no banco). Trava de segurança: sessão do cronômetro é limitada a 12 h.
- **Registro manual:** até 16 h, últimos 30 dias, sem futuro e sem sobrepor outro registro do mesmo hábito.
- **Fuso horário:** o "dia" do usuário usa o fuso gravado no cadastro. Uma sessão que cruza a meia-noite conta inteira no dia em que começou.
- **Sequência (streak):** dia agendado perdido zera a sequência (o recorde fica guardado); dias de folga não quebram; o dia de hoje só quebra depois de passar. A sequência geral do painel ("dias seguidos com 100% dos hábitos") só conta o dia em que **todos** os hábitos agendados foram concluídos; atividades avulsas não entram. Dia sem hábito agendado não soma nem quebra, e hoje só quebra depois de acabar.
- **Crescimento da esfera** (`domain/growth.ts`): combina dias concluídos, horas acumuladas, sequência, frequência das últimas 4 semanas e uso do cronômetro (bônus de até 10%). Satura suavemente (nunca passa de 100%).
- **Encolhimento:** depois de 2 dias *agendados* perdidos, a esfera perde 4% por dia perdido, até o piso de 40%. Fins de semana de um hábito de dias úteis não contam.
- **Conquistas:** 6 marcos em `domain/achievements.ts`. "100 sessões com cronômetro" conta *dias concluídos que usaram o cronômetro*. Conquista obtida nunca é revogada.
- **Áreas, hábitos e hobbies:** o universo é feito de áreas. Todo hábito e todo hobby (antes chamados de “atividades avulsas”) pertence a uma área e usa a cor dela. Hobbies não têm meta nem dias fixos. Uma área vazia não aparece como esfera.
- **Crescimento da área:** um dia é "ativo" na área com ≥ 10 min somados (hábitos + hobbies) ou um hábito concluído. Depois de 2 dias sem atividade, a esfera encolhe como descrito acima.
- **Ícones:** a interface usa a biblioteca [Lucide](https://lucide.dev) (`lucide-react`, open source, sem CDN). O banco guarda a *chave* do ícone (`book`, `dumbbell`…; lista em `frontend/src/components/Icon.tsx`). Emojis salvos em versões antigas continuam funcionando: são convertidos para o ícone equivalente na hora de exibir. Além da lista clássica, o botão **Mais ícones** abre toda a biblioteca Lucide (~2.200 ícones, busca em português e inglês); essas escolhas são gravadas como `lucide:nome-do-icone` e o catálogo só é baixado quando necessário. Para incluir um ícone na lista de sugestões, adicione uma linha em `ICON_SET` e em `PICKER_ICONS`.
- **Cores:** áreas e remédios aceitam as 8 cores clássicas (`coral`, `teal`…) ou qualquer cor `#rrggbb` (paleta de ~80 tons, seletor livre e código hexadecimal).
- **Frase do topo:** "Busque o seu auge em {ano}" (`frontend/src/components/PeakBanner.tsx`). O ano é o corrente e, a partir de 1º de dezembro, já mostra o seguinte (`peakYear` em `lib/format.ts`).
- **Exclusão é definitiva** (hábito, hobby, área) e pede confirmação em dois passos. Uma área só pode ser excluída quando não tem hábitos nem atividades.
- **Migrações:** `npm run migrate` (ou simplesmente iniciar a API) aplica as pendentes. A 002 converte bancos antigos: categorias viram áreas.
- **Afazeres:** três listas fixas — *Trabalho* (cada tarefa leva o nome do trabalho), *Pessoal* e *Casa*. Cada tarefa pode ter **prazo**. Pendente aparece até ser concluída; com prazo vencido fica marcada como **atrasada** ("atrasada há N dias"). Concluída **some** da lista (fica só em "Concluídas hoje", para desfazer). Cada lista pode ser **fechada** (some do Painel e dos avisos) e reaberta em "Listas fechadas".
- **Horários e vezes ao dia (hábitos):** cada hábito pode ter de 1 a 6 horários no dia (a quantidade de horários é o número de vezes ao dia). A meta diária continua sendo o **total** do dia, não por vez. A *n*-ésima vez conta como feita quando existem *n* sessões do dia (cronômetro ou manual) com pelo menos 1 min. O lembrete de um hábito dispara quando chega o horário da próxima vez ainda não feita, enquanto a meta do dia não estiver cumprida e o cronômetro não estiver rodando; só há um lembrete por hábito (o do primeiro horário pendente). Só em dias agendados do hábito. Os horários seguem o fuso do usuário.
- **Rotina (aba):** monta o dia, para cada dia da semana, com a hora de acordar, a hora de cada vez de cada hábito e a hora de dormir, em ordem. Cada vez dura, por estimativa, a meta diária dividida pelas vezes. Há aviso quando uma vez começa antes da anterior terminar ou cai no horário de sono. Hábitos sem horário ficam numa caixa à parte. No dia de hoje aparecem o marcador "agora" e o estado de cada vez (feita / na hora). Dormir depois da meia-noite funciona (ex.: dormir 01:00).
- **Sono:** a meta de dormir/acordar precisa dar entre **4 e 12 h** de sono. O registro guarda hora de dormir e de acordar (máx. 20 h, mínimo 30 min, sem futuro, até 60 dias atrás). A noite é do **dia em que acordou**. Meta cumprida = dormiu pelo menos a meta menos 15 min. "Dívida de sono" = soma do que faltou para a meta nos últimos 7 dias.
- **Água:** meta diária (padrão 2 000 ml), registros rápidos de 200/300/500 ml ou valor livre; limite de 10 L por dia (proteção contra erro de digitação).
- **Missões do ano (aba Missões):** cada meta é uma missão **principal** (grandes objetivos, nó dourado com coroa, +100 XP) ou **secundária** (nó turquesa com pergaminho, +30 XP). O mapa é radial: o ano no centro, um ramo por área da vida (só áreas com missões) e uma missão por nó. Cumprida fica com anel e ✓ e pode ser reaberta. O nível é **um só**, o do jogador (veja *Gamificação*): as missões cumpridas somam ao mesmo XP de hábitos, afazeres e conquistas, e a aba Missões mostra esse nível e quanto do XP veio das missões (valores em `frontend/src/lib/goals.ts` e `backend/src/domain/game.ts`). Prazo é opcional e precisa cair em 2027 (`GOAL_YEAR`). Há visão em lista (separada em Principais e Secundárias), filtros e progresso geral. **Ligações:** uma missão secundária pode ficar ligada a uma **missão principal** (`parentId`: ex. cada concurso de “Passar no concurso”, cada livro de “Ler 12 livros”), a um **hobby** (`activityId`: ex. o campeonato municipal ligado ao hobby Futebol) ou **só ao ano de 2027** (sem ligação). Só uma ligação por vez; missão principal não se liga a nada. A secundária ligada a uma principal sempre usa a área dela (e acompanha se a área da principal mudar). A principal mostra o progresso das ligadas (`2/5`) e não vira secundária enquanto tiver ligadas. Excluir a principal ou o hobby não apaga as secundárias: elas ficam ligadas só ao ano. Uma área que ainda tem missões não pode ser excluída. A migration 008 converteu as metas antigas: importância *alta* virou principal; *média* e *baixa* viraram secundárias.
- **Avisos (sino):** o sino no topo lista os hábitos na hora e as tarefas atrasadas e as que vencem hoje ou amanhã (o número vermelho conta atrasadas + hoje). Se o usuário permitir, o navegador também mostra uma notificação uma vez por tarefa/estado/dia. Os avisos do navegador funcionam **com o Habit Sphere aberto em alguma aba** (a lista é atualizada a cada minuto). Aviso com o site fechado exigiria Web Push (service worker + chaves VAPID + envio pelo servidor), ainda não implementado.
- **Relatórios:** a pontualidade dos horários usa os horários *atuais* de cada hábito (não há histórico de alterações); a média de água só conta a partir do primeiro registro; `/reports/overview` e `/reports/scorecard` não são cacheados.
- **Gamificação:** o XP vem de eventos únicos (`xp_events`, chave usuário+tipo+referência): hábito concluído 15, hobby 8, dia perfeito +25, meta de água 8, meta de sono 8, dose tomada 3, dia de tela na meta 10, afazer 8 (4 se atrasado, até 6 por dia), missão principal 100, secundária 30 e conquista 50. 1 XP = 1 moeda. Nível N exige 50·N·(N−1) XP no total. O XP já pago nunca é retirado, mesmo se o usuário desmarcar algo depois. Toda escrita bem-sucedida devolve `gain` (XP novo, nível) e `newAchievements`.
- **Saúde e foco (seção do Painel, abaixo dos Afazeres):** *Medicamentos e vitaminas*: cada item tem de 1 a 8 horários por dia, dias da semana, início, fim opcional (ou uso contínuo) e estoque opcional. A dose é identificada por (medicamento, dia, posição do horário); marcar de novo apenas corrige o registro. Uma dose fica *na hora* até 60 min depois do horário e depois *atrasada*; dias passados sem registro contam como atrasados. Cada dose tomada gasta 1 unidade do estoque (e desfazer devolve); o aviso de estoque baixo aparece com 7 dias ou menos. Só dá para registrar hoje ou dias passados. As doses na hora ou atrasadas aparecem no sino. *Tempo de tela*: o navegador **não consegue ler** o uso do celular, então o usuário digita o total do dia (horas e minutos, desbloqueios e até 5 apps) a partir do “Tempo de uso” (iPhone) ou do “Bem-estar digital” (Android). A meta diária (30 min a 12 h, padrão 3 h) fica guardada em cada registro, então mudar a meta não reescreve o histórico. É um lembrete e diário, **não** orientação médica. XP: dose tomada 3; dia de tela dentro da meta 10. Conquistas na categoria “Saúde e foco” (migration 011).
- **Minutos por vez:** o tempo mínimo do hábito vale **por vez**, e a meta do dia é *minutos por vez × vezes ao dia* (ex.: Oração, 15 min de manhã e 15 min à noite = 30 min no dia). O banco continua guardando a meta total do dia em `min_minutes`; o formulário converte nos dois sentidos. Hábitos antigos com várias vezes aparecem dividindo a meta total pelas vezes.
- **Ordem dos hábitos:** no Painel os hábitos aparecem em ordem de horário (pelo primeiro horário do dia; sem horário vão para o fim).
- **Relatórios e mapas de calor:** o gráfico de barras usa eixo com valores "redondos" (15 min, 30 min, 1 h…; 250 ml, 500 ml…), barras abaixo da meta mais claras, valores sobre as barras quando são poucas, linha de média de 7 dias em períodos longos e leitura detalhada ao passar o mouse ou tocar. Os mapas de calor (`HeatGrid`) leem da esquerda (mais antigo) para a direita (mais recente): até 6 semanas numa faixa única com o dia do mês embaixo, e acima disso em colunas de semana com os meses no topo. Cada hábito ganhou seu calendário no Relatório ("Constância de cada hábito": `calendar` na API, um caractere por dia — d concluído, m perdido, o sem agenda, p hoje pendente, f futuro) e uma faixa dos últimos 14 dias na linha do Painel (`recent`). A adesão a medicamentos usa o mesmo mapa de calor.
- **Tela de foco:** ao iniciar o cronômetro de um hábito, abre uma tela cheia só com o relógio da sessão, o anel de progresso da meta do dia e o botão "Encerrar sessão" (`components/FocusScreen.tsx`). "Minimizar" (ou Esc) volta ao painel sem parar o cronômetro, e o botão de foco na linha do hábito reabre a tela. O tempo também aparece no título da aba, a tela do celular fica acesa quando o navegador permite (Wake Lock) e a tela fecha sozinha se o cronômetro parar por outro caminho. A API devolve `sessionSeconds` por hábito no painel.
- **Visual:** identidade "Calabouço e ouro" (violeta noturno + ouro), logo com raio na esfera (`components/Logo.tsx`, `public/favicon.svg`), fontes Chakra Petch e Figtree empacotadas via `@fontsource` (sem depender do Google Fonts) e tema escuro/claro com alternador no cabeçalho (salvo em `localStorage`). As cores são variáveis em `src/index.css`; o tema claro só troca os valores em `html[data-theme='light']`. O universo e o mapa de missões ficam sempre escuros (`.space-panel`).
- **Cache (Redis):** universo e relatórios por 2 min, invalidado a cada escrita. Se o Redis cair, a API segue funcionando sem cache.

## Deploy

Passo a passo completo (servidor, DNS, firewall, HTTPS, backup, atualização) em **[DEPLOY.md](DEPLOY.md)**.

- **Tudo em uma VPS (recomendado):** `docker compose -f docker-compose.prod.yml up -d --build`. O Caddy emite o HTTPS sozinho; só as portas 80 e 443 ficam abertas.
- **Front na Vercel:** build com `VITE_API_URL=https://sua-api.exemplo.com` e adicione o domínio da Vercel em `CORS_ORIGIN` da API. Nesse caso o nginx do projeto (cabeçalhos de segurança, CSP e limite de requisições) não é usado, então prefira a opção acima.

### Segurança em produção

- HTTPS com HSTS (Caddy), CSP restritiva e demais cabeçalhos de segurança (`frontend/security-headers.conf`), `server_tokens off`.
- Limite de requisições em duas camadas: nginx (por IP) e API (cadastro, login, recuperar senha), com contador em memória se o Redis cair.
- Senhas com bcrypt (custo 12), login sem diferença de tempo entre e-mail existente e inexistente, tokens de recuperação de uso único.
- A API recusa subir em produção com `JWT_SECRET` fraco ou igual ao de desenvolvimento; o `seed` (usuário demo com senha pública) não roda em produção.
- `scripts/backup.sh` e `scripts/restore.sh` para o MySQL; Dependabot abre PRs semanais de dependências.

## Próximos passos sugeridos

Notificações/lembretes, edição de perfil e fuso, recuperação de senha, ranking entre amigos, integração com relógios. O desenho atual (agregado `habit_days` + sessões) já comporta a maioria sem mudar o schema.

## Configurações e ajuda

- **E-mail de recuperação de senha:** defina `SMTP_URL` (ex.: `smtps://usuario:senha@smtp.seudominio.com:465`), `MAIL_FROM` e `APP_URL` no `.env`. Sem `SMTP_URL`, o link de redefinição só aparece no log do backend (`docker compose logs backend`), o que serve para testes e uso pessoal.
- Conta: `GET /auth/export`, `DELETE /auth/account`, `POST /auth/logout-all` e `PATCH /auth/email`. Os tokens carregam uma versão de sessão (`token_version`); aumentar o número desconecta todos os aparelhos.

- `/configuracoes`: perfil, tema, fuso horário, metas, avisos e senha (`PATCH /auth/me` devolve um token novo, pois o fuso vai dentro dele; `POST /auth/password` limita a 5 tentativas por 15 min).
- `/ajuda`: Central de ajuda. O conteúdo fica em `frontend/src/lib/help.ts`; ao mudar uma regra do app, atualize o texto correspondente.
