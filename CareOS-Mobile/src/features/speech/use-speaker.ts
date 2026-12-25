import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Indian voices, read a little slower than normal. */
const VOICE_LANG: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN', ta: 'ta-IN', kn: 'kn-IN' };

/**
 * Reads text aloud with the phone's own text-to-speech (works offline, no download).
 * Tapping again stops. Speech stops when the screen closes.
 */
export function useSpeaker() {
  const { i18n } = useTranslation();
  const [speaking, setSpeaking] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      void Speech.stop();
    };
  }, []);

  const stop = useCallback(() => {
    void Speech.stop();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string) => {
      void Speech.stop();
      if (!text.trim()) return;
      const done = () => {
        if (mounted.current) setSpeaking(false);
      };
      setSpeaking(true);
      Speech.speak(text, {
        language: VOICE_LANG[i18n.language] ?? 'en-IN',
        rate: 0.9,
        onDone: done,
        onStopped: done,
        onError: done,
      });
    },
    [i18n.language],
  );

  const toggle = useCallback((text: string) => (speaking ? stop() : speak(text)), [speaking, speak, stop]);

  return { speaking, speak, stop, toggle };
}
