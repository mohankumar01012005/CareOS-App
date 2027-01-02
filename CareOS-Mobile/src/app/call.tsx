import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Linking, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { EVERYONE } from '@/api/chat.api';
import { CallVideo } from '@/components/calls/CallVideo';
import { CallTime } from '@/components/calls/CallTime';
import { ChatPicture } from '@/components/chat/ChatPicture';
import { AppText, BottomSheet, Button, Icon, type IconName } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { SafeArea } from '@/components/ui/SafeArea';
import { MaxContentWidth, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { chooseOutput, closeEndedCall, flipCamera, hangUp, refreshOutputs, startCall, toggleCamera, toggleMic, useCall, type ActiveCall } from '@/features/calls/call';
import type { Tile } from '@/features/calls/engine';
import { callPhone } from '@/features/calls/phone';
import { canCallAgain, closesByItself, columns, notHere, statusKey } from '@/features/calls/state';
import { useIsOffline } from '@/hooks/use-network';
import { makeStyles } from '@/hooks/use-theme';

/** The running call. Going back makes it small (bar on top of every page); only the red button ends it. */
export default function CallScreen() {
  const active = useCall((s) => s.active);
  // Another page may lie on top, e.g. opened from a notification: going back would then close that one.
  const focused = useIsFocused();
  useEffect(() => {
    if (!active && focused) leavePage();
  }, [active, focused]);
  if (!active) return <Shell>{null}</Shell>;
  return <Running active={active} />;
}

const leavePage = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Over the lock screen only the call may be seen, so there it cannot be made small. */
function makeSmall() {
  if (!callPhone?.isPhoneLocked()) leavePage();
  return true;
}

function Shell({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      {children}
    </View>
  );
}

function Running({ active }: { active: ActiveCall }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [choosing, setChoosing] = useState(false);
  const everyone = active.chatWith === EVERYONE;
  const ended = active.phase === 'ended';
  // LiveKit notices a lost connection only after some seconds; the phone knows at once.
  const isOffline = useIsOffline();
  const reconnecting = active.reconnecting || (active.phase === 'talking' && isOffline);
  const me = active.tiles.find((p) => p.isMe);
  const others = active.tiles.filter((p) => !p.isMe);
  const other = others[0];
  const name = everyone ? t('chat.everyone') : active.name;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (ended) closeEndedCall();
      else makeSmall();
      return true;
    });
    return () => sub.remove();
  }, [ended]);

  const status = active.errorKey ? t(active.errorKey) : t(statusKey(active.phase, active.call, active.reason, reconnecting), { name });
  const words = (
    <View style={styles.words} accessible accessibilityLiveRegion="polite">
      <AppText variant="title" color="onCall" align="center" numberOfLines={2}>
        {name}
      </AppText>
      <AppText color="onCall" align="center">
        {active.phase === 'talking' && active.since && !reconnecting ? <CallTime since={active.since} /> : status}
      </AppText>
      {active.phase === 'talking' && !everyone && other && !other.micOn ? <Remark icon="micOff" text={t('calls.otherMuted', { name })} /> : null}
      {active.phase === 'talking' && (me?.weak || (!everyone && other?.weak)) ? <Remark icon="wifiOff" text={t(me?.weak ? 'calls.weakMe' : 'calls.weakOther', { name })} /> : null}
      {active.noCamera && !ended ? <Remark icon="videoOff" text={t('calls.noCamera')} /> : null}
    </View>
  );

  if (ended) return <Ended active={active} words={words} />;

  const full = everyone ? null : (other?.video ?? (other ? null : me?.video));
  const grid = everyone && others.length > 0;
  return (
    <Shell>
      {full ? <CallVideo video={full} mirror={!other && active.cameraFront} /> : null}
      <SafeArea style={styles.fill}>
        <View style={[styles.top, full && styles.shade]}>
          <Pressable onPress={makeSmall} accessibilityRole="button" accessibilityLabel={t('calls.small')} style={styles.round}>
            <Icon name="chevronDown" size={28} color="onCall" />
          </Pressable>
          <View style={styles.flex}>{full || grid ? words : null}</View>
          {active.cameraOn ? (
            <Pressable onPress={() => void flipCamera()} accessibilityRole="button" accessibilityLabel={t('calls.flip')} style={styles.round}>
              <Icon name="flipCamera" size={26} color="onCall" />
            </Pressable>
          ) : (
            <View style={styles.round} />
          )}
        </View>

        {grid ? (
          <Grid tiles={me ? [...others, me] : others} mirrorMe={active.cameraFront} />
        ) : full ? (
          <View style={styles.flex} pointerEvents="none">
            {other && me?.video ? (
              <View style={styles.mine}>
                <CallVideo video={me.video} mirror={active.cameraFront} above />
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.middle}>
            <Pulse on={active.phase === 'calling'}>
              <ChatPicture name={name || '?'} photo={active.photo} everyone={everyone} size={148} />
            </Pulse>
            {words}
            {/* The other one has no camera on, but I do. */}
            {me?.video ? (
              <View style={styles.mineBelow}>
                <CallVideo video={me.video} mirror={active.cameraFront} />
              </View>
            ) : null}
          </View>
        )}
        {everyone ? <NotHere active={active} /> : null}

        <View style={[styles.controls, full && styles.shade]}>
          <Control icon={active.micOn ? 'mic' : 'micOff'} label={t(active.micOn ? 'calls.micOn' : 'calls.micOff')} on={!active.micOn} onPress={() => void toggleMic()} hint={t(active.micOn ? 'calls.mute' : 'calls.unmute')} />
          <Control icon={active.cameraOn ? 'video' : 'videoOff'} label={t('calls.camera')} on={active.cameraOn} onPress={() => void toggleCamera()} hint={t(active.cameraOn ? 'calls.cameraOff' : 'calls.cameraOn')} />
          <Control
            icon={OUTPUT_ICON[active.output ?? 'speaker'] ?? 'sound'}
            label={t(outputKey(active.output))}
            on={active.output === 'speaker'}
            hint={t('calls.sound')}
            onPress={() => {
              void refreshOutputs();
              if (active.outputs.length > 2) setChoosing(true);
              else void chooseOutput(active.output === 'speaker' ? (active.outputs.find((o) => o !== 'speaker') ?? 'speaker') : 'speaker');
            }}
          />
          <Control icon="callEnd" label={t('calls.hangUp')} hint={t('calls.hangUp')} red onPress={hangUp} />
        </View>
      </SafeArea>

      <BottomSheet visible={choosing} title={t('calls.sound')} onClose={() => setChoosing(false)}>
        {active.outputs.map((o) => (
          <Button
            key={o}
            title={t(outputKey(o))}
            icon={OUTPUT_ICON[o] ?? 'sound'}
            variant={o === active.output ? 'primary' : 'secondary'}
            onPress={() => {
              setChoosing(false);
              void chooseOutput(o);
            }}
          />
        ))}
      </BottomSheet>
    </Shell>
  );
}

