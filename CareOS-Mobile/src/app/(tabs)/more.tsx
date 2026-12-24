import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, View } from 'react-native';

import { Avatar } from '@/components/home/TodayCards';
import { TabScreen } from '@/components/navigation/TabScreen';
import { AppText, AppVersion, Button, Icon, type IconName } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers } from '@/features/circles/use-members';
import { useMyEntries } from '@/features/outbox/store';
import { LANGUAGES, type LanguageCode } from '@/i18n';
import { useSessionStore } from '@/store/session-store';
import { useSettingsStore, type TextSize, type ThemeChoice } from '@/store/settings-store';

const MEMBER_PREVIEW = 3;

/** More tab: language, text size, family, documents, reports, profile, help, log out (kit screen 13). */
export default function MoreTab() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const signOut = useSessionStore((s) => s.signOut);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const textSize = useSettingsStore((s) => s.textSize);
  const setTextSize = useSettingsStore((s) => s.setTextSize);
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const readAloud = useSettingsStore((s) => s.readAloud);
  const setReadAloud = useSettingsStore((s) => s.setReadAloud);
  const setSimpleMode = useSettingsStore((s) => s.setSimpleMode);
  const { circle, circles, can } = useActiveCircle();
  const members = useCircleMembers(circle?.id ?? '');
  const many = (circles.data?.length ?? 0) > 1;
  const list = members.data?.members ?? [];
  const go = (href: Href) => () => router.push(href);
  const notSent = useMyEntries().filter((e) => e.state === 'waiting').length;

  const logout = async () => {
    await signOut();
    router.replace('/');
  };

  const confirmLogout = () => {
    const message = [t('auth.logoutConfirmMessage'), notSent ? t('outbox.logout', { count: notSent }) : null].filter(Boolean).join('\n\n');
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(message)) logout();
      return;
    }
    Alert.alert(t('auth.logoutConfirmTitle'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('auth.logout'), style: 'destructive', onPress: logout },
    ]);
  };

  /** Switch this phone to the elder's one-screen view (left again from that screen with a long press). */
  const confirmSimple = () =>
    Alert.alert(t('more.simpleModeTitle'), t('more.simpleModeConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('more.simpleModeOn'),
        onPress: () => {
          setSimpleMode(true);
          router.replace('/simple');
        },
      },
    ]);

  return (
    <TabScreen
      refreshing={members.isRefetching}
      onRefresh={() => {
        void members.refetch();
        void circles.refetch();
      }}>
      <AppText variant="title" accessibilityRole="header">
        {t('tabs.moreTitle')}
      </AppText>

      {/* Language + text size + read aloud */}
      <Appear style={[styles.card, styles.padded]}>
        <SettingHead icon="language" label={t('more.language')} />
        <Segmented
          value={i18n.language}
          options={LANGUAGES.map((l) => ({ value: l.code, label: l.nativeName }))}
          onChange={(code) => setLanguage(code as LanguageCode)}
          label={t('more.language')}
        />
        <View style={styles.sep} />
        <SettingHead icon="textSize" label={t('more.textSize')} />
        <Segmented
          value={textSize}
          options={[
            { value: 'normal', label: t('more.textNormal') },
            { value: 'large', label: t('more.textLarge') },
          ]}
          onChange={(v) => setTextSize(v as TextSize)}
          label={t('more.textSize')}
        />
        <View style={styles.sep} />
        <SettingHead icon="theme" label={t('more.theme')} />
        <Segmented
          value={theme}
          options={[
            { value: 'auto', label: t('more.themeAuto') },
            { value: 'light', label: t('more.themeLight') },
            { value: 'dark', label: t('more.themeDark') },
          ]}
          onChange={(v) => setTheme(v as ThemeChoice)}
          label={t('more.theme')}
        />
        <AppText variant="small" color="textSecondary">
          {t('more.themeHelp')}
        </AppText>
        <View style={styles.sep} />
        <SettingHead icon="speaker" label={t('more.readAloud')} />
        <Segmented
          value={readAloud ? 'on' : 'off'}
          options={[
            { value: 'on', label: t('more.on') },
            { value: 'off', label: t('more.off') },
          ]}
          onChange={(v) => setReadAloud(v === 'on')}
          label={t('more.readAloud')}
        />
        <AppText variant="small" color="textSecondary">
          {t('more.readAloudHelp')}
        </AppText>
        <View style={styles.sep} />
        <SettingHead icon="elder" label={t('more.simpleMode')} />
        <AppText variant="small" color="textSecondary">
          {t('more.simpleModeHelp')}
        </AppText>
        <Button title={t('more.simpleModeOn')} icon="elder" variant="secondary" onPress={confirmSimple} />
      </Appear>

      {/* Family & caretakers */}
      <Appear style={[styles.card, styles.list]}>
        <Pressable
          onPress={go('/circle/members')}
          accessibilityRole="button"
          accessibilityLabel={t('more.family')}
          style={({ pressed }) => [styles.familyHead, pressed && styles.pressed]}>
          <AppText variant="titleMd" style={styles.flex}>
            {t('more.family')}
          </AppText>
          <AppText variant="label" color="primary">
            {can.manageMembers ? t('more.manage') : t('more.viewAll')}
          </AppText>
          <Icon name="chevronRight" size={22} color="primary" />
        </Pressable>
        {list.slice(0, MEMBER_PREVIEW).map((m) => {
          const name = m.user?.name ?? '';
          const isMe = m.user?.id === user?.id;
          return (
            <View key={m.id} style={[styles.row, styles.divider]}>
              <Avatar name={name} photo={m.user?.profilePhoto} size={40} />
              <View style={styles.flex}>
                <AppText variant="label" numberOfLines={1}>
                  {isMe ? t('members.you', { name }) : name}
                </AppText>
                <AppText variant="small" color="textSecondary">
                  {t(`roles.${m.role}`)}
                </AppText>
              </View>
            </View>
          );
        })}
        {list.length > MEMBER_PREVIEW ? (
          <AppText variant="small" color="textSecondary" style={styles.more}>
            {t('more.andMore', { count: list.length - MEMBER_PREVIEW })}
          </AppText>
        ) : null}
      </Appear>

      {/* Records */}
      <Appear style={[styles.card, styles.list]}>
        <Row icon="search" label={t('search.title')} onPress={go('/search')} />
        <Row icon="doctor" label={t('visits.title')} onPress={go('/visits')} divider />
        <Row icon="folder" label={t('more.documents')} onPress={go('/documents')} divider />
        <Row icon="emergency" label={t('more.emergency')} onPress={go('/documents/emergency')} divider danger />
        <Row icon="summarize" label={t('more.doctorsBrief')} onPress={go('/health/brief')} divider />
        <Row icon="share" label={t('summary.title')} onPress={go('/summary')} divider />
        <Row icon="trend" label={t('more.healthTrends')} onPress={go('/health/trends')} divider />
        <Row icon="warning" label={t('more.healthAlerts')} onPress={go('/health/alerts')} divider />
        {can.editBaseline ? <Row icon="verified" label={t('ranges.title')} onPress={go('/health/ranges')} divider /> : null}
      </Appear>

      {/* Me & patients */}
      <Appear style={[styles.card, styles.list]}>
        <Row icon="bell" label={t('notif.title')} onPress={go('/notifications')} />
        {can.editPatient ? <Row icon="edit" label={t('more.patientDetails')} onPress={go('/circle/edit')} divider /> : null}
        <Row icon="person" label={t('more.profile')} onPress={go('/profile')} divider />
        {many ? <Row icon="swap" label={t('home.switchPatient')} onPress={go('/circle/choose')} divider /> : null}
        <Row icon="add" label={t('circle.addPatient')} onPress={go('/circle/create')} divider />
        <Row icon="groupAdd" label={t('welcome.joinInvite')} onPress={go('/invite')} divider />
        <Row icon="help" label={t('more.help')} onPress={go('/help')} divider />
        <Row icon="documents" label={t('legal.title')} onPress={go('/terms')} divider />
      </Appear>

      <Appear style={[styles.card, styles.list]}>
        <Row icon="logout" label={t('auth.logout')} onPress={confirmLogout} danger />
      </Appear>
      <AppVersion />
    </TabScreen>
  );
}

