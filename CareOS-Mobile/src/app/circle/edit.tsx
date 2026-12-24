import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { BloodGroup, CareRecipient, Gender } from '@/api/circles.api';
import { getErrorMessageKey } from '@/api/errors';
import { PatientPhotoBlock } from '@/components/circle/PatientPhoto';
import { AppText, Button, Chip, ErrorState, Icon, Input, LoadingState, Notice, SaveError, Screen, useFormReload, TopBar } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import type { IconName } from '@/components/ui/Icon';
import { Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { cleanPhone } from '@/features/auth/schemas';
import {
  ALLERGY_OPTIONS,
  BLOOD_GROUP_OPTIONS,
  CONDITION_OPTIONS,
  GENDER_OPTIONS,
  RELATION_OPTIONS,
  dobFromAge,
  type AllergyKey,
  type ConditionKey,
} from '@/features/circles/options';
import { ageFromDob, useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers, useUpdateCircle } from '@/features/circles/use-members';

/** Edit the patient's details, health info, emergency contact and family group name (caretakers). */
export default function EditPatientScreen() {
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const detail = useCircleMembers(circleId);
  const { formKey, reload } = useFormReload(detail.refetch);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));

  const recipient = detail.data?.careCircle.careRecipient;
  let body;
  if (!can.editPatient) {
    body = <Notice tone="info" message={t('editPatient.viewOnly')} />;
  } else if (detail.isPending) {
    body = <LoadingState />;
  } else if (!detail.data || !recipient) {
    body = <ErrorState message={t(getErrorMessageKey(detail.error))} onRetry={() => detail.refetch()} retrying={detail.isFetching} />;
  } else {
    return (
      <EditForm
        key={`${circleId}-${formKey}`}
        circleId={circleId}
        groupName={detail.data.careCircle.name}
        recipient={recipient}
        version={detail.data.careCircle.editVersion}
        onDone={goBack}
        onReload={reload}
      />
    );
  }

  return <Screen header={<TopBar title={t('editPatient.title')} onBack={goBack} />}>{body}</Screen>;
}

/** Split saved values into known chips (by English value) and free-typed extras. */
function splitKnown<K extends string>(saved: string[] | undefined, options: readonly { key: K; value: string }[]) {
  const keys: K[] = [];
  const others: string[] = [];
  for (const v of saved ?? []) {
    const match = options.find((o) => o.value.toLowerCase() === v.trim().toLowerCase());
    if (match) {
      if (!keys.includes(match.key)) keys.push(match.key);
    } else if (v.trim()) {
      others.push(v.trim());
    }
  }
  return { keys, others };
}

