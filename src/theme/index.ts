import { ViewStyle } from 'react-native';

/**
 * Called It's look: a dark, dense trading app (the layout ideas come from social trading apps like
 * FOMO), with Sprout, PAYtience's mascot, kept for the friendly moments.
 *
 * The older token names (navy, paper, cream…) still exist because many screens use them. On the dark
 * theme they mean: navy = strong text, ink = body text, paper = card, skyBottom = screen background.
 */
export const colors = {
  // surfaces
  bg: '#0A0B12',
  surface: '#14151F',
  surface2: '#1D1F2C',
  surface3: '#272A3A',
  line: '#24263A',

  // text
  text: '#F3F4FA',
  textDim: '#9A9FB8',
  textFaint: '#666B85',
  onLight: '#0A0B12', // text on white or yellow buttons

  // accent (links, selected states)
  accent: '#7C8CFF',
  accentSoft: '#1D2246',

  // older names, mapped onto the dark theme
  blue: '#7C8CFF',
  blueDeep: '#5B6CF0',
  blueSoft: '#1A2142',
  cyan: '#22D3EE',
  navy: '#F3F4FA',
  ink: '#E2E4EE',
  muted: '#9A9FB8',
  faint: '#666B85',
  skyTop: '#0A0B12',
  skyBottom: '#0A0B12',
  cloud: '#FFFFFF',
  floor: '#14151F',
  floorLine: '#24263A',
  paper: '#14151F',
  cream: '#1D1F2C',
  chalk: '#0A0B12',
  slate: '#8A8FA8',
  border: '#24263A',
  white: '#FFFFFF',

  // mascot + props (drawn on their own fixed outline, so they keep their colours)
  sprout: '#3DB35A',
  sproutDark: '#23863E',
  blush: '#FF9EB5',
  coin: '#FFC83D',
  coinDark: '#E09B12',
  pink: '#36202C',
  pinkDeep: '#E2638A',

  // outcomes (never red/green as good/bad)
  keep: '#2FD6C9',
  keepSoft: '#103331',
  swap: '#FF6B81',
  swapSoft: '#3A1D25',
  earn: '#2DD4BF',
  earnSoft: '#10302C',

  // system
  warn: '#FBBF24',
  warnSoft: '#2E2612',
  danger: '#FF8A80',
  dangerSoft: '#3A1A1A',
  practice: '#FFD84D',

  // Called It: a dip call is violet, a rise call amber, the upfront reward teal.
  // Never red/green: a hit is not a win and a miss is not a loss.
  dip: '#A99BFF',
  dipSoft: '#231F43',
  rise: '#F7B24A',
  riseFill: '#F59E0B',
  riseSoft: '#35270F',
  reward: '#2DD4BF',
  rewardSoft: '#0F2F2B',
} as const;

/** Sprout and the coins keep the promo video's navy outline on any background. */
export const ART_INK = '#13254D';

export const fonts = {
  display: 'Fredoka_700Bold',
  displayMedium: 'Fredoka_600SemiBold',
  body: 'Nunito_600SemiBold',
  bodyRegular: 'Nunito_400Regular',
  bodyBold: 'Nunito_800ExtraBold',
} as const;

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** A card edge on the dark theme: a hairline, no hard shadow. (The name is from the old sticker look.) */
export function sticker(_offset = 3, borderWidth = 1): ViewStyle {
  return { borderWidth: Math.min(borderWidth, 1), borderColor: colors.line };
}

export const MAX_WIDTH = 520;
