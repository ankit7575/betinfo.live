// src/pages/sections/OpeningBalance.jsx
import React, { useEffect } from 'react';
import { Form, InputGroup, Button } from 'react-bootstrap';
import './OpeningBalance.css';

const OpeningBalance = ({
  investmentAmount,
  setInvestmentAmount,
  investmentLoading,
  handleSubmit,
  amount, // current saved amount
}) => {
  // preload the input with the saved amount on mount
  useEffect(() => {
    if (amount != null) {
      setInvestmentAmount(amount);
    }
  }, [amount, setInvestmentAmount]);

  return (
    <div className="ob-container">
      <InputGroup className="ob-group" size="sm">
      <div className="ob-header">
        <h6 className="ob-title">Proposed Betting Amount</h6>
      </div>
        <Form.Control
          type="number"
          value={investmentAmount}
          onChange={(e) => setInvestmentAmount(+e.target.value)}
          disabled={investmentLoading}
          className="ob-input"
        />
        <Button
          variant="success"
          onClick={handleSubmit}
          disabled={investmentLoading}
          className="ob-btn"
        >
          {investmentLoading ? 'Saving…' : 'Save'}
        </Button>
      </InputGroup>
    </div>
  );
};

export default OpeningBalance;
