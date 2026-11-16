import "server-only";

/**
 * Coins: the soft currency for buying cosmetics in the Shop.
 * Placeholder: no earning or spending yet, so every balance is 0. When the
 * Shop is built this becomes a stored balance (plus a ledger of coin events).
 */
export async function getCoinBalance(userId: string): Promise<number> {
  void userId;
  return 0;
}
