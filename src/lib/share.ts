// Sharing a call: a link that opens the call page, and a ready-made post for X.
import * as Linking from 'expo-linking';
import { Platform, Share } from 'react-native';

import type { Call } from './feed';
import { arrow, verb } from './feed';
import { day, money, usd } from './format';

/** Where the web app lives. On the web it is wherever this page was opened. */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || 'https://calledit-app.pages.dev').replace(/\/+$/, '');

export function callUrl(address: string): string {
  const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : SITE_URL;
  return `${origin}/c/${address}`;
}

export function callText(c: Call, mine = false): string {
  const who = mine ? 'I called it' : 'Called it';
  return `${who}: ${arrow(c.dir)} ${c.asset} ${verb(c.dir)} ${usd(c.target)} by ${day(c.endsAt)}, and got paid ${money(c.reward)} upfront. No liquidations. Copy the call 👇`;
}

/** The system share sheet on a phone; the browser's share sheet or the clipboard on the web. Returns what happened. */
export async function shareCall(c: Call, mine = false): Promise<'shared' | 'copied' | 'failed'> {
  const url = callUrl(c.address);
  const text = callText(c, mine);
  try {
    if (Platform.OS === 'web') {
      const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { share?: (d: { title?: string; text?: string; url?: string }) => Promise<void> }) : undefined;
      if (nav?.share) {
        await nav.share({ title: 'Called It', text, url });
        return 'shared';
      }
      await nav?.clipboard?.writeText(`${text} ${url}`);
      return 'copied';
    }
    await Share.share({ message: `${text} ${url}` });
    return 'shared';
  } catch {
    return 'failed';
  }
}

export function postOnX(c: Call, mine = false) {
  const url = `https://x.com/intent/post?text=${encodeURIComponent(callText(c, mine))}&url=${encodeURIComponent(callUrl(c.address))}`;
  void Linking.openURL(url);
}