function EditForm({
  circleId,
  groupName,
  recipient: latest,
  version,
  onDone,
  onReload,
}: {
  circleId: string;
  groupName: string;
  recipient: CareRecipient;
  version?: number;
  onDone: () => void;
  onReload: () => Promise<void>;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const update = useUpdateCircle(circleId);
  // As it was when the form opened: the live copy may change while typing.
  const [recipient] = useState(latest);
  const [editVersion] = useState(version);

  const savedAge = ageFromDob(recipient.dateOfBirth);
  const savedConditions = splitKnown(recipient.knownConditions, CONDITION_OPTIONS);
  const savedAllergies = splitKnown(recipient.allergies, ALLERGY_OPTIONS);
  const savedContact = recipient.emergencyContact ?? {};
  const savedRelation = RELATION_OPTIONS.find((r) => r.value.toLowerCase() === (savedContact.relationship ?? '').toLowerCase());

  const [fullName, setFullName] = useState(recipient.fullName);
  const [age, setAge] = useState(savedAge !== null ? String(savedAge) : '');
  const [gender, setGender] = useState<Gender | null>(recipient.gender && recipient.gender !== 'prefer_not_to_say' ? recipient.gender : null);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | null>(recipient.bloodGroup ?? null);
  const [conditions, setConditions] = useState<ConditionKey[]>(savedConditions.keys);
  const [otherConditions, setOtherConditions] = useState<string[]>(savedConditions.others);
  const [conditionText, setConditionText] = useState('');
  const [allergies, setAllergies] = useState<AllergyKey[]>(savedAllergies.keys);
  const [otherAllergies, setOtherAllergies] = useState<string[]>(savedAllergies.others);
  const [allergyText, setAllergyText] = useState('');
  const [contactName, setContactName] = useState(savedContact.name ?? '');
  const [contactPhone, setContactPhone] = useState(savedContact.phone ?? '');
  // A relation typed on the web (not one of our chips) is kept as-is unless a chip is picked.
  const [relation, setRelation] = useState<string | null>(savedRelation?.key ?? null);
  const customRelation = !savedRelation && savedContact.relationship ? savedContact.relationship : null;
  const [keepCustomRelation, setKeepCustomRelation] = useState(!!customRelation);
  const [circleName, setCircleName] = useState(groupName);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const toggle = <K extends string>(list: K[], set: (v: K[]) => void, key: K) =>
    set(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

  const addTyped = (text: string, setText: (v: string) => void, list: string[], set: (v: string[]) => void) => {
    const v = text.trim();
    if (v && !list.some((x) => x.toLowerCase() === v.toLowerCase())) set([...list, v]);
    setText('');
  };

  const validate = () => {
    const next: typeof errors = {};
    const name = fullName.trim();
    if (!name) next.fullName = t('validation.nameRequired');
    else if (name.length < 2) next.fullName = t('validation.nameTooShort');
    else if (name.length > 100) next.fullName = t('validation.nameTooLong');
    if (age && (!/^\d{1,3}$/.test(age) || Number(age) > 120)) next.age = t('validation.ageInvalid');
    const phone = cleanPhone(contactPhone.trim());
    if (phone && !/^\+?\d{9,15}$/.test(phone)) next.contactPhone = t('validation.phoneInvalid');
    const group = circleName.trim();
    if (group.length < 2 || group.length > 100) next.circleName = t('validation.circleNameInvalid');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = () => {
    if (!validate()) return;
    const typedCondition = conditionText.trim() ? [conditionText.trim()] : [];
    const typedAllergy = allergyText.trim() ? [allergyText.trim()] : [];
    // Only touch the birth date when the age was changed, so an exact date saved on the web is kept.
    const ageChanged = age !== (savedAge !== null ? String(savedAge) : '');
    const relationValue = RELATION_OPTIONS.find((r) => r.key === relation)?.value ?? (keepCustomRelation ? customRelation : null);

    update.mutate(
      {
        editVersion,
        name: circleName.trim(),
        recipient: {
          fullName: fullName.trim(),
          ...(ageChanged ? { dateOfBirth: age ? dobFromAge(Number(age)) : null } : {}),
          gender: gender ?? null,
          bloodGroup: bloodGroup ?? null,
          knownConditions: [
            ...CONDITION_OPTIONS.filter((o) => conditions.includes(o.key)).map((o) => o.value),
            ...otherConditions,
            ...typedCondition,
          ],
          allergies: [...ALLERGY_OPTIONS.filter((o) => allergies.includes(o.key)).map((o) => o.value), ...otherAllergies, ...typedAllergy],
          emergencyContact: {
            name: contactName.trim() || null,
            phone: cleanPhone(contactPhone.trim()) || null,
            relationship: relationValue,
          },
        },
      },
      { onSuccess: onDone },
    );
  };

  const footer = (
    <>
      <SaveError error={update.error} onReload={onReload} />
      <Button title={t('editPatient.save')} icon="check" loading={update.isPending} onPress={save} />
    </>
  );

  return (
    <Screen header={<TopBar title={t('editPatient.title')} onBack={onDone} />} footer={footer}>
      {can.changePatientPhoto && circle ? <PatientPhotoBlock circle={circle} /> : null}
      <Section icon="person" title={t('editPatient.sectionPatient')}>
        <Input label={t('circle.patientName')} value={fullName} onChangeText={setFullName} error={errors.fullName} autoCapitalize="words" />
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
            <Chip key={g.value} label={t(`gender.${g.key}`)} selected={gender === g.value} onPress={() => setGender(gender === g.value ? null : g.value)} />
          ))}
        </View>
      </Section>

      <Section icon="health" title={t('editPatient.sectionHealth')}>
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
        <View style={styles.chips}>
          {CONDITION_OPTIONS.map((c) => (
            <Chip key={c.key} label={t(`conditions.${c.key}`)} selected={conditions.includes(c.key)} onPress={() => toggle(conditions, setConditions, c.key)} />
          ))}
          {otherConditions.map((c) => (
            <Chip key={c} label={c} icon="close" selected onPress={() => setOtherConditions(otherConditions.filter((x) => x !== c))} />
          ))}
        </View>
        <Input
          label={t('circle.otherCondition')}
          placeholder={t('circle.otherConditionPlaceholder')}
          value={conditionText}
          onChangeText={setConditionText}
          returnKeyType="done"
          onSubmitEditing={() => addTyped(conditionText, setConditionText, otherConditions, setOtherConditions)}
        />
        {conditionText.trim() ? (
          <Button
            title={t('circle.addCondition')}
            icon="add"
            variant="secondary"
            onPress={() => addTyped(conditionText, setConditionText, otherConditions, setOtherConditions)}
          />
        ) : null}

        <AppText variant="label">{t('editPatient.allergies')}</AppText>
        <AppText variant="small" color="textSecondary">
          {t('editPatient.allergiesHint')}
        </AppText>
        <View style={styles.chips}>
          {ALLERGY_OPTIONS.map((a) => (
            <Chip key={a.key} label={t(`allergyOptions.${a.key}`)} selected={allergies.includes(a.key)} onPress={() => toggle(allergies, setAllergies, a.key)} />
          ))}
          {otherAllergies.map((a) => (
            <Chip key={a} label={a} icon="close" selected onPress={() => setOtherAllergies(otherAllergies.filter((x) => x !== a))} />
          ))}
        </View>
        <Input
          label={t('editPatient.otherAllergy')}
          placeholder={t('editPatient.otherAllergyPlaceholder')}
          value={allergyText}
          onChangeText={setAllergyText}
          returnKeyType="done"
          onSubmitEditing={() => addTyped(allergyText, setAllergyText, otherAllergies, setOtherAllergies)}
        />
        {allergyText.trim() ? (
          <Button
            title={t('editPatient.addAllergy')}
            icon="add"
            variant="secondary"
            onPress={() => addTyped(allergyText, setAllergyText, otherAllergies, setOtherAllergies)}
          />
        ) : null}
      </Section>

      <Section icon="emergency" title={t('editPatient.sectionContact')}>
        <AppText variant="small" color="textSecondary">
          {t('circle.step3Hint')}
        </AppText>
        <Input label={t('circle.contactName')} placeholder={t('circle.contactNamePlaceholder')} value={contactName} onChangeText={setContactName} autoCapitalize="words" />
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
          {customRelation ? (
            <Chip
              label={customRelation}
              selected={keepCustomRelation && !relation}
              onPress={() => {
                setRelation(null);
                setKeepCustomRelation(!(keepCustomRelation && !relation));
              }}
            />
          ) : null}
          {RELATION_OPTIONS.map((r) => (
            <Chip key={r.key} label={t(`relations.${r.key}`)} selected={relation === r.key} onPress={() => setRelation(relation === r.key ? null : r.key)} />
          ))}
        </View>
      </Section>

      <Section icon="family" title={t('editPatient.sectionGroup')}>
        <Input label={t('circle.circleName')} hint={t('circle.circleNameHint')} value={circleName} onChangeText={setCircleName} error={errors.circleName} />
      </Section>
    </Screen>
  );
}

function Section({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
}));
