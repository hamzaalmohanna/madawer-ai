
export interface UserProfile {
  id: string;
  name: string;
  avatar: string;
  defaultSalary: number;
}

export interface Commitment {
  id: string;
  category: string;
  item: string;
  amount: number;
  notes: string;
  isEstimated: boolean;
}

export interface BonusItem {
  id: string;
  name: string;
  amount: number;
}

export interface LumpSumExpense {
  id: string;
  name: string;
  amount: number;
  occurrence: string;
}

export interface DebtTransaction {
  id: string;
  date: string;
  amount: number;
  description: string;
  type: 'debtor' | 'creditor'; // debtor: someone owes me (مدين لي), creditor: I owe someone (دائن لي)
  isSettled: boolean;
}

export type TransactionCategory = 'personal' | 'kids' | 'grocery' | 'petrol' | 'laundry' | 'supplements' | 'fixed';

export interface Transaction {
  id: string;
  date: string;
  amount: number;
  description: string;
  category: string;
  budgetItemId?: string;
}
