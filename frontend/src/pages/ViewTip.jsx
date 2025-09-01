import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Spinner, Alert, Button, Modal } from 'react-bootstrap';
import 'bootstrap/dist/css/bootstrap.min.css';
import './ViewTip.css';

import AppLayout from '../layout';
import Footer from '../components/Footer';

// Old UI sections retained
import OpeningBalance from './sections/OpeningBalance';
import BalanceDisplay from './sections/BalanceDisplay';
import IframeBox from './sections/IframeBox';
import LiveTipsTable from './sections/LiveTipsTable';

/* ===== NEW actions (replaces ../actions/matchaction) ===== */
import {
  getMatchById,
  getUserMatchOddsAndInvestment,
  userAddInvestment,
} from '../actions/matchAndOddsActions';

/* ===== coins & user ===== */
import { redeemCoinForAllMatches } from '../actions/coinAction';
import { loadUser } from '../actions/userAction';

const ViewTip = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // === URL params ===
  const eventId = searchParams.get('eventId') || '';
  const sportIdFromUrl = searchParams.get('sportId') || '1';

  // If eventId missing, go home (prevents loops)
  useEffect(() => {
    if (!eventId) navigate('/');
  }, [eventId, navigate]);

  // === Local UI state ===
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [iframeError, setIframeError] = useState(false);
  const [investmentAmount, setInvestmentAmount] = useState('');
  const [investmentLoading, setInvestmentLoading] = useState(false);
  const [transactionError, setTransactionError] = useState('');
  const [showCoinModal, setShowCoinModal] = useState(false);
  const [coinMessage, setCoinMessage] = useState('');
  const [redeemingCoin, setRedeemingCoin] = useState(false);

  // Tick for coin expiry checks (lighter interval)
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  /* ====================
   * Redux state (compatible with both old/new slices)
   * ==================== */
  const { matchSlice, userOddsInvestmentData, userState } = useSelector((state) => ({
    matchSlice: state.match || state.matchodds || {},
    userOddsInvestmentData: state.userMatchOddsInvestment?.data || null,
    userState: state.user || {},
  }));

  const { user, loading: userLoadingState } = userState;

  // Unify user odds + investment payload
  const userOddsAndInvestment =
    matchSlice.userOddsAndInvestment ||
    matchSlice.userMatchOddsAndInvestment ||
    userOddsInvestmentData ||
    null;

  const loadingMatch = Boolean(matchSlice.loading || matchSlice.loadingMatch);
  const loadingUserMatchOddsInvestment = Boolean(
    matchSlice.loadingUserMatchOddsInvestment
  );

  const isAdminOrSuperuser = user?.role === 'admin' || user?.role === 'superuser';
  const currentUserId = user?._id || null;

  const pageLoading = Boolean(
    loadingMatch || loadingUserMatchOddsInvestment || userLoadingState
  );

  /* ====================
   * Coin-derived state (old logic, cleaned up)
   * ==================== */
  const coinDerived = useMemo(() => {
    const coins = user?.keys?.flatMap((k) => k.coin || []) || [];

    const diamondActive = coins.find(
      (c) =>
        (c.type === 'diamond' || c.coinType === 'diamond') &&
        c.usedAt &&
        c.expiresAt &&
        new Date(c.expiresAt) > now
    );
    const hasDiamondAccess = !!diamondActive;

    const goldActiveForEvent = coins.find(
      (c) =>
        (c.type === 'gold' || !c.type || c.coinType === 'gold') &&
        String(c.usedForEventId || '') === String(eventId) &&
        c.expiresAt &&
        new Date(c.expiresAt) > now
    );

    const unusedGold = coins.filter(
      (c) => (c.type === 'gold' || !c.type || c.coinType === 'gold') && !c.usedAt
    );
    const unusedDiamond = coins.filter(
      (c) => (c.type === 'diamond' || c.coinType === 'diamond') && !c.usedAt
    );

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
      hasDiamondAccess,
      goldActiveForEvent,
      unusedCoins,
      hasNoCoins,
      canShowRedeemPrompt,
    };
  }, [user, now, eventId]);

  const {
    hasDiamondAccess,
    goldActiveForEvent: alreadyRedeemedGoldCoin,
    unusedCoins,
    hasNoCoins,
    canShowRedeemPrompt,
  } = coinDerived;

  /* ====================
   * Initial fetches (once per (eventId, user role/id))
   * ==================== */
  const lastFetchKeyRef = useRef(null);

  const fetchInitialData = useCallback(async () => {
    if (!eventId) return;
    const key = `${eventId}|${isAdminOrSuperuser ? 'admin' : (currentUserId || 'guest')}`;
    if (lastFetchKeyRef.current === key) return;
    lastFetchKeyRef.current = key;

    // Match snapshot; include userId to let backend tailor user-specific odds
    await dispatch(getMatchById(eventId, currentUserId ? { userId: currentUserId } : undefined));

    // Coin-gated odds/investment uses req.user; call only after user is present
    if (user) {
      await dispatch(getUserMatchOddsAndInvestment(eventId));
    }
  }, [dispatch, eventId, user, currentUserId, isAdminOrSuperuser]);

  // Ensure user is loaded once
  useEffect(() => {
    if (!user && !userLoadingState) {
      dispatch(loadUser());
    }
  }, [dispatch, user, userLoadingState]);

  // Fire initial fetch when (eventId, user) known
  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  /* ====================
   * Investment submit (unchanged UI contract)
   * ==================== */
  const handleInvestmentSubmit = async (e) => {
    e.preventDefault();
    const amt = Number(investmentAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;

    setTransactionError('');
    setInvestmentLoading(true);
    try {
      await dispatch(userAddInvestment(eventId, amt));
      await dispatch(getUserMatchOddsAndInvestment(eventId));
      if (currentUserId) {
        await dispatch(getMatchById(eventId, { userId: currentUserId }));
      } else {
        await dispatch(getMatchById(eventId));
      }
      setInvestmentAmount('');
    } catch (err) {
      setTransactionError('⚠️ Transaction failed: ' + (err?.message || 'Please try again.'));
    } finally {
      setInvestmentLoading(false);
    }
  };

  /* ====================
   * Opening Balance banner
   * ==================== */
  const openingBalanceMissing = useMemo(() => {
    const fromStore = Number(userOddsAndInvestment?.openingbalance) > 0;
    const fromInput = Number(investmentAmount) > 0; // hide as soon as user types
    return !(fromStore || fromInput);
  }, [userOddsAndInvestment?.openingbalance, investmentAmount]);

  /* ====================
   * Redeem flow
   * ==================== */
  const handleRedeemClick = () => {
    setCoinMessage('');
    setShowCoinModal(true);
  };

  const handleSelectCoinToRedeem = async (coinId) => {
    setRedeemingCoin(true);
    setCoinMessage('');
    try {
      await dispatch(redeemCoinForAllMatches(coinId, eventId));
      setCoinMessage('Coin redeemed successfully! Access granted.');
      setShowCoinModal(false);
      await dispatch(loadUser());
      await dispatch(getUserMatchOddsAndInvestment(eventId));
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        (typeof error === 'string' ? error : 'Failed to redeem coin. Please try again.');
      setCoinMessage(`Error: ${msg}`);
    } finally {
      setRedeemingCoin(false);
    }
  };

  /* ====================
   * Global loading UI
   * ==================== */
  if (pageLoading) {
    return (
      <div className="text-center my-4">
        <Spinner animation="border" variant="primary" />
      </div>
    );
  }

  /* ==========================
   * ADMIN / SUPERUSER UI (old layout preserved)
   * ========================== */
  if (isAdminOrSuperuser) {
    return (
      <>
        <AppLayout />
        <div className="container-fluid mt-5">
          <div className="row">
            <div className="col-lg-8 col-md-8 col-sm-8 col-12">
              {openingBalanceMissing && (
                <Alert variant="warning" className="text-center">
                  <strong>⚠️ Please add your Opening Balance for accurate profit/loss tracking.</strong>
                </Alert>
              )}

              <div className="row">
                <div className='col-lg-6 col-md-6 col-sm-6 col-12'>
                  <OpeningBalance
                    investmentAmount={investmentAmount}
                    setInvestmentAmount={setInvestmentAmount}
                    investmentLoading={investmentLoading}
                    handleSubmit={handleInvestmentSubmit}
                    amount={userOddsAndInvestment?.openingbalance}
                  />
                </div>
                <div className='col-lg-6 col-md-6 col-sm-6 col-12'>
                  <BalanceDisplay amount={userOddsAndInvestment?.openingbalance} />
                </div>

                <div className='col-lg-12 col-md-12 col-12'>
                  <LiveTipsTable eventId={eventId} />
                </div>
              </div>
            </div>

            <div className="col-lg-4 col-md-4 col-sm-4 col-12">
              {/* Replaces old <ScoreboardCard/> with live iframe (admin) */}
              {eventId && (
                <div className="card shadow-sm mb-4">
                  <div className="card-body">
                    {!iframeError ? (
                      <div className="embed-responsive embed-responsive-16by9 position-relative">
                        {!iframeLoaded && (
                          <div
                            className="position-absolute w-100 h-100 d-flex align-items-center justify-content-center"
                            style={{ background: '#f8f9fa', zIndex: 10 }}
                          >
                            <span>Loading Live Box...</span>
                          </div>
                        )}
                        <iframe
                          title="Live Box (Admin)"
                          src={`https://dpmatka.in/dcasino/score.php?matchId=${eventId}&sportid=${sportIdFromUrl}`}
                          width="100%"
                          height="400"
                          frameBorder="0"
                          allowFullScreen
                          sandbox="allow-scripts allow-same-origin allow-forms"
                          referrerPolicy="no-referrer"
                          onLoad={() => setIframeLoaded(true)}
                          onError={() => setIframeError(true)}
                        />
                      </div>
                    ) : (
                      <div className="alert alert-warning mt-3">⚠️ Match will be coming soon.</div>
                    )}
                  </div>
                </div>
              )}

              <IframeBox
                eventId={eventId}
                iframeLoaded={iframeLoaded}
                setIframeLoaded={setIframeLoaded}
                iframeError={iframeError}
                setIframeError={setIframeError}
                sportId={sportIdFromUrl}
              />
            </div>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  /* ====================
   * USER UI (old layout preserved)
   * ==================== */
  return (
    <>
      <AppLayout />
      <div className="container-fluid mt-5">
        <div className="row">
          {/* Alerts */}
          {!hasDiamondAccess &&
            !alreadyRedeemedGoldCoin &&
            Array.isArray(user?.transactions) &&
            user.transactions.some((tx) => tx.status?.toLowerCase() === 'pending') && (
              <Alert variant="danger" className="text-center">
                <strong>⏳ Your transaction is under review.</strong><br />
                You will receive coins once it is verified by our team.
              </Alert>
            )}

          {transactionError && (
            <Alert variant="danger" className="text-center">{transactionError}</Alert>
          )}

          {!hasDiamondAccess && !alreadyRedeemedGoldCoin && hasNoCoins && (
            <Alert variant="warning" className="text-center">
              <strong>⚠️ No Coins Available!</strong><br />
              Please wait if you have made a transaction.<br />
              If not, please purchase coins to continue.
              <div className="mt-3">
                <Button variant="primary" onClick={() => navigate('/payment')}>
                  Buy Coins
                </Button>
              </div>
            </Alert>
          )}

          {canShowRedeemPrompt && (
            <>
              <Alert variant="info" className="text-center">
                <strong>
                  You have coins!<br />
                  Please redeem your coin to activate access.
                </strong>
              </Alert>
              <div className="mt-3 pb-3 center">
                <Button
                  variant="primary"
                  onClick={handleRedeemClick}
                  disabled={unusedCoins.length === 0}
                >
                  Redeem Coin
                </Button>
              </div>
              {coinMessage && (
                <div
                  className="mt-2 text-center"
                  style={{ color: coinMessage.startsWith('Error') ? 'red' : 'green' }}
                >
                  {coinMessage}
                </div>
              )}
            </>
          )}

          {openingBalanceMissing && (
            <Alert variant="warning" className="text-center">
              <strong>⚠️ Please add your Opening Balance to proceed.</strong>
            </Alert>
          )}

          {/* Main Column */}
          <div className="col-lg-8 col-md-8 col-sm-8 col-12">
            {/* Coin selection Modal */}
            <Modal show={showCoinModal} onHide={() => setShowCoinModal(false)} centered>
              <Modal.Header closeButton>
                <Modal.Title>Select a Coin to Redeem</Modal.Title>
              </Modal.Header>
              <Modal.Body>
                {unusedCoins.length === 0 ? (
                  <p>No unused coins available.</p>
                ) : (
                  <ul style={{ listStyle: 'none', padding: 0 }}>
                    {unusedCoins.map((coin) => {
                      const isDiamond = coin.type === 'diamond' || coin.coinType === 'diamond';
                      // If diamond already active, don't allow selecting gold here
                      if (hasDiamondAccess && !isDiamond) return null;
                      return (
                        <li key={coin.id || coin._id} style={{ marginBottom: 12 }}>
                          <Button
                            variant={isDiamond ? 'info' : 'success'}
                            className="w-100"
                            disabled={redeemingCoin}
                            onClick={() => handleSelectCoinToRedeem(coin.id || coin._id)}
                          >
                            {isDiamond ? '💎 ' : ''}
                            {coin.shareableCode || coin.id || coin._id}
                            {isDiamond ? ' (Diamond)' : ' (Gold)'}
                            {coin.expiresAt && (
                              <span style={{ fontSize: '0.85em', color: '#555', marginLeft: 8 }}>
                                {'Expires: '}
                                {new Date(coin.expiresAt).toLocaleString()}
                              </span>
                            )}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {coinMessage && (
                  <div
                    className="mt-2 text-center"
                    style={{ color: coinMessage.startsWith('Error') ? 'red' : 'green' }}
                  >
                    {coinMessage}
                  </div>
                )}
              </Modal.Body>
            </Modal>

            {/* Opening Balance + Live Tips (gated by coin) */}
            <div className="row">
              <div className='col-lg-6 col-md-6 col-sm-6 col-12'>
                <OpeningBalance
                  investmentAmount={investmentAmount}
                  setInvestmentAmount={setInvestmentAmount}
                  investmentLoading={investmentLoading}
                  handleSubmit={handleInvestmentSubmit}
                  amount={userOddsAndInvestment?.openingbalance}
                />
              </div>
              <div className='col-lg-6 col-md-6 col-sm-6 col-12'>
                <BalanceDisplay amount={userOddsAndInvestment?.openingbalance} />
              </div>

              {(alreadyRedeemedGoldCoin || hasDiamondAccess) && (
                <div className='col-lg-12 col-md-12 col-12'>
                  <LiveTipsTable eventId={eventId} />
                </div>
              )}
            </div>
          </div>

          {/* Sidebar Column (old right pane preserved) */}
          <div className="col-lg-4 col-md-4 col-sm-4 col-12">
            {/* Replaces old <ScoreboardCard/> with live iframe (user) */}
            {eventId && (
              <div className="card shadow-sm mb-4">
                <div className="card-body">
                  {!iframeError ? (
                    <div className="embed-responsive embed-responsive-16by9 position-relative">
                      {!iframeLoaded && (
                        <div
                          className="position-absolute w-100 h-100 d-flex align-items-center justify-content-center"
                          style={{ background: '#f8f9fa', zIndex: 10 }}
                        >
                          <span>Loading Live Box...</span>
                        </div>
                      )}
                      <iframe
                        title="Live Box"
                        src={`https://trovetown.co/score/sportRadar/?eventId=${eventId}`}
                        width="100%"
                        height="400"
                        frameBorder="0"
                        allowFullScreen
                        sandbox="allow-scripts allow-same-origin allow-forms"
                        referrerPolicy="no-referrer"
                        onLoad={() => setIframeLoaded(true)}
                        onError={() => setIframeError(true)}
                      />
                    </div>
                  ) : (
                    <div className="alert alert-warning mt-3">⚠️ Match will be coming soon.</div>
                  )}
                </div>
              </div>
            )}

            <IframeBox
              eventId={eventId}
              iframeLoaded={iframeLoaded}
              setIframeLoaded={setIframeLoaded}
              iframeError={iframeError}
              setIframeError={setIframeError}
              sportId={sportIdFromUrl}
            />
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default ViewTip;
