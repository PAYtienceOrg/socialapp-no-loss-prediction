// Hunch is a phone app. `npx expo start --web` also renders it in a browser, where react-native-web
// would stretch it across the whole window. On a desktop browser we instead show it inside a phone:
// always at real phone proportions (402×874), scaled down as a whole when the window is shorter,
// so nothing gets squashed or cut off. Phones (native, or a narrow mobile browser) get the app as-is.
import { type ReactNode, useSyncExternalStore } from 'react';
import { Dimensions, Platform, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/theme';

const SCREEN = { width: 402, height: 874 }; // a current iPhone, in points
const BEZEL = 10;
const PHONE = { width: SCREEN.width + BEZEL * 2, height: SCREEN.height + BEZEL * 2 };
const CAPTION = 44; // room for the line under the phone
const MARGIN = 24;
const MIN_DESKTOP_WIDTH = 600;

const subscribe = (cb: () => void) => {
  const sub = Dimensions.addEventListener('change', cb);
  return () => sub.remove();
};
let last = { width: 0, height: 0 };
// Same object until the size really changes, as useSyncExternalStore requires.
const snapshot = () => {
  const w = Dimensions.get('window');
  if (w.width !== last.width || w.height !== last.height) last = { width: w.width, height: w.height };
  return last;
};
const PHONE_SIZED = { width: 0, height: 0 };
const serverSnapshot = () => PHONE_SIZED; // server render and hydration: assume a phone

export function PhoneFrame({ children }: { children: ReactNode }) {
  const { width, height } = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  if (Platform.OS !== 'web' || width < MIN_DESKTOP_WIDTH) return <>{children}</>;

  const scale = Math.min(1, (height - MARGIN * 2 - CAPTION) / PHONE.height, (width - MARGIN * 2) / PHONE.width);

  return (
    <View style={styles.backdrop}>
      {/* Takes up the phone's scaled size so it stays centred; the phone itself is scaled from its top-left. */}
      <View style={{ width: PHONE.width * scale, height: PHONE.height * scale }}>
        <View style={[styles.phone, { transform: [{ scale }], transformOrigin: 'top left' }]}>
          <View style={styles.screen}>{children}</View>
        </View>
      </View>
      <Text style={styles.caption}>Called It runs as a phone app. This is its web preview.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#07080D', backgroundImage: 'radial-gradient(ellipse at 50% 0%, #2A2F6B 0%, #07080D 60%)', alignItems: 'center', justifyContent: 'center', gap: 14 } as object,
  phone: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: PHONE.width,
    height: PHONE.height,
    padding: BEZEL,
    borderRadius: 56,
    backgroundColor: '#2B2E40',
    boxShadow: '0 24px 80px rgba(124, 140, 255, 0.25)',
  },
  screen: { flex: 1, borderRadius: 46, overflow: 'clip' as 'hidden', backgroundColor: colors.bg },
  caption: { fontFamily: fonts.body, fontSize: 13, color: colors.textFaint },
});
