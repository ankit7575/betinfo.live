// src/pages/sections/ViewTipAdminPanel.jsx
import React, { useState } from 'react';
import { Alert } from 'react-bootstrap';
import OpeningBalance from './OpeningBalance';
import BalanceDisplay from './BalanceDisplay';
import LiveTipsTable from './LiveTipsTable';
import IframeBox from './IframeBox';

/**
 * Admin / Superuser panel
 */
const ViewTipAdminPanel = ({ eventId, sportId, userOddsAndInvestment }) => {
  const [investmentAmount, setInvestmentAmount] = useState('');
  const [investmentLoading] = useState(false); // admin balance might be handled elsewhere

  const openingBalanceMissing = !(Number(userOddsAndInvestment?.openingbalance) > 0)
    && !(Number(investmentAmount) > 0);

  return (
    <div className="row">
      <div className="col-lg-8 col-md-8 col-sm-8 col-12">
        {openingBalanceMissing && (
          <Alert variant="warning" className="text-center">
            <strong>⚠️ Please add your Opening Balance for accurate profit/loss tracking.</strong>
          </Alert>
        )}

        <div className="row g-3">
          <div className="col-lg-8 col-md-8 col-sm-8 col-8">
            <OpeningBalance
              investmentAmount={investmentAmount}
              setInvestmentAmount={setInvestmentAmount}
              investmentLoading={investmentLoading}
              handleSubmit={(e) => e.preventDefault()} // pure display for admin
              amount={userOddsAndInvestment?.openingbalance}
            />
          </div>
          <div className="col-lg-4 col-md-4 col-sm-4 col-4">
            <BalanceDisplay amount={userOddsAndInvestment?.openingbalance} />
          </div>

          <div className="col-12">
            <LiveTipsTable eventId={eventId} />
          </div>
        </div>
      </div>

      <div className="col-lg-4 col-md-4 col-sm-4 col-12">
        {/* Admin “Live Box” + your extra IframeBox */}
        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <iframe
              title="Live Box (Admin)"
              src={`https://dpmatka.in/dcasino/score.php?matchId=${eventId}&sportid=${sportId}`}
              width="100%"
              height="400"
              frameBorder="0"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-forms"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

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

export default ViewTipAdminPanel;
