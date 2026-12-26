import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, TextInput, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import {
  APPETITE,
  BOWEL,
  MOODS,
  NOTE_SHIFTS,
  type Appetite,
  type Bowel,
  type Mood,
  type Note,
  type NoteCategory,
  type NoteShift,
  type NoteUrgency,
  type VitalsSnapshot,
} from '@/api/notes.api';
import { NumberPad } from '@/components/health/NumberPad';
import { usePadInput, ValueBoxes, type PadField } from '@/components/health/PadInput';
import { AddFiles } from '@/components/notes/AddFiles';
import { Choice, Choices, FormCard, SubQuestion } from '@/components/notes/FormParts';
import { AppText, BottomSheet, Button, ErrorState, Icon, LoadingState, Notice, SaveError, Screen, useFormReload, TopBar } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { LANGUAGES } from '@/i18n';
import { useActiveCircle } from '@/features/circles/use-circles';
import { SLOT_ICONS } from '@/features/medicines/labels';
import { ADD_CATEGORIES, APPETITE_FACES, CATEGORY_ICONS, MOOD_FACES, currentShift, typedText, vitalsLine } from '@/features/notes/labels';
import { dropFile, type LocalNoteFile } from '@/features/notes/files';
import { sendNoteFiles, useDeleteNoteFiles } from '@/features/notes/use-note-files';
import { useCreateNote, useNote, useUpdateNote } from '@/features/notes/use-notes';
import { localDateString } from '@/utils/time';

type ReadingKind = 'bp' | 'sugar' | 'spo2';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/notes'));

/** Add a duty note (`?category=` picks the kind), or change one (`?id=`). */
export default function NoteScreen() {
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const { circle } = useActiveCircle();
  const note = useNote(circle?.id ?? '', id);
  const { formKey, reload } = useFormReload(note.refetch);

  if (!id || note.data) return <NoteForm key={formKey} note={id ? note.data : undefined} onReload={reload} />;
  return (
    <Screen header={<TopBar title={t('notes.editTitle')} onBack={goBack} />}>
      {note.isError ? (
        <ErrorState message={t(getErrorMessageKey(note.error))} onRetry={() => note.refetch()} retrying={note.isFetching} />
      ) : (
        <LoadingState />
      )}
    </Screen>
  );
}

