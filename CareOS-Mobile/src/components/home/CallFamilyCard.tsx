import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, cardSurface } from '@/constants/theme';
import type { SosContact } from '@/features/sos/contacts';
import { makeStyles } from '@/hooks/use-theme';

/** Home shows the closest people; everybody is under More → Family. */
const MAX_PEOPLE = 3;

/** One tap opens the phone's dialer. Nothing when nobody has a number saved. */
export function CallFamilyCard({ contacts }: { contacts: SosContact[] }) {
  const styles = useStyles();
  const { t } = useTranslation();
  if (!contacts.length) return null;
  return (
    <Appear style={styles.card}>
      <AppText variant="titleMd" accessibilityRole="header" style={styles.title}>
        {t('simple.callFamily')}
      </AppText>
      {contacts.slice(0, MAX_PEOPLE).map((c) => (
        <Pressable
          key={c.phone}
          onPress={() => void Linking.openURL(`tel:${c.phone}`)}
          accessibilityRole="button"
          accessibilityLabel={t('simple.call', { name: c.name })}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <View style={styles.icon}>
            <Icon name="call" size={24} color="onPrimary" />
          </View>
          <View style={styles.flex}>
            <AppText variant="label">{c.name}</AppText>
            <AppText variant="small" color="textSecondary">
              {c.relationship || (c.role ? t(`roles.${c.role}`) : t('emergency.contact'))}
            </AppText>
          </View>
        </Pressable>
      ))}
    </Appear>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    overflow: 'hidden',
  },
  title: {
    padding: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 64,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  flex: {
    flex: 1,
  },
}));
