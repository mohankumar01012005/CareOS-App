import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Pill,
  Screen,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { Illustration, ILLUSTRATIONS } from '@/components/illustrations/Illustration';
import { WelcomeIllustration } from '@/components/welcome/WelcomeIllustration';

type Slot = 'morning' | 'afternoon' | 'night';

/** Developer-only gallery of the design system. Not reachable in production builds. */
export default function ComponentsPreview() {
  const { t } = useTranslation();
  const [slot, setSlot] = useState<Slot>('morning');
  const [name, setName] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <Screen footer={<Button title={t('common.close')} icon="back" variant="secondary" onPress={() => router.back()} />}>
      <AppText variant="title">{t('dev.componentsTitle')}</AppText>

      <View style={styles.wrap}>
        {ILLUSTRATIONS.map((art) => (
          <Illustration key={art} name={art} width={150} />
        ))}
      </View>

      <WelcomeIllustration />

      <Card>
        <AppText variant="display">Display / {t('app.name')}</AppText>
        <AppText variant="title">Title / {t('language.title')}</AppText>
        <AppText variant="heading">Heading / {t('system.title')}</AppText>
        <AppText>Body / {t('welcome.point1')}</AppText>
        <AppText variant="small" color="textSecondary">
          Small / {t('language.subtitle')}
        </AppText>
      </Card>

      <Card>
        <Button title={t('common.save')} icon="check" />
        <Button title={t('common.cancel')} variant="secondary" />
        <Button title={t('common.tryAgain')} variant="ghost" icon="refresh" />
        <Button title={t('common.loading')} loading />
        <Button title={t('common.close')} variant="danger" icon="close" />
      </Card>

      <Card>
        <View style={styles.wrap}>
          <Pill tone="success" icon="check" label={t('status.done')} />
          <Pill tone="warning" icon="time" label={t('status.due')} />
          <Pill tone="danger" icon="error" label={t('status.missed')} />
          <Pill tone="primary" icon="info" label={t('status.info')} />
        </View>
      </Card>

      <Card>
        <View style={styles.wrap}>
          <Chip label={t('dev.chipMorning')} selected={slot === 'morning'} onPress={() => setSlot('morning')} />
          <Chip label={t('dev.chipAfternoon')} selected={slot === 'afternoon'} onPress={() => setSlot('afternoon')} />
          <Chip label={t('dev.chipNight')} selected={slot === 'night'} onPress={() => setSlot('night')} />
        </View>
      </Card>

      <Card>
        <Input
          label={t('dev.sampleInput')}
          hint={t('dev.sampleHint')}
          value={name}
          onChangeText={setName}
          error={name.length === 0 ? t('dev.sampleError') : undefined}
        />
      </Card>

      <Card>
        <Button title={t('dev.openSheet')} variant="secondary" onPress={() => setSheetOpen(true)} />
      </Card>

      <Card>
        <LoadingState />
      </Card>
      <Card>
        <EmptyState icon="tasks" title={t('dev.emptyTitle')} message={t('dev.emptyMessage')} />
      </Card>
      <Card>
        <ErrorState message={t('errors.network')} onRetry={() => {}} />
      </Card>

      <BottomSheet visible={sheetOpen} title={t('dev.sheetTitle')} onClose={() => setSheetOpen(false)}>
        <Button title={t('status.done')} icon="check" onPress={() => setSheetOpen(false)} />
        <Button title={t('status.missed')} variant="secondary" onPress={() => setSheetOpen(false)} />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
});