const OUTPUT_ICON: Record<string, IconName> = { speaker: 'sound', earpiece: 'earpiece', bluetooth: 'bluetooth', headset: 'headset' };
const outputKey = (output: string | null) => `calls.outputs.${output === 'earpiece' || output === 'bluetooth' || output === 'headset' ? output : 'speaker'}` as const;

/** Why it is over, and what the person probably wants now. */
function Ended({ active, words }: { active: ActiveCall; words: React.ReactNode }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const everyone = active.chatWith === EVERYONE;
  const reason = active.reason ?? 'over';
  const { circleId, chatWith, name, photo, patientName, video } = active;
  return (
    <Shell>
      <SafeArea style={styles.fill}>
        <View style={styles.middle}>
          <ChatPicture name={active.name || '?'} photo={active.photo} everyone={everyone} size={120} />
          {words}
        </View>
        {closesByItself(reason) ? null : (
          <View style={styles.after}>
            {canCallAgain(reason) ? (
              <Button
                title={t('calls.again')}
                icon={video ? 'video' : 'call'}
                onPress={() => {
                  closeEndedCall();
                  void startCall({ circleId, chatWith, name, photo, patientName, video });
                }}
              />
            ) : null}
            {reason === 'noAnswer' || reason === 'busy' ? (
              <Button
                title={t('calls.write')}
                icon="chat"
                variant="secondary"
                onPress={() => {
                  closeEndedCall();
                  router.replace({ pathname: '/chat/[id]', params: { id: chatWith } });
                }}
              />
            ) : null}
            {reason === 'noMicrophone' ? <Button title={t('notif.openSettings')} icon="settings" onPress={() => void Linking.openSettings()} /> : null}
            <Button title={t('common.close')} variant="secondary" onPress={closeEndedCall} />
          </View>
        )}
      </SafeArea>
    </Shell>
  );
}

function Remark({ icon, text }: { icon: IconName; text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.remark}>
      <Icon name={icon} size={18} color="onCall" />
      <AppText variant="small" color="onCall" style={styles.shrink}>
        {text}
      </AppText>
    </View>
  );
}

