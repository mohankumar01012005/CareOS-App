import type { ExpenseMonth, ExpensePerson } from '@/api/expenses.api';
import { addMonths, equalShares, percentShares, percentsOf, rupees, settleWith, toPaise, typedAmount, usualShare } from '@/features/expenses/money';
import { withWaiting } from '@/features/expenses/waiting';
import type { OutboxEntry } from '@/features/outbox/store';

it('shows rupees the Indian way', () => {
  expect([0, 5000, 25050, 100000, 12345600, 1_000_000_000].map(rupees)).toEqual(['₹0', '₹50', '₹250.50', '₹1,000', '₹1,23,456', '₹1,00,00,000']);
});

it('reads what people type', () => {
  expect(['250', '1,250', '₹ 40', '99.5', '99.55', '7.'].map(toPaise)).toEqual([25000, 125000, 4000, 9950, 9955, 700]);
  for (const bad of ['', '0', 'abc', '1.234', '-5', '1.2.3', '99999999999']) expect(toPaise(bad)).toBeNull();
  for (const paise of [25000, 25050, 1]) expect(toPaise(typedAmount(paise))).toBe(paise);
});

it('goes from month to month over the new year', () => {
  expect([addMonths('2026-12', 1), addMonths('2027-01', -1)]).toEqual(['2027-01', '2026-12']);
});

it('proposes who shares the cost', () => {
  const person = (id: string, more: Partial<ExpensePerson> = {}): ExpensePerson => ({ id, name: id, profilePhoto: null, active: true, isPatient: false, ...more });
  const people = [person('asha'), person('ravi'), person('papa', { isPatient: true }), person('left', { active: false })];
  expect(usualShare(people, 'asha')).toEqual(['asha', 'ravi']);
  expect(usualShare([...people, person('sita')], 'asha', ['ravi', 'sita', 'left'])).toEqual(['ravi', 'sita']);
  expect(usualShare(people, 'asha', ['left', 'ravi'])).toEqual(['asha', 'ravi']); // one person is not sharing
  expect(usualShare(people, 'papa')).toEqual(['asha', 'ravi', 'papa']);
});

it('turns 70 / 30 into money, to the last paisa, and back', () => {
  const parts = [{ user: 'asha', amount: 70 }, { user: 'ravi', amount: 30 }];
  expect(percentShares(100000, parts).map((s) => s.amount)).toEqual([70000, 30000]);
  for (const amount of [1, 7, 33301, 99999, 123457]) {
    const shares = percentShares(amount, parts);
    expect(shares[0].amount + shares[1].amount).toBe(amount);
  }
  expect(percentsOf(33301, percentShares(33301, parts))).toEqual(parts);
  expect(percentsOf(32500, [{ user: 'asha', amount: 12500 }, { user: 'ravi', amount: 20000 }])).toBeNull();
});

describe('money still on this phone', () => {
  const month: ExpenseMonth = {
    month: '2026-12',
    firstMonth: '2026-12',
    total: 10000,
    byCategory: [{ category: 'TESTS', amount: 10000 }],
    paidBy: [{ user: 'ravi', amount: 10000 }],
    settle: [{ from: 'asha', to: 'ravi', amount: 5000 }],
    expenses: [],
    people: [],
  };
  const entry = (kind: 'expense' | 'expensePayment', body: object, state = 'waiting', id = 'a00000000000000000000001') =>
    ({ id, userId: 'asha', circleId: 'c', at: '', kind, state, body }) as OutboxEntry;
  const bill = { amount: 30000, category: 'MEDICINES', paidBy: 'asha', splitBetween: ['asha', 'ravi'], shares: null, date: '2026-12-05', note: null };

  it('counts in the total and in who owes whom', () => {
    const shown = withWaiting(month, [entry('expense', bill)]);
    expect([shown.total, shown.settle, shown.paidBy[0], shown.byCategory.length]).toEqual([40000, [{ from: 'ravi', to: 'asha', amount: 10000 }], { user: 'asha', amount: 30000 }, 2]);
    expect(shown.expenses[0]).toMatchObject({ kind: 'EXPENSE', waiting: true });
  });

  it('own parts and not shared', () => {
    const own = withWaiting(month, [entry('expense', { ...bill, shares: [{ user: 'asha', amount: 21000 }, { user: 'ravi', amount: 9000 }] })]);
    expect(own.settle).toEqual([{ from: 'ravi', to: 'asha', amount: 4000 }]);
    expect(withWaiting(month, [entry('expense', { ...bill, splitBetween: ['asha'] })]).settle).toEqual(month.settle);
  });

  it('a payment ends the debt, so nobody pays twice', () => {
    const shown = withWaiting(month, [entry('expensePayment', { from: 'asha', to: 'ravi', amount: 5000, date: '2026-12-06' })]);
    expect([shown.settle, shown.total]).toEqual([[], 10000]);
  });

  it('is not counted twice once the server has it, and not at all when refused', () => {
    const e = entry('expense', bill, 'sent');
    const saved = { ...month, expenses: [{ id: e.id } as never] };
    expect(withWaiting(saved, [e])).toBe(saved);
    expect(withWaiting({ ...month, month: '2026-11' }, [e]).settle).toEqual(month.settle);
    expect(withWaiting(month, [entry('expense', bill, 'failed')])).toBe(month);
  });

  it('equal parts are the same as on the server', () => {
    // Worked out with sharesOf in the backend (expense.util.js).
    expect(equalShares('a00000000000000000000001', 10000, ['c', 'a', 'b'])).toEqual([{ user: 'a', amount: 3300 }, { user: 'b', amount: 3400 }, { user: 'c', amount: 3300 }]);
    expect(equalShares('a000000000000000000000fe', 10001, ['c', 'a', 'b'])).toEqual([{ user: 'a', amount: 3334 }, { user: 'b', amount: 3333 }, { user: 'c', amount: 3334 }]);
    expect(settleWith([], [])).toEqual([]);
  });
});
