import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

/** A card with an icon and a heading: one part of the details of a person (to read, or to edit). */
export function DetailsSection({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <Appear style={styles.card}>
      <View style={styles.head}>
        <Icon name={icon} size={24} color="primary" />
        <AppText variant="titleMd" style={styles.flex}>
          {title}
        </AppText>
      </View>
      {children}
    </Appear>
  );
}

/** Small label with the saved value under it, or "Not added yet". */
export function Fact({ label, value }: { label: string; value?: string | null }) {
  const { t } = useTranslation();
  return (
    <View accessible accessibilityLabel={`${label}: ${value || t('patientDetails.notAdded')}`}>
      <AppText variant="small" color="textSecondary">
        {label}
      </AppText>
      <AppText variant={value ? 'bodyStrong' : 'body'} color={value ? 'text' : 'textSecondary'}>
        {value || t('patientDetails.notAdded')}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  card: {
    ...cardSurface(colors),
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
}));
