import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputInstance } from 'react-native';

import { CARRY_KEYS, type VisitPlan } from '@/api/visits.api';
import { DateField } from '@/components/form/DateField';
import { TimeSheet } from '@/components/form/TimeSheet';
import { AppText, Button, Chip, FieldError, Icon, Input, Screen } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { CARRY_ICONS } from '@/features/visits/visits';
import { makeStyles } from '@/hooks/use-theme';
import { formatClock } from '@/utils/time';

/** Questions to add with one tap. */
const IDEAS = ['next', 'needed', 'food', 'sideEffects'] as const;

/** Page to plan or change a visit. Only the doctor's name has to be typed. Save stays at the bottom. */
export function VisitForm({
  header,
  problem,
  initial,
  members,
  doctors = [],
  submitLabel,
  saving,
  onSubmit,
}: {
  header: ReactNode;
  /** Why it was not saved, beside the button. */
  problem?: ReactNode;
  initial: VisitPlan;
  members: { id: string; name: string }[];
  /** Doctors of this family who use CareOS: one can be asked to accept the visit. */
  doctors?: { id: string; name: string }[];
  submitLabel: string;
  saving: boolean;
  onSubmit: (plan: VisitPlan) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [v, setV] = useState(initial);
  const [tried, setTried] = useState(false);
  const nameBox = useRef<TextInputInstance>(null);
  const [timeOpen, setTimeOpen] = useState(false);
  const [carryText, setCarryText] = useState('');
  const [questionText, setQuestionText] = useState('');
  const set = (next: Partial<VisitPlan>) => setV((cur) => ({ ...cur, ...next }));

  const nameError = v.doctorName.trim().length < 2 ? t('visits.doctorRequired') : undefined;
  const clock = formatClock(v.time) ?? t('taskForm.noTime');
  const withCarry = () => (carryText.trim() ? [...v.carry, { text: carryText.trim() }] : v.carry);
  const withQuestion = (text: string) =>
    text.trim().length >= 2 && !v.questions.some((q) => q.text === text.trim()) ? [...v.questions, { text: text.trim() }] : v.questions;

  const submit = () => {
    setTried(true);
    if (nameError) return void nameBox.current?.focus(); // also brings it back into view
    const clean = (s: string | null) => s?.trim() || null;
    onSubmit({
      ...v,
      doctorName: v.doctorName.trim(),
      place: clean(v.place),
      phone: clean(v.phone),
      reason: clean(v.reason),
      // Something typed but not added with the button is not lost.
      carry: withCarry(),
      questions: withQuestion(questionText),
    });
  };

  return (
    <Screen
      header={header}
      footer={
        <>
          {tried && nameError ? <FieldError message={nameError} /> : null}
          {problem}
          <Button title={submitLabel} icon="check" loading={saving} onPress={submit} />
        </>
      }>
      {doctors.length ? (
        <Field label={t('visits.linkDoctor')}>
          <View style={styles.wrap}>
            <Chip label={t('visits.linkNone')} selected={!v.doctor} onPress={() => set({ doctor: null })} />
            {doctors.map((d) => (
              <Chip
                key={d.id}
                label={d.name}
                icon="doctor"
                selected={v.doctor === d.id}
                // The name is filled in for them; it can still be changed (for example to add the hospital).
                onPress={() => set({ doctor: d.id, ...(v.doctorName.trim() ? {} : { doctorName: d.name }) })}
              />
            ))}
          </View>
          {v.doctor ? (
            <AppText variant="small" color="textSecondary">
              {t('visits.linkHelp')}
            </AppText>
          ) : null}
        </Field>
      ) : null}
      <Input
        ref={nameBox}
        label={t('visits.doctor')}
        value={v.doctorName}
        onChangeText={(doctorName) => set({ doctorName })}
        placeholder={t('visits.doctorPlaceholder')}
        maxLength={100}
        error={tried ? nameError : undefined}
      />
      <DateField label={t('visits.day')} value={v.date} onChange={(date) => set({ date })} />
      <Field label={t('visits.time')}>
        <Pressable
          onPress={() => setTimeOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${t('visits.time')}: ${clock}`}
          style={styles.box}>
          <Icon name="time" size={22} color={v.time ? 'primary' : 'textSecondary'} />
          <AppText color={v.time ? 'text' : 'textSecondary'} style={styles.flex}>
            {clock}
          </AppText>
          <Icon name="expand" size={22} color="textSecondary" />
        </Pressable>
      </Field>
      <Input
        label={t('visits.placeOptional')}
        value={v.place ?? ''}
        onChangeText={(place) => set({ place })}
        placeholder={t('visits.placePlaceholder')}
        maxLength={150}
      />
      <Input
        label={t('visits.phoneOptional')}
        value={v.phone ?? ''}
        onChangeText={(phone) => set({ phone: phone.replace(/[^\d+ ]/g, '') })}
        keyboardType="phone-pad"
        maxLength={20}
      />
      <Input
        label={t('visits.reasonOptional')}
        value={v.reason ?? ''}
        onChangeText={(reason) => set({ reason })}
        placeholder={t('visits.reasonPlaceholder')}
        maxLength={300}
      />

      <Field label={t('visits.companion')}>
        <View style={styles.wrap}>
          <Chip label={t('visits.notDecided')} selected={!v.companion} onPress={() => set({ companion: null })} />
          {members.map((m) => (
            <Chip key={m.id} label={m.name} icon="person" selected={v.companion === m.id} onPress={() => set({ companion: m.id })} />
          ))}
        </View>
      </Field>

      <Field label={t('visits.carryTitle')}>
        <View style={styles.wrap}>
          {CARRY_KEYS.map((key) => {
            const selected = v.carry.some((c) => c.key === key);
            return (
              <Chip
                key={key}
                label={t(`visits.carry.${key}`)}
                icon={CARRY_ICONS[key]}
                selected={selected}
                onPress={() => set({ carry: selected ? v.carry.filter((c) => c.key !== key) : [...v.carry, { key }] })}
              />
            );
          })}
        </View>
        {v.carry.map((c, i) =>
          c.key ? null : <Line key={i} text={c.text ?? ''} onRemove={() => set({ carry: v.carry.filter((x) => x !== c) })} />,
        )}
        <AddLine
          label={t('visits.carryOther')}
          value={carryText}
          maxLength={100}
          onChange={setCarryText}
          onAdd={() => {
            set({ carry: withCarry() });
            setCarryText('');
          }}
        />
      </Field>

      <Field label={t('visits.questionsTitle')}>
        {v.questions.map((q, i) => (
          <Line key={i} text={q.text} onRemove={() => set({ questions: v.questions.filter((x) => x !== q) })} />
        ))}
        <View style={styles.wrap}>
          {IDEAS.map((idea) => t(`visits.ideas.${idea}`))
            .filter((text) => !v.questions.some((q) => q.text === text))
            .map((text) => (
              <Chip key={text} label={text} icon="add" onPress={() => set({ questions: withQuestion(text) })} />
            ))}
        </View>
        <AddLine
          label={t('visits.questionOther')}
          value={questionText}
          maxLength={300}
          onChange={setQuestionText}
          onAdd={() => {
            set({ questions: withQuestion(questionText) });
            setQuestionText('');
          }}
        />
      </Field>

      <TimeSheet
        visible={timeOpen}
        value={v.time}
        onClose={() => setTimeOpen(false)}
        onPick={(time) => {
          set({ time });
          setTimeOpen(false);
        }}
      />
    </Screen>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.field}>
      <AppText variant="labelMd">{label}</AppText>
      {children}
    </View>
  );
}

function Line({ text, onRemove }: { text: string; onRemove: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.line}>
      <AppText style={styles.flex}>{text}</AppText>
      <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={t('visits.remove', { text })} style={styles.remove}>
        <Icon name="close" size={22} color="textSecondary" />
      </Pressable>
    </View>
  );
}

/** One line to type; the button to add it appears with the text. */
export function AddLine({
  label,
  value,
  maxLength,
  saving,
  onChange,
  onAdd,
}: {
  label: string;
  value: string;
  maxLength: number;
  saving?: boolean;
  onChange: (text: string) => void;
  onAdd: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.field}>
      <Input label={label} value={value} onChangeText={onChange} maxLength={maxLength} />
      {value.trim().length >= 2 ? <Button title={t('visits.add')} icon="add" variant="secondary" loading={saving} onPress={onAdd} /> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  field: {
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  box: {
    ...cardSurface(colors),
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  line: {
    ...cardSurface(colors),
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: Spacing.md,
  },
  remove: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
