import type { Loan } from "./app-types";

/** Lump-sum repayment multiplier on borrowed principal (e.g. 100 → 150 due). */
export const BOSS_LOAN_REPAY_MULTIPLIER = 1.5;

export function computeBossLoanRepay(principal: number): number {
  const p = Math.floor(Number(principal));
  if (!Number.isFinite(p) || p < 1) {
    return 1;
  }
  return Math.max(1, Math.ceil(p * BOSS_LOAN_REPAY_MULTIPLIER));
}

/**
 * Start a loan if none active. Does not mutate balance — caller credits `scratchTotal` by `loan.amount`.
 */
export function takeLoan(
  existing: Loan | null,
  amount: number,
): { ok: true; loan: Loan } | { ok: false; reason: "already_active" | "invalid_amount" } {
  if (existing?.isActive) {
    return { ok: false, reason: "already_active" };
  }

  const principal = Math.floor(Number(amount));
  if (!Number.isFinite(principal) || principal < 1) {
    return { ok: false, reason: "invalid_amount" };
  }

  const repayAmount = computeBossLoanRepay(principal);
  return {
    ok: true,
    loan: {
      amount: principal,
      repayAmount,
      isActive: true,
    },
  };
}

export interface ResolveLoanResult {
  balance: number;
  /** Cleared when repaid; unchanged shape when nothing to do. */
  loan: Loan | null;
}

/**
 * Auto-collect when the vault can cover the full repayment (during normal play).
 */
export function resolveLoan(balance: number, loan: Loan | null): ResolveLoanResult {
  if (!loan?.isActive) {
    return { balance, loan };
  }

  if (balance >= loan.repayAmount) {
    return {
      balance: balance - loan.repayAmount,
      loan: null,
    };
  }

  return { balance, loan };
}

/**
 * Forced settlement at Sleep: deduct `repayAmount` from balance (floors at 0), then clear the loan.
 */
export function resolveLoanOnSleep(balance: number, loan: Loan | null): ResolveLoanResult {
  if (!loan?.isActive) {
    return { balance, loan };
  }

  return {
    balance: Math.max(0, balance - loan.repayAmount),
    loan: null,
  };
}
