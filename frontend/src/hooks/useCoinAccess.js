// src/pages/hooks/useCoinAccess.js
import { useEffect, useMemo, useState } from 'react';

/**
 * Computes coin-derived access for the given user + eventId.
 * Re-evaluates every 30s so expiry windows are respected.
 *
 * Returns:
 *  - hasDiamondAccess
 *  - goldActiveForEvent
 *  - unusedCoins (list)
 *  - hasNoCoins (true when user has no active or unused coins)
 *  - canShowRedeemPrompt (true when a coin can be redeemed)
 *  - now (the ticking Date)
 */
export const useCoinAccess = (user, eventId) => {
  // Tick every 30s so coin expiry checks stay fresh
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  return useMemo(() => {
    const coins = user?.keys?.flatMap((k) => k.coin || []) || [];

    // Any active Diamond = global access
    const diamondActive = coins.find(
      (c) =>
        (c.type === 'diamond' || c.coinType === 'diamond') &&
        c.usedAt &&
        c.expiresAt &&
        new Date(c.expiresAt) > now
    );
    const hasDiamondAccess = !!diamondActive;

    // Event-scoped Gold coin
    const goldActiveForEvent = coins.find(
      (c) =>
        (c.type === 'gold' || !c.type || c.coinType === 'gold') &&
        String(c.usedForEventId || '') === String(eventId) &&
        c.expiresAt &&
        new Date(c.expiresAt) > now
    );

    // Unused inventories
    const unusedGold = coins.filter(
      (c) => (c.type === 'gold' || !c.type || c.coinType === 'gold') && !c.usedAt
    );
    const unusedDiamond = coins.filter(
      (c) => (c.type === 'diamond' || c.coinType === 'diamond') && !c.usedAt
    );

    // If diamond access is already active, prioritize diamond-only in selection
    const unusedCoins = hasDiamondAccess
      ? unusedDiamond
      : [...unusedDiamond, ...unusedGold];

    const hasNoCoins =
      unusedCoins.length === 0 && !goldActiveForEvent && !hasDiamondAccess;

    const canRedeemDiamond = unusedDiamond.length > 0 && !hasDiamondAccess;
    const canRedeemGold =
      unusedGold.length > 0 && !goldActiveForEvent && !hasDiamondAccess;

    const canShowRedeemPrompt = canRedeemDiamond || canRedeemGold;

    return {
      now,
      hasDiamondAccess,
      goldActiveForEvent,
      unusedCoins,
      hasNoCoins,
      canShowRedeemPrompt,
    };
  }, [user, eventId, now]);
};
