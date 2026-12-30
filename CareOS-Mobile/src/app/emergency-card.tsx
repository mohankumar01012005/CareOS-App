import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import type Svg from 'react-native-svg';

import type { EmergencyInfo } from '@/api/emergency-card.api';
import { getErrorMessageKey } from '@/api/errors';
import { LockScreenPicture, PICTURE } from '@/components/emergency-card/LockScreenPicture';
import { QrCode } from '@/components/emergency-card/QrCode';
import { AppText, Button, Card, ErrorState, Icon, LoadingState, Notice, Screen, Toast, TopBar, useConfirm, type IconName } from '@/components/ui';
import { ActionRow } from '@/components/ui/ActionRow';
import { QrColors, Radius, Spacing } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { walletHtml } from '@/features/emergency-card/card';
import { useChangeEmergencyCard, useEmergencyCard } from '@/features/emergency-card/use-emergency-card';
import { makeStyles } from '@/hooks/use-theme';
import { dayTime } from '@/utils/date-labels';
import { pdfName, sharePdf } from '@/utils/share-pdf';
import { localDateString } from '@/utils/time';

/**
 * Emergency QR card: whoever scans it sees the details, can call the family and open the patient's papers marked
 * "Show in Emergency", without a login. For the wallet (PDF) and the lock screen (picture). Everybody in the family
 * can show and print it; only the patient makes it, gets a new code or turns it off.
 */
export default function EmergencyCardScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const mine = can.changeEmergencyCard;
  const query = useEmergencyCard(circleId);
  const change = useChangeEmergencyCard(circleId);
  const { ask, confirmDialog } = useConfirm();
  const [toast, setToast] = useState<string | null>(null);
  const [making, setMaking] = useState<'wallet' | 'lock' | null>(null);
  const picture = useRef<Svg>(null);
  const page = useRef<ScrollViewInstance>(null);
  const window = useWindowDimensions();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const data = query.data;
  const info = data?.info;
  const card = data?.card;
  const run = (action: 'make' | 'renew' | 'off', done?: string) =>
    change.mutate(action, {
      onSuccess: () => {
        page.current?.scrollTo({ y: 0, animated: false }); // the new code, ready to scan
        if (done) setToast(done);
      },
      onError: (e) => setToast(t(getErrorMessageKey(e))),
    });

  const save = async (what: 'wallet' | 'lock', work: () => Promise<void>) => {
    if (making) return;
    setMaking(what);
    try {
      await work();
    } catch {
      setToast(t('qr.failed'));
    } finally {
      setMaking(null);
    }
  };
  const today = localDateString(new Date());
  const shareWallet = (info: EmergencyInfo, url: string) =>
    save('wallet', () => sharePdf(walletHtml(info, url, today), pdfName('Emergency-card', info.name, today), t('qr.wallet')));
  const sharePicture = () =>
    save('lock', async () => {
      const base64 = await new Promise<string>((resolve, reject) => {
        if (!picture.current) return reject(new Error('No picture'));
        return picture.current.toDataURL((png) => (png ? resolve(png) : reject(new Error('No picture'))), PICTURE);
      });
      const file = new File(Paths.cache, 'CareOS-emergency-lock-screen.png');
      if (file.exists) file.delete();
      file.create();
      file.write(base64.replace(/\s/g, ''), { encoding: 'base64' });
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('qr.lock') });
    });

  let body;
  if (!data) {
    body = query.isError ? <ErrorState message={t(getErrorMessageKey(query.error))} onRetry={() => query.refetch()} retrying={query.isFetching} /> : <LoadingState />;
  } else if (!card || !info) {
    body = (
      <>
        <View style={styles.start}>
          <Icon name="qrCode" size={96} color="primary" />
          <AppText align="center">{t(mine ? 'qr.intro' : 'qr.notYet')}</AppText>
        </View>
        {mine && info ? (
          <>
            <Shown info={info} canEdit />
            <Notice tone="warning" message={t('qr.anybody')} />
          </>
        ) : null}
      </>
    );
  } else {
    const side = Math.min(window.width - 2 * Spacing.lg - 2 * Spacing.lg, 320);
    body = (
      <>
        <View style={styles.code}>
          <AppText variant="titleMd" align="center" color="onDangerSoft">
            {t('qr.scan')}
          </AppText>
          <View style={styles.paper}>
            <QrCode value={card.url} size={side} label={t('qr.title')} />
          </View>
          <AppText variant="heading" align="center">
            {info.name}
          </AppText>
          <AppText variant="small" color="textSecondary" align="center">
            {card.lastOpenedAt ? t('qr.lastOpened', { when: dayTime(t, card.lastOpenedAt) }) : t('qr.neverOpened')}
          </AppText>
        </View>

        <Card style={styles.card}>
          <Button title={t('qr.wallet')} icon="pdf" loading={making === 'wallet'} onPress={() => void shareWallet(info, card.url)} />
          <AppText variant="small" color="textSecondary">
            {t(mine ? 'qr.walletHelp' : 'qr.walletHelpFamily')}
          </AppText>
        </Card>

        {mine ? (
          <Card style={styles.card}>
            <View style={styles.preview} accessible={false} importantForAccessibility="no-hide-descendants">
              <LockScreenPicture ref={picture} info={info} url={card.url} width={150} />
            </View>
            <Button title={t('qr.lock')} icon="photo" variant="secondary" loading={making === 'lock'} onPress={() => void sharePicture()} />
            <AppText variant="small" color="textSecondary">
              {t('qr.lockHelp')}
            </AppText>
          </Card>
        ) : null}

        <Shown info={info} canEdit={can.editPatient} />
        <Notice tone="info" message={t(mine ? 'qr.live' : 'qr.liveFamily')} />
        <Notice tone="warning" message={t('qr.anybody')} />

        <Card>
          <ActionRow icon="eye" label={t('qr.seePage')} onPress={() => void WebBrowser.openBrowserAsync(card.url).catch(() => setToast(t('qr.failed')))} />
          {mine ? (
            <>
              <ActionRow
                icon="repeat"
                label={t('qr.renew')}
                onPress={() => ask({ icon: 'repeat', title: t('qr.renewTitle'), message: t('qr.renewText'), confirmLabel: t('qr.renew'), onConfirm: () => run('renew', t('qr.renewed')) })}
              />
              <ActionRow
                icon="cancel"
                label={t('qr.off')}
                color="danger"
                onPress={() => ask({ icon: 'cancel', title: t('qr.offTitle'), message: t('qr.offText'), confirmLabel: t('qr.off'), onConfirm: () => run('off', t('qr.offDone')) })}
              />
            </>
          ) : null}
        </Card>
      </>
    );
  }

  return (
    <View style={styles.flex}>
      <Screen
        scrollRef={page}
        header={<TopBar title={t('qr.title')} onBack={goBack} />}
        footer={mine && data && !card ? <Button title={t('qr.make')} icon="qrCode" loading={change.isPending} onPress={() => run('make')} /> : undefined}>
        {body}
      </Screen>
      <Toast message={toast ?? ''} visible={!!toast} onClose={() => setToast(null)} okLabel={t('common.ok')} bottom={card ? Spacing.xl : Spacing.xl * 4 /* not over the button */} />
      {confirmDialog}
    </View>
  );
}

