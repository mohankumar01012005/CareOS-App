import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Share, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { refillStock } from '@/api/medicines.api';
import { MedicineThumb } from '@/components/medicines/MedicinePhoto';
import { AppText, BottomSheet, Button, EmptyState, ErrorState, Icon, LoadingState, Notice, Pill, Screen, Toast, TopBar } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { changeQuantity, chemistMessage, quantityText, shoppingItems, type ShoppingItem } from '@/features/medicines/shopping';
import { useInvalidateToday, useMedicationList } from '@/features/medicines/use-medicines';
import { makeStyles, useColors } from '@/hooks/use-theme';

type Change = { picked?: boolean; quantity?: number };

/** Tick what to buy, send the list to the chemist, then add what was bought to the stock. */
export default function ShoppingScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const list = useMedicationList(circleId);
  const invalidate = useInvalidateToday(circleId);
  const [changes, setChanges] = useState<Record<string, Change>>({});
  const [confirming, setConfirming] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const items = shoppingItems(list.data).map((item) => ({ ...item, quantity: changes[item.id]?.quantity ?? item.quantity }));
  const isPicked = (item: ShoppingItem) => changes[item.id]?.picked ?? item.low;
  const picked = items.filter(isPicked);
  const low = items.filter((i) => i.low);
  const others = items.filter((i) => !i.low);
  // The stock of a syrup is not counted in bottles, so it cannot be added here.
  const toAdd = picked.filter((i) => i.counted);
  const byHand = picked.filter((i) => !i.counted);

  const change = (id: string, next: Change) => setChanges((all) => ({ ...all, [id]: { ...all[id], ...next } }));
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/medicines'));

  const bought = useMutation({
    mutationFn: async () => {
      for (const item of toAdd) {
        await refillStock(circleId, item.id, item.quantity);
        // Off the list at once: if a later one fails, trying again does not add this one twice.
        change(item.id, { picked: false, quantity: undefined });
      }
    },
    onSuccess: () => {
      byHand.forEach((item) => change(item.id, { picked: false }));
      setConfirming(false);
      setToast(t('shopping.added'));
    },
    onSettled: invalidate,
  });

  const share = () => Share.share({ message: chemistMessage(t, picked) }).catch(() => undefined); // sheet closed
  const sendOnWhatsApp = () =>
    Linking.openURL(`whatsapp://send?text=${encodeURIComponent(chemistMessage(t, picked))}`).catch(share); // no WhatsApp on this phone

  const row = (item: ShoppingItem) => (
    <ItemRow
      key={item.id}
      item={item}
      picked={isPicked(item)}
      onPick={() => change(item.id, { picked: !isPicked(item) })}
      onQuantity={(by) => change(item.id, { quantity: changeQuantity(item, by) })}
    />
  );

  return (
    <View style={styles.flex}>
      <Screen
        header={<TopBar title={t('shopping.title')} onBack={goBack} />}
        refreshControl={<PullRefresh refreshing={list.isRefetching} onRefresh={() => void list.refetch()} colors={[colors.primary]} />}
        footer={
          picked.length ? (
            <>
              <Button title={t('shopping.send')} icon="share" onPress={sendOnWhatsApp} />
              {can.manageMedicines ? (
                <Button title={t('shopping.bought')} icon="check" variant="secondary" onPress={() => setConfirming(true)} />
              ) : null}
            </>
          ) : undefined
        }>
        {list.isPending ? (
          <LoadingState />
        ) : !list.data ? (
          <ErrorState message={t(getErrorMessageKey(list.error))} onRetry={() => list.refetch()} retrying={list.isFetching} />
        ) : !items.length ? (
          <EmptyState icon="medicine" title={t('meds.emptyTitle')} message={t('meds.emptyMessageReadOnly')} />
        ) : (
          <>
            {low.length ? (
              <View style={styles.section}>
                <AppText color="textSecondary">{t('shopping.help')}</AppText>
                {low.map(row)}
              </View>
            ) : (
              <Notice tone="success" message={t('shopping.enough')} />
            )}
            {others.length ? (
              <View style={styles.section}>
                <AppText variant="titleMd">{t('shopping.others')}</AppText>
                {others.map(row)}
              </View>
            ) : null}
            {picked.length ? <Button title={t('shopping.otherWay')} icon="openInNew" variant="ghost" onPress={share} /> : null}
          </>
        )}
      </Screen>

      <BottomSheet
        visible={confirming}
        title={t('shopping.confirmTitle')}
        onClose={() => {
          bought.reset();
          setConfirming(false);
        }}>
        {toAdd.length ? (
          <>
            <AppText>{t('shopping.confirmHelp')}</AppText>
            {toAdd.map((item) => (
              <View key={item.id} style={styles.row}>
                <Icon name="add" size={20} color="success" />
                <AppText variant="label" style={styles.flex}>
                  {`${item.label}: ${quantityText(t, item)}`}
                </AppText>
              </View>
            ))}
          </>
        ) : null}
        {byHand.length ? (
          <Notice message={t('shopping.byHand', { names: byHand.map((i) => i.label).join(', ') })} />
        ) : null}
        {bought.error ? <Notice tone="danger" message={t(getErrorMessageKey(bought.error))} /> : null}
        <Button title={t(toAdd.length ? 'shopping.add' : 'common.ok')} icon="check" loading={bought.isPending} onPress={() => bought.mutate()} />
      </BottomSheet>
      <Toast visible={!!toast} message={toast ?? ''} icon="check" okLabel={t('common.ok')} onClose={() => setToast(null)} />
    </View>
  );
}

function ItemRow({
  item,
  picked,
  onPick,
  onQuantity,
}: {
  item: ShoppingItem;
  picked: boolean;
  onPick: () => void;
  onQuantity: (by: 1 | -1) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const quantity = quantityText(t, item);
  const stepper = (by: 1 | -1) => (
    <Pressable
      onPress={() => onQuantity(by)}
      accessibilityRole="button"
      accessibilityLabel={t(by > 0 ? 'shopping.more' : 'shopping.less', { name: item.label })}
      style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
      <Icon name={by > 0 ? 'add' : 'remove'} size={24} color="primary" />
    </Pressable>
  );
  return (
    <Appear style={[styles.card, picked && styles.picked]}>
      <Pressable
        onPress={onPick}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: picked }}
        accessibilityLabel={item.label}
        style={styles.row}>
        <Icon name={picked ? 'check' : 'unchecked'} size={30} color={picked ? 'primary' : 'textSecondary'} />
        <MedicineThumb name={item.medication.name} photo={item.medication.photo} size={56} />
        <View style={styles.name}>
          <AppText variant="titleMd">{item.label}</AppText>
          {item.low ? (
            <Pill
              tone="warning"
              icon="warning"
              label={
                item.daysLeft === null
                  ? t('medDetail.lowStock')
                  : item.daysLeft === 0
                    ? t('shopping.finished')
                    : t('meds.daysLeftShort', { count: item.daysLeft })
              }
            />
          ) : null}
        </View>
      </Pressable>
      {picked ? (
        <View style={styles.row}>
          {stepper(-1)}
          <AppText variant="label" align="center" style={styles.flex}>
            {quantity}
          </AppText>
          {stepper(1)}
        </View>
      ) : null}
    </Appear>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  section: {
    gap: Spacing.sm,
  },
  card: {
    ...cardSurface(colors),
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  picked: {
    borderColor: colors.primary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min,
  },
  name: {
    flex: 1,
    gap: Spacing.xs,
    alignItems: 'flex-start',
  },
  step: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
}));
