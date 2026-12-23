/** Palavras em português -> termos em inglês usados nos nomes dos ícones. */
const PT: Record<string, string[]> = {
  livro: ['book'], livros: ['book', 'library'], leitura: ['book', 'reading'], ler: ['book'], estudo: ['book', 'graduation', 'school'], estudar: ['book', 'graduation'],
  escola: ['school'], faculdade: ['graduation', 'university'], formatura: ['graduation'], caderno: ['notebook'], caneta: ['pen'], lapis: ['pencil'], escrever: ['pen', 'edit', 'square-pen'],
  musica: ['music', 'headphones', 'guitar'], violao: ['guitar'], guitarra: ['guitar'], piano: ['piano'], bateria: ['drum', 'battery'], microfone: ['mic'], cantar: ['mic', 'music'], fone: ['headphones'],
  filme: ['film', 'clapperboard', 'movie'], cinema: ['clapperboard', 'film', 'popcorn'], serie: ['tv', 'clapperboard'], tv: ['tv'], jogo: ['gamepad', 'dice', 'puzzle'], jogos: ['gamepad', 'dice'], dado: ['dice'], xadrez: ['crown', 'swords'],
  corrida: ['footprints', 'activity'], correr: ['footprints', 'activity'], caminhada: ['footprints'], bicicleta: ['bike'], pedalar: ['bike'], natacao: ['waves'], nadar: ['waves'], academia: ['dumbbell'], treino: ['dumbbell', 'activity'], musculacao: ['dumbbell'], peso: ['dumbbell', 'weight', 'scale'],
  futebol: ['goal'], bola: ['volleyball', 'goal', 'trophy'], esporte: ['trophy', 'volleyball', 'medal'], esportes: ['trophy', 'volleyball', 'medal'], luta: ['swords', 'shield'], medalha: ['medal', 'award'], trofeu: ['trophy'], campeao: ['trophy', 'crown'],
  meditar: ['flower', 'lotus', 'brain'], meditacao: ['flower', 'brain'], oracao: ['hand', 'heart', 'church'], igreja: ['church'], fe: ['church', 'heart'], espiritual: ['sparkles', 'church', 'heart'], gratidao: ['heart', 'hand-heart'],
  agua: ['droplet', 'droplets', 'glass-water'], beber: ['cup', 'glass-water', 'droplet'], cafe: ['coffee'], cha: ['coffee', 'cup'], comida: ['utensils', 'apple', 'salad'], comer: ['utensils', 'apple'], fruta: ['apple', 'cherry', 'citrus'], salada: ['salad', 'leaf'], pizza: ['pizza'], lanche: ['sandwich'], sorvete: ['ice-cream'], bolo: ['cake'], doce: ['candy', 'cookie', 'cake'], refrigerante: ['cup-soda'], cerveja: ['beer'], vinho: ['wine'],
  sono: ['moon', 'bed'], dormir: ['moon', 'bed'], cama: ['bed'], acordar: ['sunrise', 'alarm-clock'], manha: ['sunrise', 'sun'], noite: ['moon', 'sunset'], sol: ['sun'], lua: ['moon'], despertador: ['alarm-clock'], relogio: ['clock', 'watch'], tempo: ['clock', 'timer', 'hourglass'], cronometro: ['timer'],
  saude: ['heart', 'stethoscope', 'activity'], coracao: ['heart'], remedio: ['pill'], medicamento: ['pill', 'tablets'], vitamina: ['pill', 'citrus'], injecao: ['syringe'], medico: ['stethoscope'], dente: ['tooth'], hospital: ['hospital'], cerebro: ['brain'], mente: ['brain'], terapia: ['brain', 'message-circle-heart'],
  trabalho: ['briefcase', 'laptop'], emprego: ['briefcase'], reuniao: ['users', 'calendar'], computador: ['laptop', 'monitor'], codigo: ['code'], programar: ['code', 'terminal'], email: ['mail'], telefone: ['phone'], celular: ['smartphone'], tela: ['monitor', 'smartphone'],
  dinheiro: ['wallet', 'coins', 'banknote', 'piggy-bank'], poupanca: ['piggy-bank'], investir: ['trending-up', 'chart-line'], financas: ['wallet', 'chart-line'], conta: ['receipt', 'credit-card'], cartao: ['credit-card'], compras: ['shopping-cart', 'shopping-bag'], mercado: ['shopping-cart'], loja: ['store'],
  casa: ['house', 'home'], limpeza: ['spray-can', 'brush', 'sparkles'], lavar: ['washing-machine', 'droplets'], roupa: ['shirt'], cozinha: ['cooking-pot', 'chef-hat'], cozinhar: ['chef-hat', 'cooking-pot'], jardim: ['flower', 'sprout', 'trees'], planta: ['sprout', 'leaf', 'flower'], plantas: ['sprout', 'leaf'], pet: ['paw-print', 'dog', 'cat'], cachorro: ['dog'], gato: ['cat'], carro: ['car'], onibus: ['bus'], viagem: ['plane', 'luggage', 'map'], aviao: ['plane'], mapa: ['map'], praia: ['umbrella', 'waves', 'palmtree'], montanha: ['mountain'], camping: ['tent'],
  familia: ['users', 'heart', 'baby'], amigos: ['users'], amigo: ['user'], amor: ['heart'], casal: ['heart'], bebe: ['baby'], crianca: ['baby'], festa: ['party-popper', 'cake'], presente: ['gift'], aniversario: ['cake', 'gift'],
  arte: ['palette', 'brush'], pintar: ['palette', 'brush', 'paintbrush'], desenhar: ['pencil', 'pen-tool'], foto: ['camera', 'image'], camera: ['camera'], video: ['video', 'clapperboard'], idioma: ['languages'], idiomas: ['languages'], ingles: ['languages'], falar: ['message-circle', 'mic'], conversa: ['message-circle'],
  meta: ['target', 'goal', 'flag'], objetivo: ['target', 'goal'], foco: ['target', 'focus', 'crosshair'], missao: ['flag', 'target', 'compass'], bandeira: ['flag'], estrela: ['star'], brilho: ['sparkles'], fogo: ['flame'], raio: ['zap'], energia: ['zap', 'battery'], forca: ['dumbbell', 'zap'], coroa: ['crown'], escudo: ['shield'], chave: ['key'], tesouro: ['gem', 'coins'], diamante: ['gem'],
  lista: ['list', 'list-checks'], tarefa: ['check', 'list-checks', 'square-check'], tarefas: ['list-checks'], calendario: ['calendar'], agenda: ['calendar', 'notebook'], planejar: ['calendar', 'map', 'list-checks'], organizar: ['folder', 'list-checks'], nota: ['notebook', 'sticky-note'], lembrete: ['bell', 'alarm-clock'], alerta: ['bell', 'triangle-alert'],
  natureza: ['leaf', 'trees', 'flower'], arvore: ['tree', 'trees'], clima: ['cloud', 'sun'], chuva: ['cloud-rain'], neve: ['snowflake'], vento: ['wind'], fogueira: ['flame'], oceano: ['waves'], mar: ['waves'],
  ferramenta: ['wrench', 'hammer'], consertar: ['wrench', 'hammer'], martelo: ['hammer'], bricolagem: ['hammer', 'wrench'], ciencia: ['flask-conical', 'atom'], quimica: ['flask-conical'], matematica: ['calculator', 'sigma'], calculadora: ['calculator'], globo: ['globe'], mundo: ['globe'],
};

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Termos de busca em inglês (inclui a própria palavra digitada e as traduções do dicionário). */
export function searchTerms(query: string): string[] {
  const q = strip(query);
  if (!q) return [];
  const out = new Set<string>([q]);
  for (const word of q.split(/\s+/)) {
    out.add(word);
    for (const [pt, en] of Object.entries(PT)) if (pt === word || (word.length >= 3 && pt.startsWith(word))) en.forEach((e) => out.add(e));
  }
  return [...out];
}

/** Nomes dos ícones que combinam com a busca (começo do nome primeiro, depois quem apenas contém). */
export function filterIcons(names: string[], query: string): string[] {
  const terms = searchTerms(query);
  if (!terms.length) return names;
  const score = (n: string) => {
    let best = 0;
    for (const t of terms) {
      if (n === t) best = Math.max(best, 4);
      else if (n.startsWith(t)) best = Math.max(best, 3);
      else if (n.split('-').some((p) => p.startsWith(t))) best = Math.max(best, 2);
      else if (n.includes(t)) best = Math.max(best, 1);
    }
    return best;
  };
  return names.map((n) => [n, score(n)] as const).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1] || a[0].length - b[0].length || a[0].localeCompare(b[0])).map(([n]) => n);
}

export const humanize = (kebab: string) => kebab.replace(/-/g, ' ');
