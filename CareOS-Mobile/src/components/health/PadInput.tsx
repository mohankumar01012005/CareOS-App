import { useCallback, useReducer } from 'react';
import { View } from 'react-native';

import type { Measurements } from '@/api/health.api';
import { AppText } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { VALID_RANGE, type PadKeyName } from '@/features/health/labels';

import type { PadKey } from './NumberPad';

export type PadField = { key: PadKeyName; decimals: boolean; maxLen: number; label: string };

type PadState = { values: Record<string, string>; active: number };
type PadAction =
  | { type: 'key'; key: PadKey; fields: PadField[] }
  | { type: 'select'; index: number }
  | { type: 'reset' };

const EMPTY: PadState = { values: {}, active: 0 };

/** Changing a reading starts with its numbers. */
function startState(start?: Measurements): PadState {
  const numbers = Object.entries(start ?? {}).filter(([, v]) => typeof v === 'number');
  return numbers.length ? { values: Object.fromEntries(numbers.map(([k, v]) => [k, String(v)])), active: 0 } : EMPTY;
}

function padReducer(state: PadState, action: PadAction): PadState {
  if (action.type === 'reset') return EMPTY;
  if (action.type === 'select') return { ...state, active: action.index };

  const { key, fields } = action;
  const { values, active } = state;
  const field = fields[active];
  if (!field) return state;
  const cur = values[field.key] ?? '';
  const set = (k: string, v: string, nextActive = active) => ({ values: { ...values, [k]: v }, active: nextActive });

  if (key === 'back') {
    if (!cur && active > 0) {
      const prev = fields[active - 1];
      return set(prev.key, (values[prev.key] ?? '').slice(0, -1), active - 1);
    }
    return set(field.key, cur.slice(0, -1));
  }
  if (key === '/') return active < fields.length - 1 ? { ...state, active: active + 1 } : state;
  if (key === '.') {
    return field.decimals && !cur.includes('.') && cur.length < field.maxLen - 1 ? set(field.key, `${cur || '0'}.`) : state;
  }
  if (cur.length >= field.maxLen) return state;
  if (cur.includes('.') && cur.split('.')[1].length >= 1) return state; // one decimal is enough
  const next = cur === '0' ? key : cur + key;
  const advance = !field.decimals && next.length >= field.maxLen && active < fields.length - 1;
  return set(field.key, next, advance ? active + 1 : active);
}

/**
 * Typing numbers with the big pad: one box per field (e.g. BP top / bottom / pulse).
 * "/" jumps to the next box; a box auto-advances once it's full.
 */
export function usePadInput(fields: PadField[], start?: Measurements) {
  // A reducer so fast taps never lose a digit: every key works on the latest state,
  // even when a slow phone hasn't re-rendered yet.
  const [{ values, active }, dispatch] = useReducer(padReducer, start, startState);

  const onKey = useCallback((key: PadKey) => dispatch({ type: 'key', key, fields }), [fields]);
  const setActive = useCallback((index: number) => dispatch({ type: 'select', index }), []);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);

  const measurements: Measurements = {};
  for (const f of fields) {
    const n = Number.parseFloat(values[f.key] ?? '');
    if (Number.isFinite(n)) (measurements as Record<string, number>)[f.key] = n;
  }

  /** Field keys whose number is outside what the backend accepts. */
  const invalid = fields
    .filter((f) => {
      const n = (measurements as Record<string, number | undefined>)[f.key];
      const range = VALID_RANGE[f.key];
      return n !== undefined && range && (n < range[0] || n > range[1]);
    })
    .map((f) => f.key);

  return { values, active, setActive, onKey, reset, measurements, invalid };
}

/** The big number boxes above the pad (kit screen 8). */
export function ValueBoxes({
  fields,
  values,
  active,
  onSelect,
  alertKeys = [],
  alertColor = 'danger',
}: {
  fields: PadField[];
  values: Record<string, string>;
  active: number;
  onSelect: (i: number) => void;
  alertKeys?: string[];
  alertColor?: 'danger' | 'warning';
}) {
  const styles = useStyles();
  return (
    <View style={styles.boxes}>
      {fields.map((f, i) => {
        const on = i === active;
        const value = values[f.key];
        return (
          <Pressable
            key={f.key}
            onPress={() => onSelect(i)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${f.label}: ${value || '--'}`}
            style={[styles.box, i > 0 && styles.boxDivider, on && styles.boxActive]}>
            <AppText variant="labelSm" color="textSecondary" align="center">
              {f.label}
            </AppText>
            <AppText
              variant="display"
              align="center"
              color={!value ? 'textDisabled' : alertKeys.includes(f.key) ? alertColor : 'text'}
              style={styles.num}>
              {value || '--'}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  boxes: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    gap: Spacing.xs,
  },
  box: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.sm,
    borderWidth: 2,
    borderColor: 'transparent',
    gap: 2,
  },
  boxDivider: {},
  boxActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  num: {
    fontVariant: ['tabular-nums'],
  },
}));
