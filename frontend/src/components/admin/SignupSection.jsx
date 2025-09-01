import React, { useEffect, useState, useRef } from 'react';
import { useNavigate }        from 'react-router-dom';
import { useDispatch }        from 'react-redux';
import {
  register,
  verifySignupOTP,
  resendSignupOTP
} from '../../actions/userAction.js';
import { FaEye, FaEyeSlash }  from 'react-icons/fa';
import styles from './SignupSection.module.css';

const SignupSection = () => {
  const navigate  = useNavigate();
  const dispatch  = useDispatch();

  // Step control: 1 = initial form, 2 = OTP form
  const [step, setStep] = useState(1);
  const TERMS_URL = "/terms";
  const DISCLAIMER_URL = "/disclaimer";

  // Form fields
  const [name,         setName]         = useState('');
  const [email,        setEmail]        = useState('');
  const [password,     setPassword]     = useState('');
  const [countryCode,  setCountryCode]  = useState('+1');
  const [phoneNumber,  setPhoneNumber]  = useState('');
  const [pincode,      setPincode]      = useState('');

  // OTP
  const [otp, setOtp] = useState('');

  // UI state
  const [errorMsg,      setErrorMsg]      = useState('');
  const [successMsg,    setSuccessMsg]    = useState('');
  const [showPassword,  setShowPassword]  = useState(false);

  // Agreements
  const [ageConfirmed,      setAgeConfirmed]      = useState(false);
  const [termsAgreed,       setTermsAgreed]       = useState(false);
  const [disclaimerAgreed,  setDisclaimerAgreed]  = useState(false);

  // Resend timer
  const [secondsLeft, setSecondsLeft] = useState(0);
  const countdownRef = useRef(null);

  // Cleanup on unmount
  useEffect(() => () => clearInterval(countdownRef.current), []);

  // Start 60s countdown
  const startResendTimer = () => {
    setSecondsLeft(60);
    countdownRef.current = setInterval(() => {
      setSecondsLeft(sec => {
        if (sec <= 1) {
          clearInterval(countdownRef.current);
          return 0;
        }
        return sec - 1;
      });
    }, 1000);
  };

  // Basic validation for Step 1
  const validateSignup = () => {
    if (!name || !email || !password || !countryCode || !phoneNumber || !pincode) {
      return 'All fields are required';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Invalid email';
    }
    if (password.length < 6) {
      return 'Password must be ≥6 chars';
    }
    if (!/^\+\d{1,4}$/.test(countryCode)) {
      return 'Country code like +1 or +91';
    }
    if (!/^\d{7,13}$/.test(phoneNumber)) {
      return 'Phone must be 7–13 digits';
    }
    if (!/^\d{6}$/.test(pincode)) {
      return 'Pincode must be 6 digits';
    }
    if (!ageConfirmed || !termsAgreed || !disclaimerAgreed) {
      return 'Accept all agreements';
    }
    return null;
  };

  // Handle Step 1 submit
  const handleSignup = async e => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const err = validateSignup();
    if (err) {
      setErrorMsg(err);
      return;
    }

    const fullMobile = countryCode + phoneNumber;
    try {
      await dispatch(register({ name, email, password, whatsappNumber: fullMobile, pincode }));
      setSuccessMsg('OTP sent! Check your WhatsApp.');
      startResendTimer();
      setStep(2);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // Handle OTP verify (Step 2)
  const handleVerify = async e => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!/^\d{6}$/.test(otp)) {
      setErrorMsg('Enter 6-digit code');
      return;
    }

    const fullMobile = countryCode + phoneNumber;
    try {
      await dispatch(verifySignupOTP(fullMobile, otp));
      setSuccessMsg('Verified! Redirecting…');
      setTimeout(() => {
        navigate('/', { replace: true });
        window.location.reload();
      }, 1500);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // Resend OTP action
  const handleResend = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    const fullMobile = countryCode + phoneNumber;
    try {
      await dispatch(resendSignupOTP(fullMobile));
      setSuccessMsg('OTP resent!');
      startResendTimer();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  return (
    <div className={styles.container}>
      {step === 1 ? (
        <form className={styles.box} onSubmit={handleSignup}>
          <h2>Create Account</h2>
          {errorMsg   && <p className={styles.error}>{errorMsg}</p>}
          {successMsg && <p className={styles.success}>{successMsg}</p>}

          <input
            className={styles.input}
            placeholder="Name"
            value={name}
            onChange={e => setName(e.target.value)}
          />

          <input
            className={styles.input}
            placeholder="Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />

          <div className={styles.passwordWrapper}>
            <input
              className={styles.input}
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
            <button
              type="button"
              className={styles.eyeBtn}
              onClick={() => setShowPassword(s => !s)}
            >
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          </div>

          <div className={styles.row}>
            <input
              className={styles.countryCode}
              placeholder="+Country"
              value={countryCode}
              onChange={e =>
                setCountryCode(
                  e.target.value.replace(/[^+\d]/g, '').slice(0, 5)
                )
              }
            />
            <input
              className={styles.input}
              style={{ flex: 1 }}
              placeholder="WhatsApp number"
              value={phoneNumber}
              onChange={e =>
                setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 13))
              }
            />
          </div>

          <input
            className={styles.input}
            placeholder="Pincode (6 digits)"
            maxLength={6}
            value={pincode}
            onChange={e =>
              setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
            }
          />

          {/* Agreements */}
          <div className={styles.agreementSection}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={e => setAgeConfirmed(e.target.checked)}
              />
              &nbsp;I confirm that I am 18 years of age or older.
            </label>
          </div>
          <div className={styles.agreementSection}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={termsAgreed}
                onChange={e => setTermsAgreed(e.target.checked)}
              />
              &nbsp;I agree to the&nbsp;
              <a
                href={TERMS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.link}
              >
                Terms & Conditions
              </a>
            </label>
            <div className={styles.termsText}>
              <small>
                By using BetInfo.Live, you agree to our Terms & Conditions.
                <br />
                <strong>You must be 18+ and betting is at your own risk.</strong>
              </small>
            </div>
          </div>
          <div className={styles.agreementSection}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={disclaimerAgreed}
                onChange={e => setDisclaimerAgreed(e.target.checked)}
              />
              &nbsp;I acknowledge and accept the&nbsp;
              <a
                href={DISCLAIMER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.link}
              >
                Disclaimer
              </a>
            </label>
            <div className={styles.termsText}>
              <small>
                BetInfo.Live provides insights for informational purposes only.
                <br />
                We do not guarantee results or accuracy. All betting is at your own risk.
              </small>
            </div>
          </div>

          <button type="submit" className={styles.primaryBtn}>
            Send OTP
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => navigate('/login')}
          >
            Login
          </button>
        </form>
      ) : (
        <form className={styles.box} onSubmit={handleVerify}>
          <h2>Enter OTP</h2>
          {errorMsg   && <p className={styles.error}>{errorMsg}</p>}
          {successMsg && <p className={styles.success}>{successMsg}</p>}

          <input
            className={styles.input}
            placeholder="6-digit code"
            maxLength={6}
            value={otp}
            onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
          />

          <button type="submit" className={styles.primaryBtn}>
            Verify & Sign Up
          </button>
          <button
            type="button"
            className={styles.linkBtn}
            onClick={handleResend}
            disabled={secondsLeft > 0}
          >
            {secondsLeft > 0 ? `Resend in ${secondsLeft}s` : 'Resend OTP'}
          </button>
        </form>
      )}
    </div>
  );
};

export default SignupSection;
