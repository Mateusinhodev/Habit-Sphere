# Changelog

Todas as mudanças relevantes do Habit Sphere. O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/)
e o projeto usa [Versionamento Semântico](https://semver.org/lang/pt-BR/) e [Conventional Commits](https://www.conventionalcommits.org/pt-br/).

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

[1.0.0]: https://github.com/Mateusinhodev/Habit-Sphere/releases/tag/v1.0.0