/** What people see after scanning, and what is still missing. */
function Shown({ info, canEdit }: { info: EmergencyInfo; canEdit: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const none = t('qr.nothing');
  const rows: { icon: IconName; label: string; text: string; missing: boolean }[] = [
    { icon: 'person', label: t('qr.nameAge'), text: [info.name, info.age !== null ? t('emergency.age', { age: info.age }) : null].filter(Boolean).join(', '), missing: false },
    { icon: 'heart', label: t('emergency.blood'), text: info.bloodGroup ?? none, missing: !info.bloodGroup },
    { icon: 'warning', label: t('qr.allergies'), text: info.allergies.join(', ') || none, missing: false },
    { icon: 'health', label: t('qr.illnesses'), text: info.conditions.join(', ') || none, missing: false },
    { icon: 'medicine', label: t('tabs.medicines'), text: info.medicines.map((m) => `${m.name} ${m.dosage ?? ''}`.trim()).join(', ') || none, missing: false },
    { icon: 'call', label: t('qr.numbers'), text: info.contacts.map((c) => `${c.name ?? ''} ${c.phone}`.trim()).join('\n') || none, missing: !info.contacts.length },
    { icon: 'folder', label: t('emergency.docsTitle'), text: info.documents.map((d) => d.title).join(', ') || none, missing: !info.documents.length },
  ];
  return (
    <Card style={styles.card}>
      <AppText variant="titleMd" accessibilityRole="header">
        {t('qr.shown')}
      </AppText>
      {rows.map(({ icon, label, text, missing }) => (
        <View key={icon} style={styles.row} accessible>
          <Icon name={icon} size={24} color={missing ? 'onWarningSoft' : 'primary'} />
          <View style={styles.flex}>
            <AppText variant="small" color="textSecondary">
              {label}
            </AppText>
            <AppText variant="label" color={missing ? 'onWarningSoft' : 'text'}>
              {text}
            </AppText>
          </View>
        </View>
      ))}
      {canEdit ? <Button title={t('emergency.editDetails')} icon="edit" variant="secondary" onPress={() => router.push('/circle/edit')} /> : null}
      {info.documents.length || !canEdit ? null : (
        <>
          <AppText variant="small" color="textSecondary">
            {t('emergency.emptyMessage')}
          </AppText>
          <Button title={t('emergency.goToDocs')} icon="folder" variant="secondary" onPress={() => router.push('/documents')} />
        </>
      )}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  start: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.lg },
  code: {
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 2,
    borderColor: colors.danger,
    backgroundColor: colors.surface,
  },
  paper: { borderRadius: Radius.md, overflow: 'hidden', backgroundColor: QrColors.paper },
  card: { gap: Spacing.md },
  preview: { alignSelf: 'center', borderRadius: Radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: Spacing.md },
}));
