// Every wallet gets a friendly nickname and avatar, worked out from its address.
// No accounts and no database: the same wallet always gets the same name, on every phone.

const ADJ = [
  'Brave', 'Sunny', 'Lucky', 'Sly', 'Zippy', 'Mellow', 'Bold', 'Swift',
  'Cosmic', 'Chill', 'Witty', 'Plucky', 'Breezy', 'Jolly', 'Nimble', 'Cheeky',
  'Dapper', 'Fuzzy', 'Gentle', 'Hasty', 'Merry', 'Quiet', 'Snappy', 'Spicy',
];
const ANIMALS: [string, string][] = [
  ['Otter', '🦦'], ['Fox', '🦊'], ['Panda', '🐼'], ['Koala', '🐨'], ['Owl', '🦉'], ['Tiger', '🐯'],
  ['Frog', '🐸'], ['Penguin', '🐧'], ['Bunny', '🐰'], ['Whale', '🐳'], ['Duck', '🦆'], ['Bee', '🐝'],
  ['Octopus', '🐙'], ['Hedgehog', '🦔'], ['Sloth', '🦥'], ['Llama', '🦙'], ['Unicorn', '🦄'], ['Turtle', '🐢'],
];
const BG = ['#FFE3E8', '#DDF8F5', '#ECEBFD', '#FDF1DC', '#D6E6FF', '#DDF5E6', '#FFF3CC', '#F9C9D8'];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type Caller = { address: string; name: string; tag: string; emoji: string; bg: string };

const cache = new Map<string, Caller>();

export function caller(address: string): Caller {
  const hit = cache.get(address);
  if (hit) return hit;
  const h = hash(address);
  const [animal, emoji] = ANIMALS[(h >>> 8) % ANIMALS.length];
  const c = { address, name: `${ADJ[h % ADJ.length]} ${animal}`, tag: address.slice(-3), emoji, bg: BG[(h >>> 16) % BG.length] };
  cache.set(address, c);
  return c;
}

/** A short handle for a wallet, like "@otter_x7k". */
export function handle(address: string): string {
  const c = caller(address);
  return `@${c.name.split(' ')[1].toLowerCase()}_${c.tag.toLowerCase()}`;
}

export type Clan = { key: string; name: string; emoji: string };

/** Every caller belongs to the clan of their animal: Witty Duck and Chill Duck are both in the Duck clan. */
export function clanOf(address: string): Clan {
  const animal = caller(address).name.split(' ')[1];
  const emoji = ANIMALS.find(([a]) => a === animal)?.[1] ?? '🐾';
  return { key: animal, name: `${animal} Clan`, emoji };
}
