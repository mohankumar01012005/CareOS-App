import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View, useWindowDimensions } from 'react-native';

import { useLogout } from '@/components/auth/LogoutDialog';
import { useSimpleModeSwitch } from '@/components/home/SimpleModeSwitch';
import { TabScreen } from '@/components/navigation/TabScreen';
import { AppText, AppVersion, Icon, type IconName } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers } from '@/features/circles/use-members';
import { useSessionStore } from '@/store/session-store';
import { TEXT_SCALE, useSettingsStore } from '@/store/settings-store';

type Tile = { icon: IconName; label: string; href: Href; danger?: boolean };

/**
 * More tab: everything the other tabs do not have. The features come first, as tiles that fit on the first
 * screen; language, text size, dark screen and read aloud are seldom changed and have their own page.
 */
export default function MoreTab() {
  const styles = useStyles();
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const { circle, circles, can, role } = useActiveCircle();
  const members = useCircleMembers(circle?.id ?? '');
  const many = (circles.data?.length ?? 0) > 1;
  const names = (members.data?.members ?? [])
    .filter((m) => m.user && m.user.id !== user?.id)
    .map((m) => m.user?.name)
    .join(', ');
  const go = (href: Href) => () => router.push(href);
  const { askLogout, logoutDialog } = useLogout();

  const switchToSimple = useSimpleModeSwitch();

  const tiles: Tile[] = [
    { icon: 'emergency', label: t('more.emergency'), href: '/documents/emergency', danger: true },
    { icon: 'doctor', label: t('visits.title'), href: '/visits' },
    { icon: 'meals', label: t('routine.title'), href: '/routine' },
    { icon: 'thumbUp', label: t('checkin.title'), href: '/checkin' },
    { icon: 'folder', label: t('more.documents'), href: '/documents' },
    { icon: 'trend', label: t('more.healthTrends'), href: '/health/trends' },
    { icon: 'warning', label: t('more.healthAlerts'), href: '/health/alerts' },
    { icon: 'summarize', label: t('more.doctorsBrief'), href: '/health/brief' },
    { icon: 'share', label: t('summary.title'), href: '/summary' },
    { icon: 'search', label: t('search.title'), href: '/search' },
  ];
  if (can.emergencyCard) tiles.splice(1, 0, { icon: 'qrCode', label: t('qr.title'), href: '/emergency-card' });
  if (can.editBaseline) tiles.push({ icon: 'verified', label: t('ranges.title'), href: '/health/ranges' });

  return (
    <TabScreen
      refreshing={members.isRefetching}
      onRefresh={() => {
        void members.refetch();
        void circles.refetch();
      }}>
      <Section title={t('more.sectionHealth')}>
        <Tiles tiles={tiles} />
      </Section>

      <Section title={t('more.sectionFamily')}>
        <View style={styles.list}>
          <Row icon="chat" label={t('chat.title')} hint={t('more.chatHelp')} onPress={go('/chats')} />
          <Row icon="group" label={t('more.family')} hint={names} hintLines={1} onPress={go('/circle/members')} divider />
          {can.seeExpenses ? <Row icon="rupee" label={t('expenses.title')} hint={t('expenses.moreHelp')} onPress={go('/expenses')} divider /> : null}
          {can.editPatient ? <Row icon="heart" label={t(role === 'CARE_RECEIVER' ? 'own.myDetails' : 'more.patientDetails')} onPress={go('/circle/patient')} divider /> : null}
          {many ? <Row icon="swap" label={t('home.switchPatient')} onPress={go('/circle/choose')} divider /> : null}
          <Row icon="add" label={t('circle.addPatient')} onPress={go('/circle/create')} divider />
          <Row icon="groupAdd" label={t('welcome.joinInvite')} onPress={go('/invite')} divider />
        </View>
      </Section>

      <Section title={t('more.sectionApp')}>
        <View style={styles.list}>
          <Row icon="settings" label={t('more.settings')} hint={t('more.settingsHelp')} onPress={go('/settings')} />
          <Row icon="bell" label={t('notif.title')} onPress={go('/notifications')} divider />
          <Row icon="person" label={t('more.profile')} onPress={go('/profile')} divider />
          <Row icon="elder" label={t('more.simpleMode')} hint={t('more.simpleModeHelp')} onPress={switchToSimple} divider />
          <Row icon="help" label={t('more.help')} onPress={go('/help')} divider />
          <Row icon="documents" label={t('legal.title')} onPress={go('/terms')} divider />
        </View>
      </Section>

      <Appear style={styles.list}>
        <Row icon="logout" label={t('auth.logout')} onPress={askLogout} danger />
      </Appear>
      <AppVersion />
      {logoutDialog}
    </TabScreen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <Appear style={styles.section}>
      <AppText variant="titleMd" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </Appear>
  );
}

/** Big picture buttons, three in a row (two with very large phone text). */
function Tiles({ tiles }: { tiles: Tile[] }) {
  const colors = useColors();
  const styles = useStyles();
  const large = useWindowDimensions().fontScale * TEXT_SCALE[useSettingsStore((s) => s.textSize)] > 1.15;
  const perRow = large ? 2 : 3;
  const rows = Array.from({ length: Math.ceil(tiles.length / perRow) }, (_, i) => tiles.slice(i * perRow, (i + 1) * perRow));

  return rows.map((row) => (
    <View key={row[0].icon} style={styles.tileRow}>
      {row.map(({ icon, label, href, danger }) => (
        <Pressable
          key={icon}
          onPress={() => router.push(href)}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
          <View style={[styles.icon, { backgroundColor: danger ? colors.dangerSoft : colors.primarySoft }]}>
            <Icon name={icon} size={24} color={danger ? 'onDangerSoft' : 'onPrimarySoft'} />
          </View>
          <AppText variant="labelSm" align="center" color={danger ? 'danger' : 'text'}>
            {label}
          </AppText>
        </Pressable>
      ))}
      {/* Keeps the tiles of a short last row as wide as the others. */}
      {Array.from({ length: perRow - row.length }, (_, i) => (
        <View key={i} style={styles.flex} />
      ))}
    </View>
  ));
}

function Row({
  icon,
  label,
  hint,
  hintLines,
  onPress,
  danger,
  divider,
}: {
  icon: IconName;
  label: string;
  /** Small line below the name. */
  hint?: string;
  hintLines?: number;
  onPress: () => void;
  danger?: boolean;
  divider?: boolean;
}) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint || undefined}
      style={({ pressed }) => [styles.row, divider && styles.divider, pressed && styles.pressed]}>
      <View style={[styles.icon, { backgroundColor: danger ? colors.dangerSoft : colors.primarySoft }]}>
        <Icon name={icon} size={22} color={danger ? 'onDangerSoft' : 'onPrimarySoft'} />
      </View>
      <View style={styles.flex}>
        <AppText variant="label" color={danger ? 'danger' : 'text'}>
          {label}
        </AppText>
        {hint ? (
          <AppText variant="small" color="textSecondary" numberOfLines={hintLines}>
            {hint}
          </AppText>
        ) : null}
      </View>
      <Icon name="chevronRight" size={24} color="textSecondary" />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  section: {
    gap: Spacing.sm,
  },
  list: {
    ...cardSurface(colors),
    overflow: 'hidden',
  },
  tileRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tile: {
    ...cardSurface(colors),
    flex: 1,
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xs,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min + Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  flex: {
    flex: 1,
  },
}));
