import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, useWindowDimensions, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, type ColorName } from '@/constants/theme';
import type { Source } from '@/features/chat/files';
import { PICK_KINDS, SHARED_ICONS, type PickKind } from '@/features/chat/shared';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { TEXT_SCALE, useSettingsStore } from '@/store/settings-store';

export type AttachChoice = Source | PickKind;
type Choice = { from: AttachChoice; icon: IconName; colour: ColorName; label: string; /** Longer words, for screen readers. */ spoken: string };

/** What can be sent, below the message box where the keyboard was. A voice message has its own button beside the box. */
export function AttachPanel({ onChoose, onClose }: { onChoose: (from: AttachChoice) => void; onClose: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const large = useWindowDimensions().fontScale * TEXT_SCALE[useSettingsStore((s) => s.textSize)] > 1.15;

  // Android's back button closes the panel first, but not from a page that was opened on top.
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [focused, onClose]);

  const choices: Choice[] = [
    { from: 'gallery', icon: 'photo', colour: 'attachGallery', label: t('notes.files.choosePhoto'), spoken: t('chat.files.gallery') },
    { from: 'photo', icon: 'camera', colour: 'attachCamera', label: t('chat.files.camera'), spoken: t('notes.files.takePhoto') },
    { from: 'video', icon: 'video', colour: 'attachVideo', label: t('chat.files.video'), spoken: t('chat.files.recordVideo') },
    { from: 'document', icon: 'documents', colour: 'attachDocument', label: t('chat.files.documentShort'), spoken: t('chat.files.document') },
    // From CareOS itself: all in the colour of the app.
    ...PICK_KINDS.map((kind): Choice => ({
      from: kind,
      icon: SHARED_ICONS[kind],
      colour: 'primary',
      label: t(`chat.share.kinds.${kind}`),
      spoken: t(`chat.share.choose.${kind}`),
    })),
  ];

  return (
    <Appear delay={0} style={styles.panel}>
      {choices.map(({ from, icon, colour, label, spoken }) => (
        <Pressable
          key={from}
          onPress={() => onChoose(from)}
          accessibilityRole="button"
          accessibilityLabel={spoken}
          style={[styles.choice, { width: large ? '50%' : '25%' }]}>
          <View style={[styles.circle, { backgroundColor: colors[colour] }]}>
            <Icon name={icon} size={26} color={colour === 'primary' ? 'onPrimary' : 'onAttach'} />
          </View>
          <AppText variant="labelSm" align="center">
            {label}
          </AppText>
        </Pressable>
      ))}
    </Appear>
  );
}

const useStyles = makeStyles(() => ({
  panel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
    rowGap: Spacing.md,
  },
  choice: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  circle: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
