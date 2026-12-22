import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  History,
  KeyRound,
  RefreshCw,
  Send,
  UploadCloud,
  UserCheck,
  Wallet as WalletIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { walletApi } from '../api/walletApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RecipientLookup, WalletInfo } from '../types/models';
import {
  calculateTransferFee,
  extractApiError,
  formatDateTime,
  formatMmk,
} from '../utils/formatters';
import './WalletPage.css';

const LOCAL_PAYMENT_METHODS = ['KBZPay', 'WavePay', 'CB Pay', 'AYA Pay', 'UAB Pay'];

export const WalletPage: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Local Deposit Form State
  const [paymentMethod, setPaymentMethod] = useState('KBZPay');
  const [depositAmount, setDepositAmount] = useState('100000');
  const [last6Digits, setLast6Digits] = useState('');
  const [depositNote, setDepositNote] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [depositSubmitting, setDepositSubmitting] = useState(false);
  const [depositError, setDepositError] = useState<string | null>(null);

  // Send Money Form State
  const [recipientWalletNumber, setRecipientWalletNumber] = useState('');
  const [recipientLookup, setRecipientLookup] = useState<RecipientLookup | null>(null);
  const [lookupStatus, setLookupStatus] = useState<'idle' | 'loading' | 'found' | 'not_found'>('idle');
  const lookupSeqRef = useRef(0);
  const [transferAmount, setTransferAmount] = useState('25000');
  const [transferNote, setTransferNote] = useState('');
  const [transactionPin, setTransactionPin] = useState('');
  const [transferSubmitting, setTransferSubmitting] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);

  const loadWalletData = useCallback(async () => {
    if (!user || !user.walletId) {
      setWallet(null);
      return;
    }
    setLoading(true);
    try {
      const [w] = await Promise.all([
        walletApi.getWalletByUserId(user.id),
        refreshProfile(),
      ]);
      setWallet(w);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load wallet'), 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.walletId, refreshProfile, showToast]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void loadWalletData();
  }, [loadWalletData]);

  useEffect(() => {
    return () => {
      if (receiptPreviewUrl) {
        URL.revokeObjectURL(receiptPreviewUrl);
      }
    };
  }, [receiptPreviewUrl]);

  // Debounced recipient lookup by wallet number or username
  useEffect(() => {
    const trimmed = recipientWalletNumber.trim();
    const cleanLen = trimmed.startsWith('@') ? trimmed.length - 1 : trimmed.length;
    const seq = ++lookupSeqRef.current;

    if (cleanLen < 3) {
      setRecipientLookup(null);
      setLookupStatus('idle');
      return;
    }

    setLookupStatus('loading');
    const timer = window.setTimeout(async () => {
      try {
        const res = await walletApi.lookupRecipient(trimmed);
        if (seq !== lookupSeqRef.current) return;
        setRecipientLookup(res);
        setLookupStatus('found');
      } catch {
        if (seq !== lookupSeqRef.current) return;
        setRecipientLookup(null);
        setLookupStatus('not_found');
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [recipientWalletNumber]);

  const parsedDepositAmount = useMemo(() => {
    const num = Number(depositAmount);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }, [depositAmount]);

  const parsedTransferAmount = useMemo(() => {
    const num = Number(transferAmount);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }, [transferAmount]);

  const transferFeePreview = useMemo(
    () => (wallet?.isPlatformWallet ? 0 : calculateTransferFee(parsedTransferAmount)),
    [parsedTransferAmount, wallet?.isPlatformWallet]
  );

  const transferTotalDebit = parsedTransferAmount + transferFeePreview;

  const handleCopyWalletNumber = async () => {
    if (!wallet?.walletNumber) return;
    try {
      await navigator.clipboard.writeText(wallet.walletNumber);
      setCopied(true);
      showToast(`Copied wallet number ${wallet.walletNumber}`, 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Clipboard permission unavailable', 'warning');
    }
  };

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (receiptPreviewUrl) {
      URL.revokeObjectURL(receiptPreviewUrl);
    }
    setReceiptFile(file);
    setReceiptPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet) return;
    setDepositError(null);

    if (!receiptFile) {
      setDepositError('Please upload your local payment transaction photo / screenshot.');
      return;
    }
    if (!/^\d{6}$/.test(last6Digits.trim())) {
      setDepositError('Please enter the exact last 6 digits of your local transaction ID.');
      return;
    }

    if (parsedDepositAmount > 100_000_000) {
      setDepositError('Maximum deposit limit is 100,000,000.00 MMK.');
      return;
    }
    setDepositSubmitting(true);
    try {
      await walletApi.submitLocalDeposit({
        walletId: wallet.id,
        amount: parsedDepositAmount,
        paymentMethod,
        last6Digits: last6Digits.trim(),
        description: depositNote.trim(),
        receiptFile,
      });
      showToast(
        `Deposit of ${formatMmk(parsedDepositAmount)} submitted! Awaiting Platform Owner confirmation.`,
        'success'
      );
      setLast6Digits('');
      setDepositNote('');
      setReceiptFile(null);
      if (receiptPreviewUrl) {
        URL.revokeObjectURL(receiptPreviewUrl);
        setReceiptPreviewUrl(null);
      }
      await loadWalletData();
    } catch (err) {
      setDepositError(extractApiError(err, 'Failed to submit deposit request'));
    } finally {
      setDepositSubmitting(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet) return;
    setTransferError(null);

    if (wallet.status === 'FROZEN') {
      setTransferError(
        'Your wallet is FROZEN. Transfers are blocked until unfrozen. Contact admin support: levilyonin@gmail.com'
      );
      return;
    }
    if (parsedTransferAmount > 100_000_000) {
      setTransferError('Maximum transaction limit is 100,000,000.00 MMK.');
      return;
    }
    if (!user?.hasTransactionPin) {
      setTransferError('Set a 6-digit Transaction PIN in Account Management before transferring money.');
      return;
    }
    if (!/^\d{6}$/.test(transactionPin.trim())) {
      setTransferError('Please enter your exact 6-digit Transaction PIN.');
      return;
    }

    setTransferSubmitting(true);
    try {
      await walletApi.transfer({
        senderWalletId: wallet.id,
        recipientWalletNumber: recipientWalletNumber.trim(),
        amount: parsedTransferAmount,
        description: transferNote.trim() || undefined,
        transactionPin: transactionPin.trim(),
      });
      showToast(
        `Sent ${formatMmk(parsedTransferAmount)} (+ ${formatMmk(transferFeePreview)} platform fee)`,
        'success'
      );
      setTransferNote('');
      setTransactionPin('');
      await loadWalletData();
    } catch (err) {
      setTransferError(extractApiError(err, 'Transfer failed'));
    } finally {
      setTransferSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
        <h2>No Active Session</h2>
        <p className="card-subtitle" style={{ margin: '8px 0 18px' }}>
          Sign in to access your MMK wallet.
        </p>
        <Link to="/login" className="btn btn-primary">
          Go to Sign In
        </Link>
      </div>
    );
  }

  if (!wallet && !loading) {
    return (
      <div className="card" style={{ maxWidth: 640, margin: '28px auto' }}>
        <div className="card-header">
          <div className="card-title">
            <WalletIcon size={18} />
            <span>No Consumer Wallet Attached</span>
          </div>
          <span className="badge badge-muted">{user.role}</span>
        </div>
        <p style={{ color: 'var(--text-secondary)' }}>
          Account <strong>@{user.username}</strong> does not have a consumer MMK wallet attached.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1>
            <WalletIcon size={24} />
            <span>Consumer Wallet Portal</span>
          </h1>
          <p>
            MMK-only wallet for {user.fullName} (@{user.username}) • 0% deposit fee • 0.5% transfer fee
          </p>
        </div>
        <div className="header-actions">
          <Link to="/transactions" className="btn btn-secondary">
            <History size={15} />
            <span>Transactions</span>
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadWalletData()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {wallet && (
        <section className="wallet-hero">
          <div className="wallet-hero-left">
            <div className="wallet-hero-eyebrow">
              <span>Available Balance</span>
              <span>•</span>
              <span className="badge badge-sky">{wallet.currency} ONLY</span>
              {wallet.isPlatformWallet && (
                <>
                  <span>•</span>
                  <span className="badge badge-violet">Platform Owner Revenue Wallet</span>
                </>
              )}
            </div>
            <div className="wallet-balance-value">{formatMmk(wallet.balance)}</div>
            <div className="wallet-number-row">
              <div className="wallet-number-pill">
                <span>{wallet.walletNumber}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleCopyWalletNumber}
                  title="Copy wallet number"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="wallet-hero-right">
            <span
              className={`badge ${
                wallet.status === 'ACTIVE' ? 'badge-emerald' : 'badge-red'
              }`}
            >
              Wallet: {wallet.status}
            </span>
            <span
              className={`badge ${
                user.accountStatus === 'ACTIVE' ? 'badge-emerald' : 'badge-red'
              }`}
            >
              Account: {user.accountStatus}
            </span>
            <span className="form-hint">Updated {formatDateTime(wallet.updatedAt)}</span>
          </div>
        </section>
      )}

      {wallet?.status === 'FROZEN' && (
        <div className="alert-banner alert-error" style={{ marginBottom: 20 }}>
          <AlertCircle size={18} />
          <div>
            Your wallet is <strong>FROZEN</strong> (for example, due to exceeding 10 flagged transactions).
            Please contact admin support at{' '}
            <a href="mailto:levilyonin@gmail.com"><strong>levilyonin@gmail.com</strong></a>.
          </div>
        </div>
      )}

      {wallet?.isPlatformWallet && (
        <div className="alert-banner alert-info" style={{ marginBottom: 20 }}>
          <AlertCircle size={18} />
          <div>
            This is the Platform Owner revenue wallet (<strong>{wallet.walletNumber}</strong>).
            It collects 0.5% fees from user transfers and can also deposit or send MMK directly (0% fee on owner sends).
            To verify user deposits or view analytics, open the{' '}
            <Link to="/business">Platform Owner Portal</Link>.
          </div>
        </div>
      )}

      {wallet && (
        <div className="wallet-forms-grid">
          {/* Local Payment Deposit Form */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  <ArrowDownLeft size={18} style={{ color: 'var(--accent-emerald)' }} />
                  <span>Local Payment Deposit (MMK)</span>
                </h2>
                <p className="card-subtitle">
                  Upload last 6 digits &amp; receipt photo for Business Owner approval
                </p>
              </div>
              <span className="badge badge-emerald">0% Deposit Fee</span>
            </div>

            {depositError && (
              <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
                <AlertCircle size={16} />
                <span>{depositError}</span>
              </div>
            )}

            <form className="form-stack" onSubmit={handleDepositSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="dep-method">
                    Local Payment Method
                  </label>
                  <select
                    id="dep-method"
                    className="form-select"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    {LOCAL_PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="dep-amount">
                    Amount (MMK)
                  </label>
                  <input
                    id="dep-amount"
                    type="number"
                    min="100"
                    max="100000000"
                    step="0.01"
                    className="form-input mono"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="dep-last6">
                    Last 6 Digits of Tx ID
                  </label>
                  <input
                    id="dep-last6"
                    className="form-input mono"
                    value={last6Digits}
                    onChange={(e) => setLast6Digits(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="e.g. 482910"
                    maxLength={6}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="dep-note">
                    Note (Optional)
                  </label>
                  <input
                    id="dep-note"
                    className="form-input"
                    value={depositNote}
                    onChange={(e) => setDepositNote(e.target.value)}
                    placeholder="e.g. Wallet reload"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Transaction Receipt Photo</label>
                <div className="file-dropzone">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleReceiptChange}
                  />
                  {receiptPreviewUrl ? (
                    <>
                      <img src={receiptPreviewUrl} alt="Receipt preview" className="receipt-thumb" />
                      <span className="form-hint">
                        {receiptFile?.name} (click to replace)
                      </span>
                    </>
                  ) : (
                    <>
                      <UploadCloud size={22} style={{ color: 'var(--accent-sky)' }} />
                      <span>Click or drop PNG / JPG / WEBP payment screenshot</span>
                      <span className="form-hint">Max 5MB • Sent to Platform Owner for review</span>
                    </>
                  )}
                </div>
              </div>

              <div className="preview-box">
                <div className="preview-row">
                  <span>Deposit Principal</span>
                  <span className="mono">{formatMmk(parsedDepositAmount)}</span>
                </div>
                <div className="preview-row">
                  <span>Deposit Fee</span>
                  <span className="mono" style={{ color: 'var(--accent-emerald)' }}>
                    0.00 MMK (Free)
                  </span>
                </div>
                <div className="preview-row total">
                  <span>Net Credited Upon Confirmation</span>
                  <span className="mono" style={{ color: 'var(--accent-emerald)' }}>
                    {formatMmk(parsedDepositAmount)}
                  </span>
                </div>
                <div className="form-hint">
                  Status starts as <strong>PENDING</strong> until Platform Owner confirms payment.
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-emerald"
                disabled={depositSubmitting || wallet.status === 'FROZEN'}
              >
                <UploadCloud size={16} />
                <span>{depositSubmitting ? 'Submitting Proof...' : 'Submit Deposit for Approval'}</span>
              </button>
            </form>
          </section>

          {/* Send Money (Transfer) Form */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  <Send size={18} style={{ color: 'var(--accent-sky)' }} />
                  <span>Send Money (MMK Transfer)</span>
                </h2>
                <p className="card-subtitle">
                  {wallet.isPlatformWallet
                    ? 'Instant P2P transfer from Platform Owner wallet (0% fee)'
                    : 'Instant P2P transfer with automatic 0.5% platform fee & PIN verification'}
                </p>
              </div>
              <span className={`badge ${wallet.isPlatformWallet ? 'badge-emerald' : 'badge-sky'}`}>
                {wallet.isPlatformWallet ? '0% Owner Fee' : '0.5% Fee'}
              </span>
            </div>

            {!user.hasTransactionPin && (
              <div className="alert-banner alert-info" style={{ marginBottom: 14 }}>
                <KeyRound size={16} />
                <span>
                  You have not set a Transaction PIN yet.{' '}
                  <Link to="/account">Set your 6-digit PIN in Account Management</Link> before
                  sending money.
                </span>
              </div>
            )}

            {transferError && (
              <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
                <AlertCircle size={16} />
                <span>{transferError}</span>
              </div>
            )}

            <form className="form-stack" onSubmit={handleTransferSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="trf-recipient">
                  Recipient Wallet Number or Username
                </label>
                <input
                  id="trf-recipient"
                  className="form-input mono"
                  value={recipientWalletNumber}
                  onChange={(e) => setRecipientWalletNumber(e.target.value)}
                  placeholder="e.g. MW-7K4M-9P2X-Q8R3 or @alice"
                  autoComplete="off"
                  required
                />
                {lookupStatus === 'loading' && (
                  <span className="form-hint">Checking recipient...</span>
                )}
                {lookupStatus === 'not_found' && (
                  <span className="form-hint" style={{ color: '#fca5a5' }}>
                    No wallet found for that wallet number or username.
                  </span>
                )}
                {lookupStatus === 'found' && recipientLookup && (
                  <span
                    className="form-hint"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      color:
                        recipientLookup.walletNumber === wallet.walletNumber ||
                        recipientLookup.status !== 'ACTIVE'
                          ? 'var(--accent-amber)'
                          : 'var(--accent-emerald)',
                    }}
                  >
                    <UserCheck size={14} />
                    <span>
                      @{recipientLookup.username} — {recipientLookup.fullName} ({recipientLookup.walletNumber})
                      {recipientLookup.walletNumber === wallet.walletNumber
                        ? ' • your own wallet'
                        : recipientLookup.status !== 'ACTIVE'
                        ? ` • ${recipientLookup.status}`
                        : recipientLookup.isPlatformWallet
                        ? ' • Platform Owner'
                        : ''}
                    </span>
                  </span>
                )}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="trf-amount">
                    Transfer Amount (MMK)
                  </label>
                  <input
                    id="trf-amount"
                    type="number"
                    min="100"
                    max="100000000"
                    step="0.01"
                    className="form-input mono"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="trf-note">
                    Note (Optional)
                  </label>
                  <input
                    id="trf-note"
                    className="form-input"
                    value={transferNote}
                    onChange={(e) => setTransferNote(e.target.value)}
                    placeholder="e.g. Invoice #104"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="trf-pin">
                  6-Digit Transaction PIN
                </label>
                <input
                  id="trf-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  className="form-input mono"
                  value={transactionPin}
                  onChange={(e) => setTransactionPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit PIN"
                  disabled={!user.hasTransactionPin}
                  required
                />
              </div>

              <div className="preview-box">
                <div className="preview-row">
                  <span>Recipient Receives</span>
                  <span className="mono">{formatMmk(parsedTransferAmount)}</span>
                </div>
                <div className="preview-row">
                  <span>{wallet.isPlatformWallet ? 'Platform Fee' : '0.5% Platform Fee (to Owner)'}</span>
                  <span className="mono" style={{ color: wallet.isPlatformWallet ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                    {formatMmk(transferFeePreview)}
                  </span>
                </div>
                <div className="preview-row total">
                  <span>Total Debited from Wallet</span>
                  <span className="mono">{formatMmk(transferTotalDebit)}</span>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={transferSubmitting || wallet.status === 'FROZEN' || !user.hasTransactionPin}
              >
                <ArrowUpRight size={16} />
                <span>{transferSubmitting ? 'Verifying PIN & Sending...' : 'Send Money Now'}</span>
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
