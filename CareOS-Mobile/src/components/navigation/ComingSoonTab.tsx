import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, EmptyState, type IconName, Screen } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';

/** Placeholder for a tab whose screens arrive in a later sprint. */
export function ComingSoonTab({ title, icon, message }: { title: string; icon: IconName; message: string }) {
  const { t } = useTranslation();
  return (
    <Screen
      edges={['top', 'left', 'right']}
      header={
        <View style={styles.bar}>
          <AppText variant="heading" accessibilityRole="header">
            {title}
          </AppText>
        </View>
      }>
      <EmptyState icon={icon} title={t('common.comingSoonNext')} message={message} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 48 + Spacing.md * 2,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
});
