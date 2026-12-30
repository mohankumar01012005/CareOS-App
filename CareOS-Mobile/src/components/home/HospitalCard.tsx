import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, cardSurface } from '@/constants/theme';
import { useAddDocument } from '@/features/documents/use-add-document';
import { makeStyles } from '@/hooks/use-theme';

/**
 * For a patient who is at the hospital, maybe alone: what to show the doctor, and where to keep the new paper.
 * `large` = Simple Mode.
 */
export function HospitalCard({ large = false, onToast }: { large?: boolean; onToast: (message: string) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const addDocument = useAddDocument(onToast);
  const go = (href: Href) => () => router.push(href);

  const rows: { icon: IconName; label: string; hint: string; onPress: () => void }[] = [
    { icon: 'idCard', label: t('own.showDetails'), hint: t('own.showDetailsHelp'), onPress: go('/documents/emergency') },
    { icon: 'qrCode', label: t('qr.title'), hint: t('qr.help'), onPress: go('/emergency-card') },
    { icon: 'summarize', label: t('own.showHealth'), hint: t('own.showHealthHelp'), onPress: go('/health/brief') },
    { icon: 'folder', label: t('own.papers'), hint: t('own.papersHelp'), onPress: go('/documents') },
    { icon: 'camera', label: t('own.savePaper'), hint: t('own.savePaperHelp'), onPress: () => void addDocument('camera') },
    { icon: 'doctor', label: t('visits.title'), hint: t('own.visitsHelp'), onPress: go('/visits') },
  ];

  return (
    <Appear style={styles.card}>
      <View style={styles.head}>
        <Icon name="health" size={large ? 36 : 24} color="primary" />
        <View style={styles.flex}>
          <AppText variant={large ? 'display' : 'titleMd'} accessibilityRole="header">
            {t('own.hospitalTitle')}
          </AppText>
          <AppText variant={large ? 'heading' : 'small'} color="textSecondary">
            {t('own.hospitalHelp')}
          </AppText>
        </View>
      </View>
      {rows.map(({ icon, label, hint, onPress }) => (
        <Pressable
          key={icon}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={hint}
          style={({ pressed }) => [styles.row, large && styles.rowLarge, pressed && styles.pressed]}>
          <View style={styles.icon}>
            <Icon name={icon} size={large ? 32 : 24} color="onPrimarySoft" />
          </View>
          <View style={styles.flex}>
            <AppText variant={large ? 'title' : 'label'}>{label}</AppText>
            <AppText variant={large ? 'heading' : 'small'} color="textSecondary">
              {hint}
            </AppText>
          </View>
          <Icon name="chevronRight" size={24} color="textSecondary" />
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
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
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
  rowLarge: {
    minHeight: 88,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  flex: {
    flex: 1,
  },
}));
