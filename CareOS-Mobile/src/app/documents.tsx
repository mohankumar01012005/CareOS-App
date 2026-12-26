import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, View } from 'react-native';

import { uploaderId, type CareDocument, type DocCategory } from '@/api/documents.api';
import { getErrorMessageKey } from '@/api/errors';
import { CategoryGrid, DocCard } from '@/components/documents/DocCard';
import { AppText, BottomSheet, Button, EmptyState, ErrorState, Icon, LoadingState, Pill, Screen, ShowMore, Toast, TopBar, useConfirm } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { CATEGORY_ICONS, PRIVACY_ICONS, fileSize } from '@/features/documents/labels';
import { chooseFile, takePhoto, type PickResult } from '@/features/documents/pick';
import { useDeleteDocument, useDocuments, useExpiringDocuments, useOpenDocument } from '@/features/documents/use-documents';
import { useShowMore } from '@/hooks/use-show-more';
import { useSessionStore } from '@/store/session-store';
import { fullDate } from '@/utils/date-labels';

/** Document vault: upload by camera or file, category grid, list with expiry warnings (kit screen 11). */
export default function DocumentsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const me = useSessionStore((s) => s.user?.id);
  const [category, setCategory] = useState<DocCategory | null>(null);
  const [selected, setSelected] = useState<CareDocument | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const all = useDocuments(circleId);
  const docs = useDocuments(circleId, category ?? undefined);
  const expiring = useExpiringDocuments(circleId);
  const open = useOpenDocument(circleId);
  const remove = useDeleteDocument(circleId);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));

  const counts = useMemo(() => {
    const c: Partial<Record<DocCategory, number>> = {};
    for (const d of all.data ?? []) c[d.category] = (c[d.category] ?? 0) + 1;
    return c;
  }, [all.data]);

  const pick = async (how: 'camera' | 'file') => {
    let result: PickResult;
    try {
      result = how === 'camera' ? await takePhoto() : await chooseFile();
    } catch {
      setToast(t('docs.pickFailed'));
      return;
    }
    if (!result) return;
    if ('error' in result) {
      if (result.error === 'denied') {
        Alert.alert(t('docs.cameraDeniedTitle'), t('docs.cameraDenied'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('docs.openSettings'), onPress: () => Linking.openSettings() },
        ]);
      } else {
        setToast(t('docs.tooBig'));
      }
      return;
    }
    const f = result.file;
    router.push({
      pathname: '/documents/add',
      params: { uri: f.uri, name: f.name, mime: f.mimeType, size: f.size ? String(f.size) : '', category: category ?? '' },
    });
  };

  const openDoc = (doc: CareDocument) => {
    open.mutate(doc.id, {
      onSuccess: (link) => {
        setSelected(null);
        WebBrowser.openBrowserAsync(link.downloadUrl).catch(() => setToast(t('docs.openFailed')));
      },
      onError: (e) => setToast(t(getErrorMessageKey(e))),
    });
  };

  const { ask, confirmDialog } = useConfirm();
  const confirmDelete = (doc: CareDocument) => {
    const onConfirm = () =>
      remove.mutate(doc.id, {
        onSuccess: () => {
          setSelected(null);
          setToast(t('docs.deleted'));
        },
        onError: (e) => setToast(t(getErrorMessageKey(e))),
      });
    ask({
      icon: 'delete',
      title: t('docs.deleteTitle'),
      message: t('docs.deleteConfirm', { title: doc.title }),
      confirmLabel: t('docs.delete'),
      onConfirm,
    });
  };

  const canEdit = (doc: CareDocument) => can.manageDocuments || (!!me && uploaderId(doc) === me);
  const exp = expiring.data;
  const warnCount = (exp?.expiringCount ?? 0) + (exp?.expiredCount ?? 0);

  const page = useShowMore(docs.data?.length ?? 0, category ?? 'all');
  let list;
  if (docs.isPending) {
    list = <LoadingState />;
  } else if (docs.isError && !docs.data) {
    list = <ErrorState message={t(getErrorMessageKey(docs.error))} onRetry={() => docs.refetch()} retrying={docs.isFetching} />;
  } else if (!docs.data?.length) {
    list = (
      <EmptyState
        icon={category ? CATEGORY_ICONS[category] : 'folder'}
        title={category ? t('docs.emptyCategory', { name: t(`docs.category.${category}`) }) : t('docs.emptyTitle')}
        message={can.uploadDocument ? t('docs.emptyMessage') : undefined}
      />
    );
  } else {
    list = (
      <>
        {docs.data.slice(0, page.count).map((d) => (
          <DocCard key={d.id} doc={d} onPress={() => setSelected(d)} />
        ))}
        <ShowMore remaining={page.remaining} onPress={page.more} />
      </>
    );
  }

  return (
    <View style={styles.flex}>
      <Screen
        header={
          <TopBar
            title={t('docs.title')}
            onBack={goBack}
            right={
              <Pressable
                onPress={() => router.push('/documents/emergency')}
                accessibilityRole="button"
                accessibilityLabel={t('docs.emergency')}
                style={({ pressed }) => [styles.sos, pressed && styles.sosPressed]}>
                <Icon name="emergency" size={20} color="onPrimary" />
                <AppText variant="label" color="onPrimary">
                  {t('docs.emergency')}
                </AppText>
              </Pressable>
            }
          />
        }
        refreshControl={
          <PullRefresh
            refreshing={docs.isRefetching}
            onRefresh={() => {
              void docs.refetch();
              void all.refetch();
              void expiring.refetch();
            }}
            colors={[colors.primary]}
          />
        }>
        {can.uploadDocument ? (
          <View style={styles.uploadRow}>
            <UploadButton icon="camera" label={t('docs.takePhoto')} onPress={() => pick('camera')} />
            <UploadButton icon="uploadFile" label={t('docs.chooseFile')} onPress={() => pick('file')} />
          </View>
        ) : null}

        {warnCount > 0 ? (
          <View style={styles.expBanner} accessibilityRole="alert">
            <Icon name="warning" size={22} color="onWarningSoft" />
            <AppText variant="label" color="onWarningSoft" style={styles.flex}>
              {exp?.expiredCount
                ? t('docs.bannerExpired', { count: exp.expiredCount })
                : t('docs.bannerSoon', { count: exp?.expiringCount ?? 0 })}
            </AppText>
          </View>
        ) : null}

        <AppText variant="titleMd">{t('docs.categories')}</AppText>
        <CategoryGrid selected={category} onSelect={setCategory} counts={counts} />

        <View style={styles.listHead}>
          <AppText variant="titleMd" style={styles.flex}>
            {category ? t(`docs.category.${category}`) : t('docs.allDocs')}
          </AppText>
          {docs.data?.length ? (
            <AppText variant="small" color="textSecondary">
              {t('docs.count', { count: docs.data.length })}
            </AppText>
          ) : null}
        </View>
        {list}
      </Screen>

      <DocSheet
        doc={selected}
        onClose={() => setSelected(null)}
        onOpen={openDoc}
        opening={open.isPending}
        onEdit={
          selected && canEdit(selected)
            ? () => {
                const id = selected.id;
                setSelected(null);
                router.push({ pathname: '/documents/add', params: { id } });
              }
            : undefined
        }
        onDelete={selected && canEdit(selected) ? () => confirmDelete(selected) : undefined}
        deleting={remove.isPending}
        confirmDialog={confirmDialog}
      />

      <Toast message={toast ?? ''} visible={!!toast} onClose={() => setToast(null)} okLabel={t('common.ok')} bottom={Spacing.xl} />
    </View>
  );
}

