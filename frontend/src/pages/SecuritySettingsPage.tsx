import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Lock,
  Mail,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { walletApi } from '../api/walletApi';
import { useToast } from '../context/ToastContext';
import type { SecurityPolicy } from '../types/models';
import { extractApiError, formatDateTime } from '../utils/formatters';
import './SecuritySettingsPage.css';

type PolicyFormState = Omit<SecurityPolicy, 'updatedBy' | 'updatedAt'>;

const INITIAL_FORM: PolicyFormState = {
  maxFailedLoginAttempts: 5,
  accountLockMinutes: 15,
  minTransactionAmount: 100,
  maxTransactionAmount: 100000000,
  cryptoAlertEnabled: true,
  cryptoRoundIncrement: 50,
  autoFreezeOnFlagLimit: true,
  maxFlaggedBeforeFreeze: 10,
  jwtExpirationSeconds: 3600,
  otpTtlSeconds: 300,
  otpMaxAttempts: 5,
  supportEmail: 'levilyonin@gmail.com',
};

export const SecuritySettingsPage: React.FC = () => {
  const { showToast } = useToast();
  const [form, setForm] = useState<PolicyFormState>(INITIAL_FORM);
  const [savedPolicy, setSavedPolicy] = useState<SecurityPolicy | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPolicy = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await walletApi.getSecurityPolicy();
      setSavedPolicy(data);
      setForm({
        maxFailedLoginAttempts: data.maxFailedLoginAttempts,
        accountLockMinutes: data.accountLockMinutes,
        minTransactionAmount: Number(data.minTransactionAmount),
        maxTransactionAmount: Number(data.maxTransactionAmount),
        cryptoAlertEnabled: data.cryptoAlertEnabled,
        cryptoRoundIncrement: Number(data.cryptoRoundIncrement),
        autoFreezeOnFlagLimit: data.autoFreezeOnFlagLimit,
        maxFlaggedBeforeFreeze: data.maxFlaggedBeforeFreeze,
        jwtExpirationSeconds: data.jwtExpirationSeconds,
        otpTtlSeconds: data.otpTtlSeconds,
        otpMaxAttempts: data.otpMaxAttempts,
        supportEmail: data.supportEmail,
      });
    } catch (err) {
      setError(extractApiError(err, 'Failed to load security settings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPolicy();
  }, [loadPolicy]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.maxTransactionAmount < form.minTransactionAmount) {
      setError('Maximum transaction amount must be greater than or equal to minimum transaction amount.');
      return;
    }

    setSaving(true);
    try {
      const updated = await walletApi.updateSecurityPolicy(form);
      setSavedPolicy(updated);
      showToast('Security policy updated and applied immediately', 'success');
    } catch (err) {
      setError(extractApiError(err, 'Failed to save security policy'));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!savedPolicy) return;
    setError(null);
    setForm({
      maxFailedLoginAttempts: savedPolicy.maxFailedLoginAttempts,
      accountLockMinutes: savedPolicy.accountLockMinutes,
      minTransactionAmount: Number(savedPolicy.minTransactionAmount),
      maxTransactionAmount: Number(savedPolicy.maxTransactionAmount),
      cryptoAlertEnabled: savedPolicy.cryptoAlertEnabled,
      cryptoRoundIncrement: Number(savedPolicy.cryptoRoundIncrement),
      autoFreezeOnFlagLimit: savedPolicy.autoFreezeOnFlagLimit,
      maxFlaggedBeforeFreeze: savedPolicy.maxFlaggedBeforeFreeze,
      jwtExpirationSeconds: savedPolicy.jwtExpirationSeconds,
      otpTtlSeconds: savedPolicy.otpTtlSeconds,
      otpMaxAttempts: savedPolicy.otpMaxAttempts,
      supportEmail: savedPolicy.supportEmail,
    });
  };

  return (
    <form onSubmit={handleSave}>
      <div className="page-header">
        <div className="page-title-group">
          <h1>
            <SlidersHorizontal size={24} />
            <span>Security Settings</span>
          </h1>
          <p>
            Configure live brute-force lockout, OTP limits, JWT lifetime, crypto fraud detection, and wallet auto-freeze rules
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadPolicy()}
            disabled={loading || saving}
          >
            <RefreshCw size={15} />
            <span>{loading ? 'Loading...' : 'Reload'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-error" style={{ marginBottom: 18 }}>
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className="sec-settings-grid">
        {/* Login & Lockout Policy */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Lock size={18} style={{ color: 'var(--accent-amber)' }} />
                <span>Login Lockout &amp; Session</span>
              </h2>
              <p className="card-subtitle">
                Applies immediately to password login and newly issued JWT tokens
              </p>
            </div>
          </div>

          <div className="form-stack">
            <div className="form-group">
              <label className="form-label" htmlFor="pol-max-fail">
                Max Failed Login Attempts
              </label>
              <input
                id="pol-max-fail"
                type="number"
                min={1}
                max={20}
                className="form-input mono"
                value={form.maxFailedLoginAttempts}
                onChange={(e) =>
                  setForm({ ...form, maxFailedLoginAttempts: Number(e.target.value) })
                }
                required
              />
              <span className="form-hint">
                Account automatically locks after this many consecutive wrong passwords (1–20)
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pol-lock-min">
                Auto Account Lock Time (Minutes)
              </label>
              <input
                id="pol-lock-min"
                type="number"
                min={1}
                max={1440}
                className="form-input mono"
                value={form.accountLockMinutes}
                onChange={(e) => setForm({ ...form, accountLockMinutes: Number(e.target.value) })}
                required
              />
              <span className="form-hint">
                Temporary auto-lock duration (1–1440 min). Manual admin locks stay locked until unlocked.
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pol-jwt-ttl">
                JWT Token Expiration (Seconds)
              </label>
              <input
                id="pol-jwt-ttl"
                type="number"
                min={300}
                max={86400}
                step={60}
                className="form-input mono"
                value={form.jwtExpirationSeconds}
                onChange={(e) =>
                  setForm({ ...form, jwtExpirationSeconds: Number(e.target.value) })
                }
                required
              />
              <span className="form-hint">
                {Math.round(form.jwtExpirationSeconds / 60)} minute(s) lifetime for new JWT tokens
              </span>
            </div>
          </div>
        </section>

        {/* OTP Verification Policy */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <ShieldCheck size={18} style={{ color: 'var(--accent-sky)' }} />
                <span>OTP Verification Policy</span>
              </h2>
              <p className="card-subtitle">
                Controls Email OTP expiration and brute-force attempt caps
              </p>
            </div>
          </div>

          <div className="form-stack">
            <div className="form-group">
              <label className="form-label" htmlFor="pol-otp-ttl">
                OTP Expiry Time (Seconds)
              </label>
              <input
                id="pol-otp-ttl"
                type="number"
                min={60}
                max={1800}
                step={30}
                className="form-input mono"
                value={form.otpTtlSeconds}
                onChange={(e) => setForm({ ...form, otpTtlSeconds: Number(e.target.value) })}
                required
              />
              <span className="form-hint">
                {Math.round(form.otpTtlSeconds / 60)} minute(s) validity window (60–1800 sec)
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pol-otp-attempts">
                Max Failed OTP Attempts
              </label>
              <input
                id="pol-otp-attempts"
                type="number"
                min={1}
                max={10}
                className="form-input mono"
                value={form.otpMaxAttempts}
                onChange={(e) => setForm({ ...form, otpMaxAttempts: Number(e.target.value) })}
                required
              />
              <span className="form-hint">
                OTP is invalidated after this many wrong guesses (1–10)
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pol-support-email">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Mail size={14} />
                  <span>Admin Support Email</span>
                </span>
              </label>
              <input
                id="pol-support-email"
                type="email"
                className="form-input"
                value={form.supportEmail}
                onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                required
              />
              <span className="form-hint">
                Included in locked/frozen/banned user error messages and security alerts
              </span>
            </div>
          </div>
        </section>

        {/* Transaction Limits & Fraud Detection */}
        <section className="card" style={{ gridColumn: '1 / -1' }}>
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Wallet size={18} style={{ color: 'var(--accent-emerald)' }} />
                <span>Transaction Limits &amp; Fraud Detection</span>
              </h2>
              <p className="card-subtitle">
                Enforced live on MMK transfers, local payment deposits, and manual flagging
              </p>
            </div>
          </div>

          <div className="sec-settings-grid" style={{ marginBottom: 14 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="pol-min-tx">
                Minimum Transaction Amount (MMK)
              </label>
              <input
                id="pol-min-tx"
                type="number"
                min={1}
                step="0.01"
                className="form-input mono"
                value={form.minTransactionAmount}
                onChange={(e) =>
                  setForm({ ...form, minTransactionAmount: Number(e.target.value) })
                }
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pol-max-tx">
                Maximum Transaction Amount (MMK)
              </label>
              <input
                id="pol-max-tx"
                type="number"
                min={100}
                step="0.01"
                className="form-input mono"
                value={form.maxTransactionAmount}
                onChange={(e) =>
                  setForm({ ...form, maxTransactionAmount: Number(e.target.value) })
                }
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pol-round-inc">
                Crypto Heuristic Multiple (MMK)
              </label>
              <input
                id="pol-round-inc"
                type="number"
                min={1}
                step="1"
                className="form-input mono"
                value={form.cryptoRoundIncrement}
                onChange={(e) =>
                  setForm({ ...form, cryptoRoundIncrement: Number(e.target.value) })
                }
                required
              />
              <span className="form-hint">
                Default 50 MMK flags amounts not ending in 50 or 100 (e.g. 5,535 or 34,449)
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pol-max-flags">
                Max Flagged Transactions Before Freeze
              </label>
              <input
                id="pol-max-flags"
                type="number"
                min={1}
                max={100}
                className="form-input mono"
                value={form.maxFlaggedBeforeFreeze}
                onChange={(e) =>
                  setForm({ ...form, maxFlaggedBeforeFreeze: Number(e.target.value) })
                }
                required
              />
              <span className="form-hint">
                Exceeding this count auto-freezes the wallet (e.g. 10 freezes on the 11th flag)
              </span>
            </div>
          </div>

          <div className="form-stack">
            <label className="toggle-row">
              <div className="toggle-row-text">
                <span className="toggle-row-title">Enable Crypto Trading Alert Heuristic</span>
                <span className="form-hint">
                  Automatically flag non-rounded transfers and emit HIGH CRYPTO_TRADING_ALERT over SSE
                </span>
              </div>
              <input
                type="checkbox"
                checked={form.cryptoAlertEnabled}
                onChange={(e) => setForm({ ...form, cryptoAlertEnabled: e.target.checked })}
              />
            </label>

            <label className="toggle-row">
              <div className="toggle-row-text">
                <span className="toggle-row-title">Auto-Freeze Wallet on Flag Limit</span>
                <span className="form-hint">
                  Automatically set wallet status to FROZEN and emit CRITICAL WALLET_AUTO_FROZEN when exceeded
                </span>
              </div>
              <input
                type="checkbox"
                checked={form.autoFreezeOnFlagLimit}
                onChange={(e) => setForm({ ...form, autoFreezeOnFlagLimit: e.target.checked })}
              />
            </label>
          </div>
        </section>
      </div>

      <div className="sec-settings-footer">
        <span className="form-hint">
          {savedPolicy?.updatedAt
            ? `Last updated by @${savedPolicy.updatedBy ?? 'system'} on ${formatDateTime(savedPolicy.updatedAt)}`
            : 'Loading policy metadata...'}
        </span>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleReset}
            disabled={saving || !savedPolicy}
          >
            Reset Changes
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving || loading}>
            <Save size={15} />
            <span>{saving ? 'Saving Policy...' : 'Save Security Settings'}</span>
          </button>
        </div>
      </div>
    </form>
  );
};
