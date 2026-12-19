import type { SosLocation } from '@/api/sos.api';
import type { Role } from '@/constants/roles';

/** India's one number for police, ambulance and fire. */
export const EMERGENCY_NUMBER = '112';

export type SosContact = { name: string; phone: string; role?: Role; relationship?: string | null };

type Member = { role: Role; user?: { id?: string; name?: string; phone?: string | null } | null };
type EmergencyContact = { name?: string | null; phone?: string | null; relationship?: string | null } | null;

const ORDER: Role[] = ['MAIN_CARETAKER', 'SUB_CARETAKER', 'FAMILY_MEMBER', 'PAID_CARETAKER', 'PAID_DOCTOR'];
const digits = (phone: string) => phone.replace(/\D/g, '').slice(-10);

/** Who to call: the patient's emergency contact, then the family, closest first. Never me, never a number twice. */
export function sosContacts(members: Member[], emergency: EmergencyContact | undefined, myId: string | undefined): SosContact[] {
  const me = members.find((m) => m.user?.id === myId)?.user?.phone;
  const seen = new Set(me ? [digits(me)] : []);
  const all: SosContact[] = [
    ...(emergency?.phone ? [{ name: emergency.name || emergency.phone, phone: emergency.phone, relationship: emergency.relationship }] : []),
    ...members
      .filter((m) => m.role !== 'CARE_RECEIVER' && m.user?.phone && m.user.id !== myId)
      .sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role))
      .map((m) => ({ name: m.user!.name ?? m.user!.phone!, phone: m.user!.phone!, role: m.role })),
  ];
  return all.filter((c) => {
    if (seen.has(digits(c.phone))) return false;
    seen.add(digits(c.phone));
    return true;
  });
}

/** Opens in the phone's map app, or in the browser. */
export const mapUrl = ({ latitude, longitude }: SosLocation) =>
  `https://www.google.com/maps/search/?api=1&query=${latitude.toFixed(6)},${longitude.toFixed(6)}`;

/** An SMS goes out without internet. The person still has to press Send. */
export const smsUrl = (phone: string, body: string, os: string) =>
  `sms:${phone.replace(/[\s-]/g, '')}${os === 'ios' ? '&' : '?'}body=${encodeURIComponent(body)}`;
