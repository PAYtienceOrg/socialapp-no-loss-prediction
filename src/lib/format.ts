// Number, date and time formatting shared by every screen.

/** A price or amount in dollars: no cents above $1,000, cents above $1, more digits below. */
export function usd(n: number): string {
  const a = Math.abs(n);
  const digits = a >= 1000 ? 0 : a >= 1 ? 2 : a >= 0.01 ? 3 : 4;
  return `${n < 0 ? '−' : ''}$${a.toLocaleString('en-US', { minimumFractionDigits: Math.min(digits, 2), maximumFractionDigits: digits })}`;
}

/** A reward: always cents, more digits only when it is under a cent. */
export function money(n: number): string {
  const a = Math.abs(n);
  const digits = a > 0 && a < 0.01 ? 4 : 2;
  return `$${a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits })}`;
}

/** A token quantity with a sensible number of significant digits. */
export const qty = (n: number) => n.toLocaleString('en-US', { maximumSignificantDigits: n >= 1000 ? 6 : 4 });

export const pct = (n: number) => `${n >= 10 ? n.toFixed(0) : n.toFixed(n >= 1 ? 1 : 2)}%`;

/** "Fri, Dec 18": the end date in the viewer's own time zone. */
export const day = (ms: number) => new Date(ms).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** "Fri, Dec 18, 4:00 PM" */
export const when = (ms: number) =>
  new Date(ms).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** "2d 4h", "3h 12m", "12m 5s". */
export function timeLeft(ms: number): string {
  if (ms <= 0) return 'ended';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

/** "just now", "5m ago", "3h ago", "2d ago". */
export function ago(ms: number, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - ms) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const short = (addr: string) => `${addr.slice(0, 4)}…${addr.slice(-4)}`;
