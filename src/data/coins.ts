// Names and one-line descriptions for the coins PAYtience lists, for the coin page's header and About tab.
import type { DeskAsset } from '@/live/api';

export type CoinKind = 'crypto' | 'stock' | 'fund' | 'metal' | 'private';

const COINS: Record<string, { name: string; kind: CoinKind }> = {
  SOL: { name: 'Solana', kind: 'crypto' },
  WBTC: { name: 'Bitcoin', kind: 'crypto' },
  WETH: { name: 'Ethereum', kind: 'crypto' },
  JUP: { name: 'Jupiter', kind: 'crypto' },
  PYTH: { name: 'Pyth Network', kind: 'crypto' },
  RAY: { name: 'Raydium', kind: 'crypto' },
  SKR: { name: 'Seeker', kind: 'crypto' },
  TSLAon: { name: 'Tesla', kind: 'stock' },
  NVDAon: { name: 'Nvidia', kind: 'stock' },
  AAPLon: { name: 'Apple', kind: 'stock' },
  MSFTon: { name: 'Microsoft', kind: 'stock' },
  AMZNon: { name: 'Amazon', kind: 'stock' },
  GOOGLon: { name: 'Alphabet', kind: 'stock' },
  METAon: { name: 'Meta', kind: 'stock' },
  NFLXon: { name: 'Netflix', kind: 'stock' },
  COINon: { name: 'Coinbase', kind: 'stock' },
  MSTRon: { name: 'Strategy', kind: 'stock' },
  HYNIXon: { name: 'SK hynix', kind: 'stock' },
  // Coinbase tokenized stocks on Base
  TSLAc: { name: 'Tesla', kind: 'stock' },
  NVDAc: { name: 'Nvidia', kind: 'stock' },
  AAPLc: { name: 'Apple', kind: 'stock' },
  MSFTc: { name: 'Microsoft', kind: 'stock' },
  AMZNc: { name: 'Amazon', kind: 'stock' },
  GOOGLc: { name: 'Alphabet', kind: 'stock' },
  METAc: { name: 'Meta', kind: 'stock' },
  MSTRc: { name: 'Strategy', kind: 'stock' },
  SPYon: { name: 'S&P 500 fund', kind: 'fund' },
  QQQon: { name: 'Nasdaq-100 fund', kind: 'fund' },
  XAGon: { name: 'Silver', kind: 'metal' },
  PAXG: { name: 'Gold', kind: 'metal' },
  ANTHROPIC: { name: 'Anthropic', kind: 'private' },
  OPENAI: { name: 'OpenAI', kind: 'private' },
  SPACEX: { name: 'SpaceX', kind: 'private' },
  ANDURIL: { name: 'Anduril', kind: 'private' },
  NEURALINK: { name: 'Neuralink', kind: 'private' },
  FIGUREAI: { name: 'Figure AI', kind: 'private' },
  KALSHI: { name: 'Kalshi', kind: 'private' },
  POLYMARKET: { name: 'Polymarket', kind: 'private' },
};

export function coinName(asset: string): string {
  return COINS[asset]?.name ?? asset;
}

export function coinKind(asset: string, desk?: DeskAsset | null): CoinKind {
  return COINS[asset]?.kind ?? (desk?.synthetic && desk.venue === 'prestocks' ? 'private' : desk?.venue === 'alpaca' ? 'stock' : 'crypto');
}

const VENUE: Record<string, string> = { deribit: 'Deribit', jupiter: 'Jupiter', alpaca: 'Alpaca', prestocks: 'a pricing model', base: 'Coinbase’s NAV feed on Base' };

/** A short paragraph for the About tab: what the coin is and where its price comes from. */
export function coinAbout(asset: string, desk?: DeskAsset | null): string {
  const name = coinName(asset);
  const under = desk?.underlying ?? asset;
  const venue = desk ? (VENUE[desk.venue] ?? desk.venue) : null;
  switch (coinKind(asset, desk)) {
    case 'crypto':
      return `${name} (${asset}) is a crypto token that trades all day, every day.${venue ? ` PAYtience takes its price from ${venue}.` : ''}`;
    case 'stock':
      if (desk?.venue === 'base')
        return `${asset} is Coinbase’s token for one ${name} share (${under}), on Base. Its price is Coinbase’s NAV from a Chainlink feed, so it moves with the stock market. Calls on it settle on Base. Not available in the United States.`;
      return `${asset} is a token that follows one ${name} share (${under}). Its price moves with the stock market, so it changes most while US markets are open.`;
    case 'fund':
      return `${asset} is a token that follows the ${under} fund, which holds the companies in the ${name.replace(' fund', '')}. Its price moves while US markets are open.`;
    case 'metal':
      return `${asset} follows the price of ${name.toLowerCase()} through the ${under} fund, so it moves while US markets are open.`;
    case 'private':
      return `${name} is a private company, so its shares don't trade anywhere. PAYtience prices it from a model, which is why there is no market chart.`;
  }
}

/** The filter groups coin lists use. */
export type CoinGroup = 'all' | 'crypto' | 'stocks' | 'private';
export const COIN_GROUPS: { key: CoinGroup; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'crypto', label: '🪙 Crypto' },
  { key: 'stocks', label: '📈 Stocks' },
  { key: 'private', label: '🚀 Pre-IPO' },
];
export function inGroup(group: CoinGroup, asset: string, desk?: DeskAsset | null): boolean {
  if (group === 'all') return true;
  const k = coinKind(asset, desk);
  if (group === 'crypto') return k === 'crypto';
  if (group === 'private') return k === 'private';
  return k === 'stock' || k === 'fund' || k === 'metal';
}
