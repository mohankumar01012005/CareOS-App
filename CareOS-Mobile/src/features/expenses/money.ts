import type { Expense, ExpenseCategory, ExpensePerson, Settlement, Share } from '@/api/expenses.api';
import type { IconName } from '@/components/ui/Icon';

export const CATEGORY_ICONS: Record<ExpenseCategory, IconName> = {
  MEDICINES: 'medicine',
  TESTS: 'labTest',
  DOCTOR: 'doctor',
  HELPER: 'helper',
  TRAVEL: 'car',
  OTHER: 'shoppingBag',
};

/** Longest side of the photo of a bill: small print must stay readable. */
export const BILL_PX = 1600;

/** Same limit as the server: 1 crore rupees. */
const MAX_PAISE = 1_000_000_000;

/** 12345600 → "₹1,23,456", 25050 → "₹250.50". By hand, because Hermes on Android has patchy Intl. */
export function rupees(paise: number) {
  const whole = String(Math.floor(Math.abs(paise) / 100));
  const cents = Math.abs(paise) % 100;
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',');
  return `${paise < 0 ? '-' : ''}₹${head ? `${head},` : ''}${whole.slice(-3)}${cents ? `.${String(cents).padStart(2, '0')}` : ''}`;
}

/** What somebody typed ("1,250", "99.5", "₹ 40") in paise; null when it is not an amount. */
export function toPaise(text: string) {
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(text.replace(/[₹,\s]/g, ''));
  if (!match) return null;
  const paise = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return paise > 0 && paise <= MAX_PAISE ? paise : null;
}

/** For the box: 25050 → "250.50", 25000 → "250". */
export const typedAmount = (paise: number) => (paise % 100 ? (paise / 100).toFixed(2) : String(paise / 100));

/** "2026-12" and 1 → "2027-01" */
export function addMonths(month: string, by: number) {
  const [year, m] = month.split('-').map(Number);
  const d = new Date(year, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Who is ticked first when somebody chooses to share: the same people as the last time, else the family without the patient. */
export function usualShare(people: ExpensePerson[], paidBy: string, last?: string[]) {
  const active = people.filter((p) => p.active);
  const again = last?.filter((id) => active.some((p) => p.id === id));
  if (again && again.length > 1) return again;
  return active.filter((p) => !p.isPatient || p.id === paidBy).map((p) => p.id);
}

/** Not shared: the person who paid carries it all. */
export const notShared = (e: Pick<Expense, 'paidBy' | 'shares'>) => e.shares.length === 1 && e.shares[0].user === e.paidBy;

/** Whole numbers for each person ("70", "30") as exact paise. A paisa left over goes to the first ones. */
export function percentShares(amount: number, percents: Share[]): Share[] {
  const list = percents.map(({ user, amount: percent }) => ({ user, amount: Math.floor((amount * percent) / 100) }));
  if (percents.reduce((sum, p) => sum + p.amount, 0) === 100) {
    let left = amount - list.reduce((sum, s) => sum + s.amount, 0);
    for (const share of list) {
      if (left-- <= 0) break;
      share.amount++;
    }
  }
  return list;
}

/** The percentages somebody typed when this was saved, or null when they were rupees like 125 and 200. */
export function percentsOf(amount: number, shares: Share[]): Share[] | null {
  const percents = shares.map((s) => ({ user: s.user, amount: Math.round((s.amount * 100) / amount) }));
  const again = percentShares(amount, percents);
  return again.every((s, i) => s.amount === shares[i].amount) ? percents : null;
}

/** Equal parts, the same way as the server (expense.util.js): whole rupees stay whole, the rest depends on the entry. */
export function equalShares(id: string, amount: number, people: string[]): Share[] {
  const sorted = [...people].sort();
  const unit = amount % 100 === 0 ? 100 : 1;
  const units = amount / unit;
  const each = Math.floor(units / sorted.length);
  const left = units % sorted.length;
  const first = parseInt(id.slice(-6), 16) % sorted.length || 0;
  return sorted.map((user, i) => ({ user, amount: (each + ((i - first + sorted.length) % sorted.length < left ? 1 : 0)) * unit }));
}

/** Who owes whom after these entries too, the same way as the server. */
export function settleWith(settle: Settlement[], entries: Pick<Expense, 'paidBy' | 'amount' | 'shares'>[]): Settlement[] {
  const balance = new Map<string, number>();
  const add = (user: string, amount: number) => balance.set(user, (balance.get(user) ?? 0) + amount);
  for (const { from, to, amount } of settle) {
    add(from, -amount);
    add(to, amount);
  }
  for (const e of entries) {
    add(e.paidBy, e.amount);
    for (const s of e.shares) add(s.user, -s.amount);
  }
  const sorted = (sign: 1 | -1) =>
    [...balance]
      .filter(([, amount]) => amount * sign > 0)
      .map(([user, amount]) => ({ user, amount: Math.abs(amount) }))
      .sort((a, b) => b.amount - a.amount || (a.user < b.user ? -1 : 1));
  const debts = sorted(-1);
  const credits = sorted(1);
  const result: Settlement[] = [];
  while (debts.length && credits.length) {
    const amount = Math.min(debts[0].amount, credits[0].amount);
    result.push({ from: debts[0].user, to: credits[0].user, amount });
    debts[0].amount -= amount;
    credits[0].amount -= amount;
    if (!debts[0].amount) debts.shift();
    if (!credits[0].amount) credits.shift();
  }
  return result;
}
