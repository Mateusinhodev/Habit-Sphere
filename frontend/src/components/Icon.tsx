import {
  Cake, Candy, Coffee, Coins, Cookie, CupSoda, Gift, IceCreamCone, Pizza, Plane, Popcorn, Sandwich, ShoppingBag, Ticket, TreePalm, Utensils,
  Apple, AlarmClock, Award, BarChart3, Bell, BedDouble, Bike, BookOpen, Brain, Briefcase, Check, CheckCircle2, Clapperboard, Clock,
  Code, Dice5, Droplet, Dumbbell, Flame, Flower2, Footprints, Gamepad2, Goal, GraduationCap, Guitar, Headphones, Heart, Hourglass, House,
  Languages, Leaf, Library, Moon, Palette, PartyPopper, PenLine, Play, Smile, Sparkles, Star, Stethoscope, Sprout, Sunrise, Swords, Table2,
  Pill, Tablets, Syringe, Droplets, Citrus, Smartphone, Undo2, Crown, Pause, Pencil, ScrollText, Shield, Target, Timer, Clock3, Trophy, Tv, Volleyball, Waves, Wallet, X, TriangleAlert, CircleHelp, type LucideIcon,
} from 'lucide-react';

/** Chave (gravada no banco, até 16 caracteres) -> ícone Lucide + nome em português para leitores de tela. */
export const ICON_SET: Record<string, { Cmp: LucideIcon; label: string }> = {
  book: { Cmp: BookOpen, label: 'Livro' },
  brain: { Cmp: Brain, label: 'Mente' },
  library: { Cmp: Library, label: 'Biblioteca' },
  language: { Cmp: Languages, label: 'Idioma' },
  code: { Cmp: Code, label: 'Programação' },
  school: { Cmp: GraduationCap, label: 'Estudos' },
  pen: { Cmp: PenLine, label: 'Escrita' },
  palette: { Cmp: Palette, label: 'Arte' },
  dumbbell: { Cmp: Dumbbell, label: 'Academia' },
  lotus: { Cmp: Flower2, label: 'Meditação' },
  run: { Cmp: Footprints, label: 'Corrida' },
  water: { Cmp: Droplet, label: 'Água' },
  apple: { Cmp: Apple, label: 'Alimentação' },
  sleep: { Cmp: Moon, label: 'Sono' },
  health: { Cmp: Stethoscope, label: 'Saúde' },
  leaf: { Cmp: Leaf, label: 'Natureza' },
  soccer: { Cmp: Goal, label: 'Futebol' },
  volleyball: { Cmp: Volleyball, label: 'Vôlei' },
  pingpong: { Cmp: Table2, label: 'Tênis de mesa' },
  swim: { Cmp: Waves, label: 'Natação' },
  bike: { Cmp: Bike, label: 'Ciclismo' },
  fight: { Cmp: Swords, label: 'Lutas' },
  trophy: { Cmp: Trophy, label: 'Troféu' },
  target: { Cmp: Target, label: 'Meta' },
  game: { Cmp: Gamepad2, label: 'Videogame' },
  movie: { Cmp: Clapperboard, label: 'Filmes' },
  music: { Cmp: Guitar, label: 'Música' },
  dice: { Cmp: Dice5, label: 'Jogos' },
  tv: { Cmp: Tv, label: 'TV' },
  headphones: { Cmp: Headphones, label: 'Fones' },
  work: { Cmp: Briefcase, label: 'Trabalho' },
  money: { Cmp: Wallet, label: 'Finanças' },
  heart: { Cmp: Heart, label: 'Coração' },
  home: { Cmp: House, label: 'Casa' },
  smile: { Cmp: Smile, label: 'Pessoal' },
  // usados pela interface e pelas conquistas
  sprout: { Cmp: Sprout, label: 'Broto' },
  flame: { Cmp: Flame, label: 'Sequência' },
  hourglass: { Cmp: Hourglass, label: 'Ampulheta' },
  star: { Cmp: Star, label: 'Estrela' },
  timer: { Cmp: Timer, label: 'Cronômetro' },
  award: { Cmp: Award, label: 'Prêmio' },
  sparkles: { Cmp: Sparkles, label: 'Brilho' },
  clock: { Cmp: Clock, label: 'Relógio' },
  alarm: { Cmp: AlarmClock, label: 'Despertador' },
  bell: { Cmp: Bell, label: 'Sino' },
  done: { Cmp: CheckCircle2, label: 'Concluído' },
  check: { Cmp: Check, label: 'Feito' },
  close: { Cmp: X, label: 'Fechar' },
  play: { Cmp: Play, label: 'Em andamento' },
  chart: { Cmp: BarChart3, label: 'Gráfico' },
  sunrise: { Cmp: Sunrise, label: 'Acordar' },
  bed: { Cmp: BedDouble, label: 'Dormir' },
  warning: { Cmp: TriangleAlert, label: 'Atenção' },
  crown: { Cmp: Crown, label: 'Missão principal' },
  scroll: { Cmp: ScrollText, label: 'Missão secundária' },
  shield: { Cmp: Shield, label: 'Escudo' },
  edit: { Cmp: Pencil, label: 'Editar' },
  pause: { Cmp: Pause, label: 'Pausar' },
  manual: { Cmp: Clock3, label: 'Registrar tempo' },
  party: { Cmp: PartyPopper, label: 'Comemoração' },
  pizza: { Cmp: Pizza, label: 'Pizza' },
  sandwich: { Cmp: Sandwich, label: 'Lanche' },
  soda: { Cmp: CupSoda, label: 'Refrigerante' },
  icecream: { Cmp: IceCreamCone, label: 'Sorvete' },
  cake: { Cmp: Cake, label: 'Bolo' },
  cookie: { Cmp: Cookie, label: 'Biscoito' },
  candy: { Cmp: Candy, label: 'Doce' },
  coffee: { Cmp: Coffee, label: 'Café' },
  popcorn: { Cmp: Popcorn, label: 'Pipoca' },
  food: { Cmp: Utensils, label: 'Refeição' },
  palmtree: { Cmp: TreePalm, label: 'Folga' },
  trip: { Cmp: Plane, label: 'Viagem' },
  shopping: { Cmp: ShoppingBag, label: 'Compras' },
  gift: { Cmp: Gift, label: 'Presente' },
  ticket: { Cmp: Ticket, label: 'Ingresso' },
  coins: { Cmp: Coins, label: 'Moedas' },
  pill: { Cmp: Pill, label: 'Comprimido' },
  tablets: { Cmp: Tablets, label: 'Cartela' },
  syringe: { Cmp: Syringe, label: 'Injeção' },
  drops: { Cmp: Droplets, label: 'Gotas' },
  citrus: { Cmp: Citrus, label: 'Vitamina C' },
  phone: { Cmp: Smartphone, label: 'Celular' },
  undo: { Cmp: Undo2, label: 'Desfazer' },
};

