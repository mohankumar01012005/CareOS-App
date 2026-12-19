import type { Role } from '@/constants/roles';
import { mapUrl, smsUrl, sosContacts } from '@/features/sos/contacts';

const member = (id: string, role: Role, phone: string | null) => ({ role, user: { id, name: id, phone } });
const family = [
  member('doctor', 'PAID_DOCTOR', '9000000004'),
  member('ravi', 'FAMILY_MEMBER', '9000000003'),
  member('papa', 'CARE_RECEIVER', '9000000009'),
  member('asha', 'MAIN_CARETAKER', '9000000001'),
  member('meena', 'PAID_CARETAKER', null),
];
const names = (...args: Parameters<typeof sosContacts>) => sosContacts(...args).map((c) => c.name);

describe('who to call in an SOS', () => {
  it('emergency contact first, then main caretaker, family, doctor; never the patient or people without a number', () => {
    expect(names(family, { name: 'Uncle', phone: '9111111111' }, 'papa')).toEqual(['Uncle', 'asha', 'ravi', 'doctor']);
  });

  it('never me', () => {
    expect(names(family, null, 'asha')).toEqual(['ravi', 'doctor']);
    expect(names(family, { name: 'Asha', phone: '+91 90000 00001' }, 'asha')).toEqual(['ravi', 'doctor']);
  });

  it('a number is listed once, however it was typed', () => {
    expect(names(family, { name: 'Asha at home', phone: '+91 90000-00001' }, 'ravi')).toEqual(['Asha at home', 'doctor']);
  });

  it('nobody saved: empty, 112 is always shown anyway', () => {
    expect(names([], { name: 'No number', phone: '' }, 'x')).toEqual([]);
  });
});

it('map link and SMS', () => {
  expect(mapUrl({ latitude: 18.52043, longitude: 73.8567434 })).toContain('query=18.520430,73.856743');
  expect(smsUrl('+91 98765-43210', 'मदद & help', 'android')).toBe(`sms:+919876543210?body=${encodeURIComponent('मदद & help')}`);
  expect(smsUrl('98765', 'x', 'ios')).toBe('sms:98765&body=x');
});
