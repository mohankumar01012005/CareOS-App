import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import type { CareDocument } from '@/api/documents.api';
import { getErrorMessageKey } from '@/api/errors';
import { SosBanner, SosButton } from '@/components/sos/SosParts';
import { AppText, Button, EmptyState, ErrorState, Icon, LoadingState, Notice, Screen, Toast, TopBar } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { ageFromDob, useActiveCircle } from '@/features/circles/use-circles';
import { CATEGORY_ICONS } from '@/features/documents/labels';
import { useEmergencyDocuments, useOpenDocument } from '@/features/documents/use-documents';
import { fullDate } from '@/utils/date-labels';

/** Hospital-reception view: patient basics, blood group, emergency contact and key documents (kit screen 12). */
export default function EmergencyScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const docs = useEmergencyDocuments(circleId);
  const open = useOpenDocument(circleId);
  const [toast, setToast] = useState<string | null>(null);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/documents'));

  const r = circle?.careRecipient;
  const age = ageFromDob(r?.dateOfBirth);
  const facts = [
    age !== null ? t('emergency.age', { age }) : null,
    r?.knownConditions?.length ? t('emergency.known', { list: r.knownConditions.join(', ') }) : null,
  ].filter(Boolean);
  const blood = r?.bloodGroup && r.bloodGroup !== 'unknown' ? r.bloodGroup : null;
  const contact = r?.emergencyContact?.phone ? r.emergencyContact : null;

  const openDoc = (doc: CareDocument) =>
    open.mutate(doc.id, {
      onSuccess: (link) => WebBrowser.openBrowserAsync(link.downloadUrl).catch(() => setToast(t('docs.openFailed'))),
      onError: (e) => setToast(t(getErrorMessageKey(e))),
    });

  let list;
  if (docs.isPending) {
    list = <LoadingState />;
  } else if (docs.isError && !docs.data) {
    list = <ErrorState message={t(getErrorMessageKey(docs.error))} onRetry={() => docs.refetch()} retrying={docs.isFetching} />;
  } else if (!docs.data?.length) {
    list = (
      <EmptyState
        icon="emergency"
        title={t('emergency.emptyTitle')}
        message={t('emergency.emptyMessage')}
        actionLabel={t('emergency.goToDocs')}
        onAction={() => router.replace('/documents')}
      />
    );
  } else {
    list = docs.data.map((d) => (
      <Pressable
        key={d.id}
        onPress={() => openDoc(d)}
        disabled={open.isPending}
        accessibilityRole="button"
        accessibilityLabel={t('emergency.openDoc', { title: d.title })}
        style={({ pressed }) => [styles.doc, pressed && styles.pressed]}>
        <View style={styles.docIcon}>
          <Icon name={CATEGORY_ICONS[d.category] ?? 'folder'} size={28} color="onDangerSoft" />
        </View>
        <View style={styles.flex}>
          <AppText variant="titleMd" numberOfLines={2}>
            {d.title}
          </AppText>
          <AppText variant="small" color="textSecondary" numberOfLines={1}>
            {[d.documentNumber ? t('docs.number', { number: d.documentNumber }) : t(`docs.category.${d.category}`), d.issuedDate ? fullDate(t, d.issuedDate) : null]
              .filter(Boolean)
              .join(' • ')}
          </AppText>
        </View>
        <Icon name="openInNew" size={24} color="primary" />
      </Pressable>
    ));
  }

  return (
    <View style={styles.flex}>
      <Screen
        header={<TopBar title={t('emergency.title')} onBack={goBack} />}
        refreshControl={<PullRefresh refreshing={docs.isRefetching} onRefresh={() => void docs.refetch()} colors={[colors.primary]} />}>
        {circle ? <SosBanner circleId={circle.id} /> : null}
        <SosButton />
        <View style={styles.hero} accessible accessibilityLabel={[t('emergency.showAt'), r?.fullName, ...facts, blood ? t('today.bloodGroup', { group: blood }) : null].filter(Boolean).join('. ')}>
          <AppText variant="labelSm" color="onPrimary" style={styles.heroLabel}>
            {t('emergency.showAt')}
          </AppText>
          <View style={styles.heroRow}>
            <View style={styles.flex}>
              <AppText variant="title" color="onPrimary">
                {r?.fullName ?? '—'}
              </AppText>
              {facts.length ? (
                <AppText variant="body" color="onPrimary">
                  {facts.join(' • ')}
                </AppText>
              ) : null}
            </View>
            {blood ? (
              <View style={styles.blood}>
                <AppText variant="labelSm" color="danger">
                  {t('emergency.blood')}
                </AppText>
                <AppText variant="display" color="danger">
                  {blood}
                </AppText>
              </View>
            ) : null}
          </View>
          {r?.allergies?.length ? (
            <View style={styles.allergy}>
              <Icon name="warning" size={20} color="onDangerSoft" />
              <AppText variant="label" color="onDangerSoft" style={styles.flex}>
                {t('emergency.allergies', { list: r.allergies.join(', ') })}
              </AppText>
            </View>
          ) : null}
        </View>

        {contact ? (
          <View style={styles.contact}>
            <View style={styles.flex}>
              <AppText variant="labelSm" color="textSecondary">
                {t('emergency.contact')}
              </AppText>
              <AppText variant="titleMd">
                {[contact.name, contact.relationship ? `(${contact.relationship})` : null].filter(Boolean).join(' ') || contact.phone}
              </AppText>
              <AppText variant="small" color="textSecondary">
                {contact.phone}
              </AppText>
            </View>
            <Button title={t('emergency.call')} icon="call" onPress={() => Linking.openURL(`tel:${contact.phone}`)} />
          </View>
        ) : (
          <Notice tone="info" message={t('emergency.noContact')} />
        )}
        {can.editPatient ? (
          <Button
            title={contact ? t('emergency.editDetails') : t('emergency.addContact')}
            icon={contact ? 'edit' : 'add'}
            variant="secondary"
            onPress={() => router.push('/circle/edit')}
          />
        ) : null}

        <AppText variant="titleMd">{t('emergency.docsTitle')}</AppText>
        {list}
      </Screen>
      <Toast message={toast ?? ''} visible={!!toast} onClose={() => setToast(null)} okLabel={t('common.ok')} bottom={Spacing.xl} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  hero: {
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: colors.primary,
  },
  heroLabel: {
    textTransform: 'uppercase',
    opacity: 0.9,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  blood: {
    minWidth: 84,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: colors.surface,
  },
  allergy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radius.sm,
    backgroundColor: colors.dangerSoft,
  },
  contact: {
    ...cardSurface(colors),
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  doc: {
    ...cardSurface(colors),
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min + Spacing.xl,
    padding: Spacing.md,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  docIcon: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
