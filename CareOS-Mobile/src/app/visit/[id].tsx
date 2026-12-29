import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, type ScrollViewInstance, Share, View } from 'react-native';

import type { CareDocument } from '@/api/documents.api';
import { getErrorMessageKey } from '@/api/errors';
import type { DoctorVisit, VisitPatch } from '@/api/visits.api';
import { useShareInChat } from '@/components/chat/ShareInChat';
import { PhotoPickSheet } from '@/components/photo/PhotoPickSheet';
import { AppText, Button, ErrorState, Icon, type IconName, Input, LoadingState, Pill, SaveError, Screen, Toast, TopBar, useConfirm } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { AddLine } from '@/components/visits/VisitForm';
import { Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { shareVisit } from '@/features/chat/shared';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useOpenDocument } from '@/features/documents/use-documents';
import { newEntryId } from '@/features/outbox/outbox';
import { useMembers } from '@/features/tasks/use-tasks';
import { useAnswerMessage } from '@/features/visits/answer-message';
import {
  useAddPaper,
  useAddQuestion,
  useAnswerVisit,
  useDeleteVisit,
  useTick,
  useUpdateVisit,
  useVisit,
  useVisitPapers,
} from '@/features/visits/use-visits';
import { CARRY_ICONS, REQUEST_LOOK, canAnswer, carryLabel, personId, requestState, visitText, visitWhen } from '@/features/visits/visits';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';
import { fullDate } from '@/utils/date-labels';
import { daysFromToday } from '@/utils/time';

/** Sharp enough to read a handwritten prescription, small enough for a slow network. */
const PAPER_PX = 1800;

type PartProps = { circleId: string; visit: DoctorVisit; canHelp: boolean; onToast: (message: string) => void };

/** One visit: before (what to carry, what to ask) and after (what the doctor said, the new prescription). */
export default function VisitScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { circle, can } = useActiveCircle();
  const { visit, list } = useVisit(circle?.id ?? '', id);
  const [toast, setToast] = useState<string | null>(null);
  // Set by the Reschedule / Cancel screen before it comes back here.
  const answered = useAnswerMessage((s) => s.message);
  const clearAnswered = useAnswerMessage((s) => s.set);
  const page = useRef<ScrollViewInstance>(null);
  const inChat = useShareInChat();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/visits'));
  const header = <TopBar title={t('visits.one')} onBack={goBack} />;

  if (!circle || !visit) {
    return (
      <Screen header={header}>
        {list.isFetching ? (
          <LoadingState />
        ) : (
          <ErrorState message={t(list.error ? getErrorMessageKey(list.error) : 'visits.gone')} onRetry={() => list.refetch()} />
        )}
      </Screen>
    );
  }

  const part: PartProps = { circleId: circle.id, visit, canHelp: can.helpVisit, onToast: setToast };
  // The result moves to the top of the page: show it there, with what follows from it.
  const after = { ...part, onReload: list.refetch, onSaved: () => page.current?.scrollTo({ y: 0 }) };
  const share = () =>
    Share.share({ message: visitText(t, visit, circle.careRecipient?.fullName ?? circle.name) }).catch(() => undefined); // sheet closed

  return (
    <View style={styles.flex}>
      <Screen
        header={header}
        scrollRef={page}
        refreshControl={<PullRefresh refreshing={list.isRefetching} onRefresh={() => void list.refetch()} colors={[colors.primary]} />}>
        <Plan visit={visit} />
        <Answer {...part} />
        {visit.status !== 'CANCELLED' ? (
          <>
            {visit.status === 'DONE' ? <After {...after} /> : null}
            <Lists {...part} />
            {visit.status === 'PLANNED' && daysFromToday(visit.date) <= 0 ? <After {...after} /> : null}
            <Button title={t('visits.openBrief')} icon="summarize" variant="secondary" onPress={() => router.push('/health/brief')} />
            <Button title={t('chat.share.button')} icon="forwardMessage" variant="secondary" onPress={() => inChat.share(shareVisit(visit))} />
            <Button title={t('visits.share')} icon="share" variant="secondary" onPress={share} />
          </>
        ) : null}
        <Manage {...part} canPlan={can.planVisit} canDeleteAny={can.deleteAnyVisit} onGone={goBack} />
      </Screen>
      {inChat.shareSheet}
      <Toast
        visible={!!(toast ?? answered)}
        message={toast ?? answered ?? ''}
        okLabel={t('common.ok')}
        onClose={() => {
          setToast(null);
          clearAnswered(null);
        }}
      />
    </View>
  );
}

