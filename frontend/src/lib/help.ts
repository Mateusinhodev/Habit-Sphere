/** Conteúdo da Central de ajuda. Uma entrada por tela ou recurso; `a` aceita parágrafos separados por linha em branco. */
export interface HelpItem { q: string; a: string }
export interface HelpTopic { id: string; title: string; icon: string; summary: string; link?: { to: string; label: string }; items: HelpItem[] }

export const HELP: HelpTopic[] = [
  {
    id: 'comeco', title: 'Primeiros passos', icon: 'star', summary: 'O que é o Habit Sphere e por onde começar.',
    items: [
      { q: 'O que é o Habit Sphere?', a: 'Um organizador pessoal para acompanhar hábitos, hobbies, tarefas, saúde e metas do ano. Cada ação rende XP, e o seu progresso aparece em relatórios, conquistas e no universo de esferas das suas áreas da vida.' },
      { q: 'Por onde começar?', a: '1. Em Painel, toque em "+ Novo hábito" e escolha área, ícone, dias da semana, horários e minutos por vez.\n\n2. Dê play no hábito quando for fazê-lo (ou registre o tempo à mão).\n\n3. Em Rotina, defina a hora de acordar e dormir e a meta de água.\n\n4. Em Missões, crie as metas grandes do ano.\n\n5. Ative os avisos em Configurações.' },
      { q: 'Como me movo pelo app?', a: 'O menu do topo tem Painel, Rotina, Missões, Universo, Relatórios, Conquistas e Nível. Seu perfil (o avatar no canto) mostra seu nível e abre Configurações, a Central de ajuda, o passeio, os atalhos de teclado, o Sobre e a saída da conta. O sino mostra os lembretes do momento.' },
      { q: 'Como rever o passeio de boas-vindas?', a: 'No menu do perfil, "Rever o passeio". Ele também abre sozinho no primeiro acesso.' },
      { q: 'Quais são os atalhos de teclado?', a: 'Fora dos campos de texto: P Painel, R Rotina, M Missões, U Universo, L Relatórios, C Conquistas, V Nível, N novo hábito, vírgula (,) Configurações, A ajuda, T alterna o tema e ? mostra a lista completa.' },
      { q: 'O que é a frase "Busque o seu auge em …" no topo?', a: 'Um convite fixo. O ano muda sozinho: vale o ano corrente e, a partir de 1º de dezembro, já mostra o próximo.' },
    ],
  },
  {
    id: 'painel', title: 'Painel', icon: 'home', summary: 'Seu dia em uma tela: hábitos, hobbies, tarefas e saúde.', link: { to: '/', label: 'Abrir o Painel' },
    items: [
      { q: 'O que aparece no Painel?', a: 'O relógio e a data de hoje; o resumo do dia (concluídos, pendentes, em andamento, tempo investido, conclusão do dia e dias seguidos); os hábitos de hoje; os hobbies; as listas de afazeres (Trabalho, Pessoal e Casa); e a seção Saúde e foco.' },
      { q: 'Em que ordem os hábitos aparecem?', a: 'Pelo horário do primeiro lembrete de cada um, do mais cedo ao mais tarde. Hábitos sem horário vão para o fim.' },
      { q: 'Como funciona o cronômetro?', a: 'Dê play no hábito para começar e pause para parar. O tempo é somado ao dia. Também dá para registrar um tempo manualmente (botão do relógio), até 30 dias para trás. Um cronômetro esquecido ligado é encerrado pelo sistema depois de 12 horas.' },
      { q: 'O que é a tela de foco?', a: 'Ao dar play em um hábito, abre uma tela cheia com o cronômetro da sessão, o anel de progresso da meta do dia e o botão "Encerrar sessão". "Minimizar" (ou a tecla Esc) volta ao Painel sem parar o cronômetro; o botão de foco no hábito reabre a tela. O tempo também aparece no título da aba, e o navegador tenta manter a tela ligada.' },
      { q: 'O que são os quadradinhos embaixo de cada hábito?', a: 'Os últimos 14 dias: cheio = concluído, contorno vermelho = dia agendado perdido, tracejado = dia sem agenda (folga), e o último é hoje.' },
      { q: 'Quantos hábitos posso ter?', a: 'Até 10 hábitos ativos. Para criar outro, exclua um. Hobbies: até 40.' },
    ],
  },
  {
    id: 'habitos', title: 'Hábitos e hobbies', icon: 'target', summary: 'Como configurar, contar e manter a sequência.',
    items: [
      { q: 'Como crio um hábito?', a: 'Em Painel, "+ Novo hábito". Informe nome, área da vida, ícone e cor da área, dias da semana, quantas vezes por dia (1 a 6), os horários de cada vez e a duração mínima de cada vez.' },
      { q: 'Como funciona o tempo mínimo "por vez"?', a: 'A duração vale para cada vez. A meta do dia é duração × vezes. Exemplo: oração com 15 min de manhã e 15 min à noite = 2 vezes de 15 min = meta de 30 min por dia. O hábito é concluído quando o tempo do dia alcança a meta.' },
      { q: 'Como conta a sequência (dias seguidos)?', a: 'Cada dia concluído soma 1, mesmo fora dos dias agendados. Um dia agendado perdido zera a sequência. Dias sem agenda (folgas) não quebram. O dia de hoje só conta como perdido depois que passa, então ainda dá tempo de cumprir.' },
      { q: 'O que é "dias seguidos com 100% dos hábitos"?', a: 'A sequência geral do Painel: dias seguidos em que todos os hábitos agendados foram concluídos.' },
      { q: 'O que são hobbies?', a: 'Atividades livres, sem meta diária fixa (futebol, jogos, desenho). Você cronometra o tempo e ele entra nos relatórios e no tamanho das esferas. Um hobby com 10 minutos ou mais no dia rende XP.' },
      { q: 'Posso apagar ou mudar um hábito?', a: 'Sim, pelo lápis (editar) ou pela lixeira dentro da janela de edição. Excluir apaga o histórico daquele hábito. Mudar horários, dias e duração vale dali para a frente.' },
    ],
  },
  {
    id: 'rotina', title: 'Rotina', icon: 'clock', summary: 'Linha do tempo do dia, sono e água.', link: { to: '/rotina', label: 'Abrir a Rotina' },
    items: [
      { q: 'Para que serve a aba Rotina?', a: 'Mostra, para cada dia da semana, a linha do tempo dos seus horários (hábitos e doses), com a situação de cada um: feito, na hora, atrasado ou por vir. Dá para editar o horário direto dali.' },
      { q: 'Como defino sono e água?', a: 'Em "Metas da rotina" (também em Configurações > Metas e rotina): hora de acordar, hora de dormir e meta de água por dia. A meta de sono vem da diferença entre dormir e acordar (entre 4 e 12 horas).' },
      { q: 'Como registro o sono?', a: 'No cartão de sono, informe quando dormiu e quando acordou (data e hora). A noite entra no dia em que você acordou e é comparada com a meta.' },
      { q: 'Como registro a água?', a: 'No cartão Água, use os botões rápidos (200, 300 ou 500 ml) ou digite outra quantidade. Cada registro pode ser desfeito. O limite é 10 L por dia.' },
    ],
  },
  {
    id: 'afazeres', title: 'Afazeres (to-do)', icon: 'done', summary: 'Listas de Trabalho, Pessoal e Casa com prazos.',
    items: [
      { q: 'Como funcionam as listas?', a: 'Há três listas fixas: Trabalho (com etiqueta do trabalho/cliente), Pessoal e Casa. Cada tarefa pode ter prazo. Você pode ocultar uma lista que não usa. O limite é 100 tarefas em aberto.' },
      { q: 'Tarefas dão XP?', a: 'Sim: 8 XP por tarefa concluída (metade se estiver atrasada), até 6 tarefas por dia.' },
      { q: 'Quando sou avisado de uma tarefa?', a: 'Atrasadas: a cada 3 horas; vencem hoje: de manhã e de novo às 18h se ainda pendentes; vencem amanhã: à noite. Sempre entre 08:00 e 21:30. Tarefas sem prazo não geram aviso.' },
    ],
  },
  {
    id: 'saude', title: 'Saúde e foco', icon: 'health', summary: 'Medicamentos, vitaminas e tempo de tela.',
    items: [
      { q: 'Como cadastro um medicamento ou vitamina?', a: 'Em Saúde e foco (no Painel), "Adicionar medicamento ou vitamina". Informe nome, dose, quantas vezes por dia, os horários e os dias da semana. Em "Mais opções": tipo (medicamento, vitamina ou suplemento), início e fim do tratamento, estoque, observação, ícone e cor. Até 20 itens.' },
      { q: 'Como marco uma dose?', a: '"Tomei" registra a dose; "Pular" registra que foi pulada; "Desfazer" volta atrás. Cada dose tomada rende 3 XP. Dá para ver ou corrigir outro dia pelo seletor de data.' },
      { q: 'O que é o estoque?', a: 'Quantas unidades você tem. Cada dose tomada gasta uma, e o app avisa quando o estoque estiver acabando (7 dias ou menos).' },
      { q: 'O app substitui orientação médica?', a: 'Não. Ele só ajuda a lembrar e a registrar. Siga sempre a receita e as orientações do seu médico.' },
      { q: 'Como registro o tempo de tela?', a: 'Na aba Tempo de tela, informe os minutos do dia (veja no relógio de uso do celular), opcionalmente os desbloqueios e até 5 apps. A meta diária fica em Configurações > Metas e rotina. Dia dentro da meta rende 10 XP.' },
    ],
  },
  {
    id: 'missoes', title: 'Missões 2027', icon: 'crown', summary: 'Metas grandes do ano, principais e secundárias.', link: { to: '/missoes', label: 'Abrir Missões' },
    items: [
      { q: 'Qual a diferença entre missão principal e secundária?', a: 'A principal é a grande meta de uma área (ex.: "Passar no concurso"). As secundárias são passos menores, que podem ficar ligados a uma principal. Principal vale 100 XP; secundária, 30 XP.' },
      { q: 'As missões têm um nível próprio?', a: 'Não. Existe um nível só, o seu, o mesmo do cabeçalho. Cada missão cumprida soma XP ao mesmo total dos hábitos, afazeres e conquistas, e a aba Missões mostra esse nível e quanto do XP veio das missões.' },
      { q: 'O que é o mapa de missões?', a: 'Um mapa visual com as missões por área. Concluir uma missão a marca no mapa. Missões podem ser ligadas a um hobby ou a uma área da vida. Até 120 missões.' },
      { q: 'Posso mudar o tipo de uma missão?', a: 'Sim, exceto uma principal que ainda tenha secundárias ligadas: desligue ou exclua as secundárias antes.' },
    ],
  },
  {
    id: 'universo', title: 'Universo e áreas', icon: 'sparkles', summary: 'As esferas das suas áreas da vida.', link: { to: '/universo', label: 'Abrir o Universo' },
    items: [
      { q: 'O que é o Universo?', a: 'Cada área da vida (Estudo, Saúde, Esportes…) vira uma esfera. O tamanho reflete o que você investe na área. Toque numa esfera para ver os números da área.' },
      { q: 'Posso mover as esferas?', a: 'Sim, arrastando. As posições ficam salvas neste navegador.' },
      { q: 'Como crio, edito ou apago áreas?', a: 'Em Painel > Áreas (ou Missões). Cada área tem nome, cor e ícone. Você pode ter até 12. Cores e ícones têm biblioteca completa: veja "Ícones e cores".' },
    ],
  },
  {
    id: 'relatorios', title: 'Relatórios', icon: 'chart', summary: 'Placar e gráficos do que você fez.', link: { to: '/relatorios', label: 'Abrir Relatórios' },
    items: [
      { q: 'O que há nos Relatórios?', a: 'O placar (hoje, semana e mês) e, para o período escolhido: resumo comparado ao período anterior, evolução, constância dia a dia, tempo por área, dias da semana mais fortes, hobbies, constância de cada hábito, pontualidade, sono, água, missões e afazeres.' },
      { q: 'Como leio os mapas de calor?', a: 'Cada quadrado é um dia, da esquerda para a direita. Cor mais forte = mais tempo ou mais conclusão. Em "Constância de cada hábito": cheio = feito, contorno vermelho = perdido, tracejado = folga.' },
      { q: 'O que significam linha da meta e linha de tendência?', a: 'A linha da meta marca o objetivo; barras abaixo dela ficam mais claras. A linha de tendência é a média móvel de 7 dias (aparece em períodos longos).' },
      { q: 'O que é pontualidade?', a: 'Um horário conta como cumprido quando você começa até 30 minutos depois da hora marcada.' },
    ],
  },
  {
    id: 'conquistas', title: 'Conquistas', icon: 'trophy', summary: '93 conquistas em 7 categorias.', link: { to: '/conquistas', label: 'Abrir Conquistas' },
    items: [
      { q: 'Como funcionam?', a: 'Você desbloqueia conquistas automaticamente ao atingir marcos. Cada uma vale 50 XP e avisa na hora que é desbloqueada.' },
      { q: 'Quais são as categorias?', a: 'Constância, Dedicação, Equilíbrio, Bem-estar, Afazeres, Missões e Saúde. Cada trilha tem vários níveis, e a tela mostra o progresso até o próximo.' },
    ],
  },
  {
    id: 'nivel', title: 'Nível, XP e recompensas', icon: 'shield', summary: 'Nível, XP, moedas e loja de recompensas.', link: { to: '/nivel', label: 'Abrir Nível' },
    items: [
      { q: 'Como ganho XP?', a: 'Hábito concluído no dia: 15 · Hobby com 10+ min: 8 · Dia perfeito (todos os hábitos): +25 · Meta de água: 8 · Meta de sono: 8 · Afazer: 8 (até 6 por dia) · Dose tomada: 3 · Tempo de tela na meta: 10 · Missão principal: 100 · Missão secundária: 30 · Conquista: 50.' },
      { q: 'Como sobe o nível?', a: 'O XP total para alcançar o nível L é 50 × L × (L − 1): 100 XP para o nível 2, 300 para o 3, 600 para o 4, e assim por diante. Os títulos: Novato (1), Aprendiz (5), Aventureiro (10), Veterano (15), Herói (20), Lenda (30) e Mestre da Esfera (45).' },
      { q: 'O que são as moedas?', a: 'Moedas = XP ganho − o que você já gastou na loja. Gastar moedas não reduz seu nível.' },
      { q: 'Como funciona a loja de recompensas?', a: 'Você cria recompensas reais para si (um doce, um filme, um passeio) com um custo em moedas e as "compra" quando quiser. A Mochila guarda o que já trocou. Há ideias prontas e até 30 recompensas.' },
    ],
  },
  {
    id: 'avisos', title: 'Avisos e sino', icon: 'bell', summary: 'O que o app lembra e quando.',
    link: { to: '/configuracoes#avisos', label: 'Configurar avisos' },
    items: [
      { q: 'O que o sino mostra?', a: 'Os lembretes do momento: doses na hora ou atrasadas, água, hábitos na hora ou atrasados e tarefas com prazo. O número vermelho é a quantidade de itens que pedem atenção.' },
      { q: 'Quais avisos o navegador envia?', a: 'Hábitos e doses: na hora e, passados 30 minutos, como atrasados (repetindo de hora em hora). Água: a cada 1h–3h sem registro até bater a meta. Tarefas: veja "Afazeres". Água e tarefas só avisam entre 08:00 e 21:30.' },
      { q: 'Por que não recebo avisos?', a: 'Eles exigem a permissão do navegador (Configurações > Avisos) e o Habit Sphere aberto em alguma aba. Sem a permissão, os lembretes continuam aparecendo no sino. Para avisar com o app fechado seria preciso um serviço de notificações push, que ainda não existe.' },
      { q: 'Posso desligar algum tipo de aviso?', a: 'Sim, em Configurações > Avisos. A escolha vale para o aparelho e o navegador em que você a fez.' },
    ],
  },
  {
    id: 'visual', title: 'Ícones e cores', icon: 'palette', summary: 'Como personalizar o visual.',
    items: [
      { q: 'Como escolho ícones?', a: 'Nos formulários há uma lista de sugestões. O botão "Mais ícones" abre a biblioteca completa (mais de 2.200 ícones) com busca em português ou inglês: digite "corrida", "café", "dinheiro"…' },
      { q: 'Como escolho cores?', a: 'Nas áreas e nos remédios há 8 cores clássicas, uma paleta com cerca de 80 tons ("Ver mais cores"), "Outra cor" para qualquer cor e um campo de código hexadecimal (#RRGGBB).' },
      { q: 'Como troco o tema?', a: 'Em Configurações > Aparência: escuro ou claro. A escolha fica salva no aparelho.' },
    ],
  },
  {
    id: 'conta', title: 'Conta e configurações', icon: 'settings', summary: 'Perfil, fuso horário, senha e privacidade.', link: { to: '/configuracoes', label: 'Abrir Configurações' },
    items: [
      { q: 'O que há em Configurações?', a: 'Perfil (nome, avatar e e-mail), Aparência (tema), Fuso horário, Metas e rotina (sono, água, tempo de tela), Avisos, Senha e Dados e segurança. Abra pelo seu perfil, no canto do topo.' },
      { q: 'Como coloco minha foto?', a: 'Em Configurações > Perfil > Avatar > Foto. Escolha uma imagem JPEG, PNG ou WebP: ela é recortada em quadrado e reduzida no seu navegador antes de ser salva na sua conta. "Remover foto" volta ao ícone ou à inicial.' },
      { q: 'Posso usar só um ícone e uma cor no avatar?', a: 'Sim: na aba "Ícone e cor". Salvar ali substitui a foto. "Voltar ao padrão" restaura a inicial do seu nome.' },
      { q: 'Como mudo meu e-mail?', a: 'Em Configurações > Perfil, edite o e-mail e confirme com a sua senha. O novo e-mail passa a ser o de entrada.' },
      { q: 'Para que serve o fuso horário?', a: 'Ele define quando o dia começa e termina para hábitos, sequências, doses, água e horários dos avisos. Se você viajar, troque o fuso para o do lugar onde está. Dias já registrados não mudam.' },
      { q: 'Como troco a senha?', a: 'Em Configurações > Senha, informe a atual e a nova (mínimo 8 caracteres). Você segue conectado neste aparelho; os outros são desconectados.' },
      { q: 'Esqueci minha senha. E agora?', a: 'Na tela de login, toque em "Esqueci minha senha", informe o e-mail e abra o link que chegar (vale 1 hora e só funciona uma vez). Ao redefinir, todos os aparelhos são desconectados. Se não chegar nada, confira o spam; quem administra a instalação precisa ter configurado o envio de e-mail (SMTP_URL).' },
      { q: 'Como saio de todos os aparelhos?', a: 'Em Configurações > Dados e segurança, "Sair dos outros aparelhos". Este aparelho continua conectado.' },
      { q: 'Como baixo meus dados?', a: 'Em Configurações > Dados e segurança, "Baixar meus dados" gera um arquivo JSON com tudo o que você registrou. A senha não vai no arquivo.' },
      { q: 'Como excluo minha conta?', a: 'Em Configurações > Dados e segurança, "Excluir minha conta". Pede a senha e apaga para sempre a conta e todos os dados, sem como desfazer.' },
      { q: 'Meus dados são seguros?', a: 'Senhas são guardadas com hash (nunca em texto). Veja também "Sobre o app" no menu do perfil. O app guarda dados de saúde, como doses de remédios, então use uma senha forte e só instale em servidores de sua confiança.' },
      { q: 'Como saio da conta?', a: 'No menu do seu perfil, "Sair da conta".' },
    ],
  },
  {
    id: 'faq', title: 'Problemas comuns', icon: 'help', summary: 'Soluções rápidas.',
    items: [
      { q: 'Meu hábito não ficou concluído, mesmo cumprindo o tempo.', a: 'A meta é duração × vezes. Se você configurou 2 vezes de 30 min, a meta do dia é 60 min. Confira a meta mostrada na linha do hábito ("meta 2 × 30min = 1h").' },
      { q: 'A sequência zerou.', a: 'Um dia agendado passou sem o hábito concluído. Folgas não quebram a sequência. Se o dia era mesmo de folga, tire-o dos dias da semana do hábito.' },
      { q: 'A hora ou o "hoje" estão errados.', a: 'Confira o fuso horário em Configurações > Fuso horário.' },
      { q: 'Perdi a conexão.', a: 'O app mostra um aviso quando o servidor não responde. Tente de novo; nada é salvo localmente além de preferências de tema, avisos e posições do Universo.' },
    ],
  },
];

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Filtra tópicos e perguntas pelo texto digitado (ignora acentos; todas as palavras precisam aparecer). */
export function searchHelp(topics: HelpTopic[], query: string): HelpTopic[] {
  const words = strip(query).split(/\s+/).filter(Boolean);
  if (!words.length) return topics;
  return topics
    .map((t) => {
      const head = strip(t.title);
      if (words.every((w) => head.includes(w))) return t; // o assunto inteiro combina com o título
      const items = t.items.filter((i) => {
        const text = strip(`${i.q} ${i.a}`);
        return words.every((w) => text.includes(w));
      });
      return { ...t, items };
    })
    .filter((t) => t.items.length > 0);
}
