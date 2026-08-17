export interface TreasuryResult {
  valid: boolean;
  newBalance: number;
  errors: string[];
}

/** Validates and applies a treasury transaction. `amount` is signed:
 * positive for income (winnings, sales), negative for expenses
 * (purchases, inducements, staff). Spending beyond the current balance
 * is rejected. */
export function applyTreasuryTransaction(
  balance: number,
  amount: number,
): TreasuryResult {
  const newBalance = balance + amount;
  if (amount < 0 && newBalance < 0) {
    return {
      valid: false,
      newBalance: balance,
      errors: [
        `Insufficient funds: balance ${balance}, attempted spend ${-amount}`,
      ],
    };
  }
  return { valid: true, newBalance, errors: [] };
}

export function canAfford(balance: number, cost: number): boolean {
  return cost <= balance;
}

export type MatchOutcome = "WIN" | "DRAW" | "LOSS";

/** Standard post-match winnings. Real leagues vary this by fan factor; for
 * v1 we use a flat, admin-configurable-in-future base per outcome. */
export const BASE_WINNINGS: Record<MatchOutcome, number> = {
  WIN: 20_000,
  DRAW: 10_000,
  LOSS: 0,
};

export function computeMatchWinnings(outcome: MatchOutcome): number {
  return BASE_WINNINGS[outcome];
}

/** Applies a sequence of signed transactions in order, stopping (and
 * reporting) at the first one that would overdraw the balance. */
export function applyTransactionSequence(
  startingBalance: number,
  amounts: number[],
): TreasuryResult {
  let balance = startingBalance;
  for (const amount of amounts) {
    const result = applyTreasuryTransaction(balance, amount);
    if (!result.valid) {
      return { valid: false, newBalance: balance, errors: result.errors };
    }
    balance = result.newBalance;
  }
  return { valid: true, newBalance: balance, errors: [] };
}
