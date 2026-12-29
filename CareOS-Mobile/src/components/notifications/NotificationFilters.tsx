import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { AppNotification } from '@/api/notifications.api';
import { BottomSheet, Button, Chip, type IconName } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  filterNotifications,
  isFiltered,
  NOTIFICATION_GROUPS,
  type NotificationFilter,
  type NotificationGroup,
  toggle,
} from '@/features/notifications/filters';
import { makeStyles } from '@/hooks/use-theme';

const ICONS: Record<NotificationGroup, IconName> = {
  urgent: 'emergency',
  medicines: 'medicine',
  health: 'health',
  work: 'tasks',
  visits: 'appointment',
  expenses: 'rupee',
  family: 'groupAdd',
};

type Props = {
  list: AppNotification[];
  patients: { id: string; name: string }[];
  filter: NotificationFilter;
  onChange: (filter: NotificationFilter) => void;
};

/** All / Unread / Type / Patient. Several types and patients can be ticked; the list stays open until "Show". */
export function NotificationFilters({ list, patients, filter, onChange }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<'type' | 'patient' | null>(null);
  const count = (change: NotificationFilter) => filterNotifications(list, { ...filter, ...change }).length;
  const withCount = (label: string, change: NotificationFilter) => t('notif.filters.count', { label, count: count(change) });
  const change = (part: NotificationFilter) => onChange({ ...filter, ...part });
  const groups = filter.groups ?? [];
  const circleIds = filter.circleIds ?? [];
  /** "Type", then "Medicines", then "Type (2)". */
  const summary = (label: string, names: string[]) =>
    `${names.length > 1 ? t('notif.filters.count', { label, count: names.length }) : (names[0] ?? label)} ▾`;

  return (
    <>
      <View style={styles.chips}>
        <Chip label={t('notif.filters.all')} selected={!isFiltered(filter)} onPress={() => onChange({})} />
        <Chip
          label={withCount(t('notif.filters.unread'), { unread: true })}
          selected={!!filter.unread}
          onPress={() => change({ unread: !filter.unread })}
        />
        <Chip
          label={summary(t('notif.filters.type'), groups.map((g) => t(`notif.filters.groups.${g}`)))}
          selected={groups.length > 0}
          onPress={() => setSheet('type')}
        />
        {patients.length > 1 ? (
          <Chip
            label={summary(t('notif.filters.patient'), patients.filter((p) => circleIds.includes(p.id)).map((p) => p.name))}
            selected={circleIds.length > 0}
            onPress={() => setSheet('patient')}
          />
        ) : null}
      </View>
      <BottomSheet
        visible={!!sheet}
        title={sheet === 'patient' ? t('notif.filters.patientTitle') : t('notif.filters.typeTitle')}
        onClose={() => setSheet(null)}>
        <View style={styles.chips}>
          {sheet === 'type' ? (
            <>
              <Chip label={withCount(t('notif.filters.all'), { groups: [] })} selected={!groups.length} onPress={() => change({ groups: [] })} />
              {NOTIFICATION_GROUPS.map((group) => (
                <Chip
                  key={group}
                  icon={ICONS[group]}
                  label={withCount(t(`notif.filters.groups.${group}`), { groups: [group] })}
                  selected={groups.includes(group)}
                  onPress={() => change({ groups: toggle(groups, group) })}
                />
              ))}
            </>
          ) : null}
          {sheet === 'patient' ? (
            <>
              <Chip label={withCount(t('notif.filters.all'), { circleIds: [] })} selected={!circleIds.length} onPress={() => change({ circleIds: [] })} />
              {patients.map((p) => (
                <Chip
                  key={p.id}
                  icon="person"
                  label={withCount(p.name, { circleIds: [p.id] })}
                  selected={circleIds.includes(p.id)}
                  onPress={() => change({ circleIds: toggle(circleIds, p.id) })}
                />
              ))}
            </>
          ) : null}
        </View>
        <Button title={withCount(t('notif.filters.show'), {})} icon="check" onPress={() => setSheet(null)} />
      </BottomSheet>
    </>
  );
}

const useStyles = makeStyles(() => ({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
}));
