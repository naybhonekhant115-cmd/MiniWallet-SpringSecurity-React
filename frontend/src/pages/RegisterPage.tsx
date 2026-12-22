import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Mail, UserPlus } from 'lucide-react';
import { walletApi } from '../api/walletApi';
import { SsoButtons } from '../components/SsoButtons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../utils/formatters';
import './AuthPages.css';

export const RegisterPage: React.FC = () => {
  const [step, setStep] = useState<'DETAILS' | 'OTP'>('DETAILS');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { setSessionUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await walletApi.sendSignupOtp({ username, email, fullName, password });
      setDevOtpPreview(res.devOtpPreview ?? null);
      setStep('OTP');
      showToast(`6-digit verification OTP sent to ${res.email}`, 'info');
    } catch (err) {
      setError(extractApiError(err, 'Could not send signup OTP'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyAndRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const auth = await walletApi.register({ username, email, fullName, password, otpCode });
      if (!auth.user || !auth.token) {
        throw new Error('Registration did not return a valid session');
      }
      setSessionUser(auth.user, auth.token);
      showToast(`Account & MMK wallet (${auth.user.walletNumber}) created!`, 'success');
      navigate('/wallet');
    } catch (err) {
      setError(extractApiError(err, 'OTP verification or registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await walletApi.sendSignupOtp({ username, email, fullName, password });
      setDevOtpPreview(res.devOtpPreview ?? null);
      showToast('A fresh 6-digit OTP has been sent', 'info');
    } catch (err) {
      setError(extractApiError(err, 'Failed to resend OTP'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <span className="auth-badge">
            <Mail size={14} />
            Email OTP Verification
          </span>
          <h1>Create MMK Wallet</h1>
          <p>Register a standard consumer account (MMK currency)</p>
        </div>

        <div className="step-indicator">
          <span className={`step-dot ${step === 'DETAILS' ? 'active' : 'done'}`}>1. Account Info</span>
          <span className={`step-dot ${step === 'OTP' ? 'active' : ''}`}>2. Email OTP</span>
        </div>

        {error && (
          <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
            <AlertCircle size={17} />
            <span>{error}</span>
          </div>
        )}

        {step === 'DETAILS' ? (
          <form className="form-stack" onSubmit={handleSendOtp}>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-fullname">
                Full Name
              </label>
              <input
                id="reg-fullname"
                className="form-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Su Su Aung"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-username">
                Username
              </label>
              <input
                id="reg-username"
                className="form-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. susu_aung"
                minLength={3}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="susu@example.com"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                className="form-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                minLength={6}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Mail size={16} />
              <span>{submitting ? 'Sending OTP...' : 'Send Email Verification OTP'}</span>
            </button>
          </form>
        ) : (
          <form className="form-stack" onSubmit={handleVerifyAndRegister}>
            {devOtpPreview ? (
              <div className="otp-preview-box">
                <div>
                  <div className="otp-preview-label">Simulated Email Inbox ({email})</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Dev preview (SMTP wired later)
                  </div>
                </div>
                <div className="otp-preview-code">{devOtpPreview}</div>
              </div>
            ) : (
              <div className="alert-banner alert-info">
                <Mail size={16} />
                <span>
                  We sent a 6-digit verification code to <strong>{email}</strong>. Please check your
                  inbox (and spam folder).
                </span>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="reg-otp">
                Enter 6-Digit Email OTP
              </label>
              <input
                id="reg-otp"
                className="form-input otp-input"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-emerald"
              disabled={submitting || otpCode.length !== 6}
            >
              <UserPlus size={16} />
              <span>{submitting ? 'Verifying...' : 'Verify OTP & Create Wallet'}</span>
            </button>

            <div className="auth-links">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setStep('DETAILS')}
              >
                Edit details
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={submitting}
                onClick={handleResendOtp}
              >
                <CheckCircle2 size={14} />
                <span>Resend OTP</span>
              </button>
            </div>
          </form>
        )}

        <div className="auth-links">
          <span>Already have a wallet?</span>
          <Link to="/login">Back to Sign In</Link>
        </div>

        <SsoButtons />
      </div>
    </div>
  );
};
