import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { SharedItem } from '@/api/chat.api';
import { AppText, Icon, Pill } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { cardText, SHARED_ICONS, sharedPage } from '@/features/chat/shared';
import { makeStyles } from '@/hooks/use-theme';

type Props = {
  shared: SharedItem;
  /** Instead of opening it: for choosing one from a list. */
  onPress?: () => void;
  selected?: boolean;
  /** Only to look at. */
  still?: boolean;
  onLongPress?: () => void;
};

/** A medicine, task, note or doctor visit in the chat. A tap opens it. */
export function SharedCard({ shared, onPress, selected, still, onLongPress }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const text = cardText(t, shared);
  const page = sharedPage(shared);
  const kind = t(`chat.share.kinds.${shared.kind}`);
  const press = still ? undefined : (onPress ?? (page ? () => router.push(page) : undefined));
  const choosing = selected !== undefined;

  return (
    <Pressable
      quiet={!choosing}
      onPress={press}
      onLongPress={onLongPress}
      accessibilityRole={choosing ? 'radio' : press ? 'button' : 'text'}
      accessibilityState={choosing ? { checked: selected } : undefined}
      accessibilityLabel={[kind, text?.title ?? t('chat.share.gone'), text?.state?.label, ...(text?.lines ?? [])].filter(Boolean).join(', ')}
      style={[styles.card, selected && styles.selected]}>
      <View style={styles.icon}>
        <Icon name={SHARED_ICONS[shared.kind]} size={24} color="primary" />
      </View>
      <View style={styles.text}>
        <AppText variant="labelSm" color="primary">
          {kind}
        </AppText>
        {text ? (
          <>
            <AppText variant="label" numberOfLines={3}>
              {text.title}
            </AppText>
            {text.lines.map((line, i) => (
              <AppText key={i} variant="small" color="textSecondary" numberOfLines={4}>
                {line}
              </AppText>
            ))}
            {text.state ? (
              <View style={styles.state}>
                <Pill {...text.state} />
              </View>
            ) : null}
            {press && !choosing ? (
              <AppText variant="labelMd" color="primary">
                {t('chat.share.open')}
              </AppText>
            ) : null}
          </>
        ) : (
          <AppText color="textSecondary">{t('chat.share.gone')}</AppText>
        )}
      </View>
      {choosing ? (
        <Icon name={selected ? 'check' : 'unchecked'} size={28} color={selected ? 'primary' : 'textSecondary'} />
      ) : press ? (
        <Icon name="chevronRight" size={22} color="textSecondary" />
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min + 8,
    marginVertical: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.primary },
  icon: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  text: { flexShrink: 1, flexGrow: 1, gap: 2 },
  state: { flexDirection: 'row', marginTop: Spacing.xs },
}));
