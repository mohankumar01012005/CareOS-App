import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { CircleSummary } from '@/api/circles.api';
import { AppText, Card, Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { ageFromDob } from '@/features/circles/use-circles';

import { RoleBadge } from './RoleBadge';

type PatientCardProps = {
  circle: CircleSummary;
  onPress?: () => void;
  selected?: boolean;
  /** Show blood group and conditions (Home). Off for compact lists. */
  detailed?: boolean;
};

/** Patient name, age, gender, blood group and my role for this patient. */
export function PatientCard({ circle, onPress, selected, detailed }: PatientCardProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const r = circle.careRecipient;
  const name = r?.fullName ?? circle.name;
  const age = ageFromDob(r?.dateOfBirth);

  const facts = [
    age !== null ? t('patient.age', { count: age }) : null,
    r?.gender && r.gender !== 'prefer_not_to_say' ? t(`gender.${r.gender}`) : null,
    detailed && r?.bloodGroup && r.bloodGroup !== 'unknown' ? t('patient.blood', { group: r.bloodGroup }) : null,
  ].filter(Boolean);

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={[name, ...facts, t(`roles.${circle.role}`)].join(', ')}
      style={selected ? styles.selected : undefined}>
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Icon name="person" size={32} color="primary" />
        </View>
        <View style={styles.flex}>
          <AppText variant="heading">{name}</AppText>
          {facts.length ? <AppText color="textSecondary">{facts.join(' · ')}</AppText> : null}
        </View>
        {selected ? <Icon name="check" size={28} color="primary" /> : onPress ? <Icon name="forward" size={24} color="textSecondary" /> : null}
      </View>
      {detailed && r?.knownConditions?.length ? (
        <AppText variant="small" color="textSecondary">
          {r.knownConditions.join(', ')}
        </AppText>
      ) : null}
      <RoleBadge role={circle.role} />
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  selected: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
}));