function UploadButton({ icon, label, onPress }: { icon: 'camera' | 'uploadFile'; label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.upload, pressed && styles.uploadPressed]}>
      <View style={styles.uploadIcon}>
        <Icon name={icon} size={28} color="onPrimary" />
      </View>
      <AppText variant="label" color="primary" align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

/** Details + actions for one document. */
function DocSheet({
  doc,
  onClose,
  onOpen,
  opening,
  onEdit,
  onDelete,
  deleting,
  confirmDialog,
}: {
  doc: CareDocument | null;
  onClose: () => void;
  onOpen: (doc: CareDocument) => void;
  opening: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  deleting: boolean;
  /** The "Delete?" question, drawn on top of this sheet. */
  confirmDialog: ReactNode;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  if (!doc) return <BottomSheet visible={false} title="" onClose={onClose}>{null}</BottomSheet>;
  const by = typeof doc.uploadedBy === 'object' && doc.uploadedBy?.name ? doc.uploadedBy.name : null;
  const facts = [
    [t('docs.typeLabel'), t(`docs.category.${doc.category}`)],
    doc.documentNumber ? [t('docs.numberLabel'), doc.documentNumber] : null,
    doc.issuedDate ? [t('docs.issued'), fullDate(t, doc.issuedDate)] : null,
    doc.expiryDate ? [t('docs.expiry'), fullDate(t, doc.expiryDate)] : null,
    [t('docs.addedBy'), [by, fullDate(t, new Date(doc.createdAt))].filter(Boolean).join(' • ')],
    fileSize(doc.fileSizeBytes) ? [t('docs.fileLabel'), `${doc.originalFileName ?? doc.fileName ?? ''} (${fileSize(doc.fileSizeBytes)})`] : null,
  ].filter((x): x is string[] => !!x);

  return (
    <BottomSheet visible title={doc.title} onClose={onClose}>
      <View style={styles.sheetPills}>
        <Pill tone="muted" icon={PRIVACY_ICONS[doc.privacyLevel] ?? 'lock'} label={t(`docs.privacy.${doc.privacyLevel}`)} />
        {doc.isEmergencyAccessible ? <Pill tone="danger" icon="emergency" label={t('docs.inEmergency')} /> : null}
      </View>
      <View style={styles.facts}>
        {facts.map(([k, v]) => (
          <View key={k} style={styles.factRow}>
            <AppText variant="small" color="textSecondary" style={styles.factKey}>
              {k}
            </AppText>
            <AppText variant="label" style={styles.flex}>
              {v}
            </AppText>
          </View>
        ))}
      </View>
      <Button title={t('docs.open')} icon="openInNew" loading={opening} onPress={() => onOpen(doc)} />
      {onEdit ? <Button title={t('docs.editDetails')} icon="edit" variant="secondary" onPress={onEdit} /> : null}
      {onDelete ? <Button title={t('docs.delete')} icon="delete" variant="dangerSoft" loading={deleting} onPress={onDelete} /> : null}
      {confirmDialog}
    </BottomSheet>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  sos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: colors.danger,
  },
  sosPressed: {
    opacity: 0.85,
  },
  uploadRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  upload: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  uploadPressed: {
    backgroundColor: colors.primarySoft,
  },
  uploadIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warning,
  },
  listHead: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  sheetPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  facts: {
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  factRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  factKey: {
    width: 110,
  },
}));
