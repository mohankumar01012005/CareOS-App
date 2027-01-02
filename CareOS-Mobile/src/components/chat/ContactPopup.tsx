import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Modal, Pressable as PlainPressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { ChatSummary } from '@/api/chat.api';
import { useCallPerson } from '@/components/calls/CallButtons';
import { initials } from '@/components/home/TodayCards';
import { PhotoViewer } from '@/components/photo/PhotoViewer';
import { AppText, Icon, type IconName } from '@/components/ui';
import { Frozen } from '@/components/ui/Frozen';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers } from '@/features/circles/use-members';
import { usePresence } from '@/hooks/use-presence';
import { makeStyles } from '@/hooks/use-theme';
import { photoUri } from '@/utils/photo';

/** A tap on a picture in the list of chats: the picture bigger, and what people want next. A tap on it fills the screen. */
export function ContactPopup({ chat, onClose }: { chat: ChatSummary | null; onClose: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const visible = !!chat;
  const { mounted, progress, start } = usePresence(visible, true);
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const pop = useAnimatedStyle(() => ({ opacity: progress.get(), transform: [{ scale: 0.9 + 0.1 * progress.get() }] }));

  if (!mounted) return null;
  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onShow={start} onRequestClose={onClose}>
      <View style={styles.window} pointerEvents={visible ? 'auto' : 'none'}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]} />
        <PlainPressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
        <Animated.View style={[styles.card, pop]} accessibilityViewIsModal>
          <Frozen frozen={!visible}>{chat ? <Content chat={chat} onClose={onClose} /> : null}</Frozen>
        </Animated.View>
      </View>
    </Modal>
  );
}

function Content({ chat, onClose }: { chat: ChatSummary; onClose: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [full, setFull] = useState(false);
  const members = useCircleMembers(useActiveCircle().circle?.id ?? '');
  const phone = members.data?.members.find((m) => m.user?.id === chat.with)?.user?.phone;
  const everyone = chat.name === null;
  const name = chat.name ?? t('chat.everyone');
  const uri = photoUri(chat.profilePhoto);
  const { available, call, confirmDialog } = useCallPerson(chat.with, name, chat.profilePhoto);
  // Everyone asks first, so its popup stays until then.
  const start = (video: boolean) => (everyone ? () => call(video) : go(() => call(video)));
  const label = t('chat.contact.photoOf', { name });
  const params = { id: chat.with };
  const go = (then: () => void) => () => {
    onClose();
    then();
  };

  return (
    <>
      <AppText variant="heading" numberOfLines={2} accessibilityRole="header" style={styles.name}>
        {name}
      </AppText>
      <Pressable
        onPress={uri ? () => setFull(true) : undefined}
        disabled={!uri}
        pressScale={1}
        accessibilityRole={uri ? 'imagebutton' : 'image'}
        accessibilityLabel={uri ? `${label}, ${t('chat.files.openPhoto')}` : label}
        style={styles.picture}>
        {everyone ? (
          <Icon name="group" size={120} color="primary" />
        ) : (
          <AppText variant="title" color="onPrimarySoft" style={styles.initials}>
            {initials(name)}
          </AppText>
        )}
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      </Pressable>
      <View style={styles.actions}>
        <Action icon="chat" label={t('chat.contact.message')} onPress={go(() => router.push({ pathname: '/chat/[id]', params }))} />
        {available && chat.active ? <Action icon="call" label={t('calls.voice')} onPress={start(false)} /> : null}
        {available && chat.active ? <Action icon="video" label={t('calls.video')} onPress={start(true)} /> : null}
        {phone && !available ? <Action icon="call" label={t('chat.contact.call')} onPress={go(() => void Linking.openURL(`tel:${phone}`))} /> : null}
        <Action icon="info" label={t('chat.contact.details')} onPress={go(() => router.push({ pathname: '/contact/[id]', params }))} />
      </View>
      {confirmDialog}
      <PhotoViewer source={uri ? { uri } : null} label={label} visible={full} onClose={() => setFull(false)} />
    </>
  );
}

/** Icon with its word under it. */
export function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <Icon name={icon} size={26} color="primary" />
      <AppText variant="labelSm" color="primary" align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  window: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.45)' },
  card: { width: '100%', maxWidth: 300, borderRadius: Radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
  name: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  picture: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  initials: { fontSize: 84, lineHeight: 104 },
  actions: { flexDirection: 'row' },
  action: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, minHeight: TouchTarget.min + 20, padding: Spacing.sm },
  pressed: { backgroundColor: colors.surfaceMuted },
}));
