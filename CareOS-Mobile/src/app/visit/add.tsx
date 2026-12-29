import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { getErrorMessageKey } from '@/api/errors';
import type { DoctorVisit, VisitPlan } from '@/api/visits.api';
import { ErrorState, LoadingState, SaveError, Screen, TopBar, useFormReload } from '@/components/ui';
import { VisitForm } from '@/components/visits/VisitForm';
import { useActiveCircle } from '@/features/circles/use-circles';
import { newEntryId } from '@/features/outbox/outbox';
import { useAssignableMembers } from '@/features/tasks/use-assignable';
import { useMembers } from '@/features/tasks/use-tasks';
import { useCreateVisit, useUpdateVisit, useVisit } from '@/features/visits/use-visits';
import { emptyPlan, nextPlanOf, planOf } from '@/features/visits/visits';

/** Plan a visit. `id` changes a saved one; `after` plans the next visit to the same doctor. */
export default function PlanVisitScreen() {
  const { t } = useTranslation();
  const { id, after } = useLocalSearchParams<{ id?: string; after?: string }>();
  const { circle } = useActiveCircle();
  const { visit, list } = useVisit(circle?.id ?? '', id ?? after ?? '');
  const { formKey, reload } = useFormReload(list.refetch);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/visits'));
  const waiting = !!(id || after) && !visit;

  const header = <TopBar title={t(id ? 'visits.changeTitle' : 'visits.plan')} onBack={goBack} />;
  if (!waiting) {
    return (
      <PlanForm key={formKey} header={header} circleId={circle?.id ?? ''} visit={visit} changing={!!id} onReload={reload} onSaved={goBack} />
    );
  }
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

function PlanForm({
  header,
  circleId,
  visit,
  changing,
  onReload,
  onSaved,
}: {
  header: ReactNode;
  circleId: string;
  visit?: DoctorVisit;
  changing: boolean;
  onReload: () => Promise<unknown>;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  // The patient goes in any case: choosing them means nobody goes along.
  const members = useAssignableMembers(circleId)
    .map((m) => (m.isPatient ? { ...m, name: t('visits.alone') } : m))
    .sort((a, b) => Number(b.isPatient) - Number(a.isPatient));
  const doctors = (useMembers(circleId).data ?? [])
    .filter((m) => m.role === 'PAID_DOCTOR' && m.user)
    .map((m) => ({ id: m.user!.id, name: m.user!.name ?? '' }));
  // Kept from when the form opened: a live update must not change what is being typed, and the version
  // tells the server when somebody else saved in between.
  const [start] = useState(() => ({
    newId: newEntryId(),
    editVersion: visit?.editVersion,
    plan: !visit ? emptyPlan() : changing ? planOf(visit) : nextPlanOf(visit),
  }));
  const create = useCreateVisit(circleId);
  const update = useUpdateVisit(circleId, visit?.id ?? '');

  const save = (plan: VisitPlan) =>
    changing
      ? update.mutate({ ...plan, editVersion: start.editVersion }, { onSuccess: onSaved })
      : create.mutate(
          { ...plan, id: start.newId },
          { onSuccess: (v) => router.replace({ pathname: '/visit/[id]', params: { id: v.id } }) },
        );

  return (
    <VisitForm
      header={header}
      problem={<SaveError error={create.error ?? update.error} onReload={onReload} />}
      initial={start.plan}
      members={members}
      doctors={doctors}
      submitLabel={t(changing ? 'taskForm.saveChanges' : 'visits.save')}
      saving={create.isPending || update.isPending}
      onSubmit={save}
    />
  );
}