function Plan({ visit }: { visit: DoctorVisit }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { place, phone, status } = visit;
  const { circle } = useActiveCircle();
  const patients = (useMembers(circle?.id ?? '').data ?? []).filter((m) => m.role === 'CARE_RECEIVER').map((m) => m.user?.id);
  const alone = !!visit.companion && patients.includes(personId(visit.companion) ?? undefined);
  const asked = requestState(visit);
  // The doctor's own cancel shows as "Cancelled by doctor", not twice.
  const showStatus = status !== 'PLANNED' && !(status === 'CANCELLED' && asked === 'CANCELLED');
  const showAsked = asked !== null && status !== 'DONE';
  const moved = asked === 'RESCHEDULED' && visit.request?.fromDate;
  return (
    <Appear style={styles.card}>
      {showStatus || showAsked ? (
        <View style={styles.row}>
          {showStatus ? (
            <Pill tone={status === 'DONE' ? 'success' : 'muted'} icon={status === 'DONE' ? 'check' : 'cancel'} label={t(`visits.status.${status}`)} />
          ) : null}
          {showAsked && asked ? <Pill {...REQUEST_LOOK[asked]} label={t(`visits.request.${asked}`)} /> : null}
        </View>
      ) : null}
      <AppText variant="title">{visitWhen(t, visit)}</AppText>
      {moved ? (
        <AppText variant="small" color="textSecondary">
          {t('visits.movedFrom', { when: visitWhen(t, { date: visit.request!.fromDate!, time: visit.request?.fromTime ?? null }) })}
        </AppText>
      ) : null}
      {asked && asked !== 'PENDING' && visit.request?.note ? (
        <View style={styles.note}>
          <Icon name="doctor" size={20} color="textSecondary" />
          <AppText style={styles.flex}>{t('visits.requestNote', { note: visit.request.note })}</AppText>
        </View>
      ) : null}
      <AppText variant="heading">{visit.doctorName}</AppText>
      {visit.reason ? <Fact icon="info" text={visit.reason} /> : null}
      {place ? <Fact icon="place" text={place} /> : null}
      <Fact icon="person" text={alone ? t('visits.alone') : visit.companion?.name ? t('visits.goesAlong', { name: visit.companion.name }) : t('visits.nobodyYet')} />
      {phone || place ? (
        <View style={styles.row}>
          {phone ? (
            <View style={styles.flex}>
              <Button title={t('emergency.call')} icon="call" onPress={() => void Linking.openURL(`tel:${phone.replace(/ /g, '')}`)} />
            </View>
          ) : null}
          {place ? (
            <View style={styles.flex}>
              <Button
                title={t('visits.map')}
                icon="place"
                variant="secondary"
                onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`)}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </Appear>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Icon name={icon} size={20} color="textSecondary" />
      <AppText style={styles.flex}>{text}</AppText>
    </View>
  );
}

/** For the visit's doctor: accept, reschedule or cancel. */
function Answer({ circleId, visit, onToast }: PartProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user?.id);
  const answer = useAnswerVisit(circleId, visit.id);
  if (!canAnswer(visit, me)) return null;
  const pending = visit.request?.status === 'PENDING';
  const asker = visit.createdBy?.name;
  const open = (mode: 'reschedule' | 'cancel') => router.push({ pathname: '/visit/answer', params: { id: visit.id, mode } });

  return (
    <Appear style={[styles.card, pending && styles.ask]}>
      <View style={styles.row}>
        <Icon name="appointment" size={26} color="primary" />
        <AppText variant="titleMd" style={styles.flex}>
          {t('visits.answerTitle')}
        </AppText>
      </View>
      {pending ? <AppText>{asker ? t('visits.answerHelp', { name: asker }) : t('visits.answerHelpAgain')}</AppText> : null}
      {pending ? (
        <Button
          title={t('visits.accept')}
          icon="check"
          loading={answer.isPending}
          onPress={() =>
            answer.mutate(
              { answer: 'ACCEPT', editVersion: visit.editVersion },
              { onSuccess: () => onToast(t('visits.acceptedToast')), onError: (e) => onToast(t(getErrorMessageKey(e))) },
            )
          }
        />
      ) : null}
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button title={t('visits.reschedule')} icon="calendar" variant="secondary" onPress={() => open('reschedule')} />
        </View>
        <View style={styles.flex}>
          <Button title={t('visits.cancelVisit')} icon="cancel" variant="dangerSoft" onPress={() => open('cancel')} />
        </View>
      </View>
    </Appear>
  );
}

/** What to carry and what to ask, each with a tick. */
function Lists({ circleId, visit, canHelp, onToast }: PartProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const tick = useTick(circleId, visit.id);
  const add = useAddQuestion(circleId, visit.id);
  const [text, setText] = useState('');
  const failed = (error: unknown) => onToast(t(getErrorMessageKey(error)));
  const onTick = canHelp ? (itemId: string, done: boolean) => tick.mutate({ itemId, done }, { onError: failed }) : undefined;

  return (
    <>
      {visit.carry.length ? (
        <Appear style={styles.card}>
          <AppText variant="titleMd">{t('visits.carryTitle')}</AppText>
          {visit.carry.map((c) => (
            <TickRow key={c._id} id={c._id} text={carryLabel(t, c)} icon={c.key ? CARRY_ICONS[c.key] : undefined} done={c.done} onTick={onTick} />
          ))}
        </Appear>
      ) : null}
      {visit.questions.length || canHelp ? (
        <Appear style={styles.card}>
          <AppText variant="titleMd">{t('visits.questionsTitle')}</AppText>
          {visit.questions.map((q) => (
            <TickRow
              key={q._id}
              id={q._id}
              text={q.text}
              small={q.addedBy?.name ? t('visits.askedBy', { name: q.addedBy.name }) : undefined}
              done={q.done}
              onTick={onTick}
            />
          ))}
          {canHelp ? (
            <AddLine
              label={t('visits.questionOther')}
              value={text}
              maxLength={300}
              saving={add.isPending}
              onChange={setText}
              onAdd={() => add.mutate({ id: newEntryId(), text: text.trim() }, { onSuccess: () => setText(''), onError: failed })}
            />
          ) : null}
        </Appear>
      ) : null}
    </>
  );
}

function TickRow({
  id,
  text,
  small,
  icon,
  done,
  onTick,
}: {
  id: string;
  text: string;
  small?: string;
  icon?: IconName;
  done: boolean;
  onTick?: (id: string, done: boolean) => void;
}) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={() => onTick?.(id, !done)}
      disabled={!onTick}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done, disabled: !onTick }}
      accessibilityLabel={text}
      style={({ pressed }) => [styles.tick, pressed && styles.pressed]}>
      <Icon name={done ? 'check' : 'unchecked'} size={28} color={done ? 'success' : 'textSecondary'} />
      <View style={styles.flex}>
        <AppText variant="label" color={done ? 'textSecondary' : 'text'}>
          {text}
        </AppText>
        {small ? (
          <AppText variant="small" color="textSecondary">
            {small}
          </AppText>
        ) : null}
      </View>
      {icon ? <Icon name={icon} size={24} color="primary" /> : null}
    </Pressable>
  );
}

/** What the doctor said, photos of the new papers, and what follows from the visit. */
function After({
  circleId,
  visit,
  canHelp,
  onToast,
  onReload,
  onSaved,
}: PartProps & { onReload: () => Promise<unknown>; onSaved: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { can } = useActiveCircle();
  const save = useUpdateVisit(circleId, visit.id);
  const papers = useVisitPapers(circleId, visit.id);
  const addPaper = useAddPaper(circleId, visit.id);
  const open = useOpenDocument(circleId);
  const [picking, setPicking] = useState(false);
  // What is being typed, with the version it started from; null = nothing typed.
  const [draft, setDraft] = useState<{ text: string; editVersion?: number } | null>(null);
  const done = visit.status === 'DONE';
  const changed = !!draft && draft.text.trim() !== (visit.doctorSaid ?? '');

  const submit = () => {
    const body: VisitPatch = { status: 'DONE' };
    if (changed) Object.assign(body, { doctorSaid: draft.text.trim() || null, editVersion: draft.editVersion });
    // Not mutate's own callback: that is lost when this card moves to the top of the page.
    save.mutateAsync(body).then(
      () => {
        setDraft(null);
        onToast(t('visits.saved'));
        onSaved();
      },
      () => undefined, // shown above the button
    );
  };
  const openPaper = (doc: CareDocument) =>
    open.mutate(doc.id, {
      onSuccess: (link) => void WebBrowser.openBrowserAsync(link.downloadUrl).catch(() => onToast(t('docs.openFailed'))),
      onError: (e) => onToast(t(getErrorMessageKey(e))),
    });

  if (!canHelp && !visit.doctorSaid && !papers.data?.length) return null;
  return (
    <Appear style={styles.card}>
      <AppText variant="titleMd">{t('visits.afterTitle')}</AppText>
      {canHelp ? (
        <Input
          label={t('visits.doctorSaid')}
          value={draft?.text ?? visit.doctorSaid ?? ''}
          onChangeText={(text) => setDraft((d) => ({ text, editVersion: d ? d.editVersion : visit.editVersion }))}
          placeholder={t('visits.doctorSaidPlaceholder')}
          multiline
          maxLength={2000}
          style={styles.multiline}
        />
      ) : visit.doctorSaid ? (
        <AppText>{visit.doctorSaid}</AppText>
      ) : null}

      {papers.data?.map((doc) => (
        <Pressable
          key={doc.id}
          onPress={() => openPaper(doc)}
          accessibilityRole="button"
          accessibilityLabel={doc.title}
          style={({ pressed }) => [styles.tick, pressed && styles.pressed]}>
          <Icon name="prescription" size={26} color="primary" />
          <AppText variant="label" style={styles.flex}>
            {doc.title}
          </AppText>
          <Icon name="chevronRight" size={24} color="textSecondary" />
        </Pressable>
      ))}

      <SaveError
        error={save.error}
        onReload={async () => {
          await onReload();
          setDraft(null);
          save.reset();
        }}
      />
      {canHelp ? (
        <>
          <Button title={t('visits.addPaper')} icon="camera" variant="secondary" onPress={() => setPicking(true)} />
          {!done || changed ? (
            <Button title={t(done ? 'visits.saveText' : 'visits.markDone')} icon="check" loading={save.isPending} onPress={submit} />
          ) : null}
        </>
      ) : null}
      {done && can.manageMedicines ? (
        <Button title={t('visits.addMedicine')} icon="medicine" variant="secondary" onPress={() => router.push('/medicine/add')} />
      ) : null}
      {done && can.planVisit ? (
        <Button
          title={t('visits.next')}
          icon="calendar"
          variant="secondary"
          onPress={() => router.push({ pathname: '/visit/add', params: { after: visit.id } })}
        />
      ) : null}

      <PhotoPickSheet
        visible={picking}
        title={t('visits.addPaper')}
        help={t('visits.paperHelp')}
        maxPx={PAPER_PX}
        saving={addPaper.isPending}
        error={addPaper.error}
        onPicked={(uri) =>
          addPaper.mutate(
            { uri, title: t('visits.paperTitle', { doctor: visit.doctorName, date: fullDate(t, visit.date) }), date: visit.date },
            {
              onSuccess: () => {
                setPicking(false);
                onToast(t('visits.paperSaved'));
              },
            },
          )
        }
        onClose={() => {
          addPaper.reset();
          setPicking(false);
        }}
      />
    </Appear>
  );
}

/** Change, cancel or delete the visit. */
function Manage({
  circleId,
  visit,
  canPlan,
  canDeleteAny,
  onGone,
  onToast,
}: PartProps & { canPlan: boolean; canDeleteAny: boolean; onGone: () => void }) {
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user?.id);
  const save = useUpdateVisit(circleId, visit.id);
  const remove = useDeleteVisit(circleId);
  const failed = (error: unknown) => onToast(t(getErrorMessageKey(error)));
  const setStatus = (status: 'PLANNED' | 'CANCELLED') => save.mutate({ status }, { onError: failed });
  const { ask, confirmDialog } = useConfirm();
  const canDelete = canDeleteAny || (!!me && personId(visit.createdBy) === me);

  return (
    <>
      {canPlan ? (
        <>
          <Button
            title={t('visits.change')}
            icon="edit"
            variant="secondary"
            onPress={() => router.push({ pathname: '/visit/add', params: { id: visit.id } })}
          />
          {visit.status === 'PLANNED' ? (
            <Button
              title={t('visits.cancel')}
              icon="cancel"
              variant="dangerSoft"
              loading={save.isPending}
              onPress={() =>
                ask({
                  icon: 'cancel',
                  title: t('visits.cancelTitle'),
                  message: t('visits.cancelConfirm'),
                  confirmLabel: t('visits.cancel'),
                  cancelLabel: t('common.back'),
                  onConfirm: () => setStatus('CANCELLED'),
                })
              }
            />
          ) : (
            <Button title={t('visits.planAgain')} icon="undo" variant="ghost" loading={save.isPending} onPress={() => setStatus('PLANNED')} />
          )}
        </>
      ) : null}
      {canDelete ? (
        <Button
          title={t('visits.delete')}
          icon="delete"
          variant="dangerSoft"
          loading={remove.isPending}
          onPress={() =>
            ask({
              icon: 'delete',
              title: t('visits.deleteTitle'),
              message: t('visits.deleteConfirm'),
              confirmLabel: t('visits.delete'),
              cancelLabel: t('common.back'),
              onConfirm: () => remove.mutate(visit.id, { onSuccess: onGone, onError: failed }),
            })
          }
        />
      ) : null}
      {confirmDialog}
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  tick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  multiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  ask: {
    borderColor: colors.warning,
    borderWidth: 2,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Spacing.sm,
    backgroundColor: colors.surfaceMuted,
  },
}));
