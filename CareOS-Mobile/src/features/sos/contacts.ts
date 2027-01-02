import type { SosLocation } from '@/api/sos.api';
import type { Role } from '@/constants/roles';

/** India's one number for police, ambulance and fire. */
export const EMERGENCY_NUMBER = '112';

/** `userId`: also reachable inside CareOS. */
export type SosContact = { name: string; phone: string; userId?: string; photo?: string | null; role?: Role; relationship?: string | null };

type Member = { role: Role; user?: { id?: string; name?: string; phone?: string | null; profilePhoto?: string | null } | null };
type EmergencyContact = { name?: string | null; phone?: string | null; relationship?: string | null } | null;

const ORDER: Role[] = ['MAIN_CARETAKER', 'SUB_CARETAKER', 'FAMILY_MEMBER', 'PAID_CARETAKER', 'PAID_DOCTOR'];
const digits = (phone: string) => phone.replace(/\D/g, '').slice(-10);

const inApp = (m?: Member) => (m?.user?.id ? { userId: m.user.id, photo: m.user.profilePhoto } : {});

/** Who to call: the patient's emergency contact, then the family, closest first. Never me, never a number twice. */
export function sosContacts(members: Member[], emergency: EmergencyContact | undefined, myId: string | undefined): SosContact[] {
  const me = members.find((m) => m.user?.id === myId)?.user?.phone;
  const seen = new Set(me ? [digits(me)] : []);
  const all: SosContact[] = [
    ...(emergency?.phone ? [{ name: emergency.name || emergency.phone, phone: emergency.phone, relationship: emergency.relationship, ...inApp(members.find((m) => m.user?.phone && digits(m.user.phone) === digits(emergency.phone!) && m.user.id !== myId)) }] : []),
    ...members
      .filter((m) => m.role !== 'CARE_RECEIVER' && m.user?.phone && m.user.id !== myId)
      .sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role))
      .map((m) => ({ name: m.user!.name ?? m.user!.phone!, phone: m.user!.phone!, role: m.role, ...inApp(m) })),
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

/** Like above, and those who gave no phone number but can be called inside CareOS. */
export function familyToCall(members: Member[], emergency: EmergencyContact | undefined, myId: string | undefined): (Omit<SosContact, 'phone'> & { phone: string | null })[] {
  const byPhone = sosContacts(members, emergency, myId);
  const onlyInApp = members.filter((m) => m.role !== 'CARE_RECEIVER' && m.user?.id && m.user.id !== myId && !m.user.phone);
  return [...byPhone, ...onlyInApp.map((m) => ({ name: m.user!.name ?? '', phone: null, role: m.role, ...inApp(m) }))].sort((a, b) => rank(a) - rank(b));
}
/** The emergency contact first (it has no role), then as in ORDER. */
const rank = (c: { role?: Role }) => (c.role ? ORDER.indexOf(c.role) : -1);
