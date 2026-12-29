import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Note } from '@/api/notes.api';
import { AppText, Button, Icon, Pill } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { FilePills } from '@/components/notes/NoteFiles';
import { SpeakButton } from '@/components/speech/SpeakButton';
import { Radius, Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { CATEGORY_ICONS, URGENCY_STYLE, dietMoodLabels, isAutoText, vitalsLine } from '@/features/notes/labels';
import { dayTime } from '@/utils/date-labels';
import { formatTimeOfDay } from '@/utils/time';

const firstName = (name?: string) => (name ?? '').split(' ')[0];

/** One duty note in the feed (kit screen 6). */
export function NoteCard({ note, onPress, onHold }: { note: Note; onPress: () => void; onHold?: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const urgency = URGENCY_STYLE[note.urgency] ?? URGENCY_STYLE.NORMAL;
  const vitals = vitalsLine(t, note.vitalsSnapshot);
  const chips = dietMoodLabels(t, note);
  const author = firstName(note.author?.name);
  const when = dayTime(t, note.createdAt);
  const showText = !isAutoText(note.content, chips);

  return (
    <Pressable appear
      onPress={onPress}
      onLongPress={onHold}
      quiet
      accessibilityHint={onHold && t('chat.hold')}
      accessibilityRole="button"
      accessibilityLabel={`${note.isPinned ? `${t('notes.pinned')}, ` : ''}${t(`notes.urgency.${note.urgency}`)}, ${t(`notes.categories.${note.category}`)}. ${note.content}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.top}>
        <View style={styles.pills}>
          <Pill tone={urgency.tone} icon={urgency.icon} label={t(`notes.urgency.${note.urgency}`)} iconSize={14} />
          <Pill tone="primary" icon={CATEGORY_ICONS[note.category]} label={t(`notes.categories.${note.category}`)} iconSize={14} />
          {note.shift && note.shift !== 'none' ? <Pill tone="muted" label={t(`slots.${note.shift}`)} /> : null}
        </View>
        {note.isPinned ? <Icon name="pin" size={18} color="primary" /> : null}
        {note.waiting ? <Pill tone="warning" icon="time" label={t('outbox.waiting')} iconSize={14} /> : null}
      </View>

      {showText ? <AppText>{note.content}</AppText> : null}

      {chips.length ? (
        <View style={styles.pills}>
          {chips.map((c) => (
            <Pill key={c} tone="muted" label={c} />
          ))}
        </View>
      ) : null}
      {vitals ? (
        <View style={styles.vitals}>
          <Icon name="health" size={16} color="textSecondary" />
          <AppText variant="small" color="textSecondary" style={styles.flex}>
            {vitals}
          </AppText>
        </View>
      ) : null}

      <FilePills files={note.files} />

      <AppText variant="small" color="textSecondary">
        {author ? t('notes.byWhen', { name: author, when }) : when}
      </AppText>
      <EditedLine note={note} />
    </Pressable>
  );
}

/** "Edited by Asha • 5 min ago", so a changed record is never silent. */
export function EditedLine({ note, color = 'textSecondary' }: { note: Note; color?: 'textSecondary' | 'onAccentSoft' }) {
  const styles = useStyles();
  const { t } = useTranslation();
  if (!note.editedAt) return null;
  return (
    <View style={styles.row}>
      <Icon name="edit" size={14} color={color} />
      <AppText variant="small" color={color} style={styles.shrink}>
        {t('notes.editedBy', { name: firstName(note.editedBy?.name), when: dayTime(t, note.editedAt) })}
      </AppText>
    </View>
  );
}

/** Latest handover, pinned on top with a big "Seen ✓" button (kit screen 6). */
export function HandoverPinned({
  note,
  seen,
  seenCount,
  canAcknowledge,
  busy,
  onSeen,
  onPress,
  onHold,
}: {
  note: Note;
  seen: boolean;
  seenCount: number;
  canAcknowledge: boolean;
  busy: boolean;
  onSeen: () => void;
  onPress: () => void;
  onHold?: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const shift = note.shift && note.shift !== 'none' ? t(`notes.shiftLabel.${note.shift}`) : t('notes.categories.HANDOVER');
  const author = firstName(note.author?.name);
  const chips = dietMoodLabels(t, note);
  const vitals = vitalsLine(t, note.vitalsSnapshot);

  return (
    <View style={styles.handover}>
      <Pressable onPress={onPress} onLongPress={onHold} quiet accessibilityHint={onHold && t('chat.hold')} accessibilityRole="button" style={styles.handoverBody}>
        <View style={[styles.top, styles.wrap]}>
          <View style={styles.row}>
            <Icon name="pin" size={20} color="onAccentSoft" />
            <AppText variant="labelMd" color="onAccentSoft" style={styles.shrink}>
              {t('notes.handoverTag', { shift })}
            </AppText>
          </View>
          <AppText variant="small" color="onAccentSoft">
            {dayTime(t, note.createdAt) || formatTimeOfDay(note.createdAt)}
          </AppText>
        </View>
        {note.urgency !== 'NORMAL' ? (
          <View style={styles.pills}>
            <Pill tone={URGENCY_STYLE[note.urgency].tone} icon={URGENCY_STYLE[note.urgency].icon} label={t(`notes.urgency.${note.urgency}`)} />
          </View>
        ) : null}
        <View style={styles.textBlock}>
          <AppText variant="titleMd">{author ? t('notes.handoverFrom', { name: author }) : t('notes.categories.HANDOVER')}</AppText>
          {isAutoText(note.content, chips) ? null : <AppText>{note.content}</AppText>}
        </View>
        {chips.length ? (
          <View style={styles.pills}>
            {chips.map((c) => (
              <Pill key={c} tone="accent" label={c} />
            ))}
          </View>
        ) : null}
        {vitals ? (
          <AppText variant="small" color="onAccentSoft">
            {vitals}
          </AppText>
        ) : null}
        <FilePills files={note.files} />
        <EditedLine note={note} color="onAccentSoft" />
      </Pressable>

      <SpeakButton
        text={() =>
          [
            author ? t('notes.handoverFrom', { name: author }) : t('notes.categories.HANDOVER'),
            isAutoText(note.content, chips) ? '' : note.content,
            chips.join(', '),
            vitals ?? '',
          ]
            .filter(Boolean)
            .join('. ')
        }
      />

      {seen ? (
        <View style={styles.seenRow}>
          <Pill tone="success" icon="doneAll" label={t('notes.seenByYou')} />
          {seenCount > 1 ? (
            <AppText variant="small" color="onAccentSoft">
              {t('notes.seenCount', { count: seenCount })}
            </AppText>
          ) : null}
        </View>
      ) : canAcknowledge ? (
        <Button title={t('notes.seen')} icon="doneAll" loading={busy} onPress={onSeen} />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    flexShrink: 1,
  },
  wrap: {
    flexWrap: 'wrap',
  },
  shrink: {
    flexShrink: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexShrink: 1,
  },
  vitals: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  flex: {
    flex: 1,
  },
  handover: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  handoverBody: {
    gap: Spacing.md,
  },
  textBlock: {
    gap: Spacing.xs,
  },
  seenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
}));
