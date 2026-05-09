import { resolveLoan, resolveLoanOnSleep, takeLoan } from "../boss-loan";
import type { Loan, PlayState } from "../app-types";

/** Apply automatic repayment against `scratchTotal` when the vault can cover it. */
export function applyBossLoanAutoRepay(play: PlayState): void {
  const { balance, loan } = resolveLoan(play.scratchTotal, play.bossLoan);
  play.scratchTotal = balance;
  play.bossLoan = loan;
}

/** Boss collects on Sleep — may zero the vault if the player still owes. */
export function applyBossLoanSleepSettlement(play: PlayState): void {
  const { balance, loan } = resolveLoanOnSleep(play.scratchTotal, play.bossLoan);
  play.scratchTotal = balance;
  play.bossLoan = loan;
}

/**
 * Credit vault + activate loan. Returns false if blocked (already borrowed or bad amount).
 */
export function applyBossLoanTake(play: PlayState, amount: number): boolean {
  const next = takeLoan(play.bossLoan, amount);
  if (!next.ok) {
    return false;
  }

  play.bossLoan = next.loan;
  play.scratchTotal += next.loan.amount;
  applyBossLoanAutoRepay(play);
  return true;
}

export function cloneBossLoan(loan: Loan | null): Loan | null {
  return loan ? { ...loan } : null;
}
