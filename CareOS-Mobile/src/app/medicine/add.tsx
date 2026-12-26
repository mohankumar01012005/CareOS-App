import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { MED_FORMS, saveMedicinePhoto, type MedicationDetail, type NewMedication } from '@/api/medicines.api';
import type { FoodTiming, MedSlot } from '@/api/today.api';
import { AppText, Button, Chip, ErrorState, FieldError, Icon, Input, LoadingState, Notice, SaveError, Screen, TopBar, useFormReload } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { MEDICINE_PHOTO_PX } from '@/components/medicines/MedicinePhoto';
import { PhotoPickSheet } from '@/components/photo/PhotoPickSheet';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { SLOT_ICONS } from '@/features/medicines/labels';
import { useCreateMedication, useInvalidateToday, useMedicationDetail, useUpdateMedication } from '@/features/medicines/use-medicines';
import { formatClock } from '@/utils/time';

/** Usual times for each part of the day (same as the backend's defaults). */
const SLOT_TIMES: Record<MedSlot, string | undefined> = {
  morning: '08:00',
  afternoon: '14:00',
  evening: '18:00',
  night: '20:30',
  as_needed: undefined,
};
const SLOTS = Object.keys(SLOT_TIMES) as MedSlot[];
const FOODS: FoodTiming[] = ['after_meal', 'before_meal', 'with_meal', 'empty_stomach', 'no_restriction'];
type Form = (typeof MED_FORMS)[number];

/**
 * Add a medicine, or edit one with `?id=<medicationId>` — big chips instead of typing wherever
 * possible (kit style, caretakers & doctors).
 */
export default function AddMedicineScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { circle } = useActiveCircle();
  const detail = useMedicationDetail(circle?.id ?? '', id ?? '');
  const { formKey, reload } = useFormReload(detail.refetch);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/medicines'));

  if (!id) return <MedicineForm />;
  const header = <TopBar title={t('addMed.editTitle')} onBack={goBack} />;
  if (detail.isPending) {
    return (
      <Screen header={header}>
        <LoadingState />
      </Screen>
    );
  }
  if (!detail.data) {
    return (
      <Screen header={header}>
        <ErrorState message={t(getErrorMessageKey(detail.error))} onRetry={() => detail.refetch()} retrying={detail.isFetching} />
      </Screen>
    );
  }
  return <MedicineForm key={formKey} existing={detail.data.medication} onReload={reload} />;
}