/** Ícones para medicamentos, vitaminas e suplementos. */
export const MED_ICONS = ['pill', 'tablets', 'syringe', 'drops', 'citrus', 'leaf', 'heart', 'health'];

/** Chaves que o usuário pode escolher para hábitos, hobbies e áreas. */
export const PICKER_ICONS = [
  'book', 'brain', 'library', 'language', 'code', 'school', 'pen', 'palette',
  'dumbbell', 'lotus', 'run', 'water', 'apple', 'sleep', 'health', 'leaf',
  'soccer', 'volleyball', 'pingpong', 'swim', 'bike', 'fight', 'trophy', 'target',
  'game', 'movie', 'music', 'dice', 'tv', 'headphones', 'work', 'money',
];

/** Ícones sugeridos para recompensas. */
export const REWARD_ICONS = [
  'soda', 'pizza', 'sandwich', 'icecream', 'cake', 'cookie', 'candy', 'coffee',
  'popcorn', 'food', 'game', 'movie', 'music', 'party', 'ticket', 'palmtree',
  'trip', 'shopping', 'gift', 'sleep', 'tv', 'bike', 'soccer', 'dice',
];

/** Emojis salvos antes desta versão continuam aparecendo, convertidos para o ícone equivalente. */
const LEGACY: Record<string, string> = {
  '📖': 'book', '🧠': 'brain', '📚': 'library', '🗣': 'language', '💻': 'code', '🎓': 'school', '✍': 'pen', '🎨': 'palette',
  '🏋': 'dumbbell', '🧘': 'lotus', '🏃': 'run', '💧': 'water', '🍎': 'apple', '💤': 'sleep', '🩺': 'health', '🌿': 'leaf',
  '⚽': 'soccer', '🏐': 'volleyball', '🏓': 'pingpong', '🏊': 'swim', '🚴': 'bike', '🥊': 'fight', '🎾': 'trophy', '🏀': 'trophy',
  '🎮': 'game', '🎬': 'movie', '🎸': 'music', '🎲': 'dice', '📺': 'tv', '🎧': 'headphones', '💼': 'work', '💰': 'money',
  '💪': 'dumbbell', '🌱': 'sprout', '🔥': 'flame', '🏆': 'trophy', '⏳': 'hourglass', '🌟': 'star', '⏱': 'timer',
};

export function iconKey(raw: string): string | null {
  if (ICON_SET[raw]) return raw;
  const bare = raw.replace(/\uFE0F/g, '');
  return LEGACY[bare] ?? null;
}

export const iconComponent = (name: string): LucideIcon => ICON_SET[iconKey(name) ?? '']?.Cmp ?? CircleHelp;

export function Icon({ name, size = 20, className, title }: { name: string; size?: number; className?: string; title?: boolean }) {
  const key = iconKey(name);
  const entry = key ? ICON_SET[key] : null;
  const Cmp = entry?.Cmp ?? CircleHelp;
  return <Cmp size={size} strokeWidth={2} className={className} aria-hidden={title ? undefined : true} aria-label={title ? entry?.label : undefined} role={title ? 'img' : undefined} />;
}

/** Nome em texto para notificações do navegador e leitores de tela. */
export const iconLabel = (name: string): string => ICON_SET[iconKey(name) ?? '']?.label ?? '';
