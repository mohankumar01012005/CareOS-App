import { router } from 'expo-router';

import { answerCall, isInCall, startCall, type CallTarget } from './call';

/** Every call button comes here. While a call is going on it shows that one, because nobody can be in two. */
export function callNow(target: CallTarget) {
  if (!isInCall()) void startCall(target);
  router.navigate('/call');
}

/** Come into a call that rings or is going on. */
export function takeCall(target: CallTarget & { callId: string }) {
  if (!isInCall()) void answerCall(target);
  router.navigate('/call');
}
