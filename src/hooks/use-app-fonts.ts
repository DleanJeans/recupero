import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { markAppReady, REPRO_OLD } from '../utils/app-ready';

/** After this long the app opens in the phone's own font: fonts that never come must not keep it shut. */
const FONTS_TIMEOUT_MS = 10_000;

SplashScreen.preventAutoHideAsync();

export function useAppFonts() {
  const [fontsLoaded, fontError] = useFonts({
    GoogleSans: require('../../assets/fonts/GoogleSans.ttf'),
    'GoogleSans-Bold': require('../../assets/fonts/GoogleSans-Bold.ttf'),
    NotoColorEmoji: require('../../assets/fonts/NotoColorEmoji.ttf'),
  });
  const [timedOut, setTimedOut] = useState(false);
  const ready = fontsLoaded || !!fontError || timedOut;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
      markAppReady();
      return;
    }
    if (REPRO_OLD) return;
    const timer = setTimeout(() => setTimedOut(true), FONTS_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [ready]);

  return ready;
}
