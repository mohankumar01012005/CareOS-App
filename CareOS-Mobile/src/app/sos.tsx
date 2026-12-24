import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, View } from 'react-native';

import { ApiError } from '@/api/errors';
import { sendSos, sendSosLocation, type SosLocation } from '@/api/sos.api';
import { SosCalls } from '@/components/sos/SosParts';
import { AppText, Button, LoadingState, Notice, Screen } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { mapUrl, smsUrl } from '@/features/sos/contacts';
import { findLocation } from '@/features/sos/location';
import { sosKeys, useSosContacts } from '@/features/sos/use-sos';
import { useSessionStore } from '@/store/session-store';

const COUNTDOWN = 5;
const RETRY_MS = 5_000;

/** SOS: counts down (a wrong tap can be cancelled), tells the family, keeps trying while there is no internet. */
export default function SosScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { circle } = useActiveCircle();
  const circleId = circle?.id;
  const me = useSessionStore((s) => s.user?.name);
  const contacts = useSosContacts();
  const [left, setLeft] = useState(COUNTDOWN);
  const [failed, setFailed] = useState<'offline' | 'other' | null>(null);
  const [place, setPlace] = useState<SosLocation | null>(null);
  const searching = useRef<Promise<SosLocation | null> | null>(null);

  // Look for the place already during the countdown.
  useEffect(() => {
    searching.current ??= findLocation();
    let open = true;
    void searching.current.then((found) => open && setPlace(found));
    return () => {
      open = false;
    };
  }, []);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const sending = left <= 0;
  useEffect(() => {
    if (!sending || !circleId) return;
    let open = true;
    let timer: ReturnType<typeof setTimeout>;
    const send = async () => {
      try {
        // Never wait for the place: it follows by itself when it is found.
        const sos = await sendSos(circleId, null);
        void searching.current?.then((found) => found && sendSosLocation(circleId, sos.id, found)).catch(() => {});
        void queryClient.invalidateQueries({ queryKey: sosKeys.open(circleId) });
        if (open) router.replace({ pathname: '/sos/[id]', params: { id: sos.id } });
      } catch (error) {
        if (!open) return;
        setFailed(error instanceof ApiError && error.isNetworkError ? 'offline' : 'other');
        timer = setTimeout(send, RETRY_MS);
      }
    };
    void send();
    return () => {
      open = false;
      clearTimeout(timer);
    };
  }, [sending, circleId, queryClient]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!sending) {
    return (
      <Screen footer={<Button title={t('sos.cancel')} icon="close" variant="secondary" onPress={goBack} />}>
        <View style={styles.center}>
          <AppText variant="title" align="center">
            {t('sos.countdown')}
          </AppText>
          <View style={styles.circle} accessibilityLiveRegion="assertive">
            {/* A new number each second: it grows into place, like a heartbeat. */}
            <Appear key={left} from={0} delay={0} duration={220} grow>
              <AppText style={styles.number} color="onPrimary">
                {left}
              </AppText>
            </Appear>
          </View>
          <AppText align="center" color="textSecondary">
            {t('sos.countdownHint')}
          </AppText>
          <Button title={t('sos.sendNow')} icon="emergency" variant="danger" onPress={() => setLeft(0)} />
        </View>
      </Screen>
    );
  }

  const first = contacts[0];
  const message = [t('sos.smsText', { name: me ?? '' }), place ? mapUrl(place) : null].filter(Boolean).join('\n');
  return (
    <Screen footer={<Button title={t('sos.stop')} icon="close" variant="ghost" onPress={goBack} />}>
      {failed ? (
        <Notice tone="danger" title={t('sos.notSent')} message={t(failed === 'offline' ? 'sos.notSentOffline' : 'sos.notSentOther')} />
      ) : (
        <LoadingState message={t('sos.sending')} />
      )}
      <SosCalls />
      {first ? (
        <Button
          title={t('sos.sendSms', { name: first.name })}
          icon="email"
          variant="secondary"
          onPress={() => void Linking.openURL(smsUrl(first.phone, message, Platform.OS))}
        />
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  center: {
    alignItems: 'center',
    gap: Spacing.xl,
    paddingVertical: Spacing.xl,
  },
  circle: {
    width: 180,
    height: 180,
    borderRadius: 90,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.danger,
  },
  number: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 88,
    lineHeight: 116,
  },
}));
