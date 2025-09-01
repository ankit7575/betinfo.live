// src/pages/sections/ViewTipUserPanel.jsx
import React, { useState } from 'react';
import { Alert, Button, Modal } from 'react-bootstrap';
import { useDispatch } from 'react-redux';

import OpeningBalance from './OpeningBalance';
import BalanceDisplay from './BalanceDisplay';
import LiveTipsTable from './LiveTipsTable';
import IframeBox from './IframeBox';

import { userAddInvestment } from '../../actions/matchAndOddsActions';
import { loadUser } from '../../actions/userAction';
import { redeemCoinForAllMatches } from '../../actions/coinAction';
import { getMatchById, getUserMatchOddsAndInvestment } from '../../actions/matchAndOddsActions';

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

const ViewTipUserPanel = ({
  eventId,
  sportId,
  user,
  
  userOddsAndInvestment,
  coin, // from useCoinAccess
}) => {
  const dispatch = useDispatch();

  const {
    hasDiamondAccess,
    goldActiveForEvent,
    unusedCoins,
    hasNoCoins,
    canShowRedeemPrompt,
  } = coin;

  // Local UI
  const [investmentAmount, setInvestmentAmount] = useState('');
  const [investmentLoading, setInvestmentLoading] = useState(false);
  const [transactionError, setTransactionError] = useState('');

  const [showCoinModal, setShowCoinModal] = useState(false);
  const [coinMessage, setCoinMessage] = useState('');
  const [redeemingCoin, setRedeemingCoin] = useState(false);

  // Opening balance banner visibility
  const openingBalanceMissing = !(Number(userOddsAndInvestment?.openingbalance) > 0)
    && !(Number(investmentAmount) > 0);

  // Submit opening balance (investment)
  const handleInvestmentSubmit = async (e) => {
    e.preventDefault();
    const amt = Number(investmentAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;

    setTransactionError('');
    setInvestmentLoading(true);
    try {
      await dispatch(userAddInvestment(eventId, amt));
      await dispatch(getUserMatchOddsAndInvestment(eventId));
      await dispatch(getMatchById(eventId, user?._id ? { userId: user._id } : undefined));
      setInvestmentAmount('');
    } catch (err) {
      setTransactionError(
        '⚠️ Transaction failed: ' + (err?.message || 'Please try again.')
      );
    } finally {
      setInvestmentLoading(false);
    }
  };

  // Redeem flow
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
      // little wait for backend propagation then refresh odds
      await sleep(200);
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

  const canSeeTips = Boolean(goldActiveForEvent || hasDiamondAccess);

  return (
    <div className="row">
      {/* Alerts (top) */}
      {!hasDiamondAccess &&
        !goldActiveForEvent &&
        Array.isArray(user?.transactions) &&
        user.transactions.some((tx) => tx.status?.toLowerCase() === 'pending') && (
          <Alert variant="danger" className="text-center">
            <strong>⏳ Your transaction is under review.</strong>
            <br />
            You will receive coins once it is verified by our team.
          </Alert>
        )}

      {transactionError && (
        <Alert variant="danger" className="text-center">{transactionError}</Alert>
      )}

      {!hasDiamondAccess && !goldActiveForEvent && hasNoCoins && (
        <Alert variant="warning" className="text-center">
          <strong>⚠️ No Coins Available!</strong>
          <br />
          Please wait if you have made a transaction.
          <br />
          If not, please purchase coins to continue.
          <div className="mt-3">
            <Button variant="primary" onClick={() => window.location.assign('/payment')}>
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

      {/* Main + Sidebar */}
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
                {unusedCoins.map((coinItem) => {
                  const isDiamond =
                    coinItem.type === 'diamond' || coinItem.coinType === 'diamond';
                  return (
                    <li key={coinItem.id || coinItem._id} style={{ marginBottom: 12 }}>
                      <Button
                        variant={isDiamond ? 'info' : 'success'}
                        className="w-100"
                        disabled={redeemingCoin}
                        onClick={() => handleSelectCoinToRedeem(coinItem.id || coinItem._id)}
                      >
                        {isDiamond ? '💎 ' : ''}
                        {coinItem.shareableCode || coinItem.id || coinItem._id}
                        {isDiamond ? ' (Diamond)' : ' (Gold)'}
                        {coinItem.expiresAt && (
                          <span style={{ fontSize: '0.85em', color: '#555', marginLeft: 8 }}>
                            {'Expires: '}
                            {new Date(coinItem.expiresAt).toLocaleString()}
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

        {/* Opening balance + Live tips (gated by coin) */}
        <div className="row g-3">
          <div className="col-lg-8 col-md-8 col-sm-8 col-8">
            <OpeningBalance
              investmentAmount={investmentAmount}
              setInvestmentAmount={setInvestmentAmount}
              investmentLoading={investmentLoading}
              handleSubmit={handleInvestmentSubmit}
              amount={userOddsAndInvestment?.openingbalance}
            />
          </div>
          <div className="col-lg-4 col-md-4 col-sm-4 col-4">
            <BalanceDisplay amount={userOddsAndInvestment?.openingbalance} />
          </div>

          {canSeeTips && (
            <div className="col-12">
              <LiveTipsTable eventId={eventId} />
            </div>
          )}
        </div>
      </div>

      {/* Sidebar */}
      <div className="col-lg-4 col-md-4 col-sm-4 col-12">
        {/* Live Box */}
        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <iframe
              title="Live Box"
              src={`https://trovetown.co/score/sportRadar/?eventId=${eventId}`}
              width="100%"
              height="400"
              frameBorder="0"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-forms"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        {/* Your extra box */}
        <IframeBox
          eventId={eventId}
          iframeLoaded={false}
          setIframeLoaded={() => {}}
          iframeError={false}
          setIframeError={() => {}}
          sportId={sportId}
        />
      </div>
    </div>
  );
};

export default ViewTipUserPanel;