function Control({ icon, label, hint, on = false, red = false, onPress }: { icon: IconName; label: string; hint: string; on?: boolean; red?: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={hint} accessibilityState={{ selected: on }} style={styles.control}>
      <View style={[styles.controlIcon, on && styles.controlOn, red && styles.controlRed]}>
        <Icon name={icon} size={30} color={on ? 'onCallButtonOn' : 'onCall'} />
      </View>
      <AppText variant="labelSm" color="onCall" align="center" numberOfLines={2}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Everybody who is in the group call. */
function Grid({ tiles, mirrorMe }: { tiles: Tile[]; mirrorMe: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [height, setHeight] = useState(0);
  const across = columns(tiles.length);
  const rows = Math.ceil(tiles.length / across);
  const tileWidth = (width - Spacing.sm * (across + 1)) / across;
  // Up to three rows fill the page; more can be scrolled to.
  const tileHeight = Math.max(140, (height - Spacing.sm * (Math.min(rows, 3) + 1)) / Math.min(rows, 3));
  return (
    <ScrollView style={styles.flex} onLayout={(e) => setHeight(e.nativeEvent.layout.height)} contentContainerStyle={styles.grid}>
      {tiles.map((p) => {
        const name = p.isMe ? t('chat.me') : p.name;
        return (
          <View key={p.id} style={[styles.tile, { width: tileWidth, height: tileHeight }, p.speaking && styles.speaking]} accessible accessibilityLabel={name}>
            {p.video ? <CallVideo video={p.video} mirror={p.isMe && mirrorMe} /> : <ChatPicture name={p.name || '?'} everyone={false} size={72} />}
            <View style={styles.tileName}>
              {p.micOn ? null : <Icon name="micOff" size={18} color="onCall" />}
              {p.weak ? <Icon name="wifiOff" size={18} color="onCall" /> : null}
              <AppText variant="labelSm" color="onCall" numberOfLines={1} style={styles.shrink}>
                {name}
              </AppText>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

/** "Sunita: rings…, Ravi: not now" */
function NotHere({ active }: { active: ActiveCall }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const people = notHere(active.call, active.tiles.map((p) => p.id));
  if (!people.length) return null;
  return (
    <AppText variant="small" color="onCall" align="center" numberOfLines={3} style={styles.notHere}>
      {people.map((p) => `${p.name}: ${t(`calls.states.${p.state === 'JOINED' ? 'LEFT' : p.state}`)}`).join('  •  ')}
    </AppText>
  );
}

/** A soft ring around the picture while the other phone rings. */
function Pulse({ on, children }: { on: boolean; children: React.ReactNode }) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const wave = useSharedValue(0);
  const move = on && !reduced;
  useEffect(() => {
    if (!move) return;
    wave.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1));
    return () => {
      cancelAnimation(wave);
      wave.set(0);
    };
  }, [move, wave]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - wave.get()), transform: [{ scale: 1 + 0.45 * wave.get() }] }));
  return (
    <View>
      {move ? <Animated.View style={[styles.pulse, ring]} /> : null}
      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { flex: 1, backgroundColor: colors.callPage },
  fill: { flex: 1 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  shade: { backgroundColor: colors.callShade },
  top: { flexDirection: 'row', alignItems: 'flex-start', padding: Spacing.sm },
  round: { width: TouchTarget.min, height: TouchTarget.min, alignItems: 'center', justifyContent: 'center' },
  words: { alignItems: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.sm },
  remark: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.xl, padding: Spacing.lg },
  mine: { position: 'absolute', top: Spacing.md, right: Spacing.md, width: 104, height: 148, borderRadius: Radius.md, overflow: 'hidden', backgroundColor: colors.callTile },
  mineBelow: { width: 120, height: 168, borderRadius: Radius.md, overflow: 'hidden', backgroundColor: colors.callTile },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.lg },
  control: { flex: 1, maxWidth: 96, alignItems: 'center', gap: Spacing.xs },
  controlIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.callButton },
  controlOn: { backgroundColor: colors.callButtonOn },
  controlRed: { backgroundColor: colors.callEnd },
  after: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', gap: Spacing.sm, padding: Spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, padding: Spacing.sm },
  tile: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, overflow: 'hidden', backgroundColor: colors.callTile, borderWidth: 2, borderColor: colors.callTile },
  speaking: { borderColor: colors.onCall },
  tileName: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs, backgroundColor: colors.callShade },
  notHere: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm },
  pulse: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: Radius.pill, backgroundColor: colors.callButton },
}));
