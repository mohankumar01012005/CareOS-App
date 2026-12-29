import { apiRequest } from './client';

/** What the care costs (`/api/care-circles/:circleId/expenses`). Family and patient only. Amounts are whole paise. */

export const EXPENSE_CATEGORIES = ['MEDICINES', 'TESTS', 'DOCTOR', 'HELPER', 'TRAVEL', 'OTHER'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type ExpensePerson = { id: string; name: string; profilePhoto: string | null; /** In the family now. */ active: boolean; isPatient: boolean };

export type Share = { user: string; amount: number };

export type Expense = {
  id: string;
  /** PAYMENT: `paidBy` gave this money back to the one person in `shares`. */
  kind: 'EXPENSE' | 'PAYMENT';
  amount: number;
  category: ExpenseCategory | null;
  /** User id; the names are in `people`. */
  paidBy: string;
  shares: Share[];
  /** False: own parts, like 70 / 30. */
  equalParts?: boolean;
  /** YYYY-MM-DD */
  date: string;
  note: string | null;
  /** Photo of the bill; the id is new for each photo. */
  bill: { id: string } | null;
  createdBy: string;
  editVersion: number;
  /** Still on this phone, not on the server yet. */
  waiting?: boolean;
};

export type Settlement = { from: string; to: string; amount: number };

export type ExpenseMonth = {
  month: string;
  /** Month of the oldest entry. */
  firstMonth: string;
  /** Spent in this month, without money given back. */
  total: number;
  byCategory: { category: ExpenseCategory; amount: number }[];
  paidBy: { user: string; amount: number }[];
  /** Who gives whom how much, from all months together. */
  settle: Settlement[];
  expenses: Expense[];
  people: ExpensePerson[];
};

export type ExpenseInput = {
  amount: number;
  category: ExpenseCategory;
  paidBy: string;
  /** Equal parts for these people; only the payer = not shared. */
  splitBetween: string[];
  /** Own parts instead, together exactly `amount`. */
  shares: Share[] | null;
  date: string;
  note: string | null;
};
export type OneExpense = { expense: Expense; people: ExpensePerson[] };

const base = (circleId: string) => `/api/care-circles/${circleId}/expenses`;

export function getExpenseMonth(circleId: string, month: string) {
  return apiRequest<ExpenseMonth>(`${base(circleId)}?month=${month}`);
}

export function getExpense(circleId: string, id: string) {
  return apiRequest<OneExpense>(`${base(circleId)}/${id}`);
}

/** `id` is made on the phone, so an expense whose reply was lost is not saved twice. */
export function createExpense(circleId: string, body: ExpenseInput & { id: string }) {
  return apiRequest<OneExpense>(base(circleId), { method: 'POST', body });
}

export function updateExpense(circleId: string, id: string, body: ExpenseInput & { editVersion: number }) {
  return apiRequest<OneExpense>(`${base(circleId)}/${id}`, { method: 'PATCH', body });
}

export function deleteExpense(circleId: string, id: string) {
  return apiRequest<unknown>(`${base(circleId)}/${id}`, { method: 'DELETE' });
}

/** `from` gave this money back to `to`. */
export function savePayment(circleId: string, body: Settlement & { id: string; date: string }) {
  return apiRequest<OneExpense>(`${base(circleId)}/payments`, { method: 'POST', body });
}

export function saveBill(circleId: string, id: string, uri: string) {
  const form = new FormData();
  // React Native's FormData takes { uri, name, type } for files (sent via XHR in client.ts).
  form.append('file', { uri, name: 'bill.jpg', type: 'image/jpeg' } as unknown as Blob);
  return apiRequest<OneExpense>(`${base(circleId)}/${id}/bill`, { method: 'POST', body: form, timeoutMs: 120_000 });
}

export function removeBill(circleId: string, id: string) {
  return apiRequest<OneExpense>(`${base(circleId)}/${id}/bill`, { method: 'DELETE' });
}

/** A link that works for 15 minutes. */
export function getBillLink(circleId: string, id: string) {
  return apiRequest<{ url: string }>(`${base(circleId)}/${id}/bill`);
}
