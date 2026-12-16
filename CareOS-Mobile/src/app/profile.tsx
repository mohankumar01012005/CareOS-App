import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/home/TodayCards';
import { AppText, Input, Notice, Pill, Screen, TopBar } from '@/components/ui';
import { ROLE_ICONS } from '@/constants/roles';
import { Colors, Spacing } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useSessionStore } from '@/store/session-store';

/**
 * My profile (kit screen 14). The backend has no "update my profile" endpoint yet,
 * so details are shown read-only with a clear note instead of a Save button that can't work.
 */
export default function ProfileScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const { role, circle } = useActiveCircle();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));

  return (
    <Screen header={<TopBar title={t('profile.title')} onBack={goBack} />}>
      <View style={styles.hero}>
        <View style={styles.avatarRing}>
          <Avatar name={user?.name} photo={user?.profilePhoto} size={112} />
        </View>
        <AppText variant="heading" align="center">
          {user?.name}
        </AppText>
        {role ? (
          <View style={styles.center}>
            <Pill tone="primary" icon={ROLE_ICONS[role]} label={t(`roles.${role}`)} />
          </View>
        ) : null}
        {circle?.careRecipient?.fullName ? (
          <AppText variant="small" color="textSecondary" align="center">
            {t('profile.caringFor', { name: circle.careRecipient.fullName })}
          </AppText>
        ) : null}
      </View>

      <Input label={t('profile.name')} value={user?.name ?? ''} editable={false} />
      <Input label={t('profile.phone')} value={user?.phone ?? ''} placeholder={t('profile.noPhone')} editable={false} />
      <Input label={t('profile.email')} value={user?.email ?? ''} editable={false} />

      <Notice tone="info" message={t('profile.editSoon')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  avatarRing: {
    padding: 4,
    borderRadius: 64,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  center: {
    alignItems: 'center',
  },
});
