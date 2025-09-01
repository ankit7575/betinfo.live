// src/pages/hooks/useViewTipBootstrap.js
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { loadUser } from '../actions/userAction';
import {
  getMatchById,
  getUserMatchOddsAndInvestment,
} from '../actions/matchAndOddsActions';

/**
 * Bootstraps ViewTip data:
 * - Ensures user is loaded
 * - Fetches match snapshot (with userId when available)
 * - Fetches user odds & investment (coin-gated payload) once user is known
 *
 * Returns: user, loading flags, unified userOddsAndInvestment, isAdmin flag, etc.
 */
export const useViewTipBootstrap = ({ eventId }) => {
  const dispatch = useDispatch();

  // Single, unconditional selector keeps re-renders predictable.
  const {
    matchSlice,
    userOddsInvestmentData,
    userState,
  } = useSelector((state) => ({
    matchSlice: state.match || state.matchodds || {},
    userOddsInvestmentData: state.userMatchOddsInvestment?.data || null,
    userState: state.user || {},
  }));

  const { user, loading: userLoadingState } = userState;

  // Normalize user odds+investment from any slice location
  const userOddsAndInvestment =
    matchSlice.userOddsAndInvestment ||
    matchSlice.userMatchOddsAndInvestment ||
    userOddsInvestmentData ||
    null;

  const loadingMatch = Boolean(matchSlice.loading || matchSlice.loadingMatch);
  const loadingUserMatchOddsInvestment = Boolean(
    matchSlice.loadingUserMatchOddsInvestment
  );

  const isAdminOrSuperuser =
    user?.role === 'admin' || user?.role === 'superuser';
  const currentUserId = user?._id || null;

  const pageLoading = Boolean(
    loadingMatch || loadingUserMatchOddsInvestment || userLoadingState
  );

  // Ensure user is loaded exactly once on entry
  useEffect(() => {
    if (!user && !userLoadingState) {
      dispatch(loadUser());
    }
  }, [dispatch, user, userLoadingState]);

  // Debounced “fetch once” by (eventId + role/userId)
  const lastFetchKeyRef = useRef(null);
  const fetchMatchAndOddsOnce = useCallback(async () => {
    if (!eventId) return;

    // Build a key so we only fetch once per identity+event combo
    const key = `${eventId}|${isAdminOrSuperuser ? 'admin' : (currentUserId || 'guest')}`;
    if (lastFetchKeyRef.current === key) return;
    lastFetchKeyRef.current = key;

    // 1) Match snapshot (include userId to pre-filter userOwnOdds server-side)
    await dispatch(
      getMatchById(
        eventId,
        currentUserId ? { userId: currentUserId } : undefined
      )
    );

    // 2) Coin-gated payload (only once user is known)
    if (user) {
      await dispatch(getUserMatchOddsAndInvestment(eventId));
    }
  }, [dispatch, eventId, user, currentUserId, isAdminOrSuperuser]);

  useEffect(() => {
    fetchMatchAndOddsOnce();
  }, [fetchMatchAndOddsOnce]);

  // Expose a stable object to callers
  return useMemo(
    () => ({
      user,
      userLoadingState,
      matchSlice,
      userOddsAndInvestment,
      isAdminOrSuperuser,
      pageLoading,
    }),
    [
      user,
      userLoadingState,
      matchSlice,
      userOddsAndInvestment,
      isAdminOrSuperuser,
      pageLoading,
    ]
  );
};
