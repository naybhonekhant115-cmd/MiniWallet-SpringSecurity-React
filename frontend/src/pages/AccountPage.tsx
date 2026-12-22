import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  Check,
  Copy,
  Fingerprint,
  KeyRound,
  Lock,
  Mail,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { walletApi } from '../api/walletApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { PasskeySummary, TotpSetupResponse } from '../types/models';
import { extractApiError, formatDateTime } from '../utils/formatters';
import { isWebAuthnSupported, performPasskeyRegistration } from '../utils/webauthn';
import './AccountPage.css';

export const AccountPage: React.FC = () => {
  const { user, setSessionUser, refreshProfile } = useAuth();
  const { showToast } = useToast();

  // Change Password State
  const [pwMode, setPwMode] = useState<'current' | 'otp'>('current');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwOtpStep, setPwOtpStep] = useState<'SEND' | 'RESET'>('SEND');
  const [pwOtpCode, setPwOtpCode] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  // Transaction PIN State
  const [pinVerifyMode, setPinVerifyMode] = useState<'pin' | 'password'>('password');
  const [pinCurrentPassword, setPinCurrentPassword] = useState('');
  const [pinCurrentPin, setPinCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  // Authenticator App (TOTP) State
  const [totpSetup, setTotpSetup] = useState<TotpSetupResponse | null>(null);
  const [totpEnableCode, setTotpEnableCode] = useState('');
  const [totpDisablePassword, setTotpDisablePassword] = useState('');
  const [totpDisableCode, setTotpDisableCode] = useState('');
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpError, setTotpError] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Passkeys (WebAuthn) State
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>([]);
  const [passkeyLabel, setPasskeyLabel] = useState('This Device Passkey');
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [passkeyError, setPasskeyError] = useState<string | null>(null);

  useEffect(() => {
    void refreshProfile();
    void walletApi
      .listPasskeys()
      .then(setPasskeys)
      .catch(() => setPasskeys([]));
  }, [refreshProfile]);

  useEffect(() => {
    if (user?.hasTransactionPin) {
      setPinVerifyMode('pin');
    } else {
      setPinVerifyMode('password');
    }
  }, [user?.hasTransactionPin]);

  if (!user) return null;

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwBusy(true);
    try {
      const res = await walletApi.changePassword({ currentPassword, newPassword });
      showToast(res.message, 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setPwError(extractApiError(err, 'Failed to change password'));
    } finally {
      setPwBusy(false);
    }
  };

  const handleSendPasswordOtp = async () => {
    setPwError(null);
    setPwBusy(true);
    try {
      const res = await walletApi.sendForgotPasswordOtp(user.email);
      setPwOtpStep('RESET');
      setPwOtpCode('');
      showToast(`Reset OTP sent to ${res.email}`, 'info');
    } catch (err) {
      setPwError(extractApiError(err, 'Failed to send password reset OTP'));
    } finally {
      setPwBusy(false);
    }
  };

  const handleResetPasswordWithOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (!/^\d{6}$/.test(pwOtpCode)) {
      setPwError('Enter the 6-digit OTP sent to your email.');
      return;
    }
    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwBusy(true);
    try {
      await walletApi.resetPassword(user.email, pwOtpCode, newPassword);
      showToast('Password reset successfully via Email OTP', 'success');
      setPwMode('current');
      setPwOtpStep('SEND');
      setPwOtpCode('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setPwError(extractApiError(err, 'Failed to reset password with OTP'));
    } finally {
      setPwBusy(false);
    }
  };

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!/^\d{6}$/.test(newPin)) {
      setPinError('New Transaction PIN must be exactly 6 digits.');
      return;
    }
    if (newPin !== confirmNewPin) {
      setPinError('New PIN and confirmation do not match.');
      return;
    }

    setPinBusy(true);
    try {
      const updated = await walletApi.updateTransactionPin(
        user.hasTransactionPin && pinVerifyMode === 'pin'
          ? { currentPin: pinCurrentPin, newPin }
          : { currentPassword: pinCurrentPassword, newPin }
      );
      setSessionUser(updated);
      showToast(
        user.hasTransactionPin ? 'Transaction PIN updated successfully' : 'Transaction PIN enabled',
        'success'
      );
      setPinCurrentPassword('');
      setPinCurrentPin('');
      setNewPin('');
      setConfirmNewPin('');
    } catch (err) {
      setPinError(extractApiError(err, 'Failed to update Transaction PIN'));
    } finally {
      setPinBusy(false);
    }
  };

  const handleStartTotpSetup = async () => {
    setTotpError(null);
    setTotpBusy(true);
    try {
      const data = await walletApi.setupTotp();
      setTotpSetup(data);
      setTotpEnableCode('');
      showToast('Scan the QR code with your authenticator app', 'info');
    } catch (err) {
      setTotpError(extractApiError(err, 'Failed to initialize authenticator setup'));
    } finally {
      setTotpBusy(false);
    }
  };

  const handleEnableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpError(null);
    if (!/^\d{6}$/.test(totpEnableCode)) {
      setTotpError('Enter the 6-digit code shown in your authenticator app.');
      return;
    }
    setTotpBusy(true);
    try {
      const updated = await walletApi.enableTotp(totpEnableCode);
      setSessionUser(updated);
      setTotpSetup(null);
      setTotpEnableCode('');
      showToast('Authenticator app 2FA enabled successfully', 'success');
    } catch (err) {
      setTotpError(extractApiError(err, 'Failed to enable authenticator app 2FA'));
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpError(null);
    if (!/^\d{6}$/.test(totpDisableCode)) {
      setTotpError('Enter the current 6-digit code from your authenticator app.');
      return;
    }
    setTotpBusy(true);
    try {
      const updated = await walletApi.disableTotp({
        currentPassword: totpDisablePassword,
        code: totpDisableCode,
      });
      setSessionUser(updated);
      setTotpDisablePassword('');
      setTotpDisableCode('');
      showToast('Authenticator app 2FA disabled', 'info');
    } catch (err) {
      setTotpError(extractApiError(err, 'Failed to disable authenticator app 2FA'));
    } finally {
      setTotpBusy(false);
    }
  };

  const handleCopySecret = async () => {
    if (!totpSetup?.secret) return;
    try {
      await navigator.clipboard.writeText(totpSetup.secret);
      setCopiedSecret(true);
      showToast('Copied authenticator secret key', 'success');
      window.setTimeout(() => setCopiedSecret(false), 1800);
    } catch {
      showToast('Clipboard permission unavailable', 'warning');
    }
  };

  const handleRegisterPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasskeyError(null);
    if (!isWebAuthnSupported()) {
      setPasskeyError('Your browser does not support WebAuthn Passkeys.');
      return;
    }
    setPasskeyBusy(true);
    try {
      const { options } = await walletApi.getPasskeyRegisterOptions();
      const payload = await performPasskeyRegistration(options, passkeyLabel.trim() || 'Device Passkey');
      const created = await walletApi.verifyPasskeyRegister(payload);
      setPasskeys((prev) => [created, ...prev]);
      showToast(`Passkey "${created.label}" registered! You can now sign in with it.`, 'success');
      setPasskeyLabel('This Device Passkey');
    } catch (err) {
      setPasskeyError(extractApiError(err, 'Passkey registration failed or was cancelled'));
    } finally {
      setPasskeyBusy(false);
    }
  };

  const handleDeletePasskey = async (passkeyId: string) => {
    setPasskeyError(null);
    setPasskeyBusy(true);
    try {
      await walletApi.deletePasskey(passkeyId);
      setPasskeys((prev) => prev.filter((p) => p.id !== passkeyId));
      showToast('Passkey removed', 'info');
    } catch (err) {
      setPasskeyError(extractApiError(err, 'Failed to remove passkey'));
    } finally {
      setPasskeyBusy(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1>
            <Settings size={24} />
            <span>Account Management</span>
          </h1>
          <p>
            Manage password, 6-digit transfer Transaction PIN, and Authenticator App (TOTP) 2FA
          </p>
        </div>
      </div>

      {/* Account Summary */}
      <section className="account-summary-grid">
        <div className="account-summary-item">
          <span className="account-summary-label">Account Holder</span>
          <span className="account-summary-value">{user.fullName}</span>
          <span className="form-hint mono">@{user.username} • {user.email}</span>
        </div>

        <div className="account-summary-item">
          <span className="account-summary-label">Role &amp; Auth</span>
          <span className="account-summary-value">{user.role.replace('ROLE_', '')}</span>
          <span className="form-hint">Provider: {user.authProvider} • Joined {formatDateTime(user.createdAt)}</span>
        </div>

        <div className="account-summary-item">
          <span className="account-summary-label">Transaction PIN</span>
          <span className={`badge ${user.hasTransactionPin ? 'badge-emerald' : 'badge-amber'}`}>
            {user.hasTransactionPin ? 'CONFIGURED' : 'NOT SET'}
          </span>
          <span className="form-hint">Required to authorize MMK transfers</span>
        </div>

        <div className="account-summary-item">
          <span className="account-summary-label">Authenticator Code (2FA)</span>
          <span className={`badge ${user.totpEnabled ? 'badge-emerald' : 'badge-muted'}`}>
            {user.totpEnabled ? 'ENABLED' : 'DISABLED'}
          </span>
          <span className="form-hint">RFC 6238 TOTP login protection</span>
        </div>
      </section>

      <div className="account-sections-grid">
        {/* Change Password */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Lock size={18} style={{ color: 'var(--accent-sky)' }} />
                <span>{pwMode === 'current' ? 'Change Password' : 'Reset Password via Email OTP'}</span>
              </h2>
              <p className="card-subtitle">
                {pwMode === 'current'
                  ? 'Verified with BCrypt against your current account password'
                  : `Send a 6-digit verification code to ${user.email}`}
              </p>
            </div>
          </div>

          <div className="pin-mode-toggle" style={{ marginBottom: 14 }}>
            <button
              type="button"
              className={`btn btn-sm ${pwMode === 'current' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setPwMode('current');
                setPwError(null);
              }}
            >
              Use Current Password
            </button>
            <button
              type="button"
              className={`btn btn-sm ${pwMode === 'otp' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setPwMode('otp');
                setPwError(null);
              }}
            >
              Forgot Password (Email OTP)
            </button>
          </div>

          {pwError && (
            <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
              <AlertCircle size={16} />
              <span>{pwError}</span>
            </div>
          )}

          {pwMode === 'current' ? (
            <form className="form-stack" onSubmit={handleChangePassword}>
              <div className="form-group">
                <label className="form-label" htmlFor="acct-cur-pw">
                  Current Password
                </label>
                <input
                  id="acct-cur-pw"
                  type="password"
                  className="form-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="acct-new-pw">
                  New Password
                </label>
                <input
                  id="acct-new-pw"
                  type="password"
                  className="form-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  placeholder="At least 6 characters"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="acct-confirm-pw">
                  Confirm New Password
                </label>
                <input
                  id="acct-confirm-pw"
                  type="password"
                  className="form-input"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={pwBusy}>
                <Lock size={15} />
                <span>{pwBusy ? 'Updating Password...' : 'Update Password'}</span>
              </button>
            </form>
          ) : pwOtpStep === 'SEND' ? (
            <div className="form-stack">
              <div className="alert-banner alert-info">
                <Mail size={16} />
                <span>
                  We will email a 6-digit password reset OTP to <strong>{user.email}</strong>.
                </span>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={pwBusy}
                onClick={() => void handleSendPasswordOtp()}
              >
                <Mail size={15} />
                <span>{pwBusy ? 'Sending OTP...' : 'Send Reset OTP to Email'}</span>
              </button>
            </div>
          ) : (
            <form className="form-stack" onSubmit={handleResetPasswordWithOtp}>
              <div className="alert-banner alert-info">
                <Mail size={16} />
                <span>
                  Check <strong>{user.email}</strong> (and spam folder) for your 6-digit code.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="acct-pw-otp">
                  6-Digit Email OTP
                </label>
                <input
                  id="acct-pw-otp"
                  inputMode="numeric"
                  maxLength={6}
                  className="form-input mono"
                  value={pwOtpCode}
                  onChange={(e) => setPwOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="acct-otp-new-pw">
                  New Password
                </label>
                <input
                  id="acct-otp-new-pw"
                  type="password"
                  className="form-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  placeholder="At least 6 characters"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="acct-otp-confirm-pw">
                  Confirm New Password
                </label>
                <input
                  id="acct-otp-confirm-pw"
                  type="password"
                  className="form-input"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>

              <div className="header-actions">
                <button type="submit" className="btn btn-emerald" disabled={pwBusy}>
                  <KeyRound size={15} />
                  <span>{pwBusy ? 'Resetting...' : 'Reset Password'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pwBusy}
                  onClick={() => void handleSendPasswordOtp()}
                >
                  Resend OTP
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Transaction PIN */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <KeyRound size={18} style={{ color: 'var(--accent-emerald)' }} />
                <span>{user.hasTransactionPin ? 'Change Transaction PIN' : 'Set Transaction PIN'}</span>
              </h2>
              <p className="card-subtitle">
                6-digit BCrypt-hashed PIN required on every MMK transfer
              </p>
            </div>
            <span className={`badge ${user.hasTransactionPin ? 'badge-emerald' : 'badge-amber'}`}>
              {user.hasTransactionPin ? 'Active' : 'Required'}
            </span>
          </div>

          {pinError && (
            <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
              <AlertCircle size={16} />
              <span>{pinError}</span>
            </div>
          )}

          <form className="form-stack" onSubmit={handleUpdatePin}>
            {user.hasTransactionPin && (
              <div className="pin-mode-toggle">
                <button
                  type="button"
                  className={`btn btn-sm ${pinVerifyMode === 'pin' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setPinVerifyMode('pin')}
                >
                  Use Current PIN
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${pinVerifyMode === 'password' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setPinVerifyMode('password')}
                >
                  Use Account Password
                </button>
              </div>
            )}

            {user.hasTransactionPin && pinVerifyMode === 'pin' ? (
              <div className="form-group">
                <label className="form-label" htmlFor="acct-cur-pin">
                  Current 6-Digit PIN
                </label>
                <input
                  id="acct-cur-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  className="form-input mono"
                  value={pinCurrentPin}
                  onChange={(e) => setPinCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  required
                />
              </div>
            ) : (
              <div className="form-group">
                <label className="form-label" htmlFor="acct-pin-pw">
                  Account Password
                </label>
                <input
                  id="acct-pin-pw"
                  type="password"
                  className="form-input"
                  value={pinCurrentPassword}
                  onChange={(e) => setPinCurrentPassword(e.target.value)}
                  placeholder="Confirm your account password"
                  required
                />
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="acct-new-pin">
                  New 6-Digit PIN
                </label>
                <input
                  id="acct-new-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  className="form-input mono"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="acct-confirm-pin">
                  Confirm 6-Digit PIN
                </label>
                <input
                  id="acct-confirm-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  className="form-input mono"
                  value={confirmNewPin}
                  onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-emerald" disabled={pinBusy}>
              <KeyRound size={15} />
              <span>
                {pinBusy
                  ? 'Saving PIN...'
                  : user.hasTransactionPin
                  ? 'Update Transaction PIN'
                  : 'Set Transaction PIN'}
              </span>
            </button>
          </form>
        </section>
      </div>

      {/* Authenticator Code (TOTP / 2FA) */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Smartphone size={18} style={{ color: 'var(--accent-violet)' }} />
              <span>Authenticator Code (2-Factor Authentication)</span>
            </h2>
            <p className="card-subtitle">
              Protect sign-in with time-based 6-digit codes from Google Authenticator, Authy, or Microsoft Authenticator
            </p>
          </div>
          <span className={`badge ${user.totpEnabled ? 'badge-emerald' : 'badge-muted'}`}>
            {user.totpEnabled ? '2FA Enabled' : '2FA Disabled'}
          </span>
        </div>

        {totpError && (
          <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
            <AlertCircle size={16} />
            <span>{totpError}</span>
          </div>
        )}

        {user.totpEnabled ? (
          <form className="form-stack" onSubmit={handleDisableTotp} style={{ maxWidth: 460 }}>
            <div className="alert-banner alert-info">
              <ShieldCheck size={16} />
              <span>
                Authenticator app 2FA is active. Sign-in requires both your password and a live 6-digit code.
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="totp-disable-pw">
                Account Password
              </label>
              <input
                id="totp-disable-pw"
                type="password"
                className="form-input"
                value={totpDisablePassword}
                onChange={(e) => setTotpDisablePassword(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="totp-disable-code">
                Current 6-Digit Authenticator Code
              </label>
              <input
                id="totp-disable-code"
                inputMode="numeric"
                maxLength={6}
                className="form-input mono"
                value={totpDisableCode}
                onChange={(e) => setTotpDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                required
              />
            </div>

            <button type="submit" className="btn btn-danger" disabled={totpBusy}>
              <span>{totpBusy ? 'Disabling...' : 'Disable Authenticator 2FA'}</span>
            </button>
          </form>
        ) : !totpSetup ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
            <p className="card-subtitle">
              Click below to generate a secret key and QR code you can scan with any TOTP authenticator app.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleStartTotpSetup}
              disabled={totpBusy}
            >
              <Smartphone size={15} />
              <span>{totpBusy ? 'Generating Secret...' : 'Set Up Authenticator App'}</span>
            </button>
          </div>
        ) : (
          <div className="totp-setup-panel">
            <div className="totp-qr-box">
              <QRCodeSVG value={totpSetup.otpauthUri} size={172} level="M" />
            </div>

            <div className="totp-details">
              <div>
                <strong>1. Scan QR code or enter key manually</strong>
                <p className="card-subtitle">
                  Issuer: {totpSetup.issuer} • Account: {totpSetup.accountName}
                </p>
              </div>

              <div className="totp-secret-row">
                <span className="totp-secret-text">{totpSetup.secret}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleCopySecret}
                >
                  {copiedSecret ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedSecret ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <form className="form-stack" onSubmit={handleEnableTotp} style={{ maxWidth: 320 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="totp-enable-code">
                    2. Enter 6-Digit Code to Confirm
                  </label>
                  <input
                    id="totp-enable-code"
                    inputMode="numeric"
                    maxLength={6}
                    className="form-input mono"
                    value={totpEnableCode}
                    onChange={(e) => setTotpEnableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    required
                  />
                </div>
                <div className="header-actions">
                  <button type="submit" className="btn btn-emerald" disabled={totpBusy}>
                    <ShieldCheck size={15} />
                    <span>{totpBusy ? 'Verifying...' : 'Verify & Enable 2FA'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setTotpSetup(null);
                      setTotpEnableCode('');
                      setTotpError(null);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </section>

      {/* Passkeys (WebAuthn) */}
      <section className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Fingerprint size={18} style={{ color: 'var(--accent-sky)' }} />
              <span>Passkeys (WebAuthn Passwordless Login)</span>
            </h2>
            <p className="card-subtitle">
              Register Windows Hello, Touch ID, or a Chrome passkey for passwordless sign-in on localhost
            </p>
          </div>
          <span className={`badge ${passkeys.length > 0 ? 'badge-emerald' : 'badge-muted'}`}>
            {passkeys.length} Registered
          </span>
        </div>

        {passkeyError && (
          <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
            <AlertCircle size={16} />
            <span>{passkeyError}</span>
          </div>
        )}

        <form className="toolbar" onSubmit={handleRegisterPasskey} style={{ marginBottom: 16 }}>
          <input
            className="form-input"
            value={passkeyLabel}
            onChange={(e) => setPasskeyLabel(e.target.value)}
            placeholder="Passkey label (e.g. Work Laptop)"
            style={{ flex: 1, minWidth: 220 }}
            required
          />
          <button type="submit" className="btn btn-primary" disabled={passkeyBusy}>
            <Fingerprint size={15} />
            <span>{passkeyBusy ? 'Waiting for Device...' : 'Register New Passkey'}</span>
          </button>
        </form>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Label</th>
                <th>Algorithm</th>
                <th>Sign Count</th>
                <th>Registered</th>
                <th>Last Used</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {passkeys.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    No passkeys registered yet. Click &ldquo;Register New Passkey&rdquo; above to add one.
                  </td>
                </tr>
              ) : (
                passkeys.map((pk) => (
                  <tr key={pk.id}>
                    <td>{pk.label}</td>
                    <td className="mono">{pk.algorithm}</td>
                    <td className="mono">{pk.signCount}</td>
                    <td>{formatDateTime(pk.createdAt)}</td>
                    <td>{pk.lastUsedAt ? formatDateTime(pk.lastUsedAt) : 'Never'}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={passkeyBusy}
                        onClick={() => void handleDeletePasskey(pk.id)}
                      >
                        <Trash2 size={14} />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
