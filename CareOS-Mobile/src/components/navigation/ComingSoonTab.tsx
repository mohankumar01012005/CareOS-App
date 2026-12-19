import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, EmptyState, type IconName, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

/** Placeholder for a tab whose screens arrive in a later sprint. */
export function ComingSoonTab({ title, icon, message }: { title: string; icon: IconName; message: string }) {
  const styles = useStyles();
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

const useStyles = makeStyles((colors) => ({
  bar: {
    minHeight: 48 + Spacing.md * 2,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
}));
