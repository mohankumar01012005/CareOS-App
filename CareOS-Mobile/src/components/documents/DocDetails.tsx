import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { CareDocument } from '@/api/documents.api';
import { AppText, Pill } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { fileSize, PRIVACY_ICONS } from '@/features/documents/labels';
import { makeStyles } from '@/hooks/use-theme';
import { fullDate } from '@/utils/date-labels';

/** Everything known about a document, for its sheet and for its own page. */
export function DocDetails({ doc }: { doc: CareDocument }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const by = typeof doc.uploadedBy === 'object' && doc.uploadedBy?.name ? doc.uploadedBy.name : null;
  const size = fileSize(doc.fileSizeBytes);
  const facts = [
    [t('docs.typeLabel'), t(`docs.category.${doc.category}`)],
    doc.documentNumber ? [t('docs.numberLabel'), doc.documentNumber] : null,
    doc.issuedDate ? [t('docs.issued'), fullDate(t, doc.issuedDate)] : null,
    doc.expiryDate ? [t('docs.expiry'), fullDate(t, doc.expiryDate)] : null,
    [t('docs.addedBy'), [by, fullDate(t, new Date(doc.createdAt))].filter(Boolean).join(' • ')],
    size ? [t('docs.fileLabel'), `${doc.originalFileName ?? doc.fileName ?? ''} (${size})`] : null,
  ].filter((x): x is string[] => !!x);

  return (
    <>
      <View style={styles.pills}>
        <Pill tone="muted" icon={PRIVACY_ICONS[doc.privacyLevel] ?? 'lock'} label={t(`docs.privacy.${doc.privacyLevel}`)} />
        {doc.isEmergencyAccessible ? <Pill tone="danger" icon="emergency" label={t('docs.inEmergency')} /> : null}
      </View>
      {doc.description ? <AppText>{doc.description}</AppText> : null}
      <View style={styles.facts}>
        {facts.map(([k, v]) => (
          <View key={k} style={styles.row}>
            <AppText variant="small" color="textSecondary" style={styles.key}>
              {k}
            </AppText>
            <AppText variant="label" style={styles.value}>
              {v}
            </AppText>
          </View>
        ))}
      </View>
    </>
  );
}

const useStyles = makeStyles(() => ({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  facts: { gap: Spacing.sm, paddingVertical: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.md },
  key: { width: 110 },
  value: { flex: 1 },
}));
