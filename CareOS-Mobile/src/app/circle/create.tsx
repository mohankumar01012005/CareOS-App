import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { createCircle, type BloodGroup, type CreateCircleInput, type Gender } from '@/api/circles.api';
import { getErrorMessageKey } from '@/api/errors';
import { AppText, Button, Chip, Input, Notice, Screen, ScreenHeader } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { cleanPhone } from '@/features/auth/schemas';
import {
  BLOOD_GROUP_OPTIONS,
  CONDITION_OPTIONS,
  GENDER_OPTIONS,
  RELATION_OPTIONS,
  dobFromAge,
  type ConditionKey,
  type RelationKey,
} from '@/features/circles/options';
import { circleKeys } from '@/features/circles/use-circles';
import { useSessionStore } from '@/store/session-store';

const STEPS = 3;

/** "Add a patient": 3 short steps. Only the patient's name is required. */
export default function CreateCircleScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const setActiveCircle = useSessionStore((s) => s.setActiveCircle);

  const [step, setStep] = useState(1);

  // Step 1 — who
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  // Step 2 — health
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | null>(null);
  const [conditions, setConditions] = useState<ConditionKey[]>([]);
  const [otherConditions, setOtherConditions] = useState<string[]>([]);
  const [otherText, setOtherText] = useState('');
  // Step 3 — emergency contact + circle name
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [relation, setRelation] = useState<RelationKey | null>(null);
  const [circleName, setCircleName] = useState<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const defaultCircleName = t('circle.defaultName', { name: fullName.trim() });
  const finalCircleName = (circleName ?? defaultCircleName).trim();

  const mutation = useMutation({
    mutationFn: (input: CreateCircleInput) => createCircle(input),
    onSuccess: async (res) => {
      // First the new list, then the choice: the tabs stay open below and drop a patient who is not in their list.
      await queryClient.invalidateQueries({ queryKey: circleKeys.all });
      setActiveCircle(res.careCircle.id);
      router.replace('/home');
    },
  });

  const validateStep1 = () => {
    const next: typeof errors = {};
    const name = fullName.trim();
    if (!name) next.fullName = t('validation.nameRequired');
    else if (name.length < 2) next.fullName = t('validation.nameTooShort');
    else if (name.length > 100) next.fullName = t('validation.nameTooLong');
    if (age && (!/^\d{1,3}$/.test(age) || Number(age) > 120)) next.age = t('validation.ageInvalid');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const validateStep3 = () => {
    const next: typeof errors = {};
    if (finalCircleName.length < 2 || finalCircleName.length > 100) next.circleName = t('validation.circleNameInvalid');
    const phone = cleanPhone(contactPhone.trim());
    if (phone && !/^\+?\d{9,15}$/.test(phone)) next.contactPhone = t('validation.phoneInvalid');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const addOther = () => {
    const v = otherText.trim();
    if (v && !otherConditions.includes(v)) setOtherConditions([...otherConditions, v]);
    setOtherText('');
  };

  const toggleCondition = (key: ConditionKey) =>
    setConditions((c) => (c.includes(key) ? c.filter((k) => k !== key) : [...c, key]));

  const submit = () => {
    if (!validateStep3()) return;
    const knownConditions = [
      ...CONDITION_OPTIONS.filter((o) => conditions.includes(o.key)).map((o) => o.value),
      ...otherConditions,
      ...(otherText.trim() ? [otherText.trim()] : []),
    ];
    const phone = cleanPhone(contactPhone.trim());
    const hasContact = contactName.trim() || phone;
    mutation.mutate({
      name: finalCircleName,
      recipient: {
        fullName: fullName.trim(),
        ...(age ? { dateOfBirth: dobFromAge(Number(age)) } : {}),
        ...(gender ? { gender } : {}),
        ...(bloodGroup ? { bloodGroup } : {}),
        ...(knownConditions.length ? { knownConditions } : {}),
        ...(hasContact
          ? {
              emergencyContact: {
                name: contactName.trim() || undefined,
                phone: phone || undefined,
                relationship: RELATION_OPTIONS.find((r) => r.key === relation)?.value,
              },
            }
          : {}),
      },
    });
  };

  const onNext = () => {
    if (step === 1 && !validateStep1()) return;
    if (step < STEPS) setStep(step + 1);
    else submit();
  };

  const onBack = () => {
    setErrors({});
    if (step > 1) setStep(step - 1);
    else if (router.canGoBack()) router.back();
    else router.replace('/home');
  };

  const footer = (
    <>
      {mutation.isError ? <Notice tone="danger" message={t(getErrorMessageKey(mutation.error))} /> : null}
      <Button
        title={step < STEPS ? t('common.next') : t('circle.create')}
        icon={step < STEPS ? 'forward' : 'check'}
        loading={mutation.isPending}
        onPress={onNext}
      />
      {step > 1 && step < STEPS ? <Button title={t('common.skip')} variant="ghost" onPress={() => setStep(step + 1)} /> : null}
    </>
  );

  return (
    <Screen footer={footer}>
      <ScreenHeader title={t('circle.createTitle')} onBack={onBack} />

      <View style={styles.progressRow} accessibilityLabel={t('common.stepOf', { step, total: STEPS })}>
        {Array.from({ length: STEPS }, (_, i) => (
          <View key={i} style={[styles.progressBar, i < step && styles.progressBarActive]} />
        ))}
      </View>
      <AppText variant="small" color="textSecondary">
        {t('common.stepOf', { step, total: STEPS })}
      </AppText>

      {step === 1 ? (
        <View style={styles.section}>
          <AppText variant="heading">{t('circle.step1Title')}</AppText>
          <Input
            label={t('circle.patientName')}
            placeholder={t('circle.patientNamePlaceholder')}
            value={fullName}
            onChangeText={setFullName}
            error={errors.fullName}
            autoCapitalize="words"
          />
          <Input
            label={t('circle.ageOptional')}
            placeholder={t('circle.agePlaceholder')}
            value={age}
            onChangeText={(v) => setAge(v.replace(/\D/g, '').slice(0, 3))}
            error={errors.age}
            keyboardType="number-pad"
            maxLength={3}
          />
          <AppText variant="label">{t('circle.gender')}</AppText>
          <View style={styles.chips}>
            {GENDER_OPTIONS.map((g) => (
              <Chip
                key={g.value}
                label={t(`gender.${g.key}`)}
                selected={gender === g.value}
                onPress={() => setGender(gender === g.value ? null : g.value)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={styles.section}>
          <AppText variant="heading">{t('circle.step2Title')}</AppText>
          <AppText variant="label">{t('circle.bloodGroup')}</AppText>
          <View style={styles.chips}>
            {BLOOD_GROUP_OPTIONS.map((bg) => (
              <Chip
                key={bg}
                label={bg === 'unknown' ? t('circle.dontKnow') : bg}
                selected={bloodGroup === bg}
                onPress={() => setBloodGroup(bloodGroup === bg ? null : bg)}
              />
            ))}
          </View>

          <AppText variant="label">{t('circle.conditions')}</AppText>
          <AppText variant="small" color="textSecondary">
            {t('circle.conditionsHint')}
          </AppText>
          <View style={styles.chips}>
            {CONDITION_OPTIONS.map((c) => (
              <Chip
                key={c.key}
                label={t(`conditions.${c.key}`)}
                selected={conditions.includes(c.key)}
                onPress={() => toggleCondition(c.key)}
              />
            ))}
            {otherConditions.map((c) => (
              <Chip
                key={c}
                label={c}
                selected
                onPress={() => setOtherConditions(otherConditions.filter((x) => x !== c))}
              />
            ))}
          </View>
          <Input
            label={t('circle.otherCondition')}
            placeholder={t('circle.otherConditionPlaceholder')}
            value={otherText}
            onChangeText={setOtherText}
            returnKeyType="done"
            onSubmitEditing={addOther}
          />
          {otherText.trim() ? (
            <Button title={t('circle.addCondition')} icon="add" variant="secondary" onPress={addOther} />
          ) : null}
        </View>
      ) : null}

      {step === 3 ? (
        <View style={styles.section}>
          <AppText variant="heading">{t('circle.step3Title')}</AppText>
          <AppText variant="small" color="textSecondary">
            {t('circle.step3Hint')}
          </AppText>
          <Input
            label={t('circle.contactName')}
            placeholder={t('circle.contactNamePlaceholder')}
            value={contactName}
            onChangeText={setContactName}
            autoCapitalize="words"
          />
          <Input
            label={t('circle.contactPhone')}
            placeholder={t('auth.phonePlaceholder')}
            value={contactPhone}
            onChangeText={setContactPhone}
            error={errors.contactPhone}
            keyboardType="phone-pad"
          />
          <AppText variant="label">{t('circle.relation')}</AppText>
          <View style={styles.chips}>
            {RELATION_OPTIONS.map((r) => (
              <Chip
                key={r.key}
                label={t(`relations.${r.key}`)}
                selected={relation === r.key}
                onPress={() => setRelation(relation === r.key ? null : r.key)}
              />
            ))}
          </View>

          <Input
            label={t('circle.circleName')}
            hint={t('circle.circleNameHint')}
            value={circleName ?? defaultCircleName}
            onChangeText={setCircleName}
            error={errors.circleName}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  progressRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  progressBar: {
    flex: 1,
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: colors.border,
  },
  progressBarActive: {
    backgroundColor: colors.primary,
  },
  section: {
    gap: Spacing.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
}));
