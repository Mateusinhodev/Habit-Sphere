export interface RewardIdea {
  name: string;
  icon: string;
  cost: number;
}

export interface IdeaGroup {
  key: string;
  label: string;
  items: RewardIdea[];
}

/** Catálogo de sugestões: o usuário adiciona à loja com um clique e pode editar o preço depois. */
export const REWARD_IDEAS: IdeaGroup[] = [
  {
    key: 'food',
    label: 'Comidas e bebidas',
    items: [
      { name: 'Chocolate', icon: 'candy', cost: 130 },
      { name: 'Café especial', icon: 'coffee', cost: 120 },
      { name: 'Pastel ou salgado', icon: 'food', cost: 180 },
      { name: 'Açaí', icon: 'icecream', cost: 300 },
      { name: 'Milkshake', icon: 'soda', cost: 250 },
      { name: 'Bolo ou doce favorito', icon: 'cake', cost: 250 },
      { name: 'Hambúrguer artesanal', icon: 'sandwich', cost: 550 },
      { name: 'Jantar em restaurante', icon: 'food', cost: 1000 },
      { name: 'Churrasco com a família', icon: 'food', cost: 1200 },
    ],
  },
  {
    key: 'fun',
    label: 'Lazer e diversão',
    items: [
      { name: 'Playlist sem culpa', icon: 'music', cost: 100 },
      { name: 'Passeio de bike', icon: 'bike', cost: 250 },
      { name: 'Noite de jogos de tabuleiro', icon: 'dice', cost: 300 },
      { name: 'Maratona de série (3 episódios)', icon: 'tv', cost: 350 },
      { name: 'Jogar até mais tarde', icon: 'game', cost: 400 },
      { name: 'Pelada com a galera', icon: 'soccer', cost: 400 },
      { name: 'Ingresso de cinema', icon: 'ticket', cost: 700 },
      { name: 'Show ou evento', icon: 'ticket', cost: 2500 },
    ],
  },
  {
    key: 'rest',
    label: 'Descanso',
    items: [
      { name: 'Soneca de 30 minutos', icon: 'sleep', cost: 100 },
      { name: 'Dormir até mais tarde', icon: 'sleep', cost: 300 },
      { name: 'Banho demorado e relaxante', icon: 'lotus', cost: 200 },
      { name: 'Tarde livre', icon: 'palmtree', cost: 800 },
      { name: 'Massagem', icon: 'lotus', cost: 1500 },
    ],
  },
  {
    key: 'shopping',
    label: 'Compras e presentes',
    items: [
      { name: 'Livro novo', icon: 'book', cost: 600 },
      { name: 'Skin ou DLC de jogo', icon: 'game', cost: 800 },
      { name: 'Presente para mim', icon: 'gift', cost: 1000 },
      { name: 'Acessório gamer', icon: 'game', cost: 1500 },
      { name: 'Roupa nova', icon: 'shopping', cost: 1800 },
      { name: 'Fone de ouvido novo', icon: 'headphones', cost: 2500 },
      { name: 'Jogo novo', icon: 'game', cost: 3000 },
    ],
  },
  {
    key: 'experience',
    label: 'Experiências',
    items: [
      { name: 'Passeio no parque', icon: 'leaf', cost: 300 },
      { name: 'Almoço com amigos', icon: 'food', cost: 600 },
      { name: 'Dia de praia ou piscina', icon: 'swim', cost: 900 },
      { name: 'Bate-volta de carro', icon: 'trip', cost: 1500 },
      { name: 'Viagem de fim de semana', icon: 'trip', cost: 6000 },
    ],
  },
];

const norm = (s: string) => s.trim().toLocaleLowerCase('pt-BR');

/** Remove das sugestões o que já está na loja (pelo nome) e some os grupos que ficaram vazios. */
export function availableIdeas(groups: IdeaGroup[], existingNames: string[]): IdeaGroup[] {
  const have = new Set(existingNames.map(norm));
  return groups.map((g) => ({ ...g, items: g.items.filter((i) => !have.has(norm(i.name))) })).filter((g) => g.items.length > 0);
}
