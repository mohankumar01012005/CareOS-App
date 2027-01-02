import { sosAlarm } from '@/features/sos/alarm';

/**
 * What a call needs from the phone itself (modules/sos-alarm, Android only): ringing also while CareOS is closed, the
 * running call at the top of the phone, the tone while it rings at the other side. Null in Expo Go and in APKs older
 * than 1.5.0: no calls there.
 */
type CallToRing = { callId: string; circleId: string; personId: string; actorName: string; patientName: string; video: boolean; everyone: boolean; slip?: string; seconds?: number };
export type CallPhone = {
  ringCall(call: CallToRing): boolean;
  /** Taken or declined here, or over. */
  stopRinging(callId: string): void;
  clearMissedCalls(): void;
  /** `since`: when it was answered (ms), 0 = not yet. Again to change what it shows. */
  showOngoingCall(call: CallToRing, since: number): void;
  endOngoingCall(): void;
  /** Runs the task "CareosCall", so timers go on while another app is open. */
  keepAppAwake(): void;
  playCallSound(name: 'ringback' | 'busy' | 'end' | 'none'): void;
  /** The screen goes dark while the phone is held to the ear. */
  setAtEar(on: boolean): void;
  setScreenOn(on: boolean): void;
  isPhoneLocked(): boolean;
  addListener(event: 'onHangUp', listener: () => void): { remove(): void };
};

export const callPhone = sosAlarm && 'ringCall' in sosAlarm ? (sosAlarm as unknown as CallPhone) : null;