function SettingHead({ icon, label }: { icon: IconName; label: string }) {
  const styles = useStyles();
  return (
    <View style={styles.settingHead}>
      <Icon name={icon} size={22} color="primary" />
      <AppText variant="label" style={styles.shrink}>
        {label}
      </AppText>
    </View>
  );
}

/** Two big side-by-side choices (kit language toggle). */
function Segmented({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  label: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={[styles.segmentItem, on && styles.segmentOn]}>
            {on ? <Icon name="check" size={18} color="onPrimary" /> : null}
            <AppText variant="label" color={on ? 'onPrimary' : 'textSecondary'}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function Row({
  icon,
  label,
  onPress,
  danger,
  divider,
}: {
  icon: IconName;
  label: string;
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
      style={({ pressed }) => [styles.row, divider && styles.divider, pressed && styles.pressed]}>
      <View style={[styles.rowIcon, { backgroundColor: danger ? colors.dangerSoft : colors.primarySoft }]}>
        <Icon name={icon} size={22} color={danger ? 'onDangerSoft' : 'onPrimarySoft'} />
      </View>
      <AppText variant="label" color={danger ? 'danger' : 'text'} style={styles.flex}>
        {label}
      </AppText>
      <Icon name="chevronRight" size={24} color="textSecondary" />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
  },
  padded: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  list: {
    overflow: 'hidden',
  },
  sep: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: Spacing.sm,
  },
  headRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  settingHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: Radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.xs,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  segmentOn: {
    backgroundColor: colors.primary,
  },
  familyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: TouchTarget.min + Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  more: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min + Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
}));
