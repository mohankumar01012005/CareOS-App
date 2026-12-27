import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { REACTIONS, type Reaction } from '@/api/chat.api';
import { AppText } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { countReactions } from '@/features/chat/bubbles';
import { makeStyles } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';

/** The six reactions on top of the menu of a message. A tap on mine takes it away. */
export function ReactionPicker({ mine, onPick }: { mine?: string; onPick: (emoji: string | null) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.picker}>
      {REACTIONS.map((emoji) => {
        const selected = emoji === mine;
        return (
          <Pressable
            key={emoji}
            onPress={() => onPick(selected ? null : emoji)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={t('chat.reactions.add', { emoji })}
            style={[styles.choice, selected && styles.selected]}>
            <AppText style={styles.big} maxFontSizeMultiplier={1.2}>
              {emoji}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Under a message: each reaction once, with how many. A tap shows who. */
export function ReactionChip({ reactions, onPress }: { reactions: Reaction[]; onPress: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const counted = countReactions(reactions);
  return (
    <Pressable
      quiet
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 10, left: 12, right: 12 }}
      accessibilityRole="button"
      accessibilityLabel={t('chat.reactions.shown', { list: reactions.map((r) => `${r.name} ${r.emoji}`).join(', ') })}
      style={styles.chip}>
      <AppText variant="small">{counted.map(({ emoji, n }) => (n > 1 ? `${emoji} ${n}` : emoji)).join('  ')}</AppText>
    </Pressable>
  );
}

/** Who reacted how. My own can be taken away here. */
export function ReactionList({ reactions, onRemove }: { reactions: Reaction[]; onRemove: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const myId = useSessionStore((s) => s.user?.id);
  return (
    <View>
      {reactions.map((r) => {
        const mine = r.id === myId;
        return (
          <Pressable
            key={r.id}
            disabled={!mine}
            onPress={onRemove}
            accessibilityRole={mine ? 'button' : undefined}
            accessibilityLabel={[mine ? t('chat.me') : r.name, r.emoji, mine ? t('chat.reactions.remove') : null].filter(Boolean).join(', ')}
            style={styles.person}>
            <AppText style={styles.big} maxFontSizeMultiplier={1.2}>
              {r.emoji}
            </AppText>
            <View style={styles.flex}>
              <AppText variant="label">{mine ? t('chat.me') : r.name}</AppText>
              {mine ? (
                <AppText variant="small" color="textSecondary">
                  {t('chat.reactions.remove')}
                </AppText>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  picker: { flexDirection: 'row', justifyContent: 'space-between' },
  choice: { width: TouchTarget.min, height: TouchTarget.min, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  selected: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary },
  big: { fontSize: 26, lineHeight: 36 },
  chip: {
    marginTop: -Spacing.md,
    marginBottom: Spacing.sm,
    marginHorizontal: Spacing.md,
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, minHeight: TouchTarget.min + 6, borderBottomWidth: 1, borderBottomColor: colors.border },
}));