function MedicineForm({ existing: latest, onReload }: { existing?: MedicationDetail; onReload?: () => Promise<void> }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can, role } = useActiveCircle();
  const circleId = circle?.id ?? '';
  // As it was when the form opened: the live copy may change while typing.
  const [existing] = useState(latest);
  const create = useCreateMedication(circleId);
  const update = useUpdateMedication(circleId, existing?.id ?? '');
  const saving = existing ? update : create;
  const refresh = useInvalidateToday(circleId);
  const addPhoto = useMutation({
    mutationFn: ({ id, uri }: { id: string; uri: string }) => saveMedicinePhoto(circleId, id, uri),
    onSuccess: refresh,
  });

  const startForm = existing?.form && (MED_FORMS as readonly string[]).includes(existing.form) ? (existing.form as Form) : 'tablet';
  const startSlots = existing?.schedule?.length ? [...new Set(existing.schedule.map((x) => x.slot))].sort((a, b) => SLOTS.indexOf(a) - SLOTS.indexOf(b)) : ['morning' as MedSlot];
  const tracked = existing?.stock?.tracked;

  const [name, setName] = useState(existing?.name ?? '');
  const [dosage, setDosage] = useState(existing?.dosage ?? '');
  const [form, setForm] = useState<Form>(startForm);
  const [slots, setSlots] = useState<MedSlot[]>(startSlots);
  const [qty, setQty] = useState(existing?.schedule?.[0]?.doseQuantity ?? 1);
  const [food, setFood] = useState<FoodTiming>(existing?.foodTiming ?? 'after_meal');
  const savedStock = tracked ? String(existing?.stock?.currentQuantity ?? '') : '';
  const [stock, setStock] = useState(savedStock);
  const [doctor, setDoctor] = useState(existing?.prescribedBy?.doctorName ?? '');
  const [tried, setTried] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/medicines'));
  const title = existing ? t('addMed.editTitle') : t('addMed.title');
  // Keep each slot's saved time when editing; new slots get the usual time.
  const slotTime = (slot: MedSlot) => existing?.schedule?.find((x) => x.slot === slot)?.time ?? SLOT_TIMES[slot];
  const errors = {
    name: name.trim().length < 2 ? t('addMed.nameRequired') : undefined,
    dosage: !dosage.trim() ? t('addMed.dosageRequired') : undefined,
    slots: slots.length === 0 ? t('addMed.slotsRequired') : undefined,
  };
  const hasErrors = !!(errors.name || errors.dosage || errors.slots);

  const toggleSlot = (s: MedSlot) =>
    setSlots((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s].sort((a, b) => SLOTS.indexOf(a) - SLOTS.indexOf(b))));

  const save = () => {
    setTried(true);
    if (hasErrors) return;
    const stockQty = Number.parseInt(stock, 10);
    const hasStock = Number.isFinite(stockQty);
    const threshold = Math.max(qty * slots.length * 3, 5);
    if (existing) {
      update.mutate(
        {
          name: name.trim(),
          dosage: dosage.trim(),
          form,
          schedule: slots.map((slot) => ({ slot, time: slotTime(slot), doseQuantity: qty })),
          foodTiming: food,
          prescribedBy: { ...existing.prescribedBy, doctorName: doctor.trim() || null },
          // Untouched stock is left out: a dose given meanwhile has already changed it.
          stock:
            stock === savedStock
              ? undefined
              : hasStock
                ? { tracked: true, currentQuantity: stockQty, lowStockThreshold: existing.stock?.lowStockThreshold ?? threshold }
                : { tracked: false },
          editVersion: existing.editVersion,
        },
        { onSuccess: () => goBack() },
      );
      return;
    }
    const body: NewMedication = {
      name: name.trim(),
      dosage: dosage.trim(),
      form,
      schedule: slots.map((slot) => ({ slot, time: SLOT_TIMES[slot], doseQuantity: qty })),
      foodTiming: food,
      prescribedBy: doctor.trim() ? { doctorName: doctor.trim() } : undefined,
      stock: hasStock ? { tracked: true, currentQuantity: stockQty, lowStockThreshold: threshold } : { tracked: false, currentQuantity: 0 },
    };
    create.mutate(body, {
      onSuccess: ({ medication }) => {
        if (!photo) return goBack();
        addPhoto.mutate(
          { id: medication.id, uri: photo },
          {
            onSuccess: () => goBack(),
            // The medicine itself is saved: open it, so only the photo is added again.
            onError: () => router.replace({ pathname: '/medicine/[id]', params: { id: medication.id, photoFailed: '1' } }),
          },
        );
      },
    });
  };

  if (!can.manageMedicines) {
    return (
      <Screen header={<TopBar title={title} onBack={goBack} />}>
        <Notice tone="info" icon="lock" message={t('medDetail.readOnly')} />
      </Screen>
    );
  }

  return (
    <Screen
      header={<TopBar title={title} onBack={goBack} />}
      footer={<Button title={existing ? t('addMed.saveChanges') : t('addMed.save')} icon="check" loading={saving.isPending || addPhoto.isPending} onPress={save} />}>
      {role === 'CARE_RECEIVER' ? <Notice tone="info" icon="info" message={t('own.familyTold')} /> : null}
      <Input
        label={t('addMed.name')}
        value={name}
        onChangeText={setName}
        placeholder={t('addMed.namePlaceholder')}
        autoCapitalize="words"
        maxLength={100}
        error={tried ? errors.name : undefined}
      />
      <Input
        label={t('addMed.dosage')}
        value={dosage}
        onChangeText={setDosage}
        placeholder="500mg"
        maxLength={50}
        hint={t('addMed.dosageHint')}
        error={tried ? errors.dosage : undefined}
      />

      {existing ? null : (
        <Field label={t('medPhoto.optional')}>
          {photo ? <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" accessibilityLabel={t('medPhoto.title')} /> : null}
          <Button title={t(photo ? 'medPhoto.change' : 'medPhoto.add')} icon="camera" variant="secondary" onPress={() => setPhotoOpen(true)} />
          <PhotoPickSheet
            visible={photoOpen}
            title={t('medPhoto.title')}
            help={t('medPhoto.help')}
            maxPx={MEDICINE_PHOTO_PX}
            removeLabel={t('medPhoto.remove')}
            onPicked={(uri) => {
              setPhoto(uri);
              setPhotoOpen(false);
            }}
            onRemove={
              photo
                ? () => {
                    setPhoto(null);
                    setPhotoOpen(false);
                  }
                : undefined
            }
            onClose={() => setPhotoOpen(false)}
          />
        </Field>
      )}

      <Field label={t('addMed.form')}>
        <View style={styles.chips}>
          {MED_FORMS.map((f) => (
            <Chip key={f} label={t(`medForms.${f}`)} selected={form === f} onPress={() => setForm(f)} />
          ))}
        </View>
      </Field>

      <Field label={t('addMed.when')}>
        <View style={styles.chips}>
          {SLOTS.map((s) => (
            <Chip
              key={s}
              icon={SLOT_ICONS[s]}
              label={slotTime(s) ? `${t(`slots.${s}`)} · ${formatClock(slotTime(s))}` : t(`slots.${s}`)}
              selected={slots.includes(s)}
              onPress={() => toggleSlot(s)}
            />
          ))}
        </View>
        {tried && errors.slots ? <FieldError message={errors.slots} /> : null}
      </Field>

      <Field label={t('addMed.howMuch')}>
        <View style={styles.stepper}>
          <StepButton icon="remove" label={t('addMed.less')} disabled={qty <= 0.5} onPress={() => setQty((q) => Math.max(0.5, q - 0.5))} />
          <AppText variant="heading" style={styles.stepValue} accessibilityLiveRegion="polite">
            {t(`forms.${form}`, { count: qty })}
          </AppText>
          <StepButton icon="add" label={t('addMed.more')} disabled={qty >= 10} onPress={() => setQty((q) => Math.min(10, q + 0.5))} />
        </View>
      </Field>

      <Field label={t('addMed.food')}>
        <View style={styles.chips}>
          {FOODS.map((f) => (
            <Chip
              key={f}
              label={f === 'no_restriction' ? t('medDetail.anyTime') : t(`food.${f}`)}
              selected={food === f}
              onPress={() => setFood(f)}
            />
          ))}
        </View>
      </Field>

      <Input
        label={t('addMed.stock')}
        value={stock}
        onChangeText={(v) => setStock(v.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        maxLength={4}
        placeholder="30"
        hint={t('addMed.stockHint')}
      />
      <Input
        label={t('addMed.doctor')}
        value={doctor}
        onChangeText={setDoctor}
        placeholder={t('addMed.doctorPlaceholder')}
        maxLength={100}
      />

      <SaveError error={saving.error} onReload={onReload} />
    </Screen>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.field} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText variant="labelMd">{label}</AppText>
      {children}
    </View>
  );
}

function StepButton({ icon, label, onPress, disabled }: { icon: 'add' | 'remove'; label: string; onPress: () => void; disabled?: boolean }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.stepButton, pressed && styles.stepPressed, disabled && styles.stepDisabled]}>
      <Icon name={icon} size={24} color="primary" />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  field: {
    gap: Spacing.sm,
  },
  photo: {
    width: 120,
    height: 120,
    borderRadius: Radius.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  stepper: {
    ...cardSurface(colors),
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.sm,
  },
  stepButton: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  stepPressed: {
    backgroundColor: colors.primarySoft,
  },
  stepDisabled: {
    opacity: 0.4,
  },
  stepValue: {
    flex: 1,
    textAlign: 'center',
  },
}));
