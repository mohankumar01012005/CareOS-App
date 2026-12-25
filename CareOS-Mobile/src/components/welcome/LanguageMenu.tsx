import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, StyleSheet, View } from 'react-native';

import { LanguageOptions, useCurrentLanguage } from '@/components/language/LanguageOptions';
import { AppText, Icon } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

/**
 * Language dropdown of the landing page (after logging in, the same choice is in More).
 * Put it last on the page (it covers the page while open, so a tap outside closes it).
 */
export function LanguageMenu({ top }: { top: number }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const current = useCurrentLanguage();

  useEffect(() => {
    if (!open) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => back.remove();
  }, [open]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {open ? (
        <Pressable
          testID="language-outside"
          style={StyleSheet.absoluteFill}
          onPress={() => setOpen(false)}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
      ) : null}
      <View style={[styles.anchor, { top }]} pointerEvents="box-none">
        <Pressable
          testID="language-menu"
          onPress={() => setOpen(!open)}
          accessibilityRole="button"
          accessibilityLabel={`${t('language.title')}: ${current.nativeName}`}
          accessibilityState={{ expanded: open }}
          style={styles.button}>
          <Icon name="language" size={20} color="primary" />
          <AppText variant="label">{current.nativeName}</AppText>
          <Icon name="expand" size={20} color="textSecondary" />
        </Pressable>

        {open ? (
          <Appear from={-8} style={styles.menu} accessibilityRole="radiogroup">
            <LanguageOptions onChosen={() => setOpen(false)} />
          </Appear>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  anchor: {
    position: 'absolute',
    right: Spacing.lg,
    alignItems: 'flex-end',
    gap: Spacing.sm,
  },
  button: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  menu: {
    minWidth: 220,
    padding: Spacing.xs,
    borderRadius: Radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 6,
  },
}));
