import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Clock, KeyRound, LogIn, ShieldCheck } from 'lucide-react';
import axios from 'axios';
import { SsoButtons } from '../components/SsoButtons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../utils/formatters';
import './AuthPages.css';

export const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [totpStep, setTotpStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockRemainingSeconds, setLockRemainingSeconds] = useState<number>(0);

  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (lockRemainingSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockRemainingSeconds((prev) => {
        if (prev <= 1) {
          setError('Lockout period ended — you may try signing in again.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockRemainingSeconds]);

  const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const outcome = await login(username, password, totpStep ? totpCode : undefined);
      if (outcome.totpRequired) {
        setTotpStep(true);
        setTotpCode('');
        showToast('Enter the 6-digit code from your authenticator app', 'info');
        return;
      }
      const profile = outcome.user!;
      showToast(`Signed in as ${profile.username}`, 'success');
      if (profile.role === 'ROLE_BUSINESS') {
        navigate('/business');
      } else if (profile.role === 'ROLE_SEC_ADMIN') {
        navigate('/admin/security');
      } else {
        navigate('/wallet');
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const details = err.response?.data?.details as { remainingSeconds?: number } | undefined;
        if (typeof details?.remainingSeconds === 'number' && details.remainingSeconds > 0) {
          setLockRemainingSeconds(Math.ceil(details.remainingSeconds));
        }
      }
      setError(extractApiError(err, 'Login failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <span className="auth-badge">
            {totpStep ? <KeyRound size={14} /> : <ShieldCheck size={14} />}
            {totpStep ? '2-Factor Authentication' : 'JWT Authentication'}
          </span>
          <h1>{totpStep ? 'Enter Authenticator Code' : 'Sign in to MiniWallet'}</h1>
          <p>
            {totpStep
              ? 'Open your authenticator app and enter the current 6-digit code'
              : 'MMK Digital Wallet & Spring Security Portal'}
          </p>
        </div>

        {error && (
          <div
            className={`alert-banner ${
              error.startsWith('Lockout period ended') ? 'alert-info' : 'alert-error'
            }`}
            style={{ marginBottom: 14 }}
          >
            {lockRemainingSeconds > 0 ? <Clock size={17} /> : <AlertCircle size={17} />}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>{error}</span>
              {lockRemainingSeconds > 0 && (
                <span className="mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                  Try again in: {formatCountdown(lockRemainingSeconds)}
                </span>
              )}
            </div>
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit}>
          {!totpStep ? (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="login-username">
                  Username or Email
                </label>
                <input
                  id="login-username"
                  className="form-input"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (lockRemainingSeconds > 0) {
                      setLockRemainingSeconds(0);
                    }
                  }}
                  placeholder="e.g. naybhone18 or you@example.com"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="login-password">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                />
              </div>
            </>
          ) : (
            <div className="form-group">
              <label className="form-label" htmlFor="login-totp">
                6-Digit Authenticator Code
              </label>
              <input
                id="login-totp"
                className="form-input mono"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                autoFocus
                required
              />
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || (!totpStep && lockRemainingSeconds > 0)}
          >
            {lockRemainingSeconds > 0 && !totpStep ? (
              <Clock size={16} />
            ) : totpStep ? (
              <KeyRound size={16} />
            ) : (
              <LogIn size={16} />
            )}
            <span>
              {lockRemainingSeconds > 0 && !totpStep
                ? `Locked (${formatCountdown(lockRemainingSeconds)})`
                : submitting
                ? totpStep
                  ? 'Verifying code...'
                  : 'Signing in...'
                : totpStep
                ? 'Verify & Sign In'
                : 'Sign In'}
            </span>
          </button>

          {totpStep && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setTotpStep(false);
                setTotpCode('');
                setError(null);
              }}
            >
              <ArrowLeft size={15} />
              <span>Back to Password</span>
            </button>
          )}
        </form>

        {!totpStep && (
          <>
            <div className="auth-links">
              <Link to="/forgot-password">Forgot password (Email OTP)?</Link>
              <Link to="/register">Create account</Link>
            </div>

            <div className="demo-hint-box">
              <strong>New here?</strong> Use <Link to="/register">Create account</Link> to register
              with 6-digit Email OTP verification. Forgot your password? Use{' '}
              <Link to="/forgot-password">Password Recovery</Link>.
            </div>

            <SsoButtons />
          </>
        )}
      </div>
    </div>
  );
};
