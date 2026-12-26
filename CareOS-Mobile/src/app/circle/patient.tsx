import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { DetailsSection } from '@/components/circle/DetailsSection';
import { PatientPhotoBlock } from '@/components/circle/PatientPhoto';
import { Avatar } from '@/components/home/TodayCards';
import { AppText, Button, ErrorState, Icon, LoadingState, Screen, Toast, TopBar } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Radius, Spacing } from '@/constants/theme';
import { ALLERGY_OPTIONS, CONDITION_OPTIONS, RELATION_OPTIONS, keyOfSaved } from '@/features/circles/options';
import { ageFromDob, useActiveCircle } from '@/features/circles/use-circles';
import { makeStyles, useColors } from '@/hooks/use-theme';

/** Everything saved about the patient, to read. The whole family can see it; caretakers get "Edit details". */
export default function PatientDetailsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can, circles, role } = useActiveCircle();
  const self = role === 'CARE_RECEIVER';
  const [toast, setToast] = useState<string | null>(null);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const header = <TopBar title={t(self ? 'own.myDetails' : 'patientDetails.title')} onBack={goBack} />;

  const r = circle?.careRecipient;
  if (!circle || !r) {
    return (
      <Screen header={header}>
        {circles.isPending ? (
          <LoadingState />
        ) : (
          <ErrorState message={t(getErrorMessageKey(circles.error))} onRetry={() => circles.refetch()} retrying={circles.isFetching} />
        )}
      </Screen>
    );
  }

  const age = ageFromDob(r.dateOfBirth);
  const gender = r.gender && r.gender !== 'prefer_not_to_say' ? t(`gender.${r.gender}`) : null;
  const blood = r.bloodGroup && r.bloodGroup !== 'unknown' ? r.bloodGroup : null;
  const conditions = (r.knownConditions ?? []).map((v) => {
    const key = keyOfSaved(CONDITION_OPTIONS, v);
    return key ? t(`conditions.${key}`) : v;
  });
  const allergies = (r.allergies ?? []).map((v) => {
    const key = keyOfSaved(ALLERGY_OPTIONS, v);
    return key ? t(`allergyOptions.${key}`) : v;
  });
  const contact = r.emergencyContact;
  const relationKey = keyOfSaved(RELATION_OPTIONS, contact?.relationship);
  const relation = relationKey ? t(`relations.${relationKey}`) : contact?.relationship;
  const phone = contact?.phone;

  return (
    <View style={styles.flex}>
      <Screen
        header={header}
        footer={can.editPatient ? <Button title={t('patientDetails.edit')} icon="edit" onPress={() => router.push('/circle/edit')} /> : undefined}
        refreshControl={<PullRefresh refreshing={circles.isRefetching} onRefresh={() => void circles.refetch()} colors={[colors.primary]} />}>
        <View style={styles.top}>
          {can.changePatientPhoto ? (
            <PatientPhotoBlock circle={circle} self={self} onSaved={setToast} />
          ) : (
            <Avatar name={r.fullName} photo={r.profilePhoto} size={112} />
          )}
          <AppText variant="title" align="center" accessibilityRole="header">
            {r.fullName}
          </AppText>
        </View>

        <DetailsSection icon="person" title={t('editPatient.sectionPatient')}>
          <Fact label={t('patientDetails.age')} value={age !== null ? t('today.years', { count: age }) : null} />
          <Fact label={t('circle.gender')} value={gender} />
          <Fact label={t('circle.bloodGroup')} value={blood} />
        </DetailsSection>

        <DetailsSection icon="health" title={t('editPatient.sectionHealth')}>
          <Fact label={t('circle.conditions')} value={conditions.join(', ')} />
          {allergies.length ? (
            <View style={styles.allergy}>
              <Icon name="warning" size={20} color="onDangerSoft" />
              <AppText variant="label" color="onDangerSoft" style={styles.flex}>
                {t('emergency.allergies', { list: allergies.join(', ') })}
              </AppText>
            </View>
          ) : (
            <Fact label={t('editPatient.allergies')} value={null} />
          )}
        </DetailsSection>

        <DetailsSection icon="emergency" title={t('editPatient.sectionContact')}>
          <Fact label={t('circle.contactName')} value={contact?.name} />
          <Fact label={t('circle.relation')} value={relation} />
          <Fact label={t('circle.contactPhone')} value={phone} />
          {phone ? (
            <Button title={t('emergency.call')} icon="call" variant="secondary" onPress={() => void Linking.openURL(`tel:${phone}`)} />
          ) : null}
        </DetailsSection>

        <DetailsSection icon="family" title={t('editPatient.sectionGroup')}>
          <AppText variant="bodyStrong">{circle.name}</AppText>
        </DetailsSection>
      </Screen>
      <Toast message={toast ?? ''} visible={!!toast} onClose={() => setToast(null)} okLabel={t('common.ok')} bottom={Spacing.xl} />
    </View>
  );
}

/** Small label with the saved value under it, or "Not added yet". */
function Fact({ label, value }: { label: string; value?: string | null }) {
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
  top: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  allergy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.sm,
    backgroundColor: colors.dangerSoft,
  },
}));
