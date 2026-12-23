# Changelog

Todas as mudanças relevantes do Habit Sphere. O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/)
e o projeto usa [Versionamento Semântico](https://semver.org/lang/pt-BR/) e [Conventional Commits](https://www.conventionalcommits.org/pt-br/).

## [Não lançado]

### Segurança

- Produção: `docker-compose.prod.yml` com Caddy (HTTPS automático e HSTS); só as portas 80 e 443 são publicadas. Guia em `DEPLOY.md`.
- Nginx: política de segurança de conteúdo (CSP), `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, limite de requisições por IP (resposta 429 em JSON), corpo máximo de 200 kB e `server_tokens off`. O script de tema deixou de ser embutido no HTML (`public/theme-init.js`) para a CSP bloquear scripts inline.
- API: limites também no cadastro e no login por IP, além de por IP e e-mail; o recuperar senha ganhou limite por IP. Sem Redis, o limite continua valendo em memória (antes ficava desligado).
- Login: a senha é comparada mesmo quando o e-mail não existe, para não revelar quais e-mails têm conta pelo tempo de resposta. Hashes antigos são refeitos com o custo atual no próximo login.
- bcrypt com custo 12 por padrão (variável `BCRYPT_COST`). Em produção a API exige `JWT_SECRET` com 32+ caracteres e diferente do de desenvolvimento.
- Sem `SMTP_URL` em produção, o link de recuperar senha não é mais gravado no log; o `seed` se recusa a rodar em produção.
- `scripts/backup.sh` (dump comprimido com rotação) e `scripts/restore.sh`; Dependabot semanal para npm, Docker e GitHub Actions.
- O compose de desenvolvimento publica MySQL e Redis só em `127.0.0.1`.

## [1.2.0] - 2026-12-23

Página inicial pública, foto no avatar e nível único.

### Removido

- O avatar de personagem (peças de pele, cabelo, roupa e acessórios) saiu. A migração 015 apaga a coluna `avatar_char`, então quem tinha montado um personagem volta ao ícone ou à inicial do nome.

### Alterado

- A aba "Jogador" agora se chama "Nível" (rota `/nivel`; os endereços antigos `/jogador` e `/personagem` redirecionam) e mostra o avatar do usuário no cartão de nível, com atalho para editá-lo. O atalho de teclado passou de J para V.
- Nível centralizado: a aba Missões e os Relatórios agora mostram o nível e o título do jogador, em vez de um "nível das missões" separado. As missões continuam somando XP ao mesmo total, e a aba mostra quanto do XP veio delas.
- As três conquistas "nível 2, 4 e 6 pelas missões" viraram "ganhe 150, 450 e 750 XP cumprindo missões" (Caçador de missões, Veterano de missões e Lenda das missões). Os códigos são os mesmos e os critérios equivalentes, então quem já desbloqueou continua com elas.
- Removidos os links para o repositório do GitHub da página Sobre e a menção ao código aberto, já que o repositório pode ficar privado.

### Adicionado

- Página inicial (landing page) pública em `/`: apresenta o produto, como funciona, recursos, níveis, avatar e privacidade, com botões para criar conta e entrar. Quem já está logado continua indo direto ao Painel.
- Seção "Veja o app por dentro" na landing, com telas reais (Painel, Universo, Relatórios e Missões) nos temas claro e escuro, em `frontend/public/telas`, e ilustração original (livro com broto) na seção de inspiração.
- Foto no avatar: em Configurações > Perfil > Avatar, a aba "Foto" aceita JPEG, PNG ou WebP. O navegador recorta um quadrado central, reduz para 256 px e envia um JPEG pequeno (`PUT /auth/photo`, `DELETE /auth/photo`). O servidor confere o tipo e a assinatura do arquivo e nunca aceita SVG. Migração 015.
- Link `/entrar?modo=criar` abre a tela de login já na aba "Criar conta", e a tela de login ganhou o link "Voltar ao início".
- Seção e rodapé "Inspirado em Hábitos Atômicos" (James Clear), com aviso de que o projeto é independente. Também na página Sobre.
- Descrição e metadados de compartilhamento (`description`, Open Graph) no `index.html`; rolagem suave nos links de seção, respeitando "reduzir movimento".

### Banco de dados

- Migração 015 (foto do avatar; remove `avatar_char`). Roda sozinha ao iniciar a API. Quem já está em produção só precisa reiniciar o backend.

## [1.1.0] - 2026-12-23

Conta completa, personalização do perfil, avisos mais úteis e relatórios melhores.

### Adicionado
- **Conta:** exportar meus dados (JSON), excluir a conta, sair de todos os aparelhos, alterar o e-mail e recuperar a senha por e-mail (`POST /auth/forgot` e `/auth/reset`). Trocar ou redefinir a senha desconecta os outros aparelhos.
- **Configurações** (menu do perfil): nome, avatar, e-mail, tema, fuso horário, metas (sono, água, tempo de tela), o que avisar, senha e dados.
- **Avatar de personagem:** monte o seu (pele, cabelo, olhos, boca, barba, classe e roupa, cores e acessórios), com prévia e sorteio; ou use um ícone e uma cor.
- **Menu do perfil:** nível e XP, passeio de boas-vindas (abre no primeiro acesso), atalhos de teclado (`?`) e página Sobre o app com versão e privacidade.
- **Central de ajuda** (`/ajuda`): explica cada parte do app, com busca.
- **Biblioteca completa de ícones:** ~2.200 ícones Lucide para hábitos, hobbies, áreas, recompensas e remédios, com busca em português e inglês (carregada só quando usada).
- **Cores livres:** além das 8 clássicas, paleta com ~80 tons, seletor de qualquer cor e código hexadecimal.
- **Frase no topo:** "Busque o seu auge em {ano}", com o ano trocando sozinho (de 1º de dezembro em diante já mostra o ano seguinte).
- **Relógio digital** no Painel, no fuso do usuário.
- **Avisos mais completos:** hábitos e remédios atrasados (mais de 30 min) avisam e repetem de hora em hora; lembrete de água; tarefas de Trabalho, Pessoal e Casa. Cada tipo pode ser desligado.
- **Minutos por vez:** o tempo mínimo vale por vez e a meta do dia é minutos × vezes (ex.: oração 15 min de manhã + 15 min à noite).
- **Tela de foco:** tela cheia com o cronômetro do hábito em andamento, progresso da meta e botão para encerrar.
- **Mapas de calor por hábito** nos Relatórios e faixa dos últimos 14 dias em cada hábito do Painel.
- **CI no GitHub Actions:** tipos, testes e build do front e do back a cada push e pull request.

### Alterado
- **Gráficos dos Relatórios:** eixos com valores redondos, meta destacada, tendência de 7 dias, dica ao passar o mouse e dia da semana mais forte; mapas de calor lidos da esquerda para a direita (inclusive a adesão a medicamentos).
- **Medicamentos e vitaminas mais simples:** lista compacta, adesão dos 30 dias recolhida e formulário só com o essencial (o resto em "Mais opções").
- Hábitos do Painel ordenados pelo horário.
- O botão de tema e a escolha de avisos saíram do topo e do sino e foram para Configurações.

### Banco de dados e configuração
- Migrações 012 a 014 (ícones e cores livres, conta, avatar de personagem). Rodam sozinhas ao iniciar a API.
- Nova dependência no backend: `nodemailer`. Rode `npm install` (ou reconstrua a imagem Docker).
- Novas variáveis opcionais no `.env`: `APP_URL`, `SMTP_URL` e `MAIL_FROM` (recuperação de senha). Sem `SMTP_URL`, o link aparece só no log do servidor.

## [1.0.0] - 2026-12-22

Primeira versão estável, pronta para ir a produção.

### Adicionado
- **Hábitos e universo:** hábitos por área da vida, hobbies, cronômetro, sequências, universo de esferas (agora arrastáveis, com posição salva) e exclusão de hábitos, hobbies e áreas.
- **Sequência geral:** conta quando 100% dos hábitos agendados do dia são concluídos.
- **Afazeres:** listas Trabalho, Pessoal e Casa, com prazo, atraso e avisos.
- **Horários dos hábitos:** de 1 a 6 vezes ao dia, com lembretes no sino e notificações do navegador.
- **Rotina:** registro de sono e água, metas e linha do dia.
- **Missões 2027:** missões principais e secundárias, mapa radial sem sobreposição, XP, ligações com missão principal ou hobby.
- **Relatórios:** placar de hoje, semana e mês; período livre; comparação com o período anterior; gráficos e calendário de calor.
- **Conquistas:** 93 conquistas em 7 categorias, com desbloqueio automático.
- **Gamificação:** XP, níveis e títulos, moedas, loja de recompensas editável com catálogo de ideias e mochila.
- **Saúde e foco (Painel):** controle de medicamentos e vitaminas (horários, doses, estoque, adesão) e de tempo de tela do celular, com XP e conquistas.
- **Identidade visual** "Calabouço e ouro": novo logo, paleta, tipografia, ícones Lucide e tema escuro e claro.
- Novo menu superior responsivo e menu da conta.

### Alterado
- "Atividades" passou a se chamar "Hobbies" na interface.
- Emojis substituídos por ícones.

### Corrigido
- Compatibilidade da migration inicial com MySQL 8.
- Sobreposição de missões, áreas e rótulos no mapa de missões.

### Banco de dados
- Migrations 006 a 011 (rotina, missões, tipo de missão, ligações, gamificação e saúde). Elas rodam sozinhas ao iniciar a API.

[1.2.0]: https://github.com/Mateusinhodev/Habit-Sphere/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Mateusinhodev/Habit-Sphere/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Mateusinhodev/Habit-Sphere/releases/tag/v1.0.0
