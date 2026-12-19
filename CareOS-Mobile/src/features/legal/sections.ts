import type { TFunction } from 'i18next';

import type { IconName } from '@/components/ui';
import { toLocalDate } from '@/utils/time';

/**
 * Date of the current text. Change it whenever the meaning of the terms or the privacy policy changes, then
 * run `npm run legal:export` so the website shows the same text. The server saves it with each new account.
 */
export const LEGAL_VERSION = '2026-12-19';
export const LEGAL_UPDATED = toLocalDate(LEGAL_VERSION);

export type LegalTab = 'terms' | 'privacy';

const TERMS = [
  { key: 'use', icon: 'heart' },
  { key: 'notDoctor', icon: 'doctor' },
  { key: 'emergency', icon: 'emergency' },
  { key: 'reminders', icon: 'bell' },
  { key: 'account', icon: 'person' },
  { key: 'family', icon: 'groupAdd' },
  { key: 'duties', icon: 'check' },
  { key: 'private', icon: 'lock' },
  { key: 'misuse', icon: 'cancel' },
  { key: 'changes', icon: 'edit' },
] as const satisfies readonly { key: string; icon: IconName }[];

const PRIVACY = [
  { key: 'collect', icon: 'folder' },
  { key: 'why', icon: 'info' },
  { key: 'see', icon: 'eye' },
  { key: 'companies', icon: 'group' },
  { key: 'safe', icon: 'verified' },
  { key: 'phone', icon: 'offline' },
  { key: 'permissions', icon: 'camera' },
  { key: 'keep', icon: 'history' },
  { key: 'delete', icon: 'delete' },
  { key: 'rights', icon: 'legal' },
] as const satisfies readonly { key: string; icon: IconName }[];

export type LegalSection = { key: string; icon: IconName; title: string; text: string };

/** The sections of one tab, in the order shown. */
export function legalSections(t: TFunction, tab: LegalTab): LegalSection[] {
  return tab === 'terms'
    ? TERMS.map(({ key, icon }) => ({ key, icon, title: t(`legal.terms.${key}.title`), text: t(`legal.terms.${key}.text`) }))
    : PRIVACY.map(({ key, icon }) => ({
        key,
        icon,
        title: t(`legal.privacy.${key}.title`),
        text: t(`legal.privacy.${key}.text`),
      }));
}

/** What the Listen button reads. Android's voice refuses texts over 4000 letters (checked by a test). */
export function legalSpeech(t: TFunction, tab: LegalTab): string {
  return [t(`legal.${tab}.intro`), ...legalSections(t, tab).map((s) => `${s.title}. ${s.text}`)].join('\n');
}
