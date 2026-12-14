import { describe, expect, it } from 'vitest';
import { byCategory, totals } from './budget.service.js';

const line = (type: 'income' | 'expense', planned: boolean, category: string, amount: number) => ({
  type,
  planned,
  category,
  amount,
});

describe('budget maths', () => {
  it('totals income, expense and balance', () => {
    expect(totals([line('income', false, 'Fees', 5000), line('expense', false, 'Food', 3500)])).toEqual({
      income: 5000,
      expense: 3500,
      balance: 1500,
    });
  });

  it('matches planned and actual lines by category, ignoring case and spaces', () => {
    const rows = byCategory([
      line('expense', false, 'food ', 1200),
      line('expense', true, 'Food', 1000),
      line('expense', false, 'Food', 300),
      line('income', true, 'Food', 50), // same name, other type: its own row
      line('expense', false, 'Transport', 400), // not planned
    ]);
    expect(rows.find((r) => r.category === 'Food' && r.type === 'expense')).toEqual({
      type: 'expense',
      category: 'Food',
      planned: 1000,
      actual: 1500,
    });
    expect(rows.find((r) => r.category === 'Transport')).toEqual({
      type: 'expense',
      category: 'Transport',
      planned: 0,
      actual: 400,
    });
    expect(rows).toHaveLength(3);
  });
});
