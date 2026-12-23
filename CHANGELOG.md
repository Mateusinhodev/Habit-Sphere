# Changelog

Todas as mudanças relevantes do Habit Sphere. O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/)
e o projeto usa [Versionamento Semântico](https://semver.org/lang/pt-BR/) e [Conventional Commits](https://www.conventionalcommits.org/pt-br/).

## [Não lançado]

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

[1.1.0]: https://github.com/Mateusinhodev/Habit-Sphere/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Mateusinhodev/Habit-Sphere/releases/tag/v1.0.0
