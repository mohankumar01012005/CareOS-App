import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { UnreadBadge } from '@/components/chat/UnreadBadge';
import { Avatar } from '@/components/home/TodayCards';
import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useChats } from '@/features/chat/use-chat';
import { useNotifications } from '@/features/notifications/use-notifications';
import { useSessionStore } from '@/store/session-store';

/** Kit top bar on the main tabs: "Papa ▾" patient switcher, search, messages, bell, my avatar. */
export function AppTopBar() {
  const styles = useStyles();
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const { circle } = useActiveCircle();
  const unread = useNotifications().data?.unreadCount ?? 0;
  const newMessages = useChats(circle?.id ?? '').data?.unreadCount ?? 0;
  // Very narrow phones have no room for all four; search is also in More.
  const roomForSearch = useWindowDimensions().width >= 350;
  const patientName = circle?.careRecipient?.fullName ?? circle?.name ?? '';

  return (
    <View style={styles.bar}>
      <Pressable
        onPress={() => router.push('/circle/choose')}
        accessibilityRole="button"
        accessibilityLabel={t('today.switchPatient', { name: patientName })}
        style={styles.patientChip}>
        <AppText variant="labelMd" color="onPrimarySoft" numberOfLines={1}>
          {shortName(patientName)} ▾
        </AppText>
      </Pressable>
      <View style={styles.actions}>
        {roomForSearch ? (
          <Pressable onPress={() => router.push('/search')} accessibilityRole="button" accessibilityLabel={t('search.title')} style={styles.iconButton}>
            <Icon name="search" size={24} />
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => router.push('/chats')}
          accessibilityRole="button"
          accessibilityLabel={newMessages ? t('chat.unread', { n: newMessages }) : t('chat.title')}
          style={styles.iconButton}>
          <Icon name="chat" size={24} />
          <View style={styles.badge}>
            <UnreadBadge count={newMessages} />
          </View>
        </Pressable>
        <Pressable
          onPress={() => router.push('/notifications')}
          accessibilityRole="button"
          accessibilityLabel={unread ? t('notif.bellUnread', { count: unread }) : t('today.notifications')}
          style={styles.iconButton}>
          <Icon name="bell" size={24} />
          <View style={styles.badge}>
            <UnreadBadge count={unread} />
          </View>
        </Pressable>
        <Pressable
          onPress={() => router.navigate('/more')}
          accessibilityRole="button"
          accessibilityLabel={t('today.profile', { name: user?.name ?? '' })}>
          <Avatar name={user?.name} photo={user?.profilePhoto} size={TouchTarget.min} />
        </Pressable>
      </View>
    </View>
  );
}

/** First word of a long name keeps the chip small ("Rameshwar Prasad" → "Rameshwar"). */
function shortName(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? name;
  return first.length > 14 ? `${first.slice(0, 13)}…` : first;
}

const useStyles = makeStyles((colors) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  patientChip: {
    flexShrink: 1,
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  iconButton: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
  },
}));
