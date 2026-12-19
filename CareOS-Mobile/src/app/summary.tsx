import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { listTasks } from '@/api/tasks.api';
import { AppText, Button, Card, Chip, EmptyState, ErrorState, type IconName, LoadingState, Screen, Toast, TopBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useDoctorsBrief } from '@/features/health/use-health';
import { useMedicationList } from '@/features/medicines/use-medicines';
import { useNotesFeed } from '@/features/notes/use-notes';
import { DEFAULT_PARTS, SUMMARY_PARTS, summaryHtml, summarySections, summaryText, type SummaryPart } from '@/features/summary/format';
import { taskKeys } from '@/features/tasks/use-tasks';
import { todayKeys } from '@/features/today/use-today';
import { getTodayTasks } from '@/api/today.api';
import { makeStyles } from '@/hooks/use-theme';
import { pdfName, sharePdf } from '@/utils/share-pdf';
import { localDateString } from '@/utils/time';

const ICONS: Record<SummaryPart, IconName> = { emergency: 'emergency', medicines: 'medicine', readings: 'health', tasks: 'tasks', notes: 'notes' };
const DAYS = 30;

/** Pick what to include, see it, then send it as a PDF or a message (for a hospital, a new helper, a relative). */
export default function SummaryScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const today = localDateString();
  const [parts, setParts] = useState<SummaryPart[]>(DEFAULT_PARTS);
  const [making, setMaking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const has = (p: SummaryPart) => parts.includes(p);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));

  // Each part is only loaded when it is picked, to save data.
  const medicines = useMedicationList(has('medicines') ? circleId : '');
  const brief = useDoctorsBrief(has('readings') ? circleId : '', DAYS);
  const notes = useNotesFeed(has('notes') ? circleId : '');
  const todayTasks = useQuery({ queryKey: todayKeys.tasks(circleId, today), queryFn: () => getTodayTasks(circleId, today), enabled: !!circleId && has('tasks') });
  const upcoming = useQuery({
    queryKey: taskKeys.list(circleId, { tab: 'upcoming', date: today }),
    queryFn: () => listTasks(circleId, { tab: 'upcoming', date: today }),
    enabled: !!circleId && has('tasks'),
  });

  const needed = [has('medicines') && medicines, has('readings') && brief, has('notes') && notes, has('tasks') && todayTasks, has('tasks') && upcoming].filter((q) => !!q);
  const failed = needed.find((q) => q.isError && !q.data);
  const loading = !circle || needed.some((q) => !q.data);

  const recipient = circle?.careRecipient;
  const sections =
    recipient && !loading
      ? summarySections(t, parts, {
          recipient,
          medicines: medicines.data,
          brief: brief.data,
          notes: notes.data?.notes,
          tasks: [...Object.values(todayTasks.data?.timeline ?? {}).flatMap((s) => s.items), ...(upcoming.data ?? [])],
        })
      : [];
  const canShare = !!recipient && sections.length > 0;

  const makePdf = async () => {
    if (!recipient) return;
    setMaking(true);
    try {
      await sharePdf(summaryHtml(t, recipient, sections), pdfName('Care-Summary', recipient.fullName, today), t('summary.title'));
    } catch {
      setToast(t('brief.pdfFailed'));
    } finally {
      setMaking(false);
    }
  };

  const shareText = () => {
    if (recipient) Share.share({ message: summaryText(t, recipient, sections) }).catch(() => undefined); // share sheet closed
  };

  let preview;
  if (!parts.length) preview = <EmptyState icon="documents" title={t('summary.pickOne')} />;
  else if (failed)
    preview = <ErrorState message={t(getErrorMessageKey(failed.error))} onRetry={() => needed.forEach((q) => void q.refetch())} retrying={needed.some((q) => q.isFetching)} />;
  else if (loading) preview = <LoadingState />;
  else
    preview = sections.map((s) => (
      <Card key={s.part}>
        <AppText variant="titleMd" accessibilityRole="header">
          {s.title}
        </AppText>
        {s.lines.length ? (
          s.lines.map((line, i) => (
            <AppText key={i} variant="small">
              • {line}
            </AppText>
          ))
        ) : (
          <AppText variant="small" color="textSecondary">
            {s.empty}
          </AppText>
        )}
      </Card>
    ));

  return (
    <View style={styles.flex}>
      <Screen
        header={<TopBar title={t('summary.title')} onBack={goBack} />}
        footer={
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button title={t('summary.asText')} icon="share" variant="secondary" onPress={shareText} disabled={!canShare} />
            </View>
            <View style={styles.flex}>
              <Button title={t('summary.asPdf')} icon="summarize" onPress={makePdf} loading={making} disabled={!canShare} />
            </View>
          </View>
        }>
        <AppText color="textSecondary">{t('summary.intro')}</AppText>
        <View style={styles.chips}>
          {SUMMARY_PARTS.map((p) => (
            <Chip
              key={p}
              label={t(`summary.part.${p}`)}
              icon={ICONS[p]}
              selected={has(p)}
              onPress={() => setParts(has(p) ? parts.filter((x) => x !== p) : [...parts, p])}
            />
          ))}
        </View>
        {preview}
      </Screen>
      <Toast message={toast ?? ''} visible={!!toast} onClose={() => setToast(null)} okLabel={t('common.ok')} />
    </View>
  );
}

const useStyles = makeStyles(() => ({
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
}));
