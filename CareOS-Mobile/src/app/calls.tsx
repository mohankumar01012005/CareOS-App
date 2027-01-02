import { router } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Call } from '@/api/calls.api';
import { EVERYONE } from '@/api/chat.api';
import { getErrorMessageKey } from '@/api/errors';
import { JoinCallBar } from '@/components/calls/JoinCallBar';
import { ChatPicture } from '@/components/chat/ChatPicture';
import { Button, AppText, EmptyState, ErrorState, Icon, LoadingState, Screen, TopBar, type IconName } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Radius, Spacing, TouchTarget, cardSurface, type ColorName } from '@/constants/theme';
import { callPhone } from '@/features/calls/phone';
import { callNow } from '@/features/calls/open-call';
import { callAgainWith, clock, historyKind, lengthOf, others, type HistoryKind } from '@/features/calls/state';
import { useCallHistory, useCallsAvailable } from '@/features/calls/use-calls';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers } from '@/features/circles/use-members';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';
import { dayTime } from '@/utils/date-labels';

const LOOK: Record<HistoryKind, { icon: IconName; color: ColorName }> = {
  missed: { icon: 'callMissed', color: 'danger' },
  incoming: { icon: 'callReceived', color: 'success' },
  outgoing: { icon: 'callMade', color: 'primary' },
};

/** Who called whom in the last 30 days, and "call again". */
export default function CallsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const history = useCallHistory(circleId);
  const calls = history.data?.pages.flatMap((p) => p.calls) ?? [];
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  useEffect(() => void callPhone?.clearMissedCalls(), []);

  return (
    <Screen header={<TopBar title={t('calls.title')} onBack={goBack} />} refreshControl={<PullRefresh refreshing={history.isRefetching} onRefresh={() => void history.refetch()} colors={[colors.primary]} />}>
      <JoinCallBar />
      {history.isPending ? (
        <LoadingState />
      ) : history.isError && !calls.length ? (
        <ErrorState message={t(getErrorMessageKey(history.error))} onRetry={() => history.refetch()} retrying={history.isFetching} />
      ) : calls.length ? (
        <>
          <Appear style={styles.card}>
            {calls.map((c, i) => (
              <Row key={c.id} call={c} divider={i > 0} />
            ))}
          </Appear>
          {history.hasNextPage ? <Button title={t('chat.contact.more')} variant="secondary" loading={history.isFetchingNextPage} onPress={() => void history.fetchNextPage()} /> : null}
        </>
      ) : (
        <EmptyState icon="call" title={t('calls.noneTitle')} message={t('calls.none')} actionLabel={t('chat.title')} onAction={() => router.replace('/chats')} />
      )}
    </Screen>
  );
}

function Row({ call, divider }: { call: Call; divider: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const available = useCallsAvailable();
  const myId = useSessionStore((s) => s.user?.id);
  const members = useCircleMembers(call.circleId).data?.members;
  const kind = historyKind(call, myId);
  const person = others(call, myId)[0];
  const chatWith = callAgainWith(call, myId);
  const name = call.everyone ? t('chat.everyone') : (person?.name ?? t('members.unknown'));
  const length = lengthOf(call);
  const about = [t(`calls.kinds.${kind}`), length === null ? (kind === 'outgoing' ? t('calls.notAnswered') : null) : clock(length)].filter(Boolean).join(' • ');
  // Somebody who left the group cannot be called.
  const canCall = available && !!chatWith && (call.everyone ? can.callEveryone : !!members?.some((m) => m.user?.id === chatWith));
  const look = LOOK[kind];
  return (
    <View style={[styles.row, divider && styles.divider]}>
      <ChatPicture name={name} photo={person?.profilePhoto} everyone={call.everyone} size={48} />
      <View style={styles.flex} accessible>
        <AppText variant="label" color={kind === 'missed' ? 'danger' : 'text'} numberOfLines={1}>
          {name}
        </AppText>
        <View style={styles.about}>
          <Icon name={look.icon} size={18} color={look.color} />
          <AppText variant="small" color="textSecondary" style={styles.shrink}>
            {about}
          </AppText>
        </View>
        <AppText variant="small" color="textSecondary">
          {dayTime(t, call.createdAt)}
        </AppText>
      </View>
      {canCall ? (
        <Pressable
          onPress={() =>
            callNow({
              circleId: call.circleId,
              chatWith: call.everyone ? EVERYONE : chatWith,
              name,
              photo: person?.profilePhoto,
              patientName: circle?.careRecipient?.fullName ?? '',
              video: call.video,
            })
          }
          accessibilityRole="button"
          accessibilityLabel={t(call.video ? 'calls.videoTo' : 'calls.voiceTo', { name })}
          style={({ pressed }) => [styles.call, pressed && styles.pressed]}>
          <Icon name={call.video ? 'video' : 'call'} size={26} color="primary" />
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { ...cardSurface(colors), overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  about: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  call: { width: TouchTarget.min + 4, height: TouchTarget.min + 4, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  pressed: { backgroundColor: colors.surfaceMuted },
}));
