import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { AppNotification } from '@/api/notifications.api';
import { BottomSheet, Chip, type IconName } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  filterNotifications,
  isFiltered,
  NOTIFICATION_GROUPS,
  type NotificationFilter,
  type NotificationGroup,
} from '@/features/notifications/filters';
import { makeStyles } from '@/hooks/use-theme';

const ICONS: Record<NotificationGroup, IconName> = {
  urgent: 'emergency',
  medicines: 'medicine',
  health: 'health',
  work: 'tasks',
  visits: 'appointment',
  family: 'groupAdd',
};

type Props = {
  list: AppNotification[];
  patients: { id: string; name: string }[];
  filter: NotificationFilter;
  onChange: (filter: NotificationFilter) => void;
};

/** All / Unread / Type / Patient. The numbers say how many you will see after tapping. */
export function NotificationFilters({ list, patients, filter, onChange }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<'type' | 'patient' | null>(null);
  const count = (change: NotificationFilter) => filterNotifications(list, { ...filter, ...change }).length;
  const withCount = (label: string, change: NotificationFilter) => t('notif.filters.count', { label, count: count(change) });
  const pick = (change: NotificationFilter) => {
    onChange({ ...filter, ...change });
    setSheet(null);
  };
  const patient = patients.find((p) => p.id === filter.circleId);

  return (
    <>
      <View style={styles.chips}>
        <Chip label={t('notif.filters.all')} selected={!isFiltered(filter)} onPress={() => onChange({})} />
        <Chip label={withCount(t('notif.filters.unread'), { unread: true })} selected={!!filter.unread} onPress={() => pick({ unread: !filter.unread })} />
        <Chip
          label={`${filter.group ? t(`notif.filters.groups.${filter.group}`) : t('notif.filters.type')} ▾`}
          selected={!!filter.group}
          onPress={() => setSheet('type')}
        />
        {patients.length > 1 ? (
          <Chip label={`${patient?.name ?? t('notif.filters.patient')} ▾`} selected={!!patient} onPress={() => setSheet('patient')} />
        ) : null}
      </View>
      <BottomSheet
        visible={!!sheet}
        title={sheet === 'patient' ? t('notif.filters.patientTitle') : t('notif.filters.typeTitle')}
        onClose={() => setSheet(null)}>
        <View style={styles.chips}>
          {sheet === 'type' ? (
            <>
              <Chip label={withCount(t('notif.filters.all'), { group: undefined })} selected={!filter.group} onPress={() => pick({ group: undefined })} />
              {NOTIFICATION_GROUPS.map((group) => (
                <Chip
                  key={group}
                  icon={ICONS[group]}
                  label={withCount(t(`notif.filters.groups.${group}`), { group })}
                  selected={filter.group === group}
                  onPress={() => pick({ group })}
                />
              ))}
            </>
          ) : null}
          {sheet === 'patient' ? (
            <>
              <Chip label={withCount(t('notif.filters.all'), { circleId: undefined })} selected={!patient} onPress={() => pick({ circleId: undefined })} />
              {patients.map((p) => (
                <Chip
                  key={p.id}
                  icon="person"
                  label={withCount(p.name, { circleId: p.id })}
                  selected={filter.circleId === p.id}
                  onPress={() => pick({ circleId: p.id })}
                />
              ))}
            </>
          ) : null}
        </View>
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