/** Mostly taps, typing is optional (kit screen 7). */
function NoteForm({ note, onReload }: { note?: Note; onReload: () => Promise<void> }) {
  const colors = useColors();
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const { circle, can, role } = useActiveCircle();
  const { category: asked } = useLocalSearchParams<{ category?: string }>();
  const create = useCreateNote(circle?.id ?? '');
  const update = useUpdateNote(circle?.id ?? '');
  const [editVersion] = useState(note?.editVersion);
  const title = t(note ? 'notes.editTitle' : 'notes.addTitle');

  const [category, setCategory] = useState<NoteCategory>(note?.category ?? ADD_CATEGORIES.find((c) => c === asked) ?? 'HANDOVER');
  const [shift, setShift] = useState<NoteShift>(note ? (note.shift ?? 'none') : currentShift());
  const [urgency, setUrgency] = useState<NoteUrgency>(note?.urgency ?? 'NORMAL');
  const [appetite, setAppetite] = useState<Appetite | null>(note?.dietMood?.appetite ?? null);
  const [mood, setMood] = useState<Mood | null>(note?.dietMood?.mood ?? null);
  const [bowel, setBowel] = useState<Bowel | null>(note?.dietMood?.bowelMovement ?? null);
  const [vitals, setVitals] = useState<VitalsSnapshot>(note?.vitalsSnapshot ?? {});
  const [text, setText] = useState(() => (note ? typedText(note, LANGUAGES.map((l) => i18n.getFixedT(l.code))) : ''));
  const [reading, setReading] = useState<ReadingKind | null>(null);
  const [tried, setTried] = useState(false);
  const [files, setFiles] = useState<LocalNoteFile[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const removeFiles = useDeleteNoteFiles(circle?.id ?? '');

  // Leaving without saving: the picked photos and recordings are not needed.
  const unsaved = useRef<LocalNoteFile[]>([]);
  useEffect(() => {
    unsaved.current = files;
  }, [files]);
  useEffect(() => () => unsaved.current.forEach((f) => dropFile(f.fileName)), []);
  const sendFiles = (noteId: string) => {
    unsaved.current = [];
    sendNoteFiles(circle?.id ?? '', noteId, files);
  };

  const toggle = <T,>(cur: T | null, v: T, set: (x: T | null) => void) => set(cur === v ? null : v);

  // Nothing typed? Build the note text from the chips so the family still gets a readable note.
  const autoText = [
    appetite && `${t('notes.quick.food')}: ${t(`notes.appetite.${appetite}`)}`,
    mood && `${t('notes.quick.mood')}: ${t(`notes.mood.${mood}`)}`,
    bowel && `${t('notes.quick.toilet')}: ${t(`notes.bowel.${bowel}`)}`,
  ]
    .filter(Boolean)
    .join(' • ');
  const kinds = [...files, ...(note?.files ?? []).filter((f) => !removed.includes(f.id))].map((f) => f.kind);
  const fileText = kinds.includes('VOICE') ? t('notes.files.voice') : kinds.length ? t('notes.files.photo') : '';
  const hasVitals = !!(vitals.bpSystolic || vitals.bloodSugar || vitals.spO2);
  const content = text.trim() || autoText || (hasVitals ? t('notes.readingsOnly') : '') || fileText;
  const empty = content.length < 2;

  const save = () => {
    setTried(true);
    if (empty) return;
    if (note) {
      update.mutate(
        { id: note.id, editVersion, content, category, shift, urgency, dietMood: { appetite, mood, bowelMovement: bowel } },
        {
          onSuccess: () => {
            sendFiles(note.id);
            setFiles([]);
            if (!removed.length) return goBack();
            removeFiles.mutate({ noteId: note.id, fileIds: removed }, { onSuccess: goBack });
          },
        },
      );
      return;
    }
    create.mutate(
      {
        content,
        category,
        shift,
        urgency,
        noteDate: localDateString(),
        dietMood: appetite || mood || bowel ? { appetite, mood, bowelMovement: bowel } : undefined,
        vitalsSnapshot: hasVitals ? vitals : undefined,
      },
      {
        onSuccess: ({ queued, id }) => {
          sendFiles(id);
          goBack();
          if (queued && urgency === 'URGENT') Alert.alert(t('outbox.notToldTitle'), t('outbox.notToldNote'));
        },
      },
    );
  };

  if (!can.addNote) {
    return (
      <Screen header={<TopBar title={title} onBack={goBack} />}>
        <Notice tone="info" icon="lock" message={t('notes.readOnly')} />
      </Screen>
    );
  }

  return (
    <Screen
      header={<TopBar title={title} onBack={goBack} />}
      footer={
        <>
          {/* Beside the button, so it is seen without scrolling. */}
          {tried && empty ? <Notice tone="warning" message={t('notes.form.empty')} /> : null}
          <SaveError error={create.error ?? update.error ?? removeFiles.error} onReload={onReload} />
          <Button
            title={t(note ? 'notes.saveChanges' : 'notes.save')}
            icon="check"
            loading={create.isPending || update.isPending || removeFiles.isPending}
            onPress={save}
          />
        </>
      }>
      <FormCard icon="notes" title={t('notes.form.type')}>
        <Choices label={t('notes.form.type')}>
          {ADD_CATEGORIES.map((c) => (
            <Choice key={c} label={t(`notes.categories.${c}`)} icon={CATEGORY_ICONS[c]} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </Choices>
      </FormCard>

      <FormCard icon="time" title={t('notes.form.shift')}>
        <Choices label={t('notes.form.shift')}>
          {NOTE_SHIFTS.map((s) => (
            <Choice key={s} label={t(`slots.${s}`)} icon={SLOT_ICONS[s]} selected={shift === s} onPress={() => setShift(s)} />
          ))}
        </Choices>
      </FormCard>

      <FormCard icon="bell" title={t('notes.form.urgency')} hint={urgency === 'URGENT' ? t('notes.form.urgentHint') : undefined}>
        <Choices label={t('notes.form.urgency')}>
          <Choice label={t('notes.urgency.NORMAL')} icon="unchecked" tone="success" selected={urgency === 'NORMAL'} onPress={() => setUrgency('NORMAL')} />
          <Choice label={t('notes.urgency.URGENT')} icon="error" tone="danger" selected={urgency === 'URGENT'} onPress={() => setUrgency('URGENT')} />
        </Choices>
      </FormCard>

      <FormCard icon="heart" title={t(role === 'CARE_RECEIVER' ? 'own.howAreYou' : 'notes.quick.title')} hint={t('notes.quick.hint')}>
        <SubQuestion first label={t('notes.quick.foodLabel')}>
          <Choices label={t('notes.quick.foodLabel')}>
            {APPETITE.map((a) => (
              <Choice key={a} label={t(`notes.appetite.${a}`)} face={APPETITE_FACES[a]} selected={appetite === a} onPress={() => toggle(appetite, a, setAppetite)} />
            ))}
          </Choices>
        </SubQuestion>
        <SubQuestion label={t('notes.quick.moodLabel')}>
          <Choices label={t('notes.quick.moodLabel')}>
            {MOODS.map((m) => (
              <Choice key={m} label={t(`notes.mood.${m}`)} face={MOOD_FACES[m]} selected={mood === m} onPress={() => toggle(mood, m, setMood)} />
            ))}
          </Choices>
        </SubQuestion>
        <SubQuestion label={t('notes.quick.toiletLabel')}>
          <Choices label={t('notes.quick.toiletLabel')}>
            {BOWEL.map((b) => (
              <Choice key={b} label={t(`notes.bowel.${b}`)} selected={bowel === b} onPress={() => toggle(bowel, b, setBowel)} />
            ))}
          </Choices>
        </SubQuestion>
      </FormCard>

      {/* Not changed when editing: they are also saved as health readings. */}
      {note ? (
        hasVitals ? <Notice tone="info" icon="health" message={`${vitalsLine(t, vitals)}\n${t('notes.readings.notHere')}`} /> : null
      ) : (
        <FormCard icon="health" title={t('notes.readings.title')} hint={t('notes.form.optional')}>
          <View style={styles.tiles}>
            <Tile
              label={t('notes.readings.bp')}
              value={vitals.bpSystolic && vitals.bpDiastolic ? `${vitals.bpSystolic}/${vitals.bpDiastolic}` : null}
              onPress={() => setReading('bp')}
            />
            <Tile label={t('notes.readings.sugar')} value={vitals.bloodSugar ? String(vitals.bloodSugar) : null} onPress={() => setReading('sugar')} />
            <Tile label={t('notes.readings.spo2')} value={vitals.spO2 ? `${vitals.spO2}%` : null} onPress={() => setReading('spo2')} />
          </View>
        </FormCard>
      )}

      {/* Speaking comes before writing: easier for most helpers. */}
      <FormCard icon="mic" title={t('notes.files.title')} hint={t('notes.form.optional')}>
        <AddFiles
          files={files}
          onChange={setFiles}
          saved={(note?.files ?? []).filter((f) => !f.localName && !removed.includes(f.id))}
          onRemoveSaved={(f) => setRemoved((ids) => [...ids, f.id])}
        />
      </FormCard>

      <FormCard icon="editNote" title={t('notes.form.text')} hint={t('notes.form.optional')}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('notes.form.textPlaceholder')}
          placeholderTextColor={colors.textSecondary}
          multiline
          maxLength={3000}
          textAlignVertical="top"
          style={styles.textarea}
          accessibilityLabel={t('notes.form.text')}
        />
      </FormCard>

      <ReadingSheet
        kind={reading}
        onClose={() => setReading(null)}
        onDone={(kind, m) => {
          setVitals((v) => {
            if (kind === 'bp') return { ...v, bpSystolic: m.systolic ?? null, bpDiastolic: m.diastolic ?? null };
            if (kind === 'sugar') return { ...v, bloodSugar: m.sugarLevel ?? null };
            return { ...v, spO2: m.spO2 ?? null };
          });
          setReading(null);
        }}
      />
    </Screen>
  );
}

function Tile({ label, value, onPress }: { label: string; value: string | null; onPress: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? '--'}`}
      style={({ pressed }) => [styles.tile, value ? styles.tileFilled : null, pressed && styles.tilePressed]}>
      <AppText variant="labelMd" align="center">
        {label}
      </AppText>
      {value ? (
        <AppText variant="label" align="center" style={styles.num}>
          {value}
        </AppText>
      ) : (
        <View style={styles.add}>
          <Icon name="add" size={20} color="primary" />
          <AppText variant="labelMd" color="primary">
            {t('notes.readings.add')}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

/** Number pad in a sheet for the note's quick BP / Sugar / SpO₂ readings. */
function ReadingSheet({
  kind,
  onClose,
  onDone,
}: {
  kind: ReadingKind | null;
  onClose: () => void;
  onDone: (kind: ReadingKind, m: { systolic?: number | null; diastolic?: number | null; sugarLevel?: number | null; spO2?: number | null }) => void;
}) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={!!kind} title={kind ? t(`notes.readings.${kind}Title`) : ''} onClose={onClose}>
      {kind ? <ReadingPad key={kind} kind={kind} onDone={(m) => onDone(kind, m)} /> : null}
    </BottomSheet>
  );
}

function ReadingPad({ kind, onDone }: { kind: ReadingKind; onDone: (m: Record<string, number | undefined>) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const fields: PadField[] = useMemo(
    () =>
      kind === 'bp'
        ? [
            { key: 'systolic', decimals: false, maxLen: 3, label: t('health.fields.systolic') },
            { key: 'diastolic', decimals: false, maxLen: 3, label: t('health.fields.diastolic') },
          ]
        : kind === 'sugar'
          ? [{ key: 'sugarLevel', decimals: false, maxLen: 3, label: 'mg/dL' }]
          : [{ key: 'spO2', decimals: false, maxLen: 3, label: '%' }],
    [kind, t],
  );
  const pad = usePadInput(fields);
  const m = pad.measurements as Record<string, number | undefined>;
  const complete = fields.every((f) => m[f.key] !== undefined);
  return (
    <View style={styles.sheet}>
      <ValueBoxes fields={fields} values={pad.values} active={pad.active} onSelect={pad.setActive} alertKeys={pad.invalid} />
      {pad.invalid.length ? <Notice tone="warning" message={t('health.outOfRange')} /> : null}
      <NumberPad onKey={pad.onKey} special={kind === 'bp' ? '/' : null} />
      <Button title={t('common.done')} icon="check" disabled={!complete || pad.invalid.length > 0} onPress={() => onDone(m)} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  tiles: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tile: {
    flex: 1,
    minHeight: 76,
    justifyContent: 'center',
    gap: Spacing.xs,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  tileFilled: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  tilePressed: {
    backgroundColor: colors.surfaceMuted,
  },
  add: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
  num: {
    fontVariant: ['tabular-nums'],
  },
  textarea: {
    minHeight: 112,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    fontSize: 16,
    fontFamily: Fonts.regular,
    color: colors.text,
  },
  sheet: {
    gap: Spacing.md,
  },
}));
