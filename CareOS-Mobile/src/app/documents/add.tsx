import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  DOC_CATEGORIES,
  PRIVACY_CHOICES,
  type CareDocument,
  type DocCategory,
  type DocMeta,
  type PickedFile,
} from '@/api/documents.api';
import { AppText, Button, Checkbox, Chip, EmptyState, Icon, Input, Notice, SaveError, Screen, TopBar } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Radius, Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { CATEGORY_ICONS, fileSize, fromIsoDate, maskDate, toIsoDate } from '@/features/documents/labels';
import { useUpdateDocument, useUploadDocument } from '@/features/documents/use-documents';

type Privacy = DocMeta['privacyLevel'];

/** Save a new document (after camera / file pick) or edit an existing one's details. */
export default function AddDocumentScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string; uri?: string; name?: string; mime?: string; size?: string; category?: string }>();
  const { circle } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const qc = useQueryClient();

  // Edit mode: find the document in the cached lists.
  const existing = useMemo<CareDocument | null>(() => {
    if (!params.id) return null;
    for (const [, data] of qc.getQueriesData<CareDocument[]>({ queryKey: ['docs', circleId] })) {
      const hit = Array.isArray(data) ? data.find((d) => d.id === params.id) : undefined;
      if (hit) return hit;
    }
    return null;
  }, [params.id, qc, circleId]);

  const file: PickedFile | null = params.uri
    ? { uri: params.uri, name: params.name ?? 'document', mimeType: params.mime ?? 'application/octet-stream', size: Number(params.size) || undefined }
    : null;

  const startCategory = (DOC_CATEGORIES as readonly string[]).includes(params.category ?? '') ? (params.category as DocCategory) : null;
  const [category, setCategory] = useState<DocCategory | null>(existing?.category ?? startCategory);
  const [title, setTitle] = useState(existing?.title ?? (startCategory ? t(`docs.category.${startCategory}`) : ''));
  const [titleTouched, setTitleTouched] = useState(!!existing);
  const [privacy, setPrivacy] = useState<Privacy>(
    existing && existing.privacyLevel !== 'EMERGENCY_SOS' ? existing.privacyLevel : 'CIRCLE_WIDE',
  );
  const [emergency, setEmergency] = useState(existing?.isEmergencyAccessible ?? startCategory === 'GOVERNMENT_ID');
  const [number, setNumber] = useState(existing?.documentNumber ?? '');
  const [issued, setIssued] = useState(fromIsoDate(existing?.issuedDate));
  const [expiry, setExpiry] = useState(fromIsoDate(existing?.expiryDate));
  const [submitted, setSubmitted] = useState(false);

  const upload = useUploadDocument(circleId);
  const update = useUpdateDocument(circleId);
  const saving = upload.isPending || update.isPending;
  const error = upload.error ?? update.error;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/documents'));

  const pickCategory = (c: DocCategory) => {
    setCategory(c);
    if (!titleTouched) setTitle(t(`docs.category.${c}`));
    if (c === 'GOVERNMENT_ID' || c === 'INSURANCE') setEmergency(true);
  };

  const titleError = title.trim().length < 2 ? t('docs.titleRequired') : undefined;
  const issuedIso = issued ? toIsoDate(issued) : '';
  const expiryIso = expiry ? toIsoDate(expiry) : '';
  const issuedError = issued && !issuedIso ? t('docs.dateInvalid') : undefined;
  const expiryError = expiry && !expiryIso ? t('docs.dateInvalid') : undefined;
  const valid = !titleError && !issuedError && !expiryError && !!category;

  const save = () => {
    setSubmitted(true);
    if (!valid || !category) return;
    const meta: DocMeta = {
      title: title.trim(),
      category,
      privacyLevel: privacy,
      isEmergencyAccessible: privacy === 'PERSONAL' ? false : emergency,
      documentNumber: number.trim() || undefined,
      issuedDate: issuedIso || undefined,
      expiryDate: expiryIso || undefined,
    };
    const done = { onSuccess: () => goBack() };
    if (existing) update.mutate({ id: existing.id, patch: { ...meta, editVersion: existing.editVersion } }, done);
    else if (file) upload.mutate({ file, meta }, done);
  };

  if (!existing && !file) {
    return (
      <Screen header={<TopBar title={t('docs.addTitle')} onBack={goBack} />}>
        <EmptyState icon="folder" title={t('docs.notFound')} actionLabel={t('common.back')} onAction={goBack} />
      </Screen>
    );
  }

  const isImage = (file?.mimeType ?? existing?.mimeType ?? '').startsWith('image/');
  const shownName = file?.name ?? existing?.originalFileName ?? existing?.fileName ?? '';
  const shownSize = fileSize(file?.size ?? existing?.fileSizeBytes);

  return (
    <Screen
      header={<TopBar title={existing ? t('docs.editTitle') : t('docs.addTitle')} onBack={goBack} />}
      footer={
        <View style={styles.footer}>
          <SaveError
            error={error}
            onReload={async () => {
              await qc.refetchQueries({ queryKey: ['docs', circleId] });
              goBack(); // the list shows the new version
            }}
          />
          <Button title={saving && !existing ? t('docs.uploading') : t('docs.save')} icon="check" loading={saving} onPress={save} />
        </View>
      }>
      {/* The file */}
      <Appear style={styles.fileCard}>
        {file && isImage ? (
          <Image source={{ uri: file.uri }} style={styles.thumb} contentFit="cover" accessibilityLabel={shownName} />
        ) : (
          <View style={[styles.thumb, styles.thumbIcon]}>
            <Icon name={isImage ? 'photo' : 'documents'} size={32} color="onPrimarySoft" />
          </View>
        )}
        <View style={styles.flex}>
          <AppText variant="label" numberOfLines={2}>
            {shownName}
          </AppText>
          {shownSize ? (
            <AppText variant="small" color="textSecondary">
              {shownSize}
            </AppText>
          ) : null}
        </View>
      </Appear>

      {/* What is it */}
      <View style={styles.section}>
        <AppText variant="titleMd">{t('docs.whatType')}</AppText>
        <View style={styles.chips}>
          {DOC_CATEGORIES.map((c) => (
            <Chip key={c} icon={CATEGORY_ICONS[c]} label={t(`docs.category.${c}`)} selected={c === category} onPress={() => pickCategory(c)} />
          ))}
        </View>
        {submitted && !category ? <Notice tone="warning" message={t('docs.typeRequired')} /> : null}
      </View>

      <Input
        label={t('docs.nameLabel')}
        value={title}
        onChangeText={(v) => {
          setTitle(v);
          setTitleTouched(true);
        }}
        placeholder={t('docs.namePlaceholder')}
        maxLength={200}
        error={submitted ? titleError : undefined}
      />

      {/* Who can see */}
      <View style={styles.section}>
        <AppText variant="titleMd">{t('docs.whoCanSee')}</AppText>
        <View style={styles.chips}>
          {PRIVACY_CHOICES.map((p) => (
            <Chip key={p} label={t(`docs.privacy.${p}`)} selected={p === privacy} onPress={() => setPrivacy(p)} />
          ))}
        </View>
        <AppText variant="small" color="textSecondary">
          {t(`docs.privacyHelp.${privacy}`)}
        </AppText>
      </View>

      {/* Emergency */}
      <Appear style={[styles.emergencyCard, privacy === 'PERSONAL' && styles.disabled]}>
        <Checkbox
          checked={privacy !== 'PERSONAL' && emergency}
          onChange={(v) => privacy !== 'PERSONAL' && setEmergency(v)}
          label={t('docs.showInEmergency')}
        />
        <AppText variant="small" color="textSecondary">
          {privacy === 'PERSONAL' ? t('docs.emergencyNotPersonal') : t('docs.emergencyHelp')}
        </AppText>
      </Appear>

      {/* Optional details */}
      <View style={styles.section}>
        <AppText variant="titleMd">{t('docs.moreDetails')}</AppText>
        <Input label={t('docs.numberLabel')} value={number} onChangeText={setNumber} placeholder={t('docs.numberPlaceholder')} maxLength={100} />
        <View style={styles.dateRow}>
          <View style={styles.flex}>
            <Input
              label={t('docs.issued')}
              value={issued}
              onChangeText={(v) => setIssued(maskDate(v))}
              placeholder={t('docs.datePlaceholder')}
              keyboardType="number-pad"
              maxLength={10}
              error={issuedError}
            />
          </View>
          <View style={styles.flex}>
            <Input
              label={t('docs.expiry')}
              value={expiry}
              onChangeText={(v) => setExpiry(maskDate(v))}
              placeholder={t('docs.datePlaceholder')}
              keyboardType="number-pad"
              maxLength={10}
              error={expiryError}
            />
          </View>
        </View>
        <AppText variant="small" color="textSecondary">
          {t('docs.expiryHelp')}
        </AppText>
      </View>

    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  footer: {
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  fileCard: {
    ...cardSurface(colors),
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: Radius.sm,
    backgroundColor: colors.surfaceMuted,
  },
  thumbIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  section: {
    gap: Spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  emergencyCard: {
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.dangerSoft,
  },
  disabled: {
    opacity: 0.6,
  },
  dateRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
}));
