import type { PaymentMethod } from '../types';

export interface PaymentAccount {
  label: string;
  accountName: string;
  accountNumber: string;
}

// TODO: replace these placeholders with the store's real accounts.
export const PAYMENT_ACCOUNTS = {
  gcash: {
    label: 'GCash',
    accountName: 'Trisha Beatrice Ordas',
    accountNumber: '0939 184 2939',
  },
  bank: {
    label: 'BPI',
    accountName: 'Ria Alcoba',
    accountNumber: 'SA 9199265854',
  },
} as const;

// Letters, digits and dashes, 6-30 characters (spaces are stripped before checking)
export const REF_PATTERN = /^[A-Za-z0-9-]{6,30}$/;
// GCash Ref Nos. are 13 digits. Check a real receipt and change this if yours differ.
export const GCASH_REF_LENGTH = 13;

export interface RefRule {
  sanitize: (raw: string) => string; // runs on every keystroke and paste
  minLength: number;
  maxLength: number;
  keyboard: 'number-pad' | 'default';
  placeholder: string;
  hint: string;
}

export const REF_RULES: Record<Exclude<PaymentMethod, 'counter'>, RefRule> = {
  gcash: {
    sanitize: (s) => s.replace(/\D/g, '').slice(0, GCASH_REF_LENGTH),
    minLength: GCASH_REF_LENGTH,
    maxLength: GCASH_REF_LENGTH,
    keyboard: 'number-pad',
    placeholder: `${GCASH_REF_LENGTH}-digit reference no.`,
    hint: `Digits only, ${GCASH_REF_LENGTH} numbers from your GCash receipt.`,
  },
  bank: {
    sanitize: (s) => s.replace(/[^A-Za-z0-9-]/g, '').toUpperCase().slice(0, 30),
    minLength: 6,
    maxLength: 30,
    keyboard: 'default',
    placeholder: 'Reference no. from your receipt',
    hint: 'Letters and numbers, 6 to 30 characters.',
  },
};