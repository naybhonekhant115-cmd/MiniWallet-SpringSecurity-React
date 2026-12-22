import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Download,
  Eye,
  Flag,
  ListOrdered,
  RefreshCw,
  Search,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { walletApi } from '../api/walletApi';
import { ReceiptModal } from '../components/ReceiptModal';
import { PaginationBar, TimePeriodFilter } from '../components/TableControls';
import { useToast } from '../context/ToastContext';
import type {
  BusinessOverview,
  TransactionRecord,
  UserProfitSummary,
} from '../types/models';
import { extractApiError, formatDateTime, formatMmk } from '../utils/formatters';
import {
  DEFAULT_TIME_PERIOD,
  matchesTimePeriod,
  paginateSlice,
  resolveDateBounds,
  type TimePeriodValue,
} from '../utils/tableFilters';
import './BusinessPage.css';

type BusinessSectionTab = 'deposits' | 'profit' | 'transactions';

const PROFIT_SORT_OPTIONS = [
  { label: 'Highest Profit', sortBy: 'profit', sortDir: 'desc' as const },
  { label: 'Lowest Profit', sortBy: 'profit', sortDir: 'asc' as const },
  { label: 'Highest Volume', sortBy: 'volume', sortDir: 'desc' as const },
  { label: 'Lowest Volume', sortBy: 'volume', sortDir: 'asc' as const },
  { label: 'Most Transactions', sortBy: 'transactionCount', sortDir: 'desc' as const },
  { label: 'Fewest Transactions', sortBy: 'transactionCount', sortDir: 'asc' as const },
  { label: 'Username A–Z', sortBy: 'username', sortDir: 'asc' as const },
  { label: 'Username Z–A', sortBy: 'username', sortDir: 'desc' as const },
  { label: 'Latest Activity', sortBy: 'lastActivity', sortDir: 'desc' as const },
];

export const BusinessPage: React.FC = () => {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<BusinessSectionTab>('deposits');

  const [overview, setOverview] = useState<BusinessOverview | null>(null);
  const [deposits, setDeposits] = useState<TransactionRecord[]>([]);
  const [depositStatusTab, setDepositStatusTab] = useState<string>('PENDING');
  const [depositSearch, setDepositSearch] = useState('');
  const [depositPeriod, setDepositPeriod] = useState<TimePeriodValue>(DEFAULT_TIME_PERIOD);
  const [depositPage, setDepositPage] = useState(1);
  const [depositPageSize, setDepositPageSize] = useState(10);

  const [profitRows, setProfitRows] = useState<UserProfitSummary[]>([]);
  const [profitSortBy, setProfitSortBy] = useState('profit');
  const [profitSortDir, setProfitSortDir] = useState<'asc' | 'desc'>('desc');
  const [profitSearch, setProfitSearch] = useState('');
  const [profitPeriod, setProfitPeriod] = useState<TimePeriodValue>(DEFAULT_TIME_PERIOD);
  const [profitPage, setProfitPage] = useState(1);
  const [profitPageSize, setProfitPageSize] = useState(10);

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [selectedUserFilter, setSelectedUserFilter] = useState<UserProfitSummary | null>(null);
  const [txStatusFilter, setTxStatusFilter] = useState('ALL');
  const [txTypeFilter, setTxTypeFilter] = useState('ALL');
  const [txSearch, setTxSearch] = useState('');
  const [txPeriod, setTxPeriod] = useState<TimePeriodValue>(DEFAULT_TIME_PERIOD);
  const [txPage, setTxPage] = useState(1);
  const [txPageSize, setTxPageSize] = useState(10);
  const [txSortBy, setTxSortBy] = useState('createdAt');
  const [txSortDir, setTxSortDir] = useState<'asc' | 'desc'>('desc');

  const [loading, setLoading] = useState(false);
  const [selectedReceiptTx, setSelectedReceiptTx] = useState<TransactionRecord | null>(null);
  const [decliningTx, setDecliningTx] = useState<TransactionRecord | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    const data = await walletApi.getBusinessOverview();
    setOverview(data);
  }, []);

  const loadDeposits = useCallback(async () => {
    const data = await walletApi.getBusinessDeposits(depositStatusTab, depositSearch);
    setDeposits(data);
  }, [depositStatusTab, depositSearch]);

  const loadProfitByUser = useCallback(async () => {
    const data = await walletApi.getProfitByUser({
      sortBy: profitSortBy,
      sortDir: profitSortDir,
      search: profitSearch || undefined,
    });
    setProfitRows(data);
  }, [profitSortBy, profitSortDir, profitSearch]);

  const txDateBounds = useMemo(() => resolveDateBounds(txPeriod), [txPeriod]);

  const loadTransactions = useCallback(async () => {
    const data = await walletApi.getBusinessTransactions({
      status: txStatusFilter,
      type: txTypeFilter,
      userId: selectedUserFilter?.userId ?? null,
      search: txSearch || undefined,
      startDate: txDateBounds.startDate,
      endDate: txDateBounds.endDate,
      sortBy: txSortBy,
      sortDir: txSortDir,
    });
    setTransactions(data);
  }, [
    txStatusFilter,
    txTypeFilter,
    selectedUserFilter,
    txSearch,
    txDateBounds.startDate,
    txDateBounds.endDate,
    txSortBy,
    txSortDir,
  ]);

  const filteredDeposits = useMemo(
    () => deposits.filter((dep) => matchesTimePeriod(dep.createdAt, depositPeriod)),
    [deposits, depositPeriod]
  );
  const depositPagination = useMemo(
    () => paginateSlice(filteredDeposits, depositPage, depositPageSize),
    [filteredDeposits, depositPage, depositPageSize]
  );

  const filteredProfitRows = useMemo(
    () => profitRows.filter((row) => matchesTimePeriod(row.lastTransactionAt, profitPeriod)),
    [profitRows, profitPeriod]
  );
  const profitPagination = useMemo(
    () => paginateSlice(filteredProfitRows, profitPage, profitPageSize),
    [filteredProfitRows, profitPage, profitPageSize]
  );

  const txPagination = useMemo(
    () => paginateSlice(transactions, txPage, txPageSize),
    [transactions, txPage, txPageSize]
  );

  useEffect(() => {
    setDepositPage(1);
  }, [depositStatusTab, depositSearch, depositPeriod]);

  useEffect(() => {
    setProfitPage(1);
  }, [profitSortBy, profitSortDir, profitSearch, profitPeriod]);

  useEffect(() => {
    setTxPage(1);
  }, [txStatusFilter, txTypeFilter, selectedUserFilter, txSearch, txPeriod, txSortBy, txSortDir]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadOverview(),
        loadDeposits(),
        loadProfitByUser(),
        loadTransactions(),
      ]);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load Platform Owner portal'), 'error');
    } finally {
      setLoading(false);
    }
  }, [loadOverview, loadDeposits, loadProfitByUser, loadTransactions, showToast]);

  useEffect(() => {
    void loadOverview().catch((err) => showToast(extractApiError(err), 'error'));
  }, [loadOverview, showToast]);

  useEffect(() => {
    void loadDeposits().catch((err) => showToast(extractApiError(err), 'error'));
  }, [loadDeposits, showToast]);

  useEffect(() => {
    void loadProfitByUser().catch((err) => showToast(extractApiError(err), 'error'));
  }, [loadProfitByUser, showToast]);

  useEffect(() => {
    void loadTransactions().catch((err) => showToast(extractApiError(err), 'error'));
  }, [loadTransactions, showToast]);

  const handleConfirmDeposit = async (tx: TransactionRecord) => {
    setActionBusyId(tx.id);
    try {
      await walletApi.confirmDeposit(tx.id);
      showToast(
        `Confirmed ${formatMmk(tx.amount)} deposit for @${tx.attributedUsername}`,
        'success'
      );
      await refreshAll();
    } catch (err) {
      showToast(extractApiError(err, 'Could not confirm deposit'), 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeclineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decliningTx) return;
    setActionBusyId(decliningTx.id);
    try {
      await walletApi.declineDeposit(decliningTx.id, declineReason.trim());
      showToast(`Declined deposit ${decliningTx.referenceCode}`, 'warning');
      setDecliningTx(null);
      setDeclineReason('');
      await refreshAll();
    } catch (err) {
      showToast(extractApiError(err, 'Could not decline deposit'), 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleFlag = async (tx: TransactionRecord) => {
    setActionBusyId(tx.id);
    try {
      const updated = await walletApi.toggleTransactionFlag(tx.id);
      showToast(
        `Transaction ${updated.referenceCode} marked ${updated.status}`,
        updated.status === 'FLAGGED' ? 'warning' : 'success'
      );
      await Promise.all([loadOverview(), loadTransactions()]);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to toggle flag'), 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleProfitHeaderSort = (column: string) => {
    if (profitSortBy === column) {
      setProfitSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setProfitSortBy(column);
      setProfitSortDir(column === 'username' ? 'asc' : 'desc');
    }
  };

  const handleTxHeaderSort = (column: string) => {
    if (txSortBy === column) {
      setTxSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setTxSortBy(column);
      setTxSortDir('desc');
    }
  };

  const handleExportProfitStub = async (format: 'pdf' | 'csv') => {
    try {
      const res = await walletApi.exportReportStub('profit-by-user', {
        sortBy: profitSortBy,
        sortDir: profitSortDir,
        format,
      });
      showToast(
        `${res.message} (${res.format.toUpperCase()} • ${res.recordCount} user records ready)`,
        'info'
      );
    } catch (err) {
      showToast(extractApiError(err, 'Export stub request failed'), 'error');
    }
  };

  const handleExportTransactionsStub = async (format: 'pdf' | 'csv') => {
    try {
      const res = await walletApi.exportReportStub('transactions', {
        userId: selectedUserFilter?.userId,
        startDate: txDateBounds.startDate,
        endDate: txDateBounds.endDate,
        format,
      });
      showToast(
        `${res.message} (${res.format.toUpperCase()} • ${res.recordCount} transaction records ready)`,
        'info'
      );
    } catch (err) {
      showToast(extractApiError(err, 'Export stub request failed'), 'error');
    }
  };

  const renderStatusBadge = (status: TransactionRecord['status']) => {
    switch (status) {
      case 'COMPLETED':
        return <span className="badge badge-emerald">Completed</span>;
      case 'PENDING':
        return <span className="badge badge-amber">Pending</span>;
      case 'FLAGGED':
        return <span className="badge badge-red">Flagged</span>;
      case 'DECLINED':
        return <span className="badge badge-red">Declined</span>;
      default:
        return <span className="badge badge-muted">{status}</span>;
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1>
            <Building2 size={24} />
            <span>Platform Owner Portal</span>
          </h1>
          <p>
            {overview?.platformName ?? 'MiniWallet Financial MMK'} • Single Business Owner Revenue,
            Local Deposit Verification &amp; Profit Analytics
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void refreshAll()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>{loading ? 'Refreshing...' : 'Refresh Data'}</span>
          </button>
        </div>
      </div>

      {/* Owner KPI Cards */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Platform Profit (0.5% Fees)</div>
          <div className="kpi-value emerald">
            {formatMmk(overview?.totalLifetimeProfit ?? 0)}
          </div>
          <div className="kpi-hint">Lifetime transfer fees earned</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Owner Revenue Wallet Balance</div>
          <div className="kpi-value sky">
            {formatMmk(overview?.ownerWalletBalance ?? 0)}
          </div>
          <div className="kpi-hint mono">{overview?.ownerWalletNumber ?? 'MW-OWNER-001'}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Total Volume Processed</div>
          <div className="kpi-value">{formatMmk(overview?.totalVolumeProcessed ?? 0)}</div>
          <div className="kpi-hint">Settled MMK deposits &amp; transfers</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Total Transactions</div>
          <div className="kpi-value">{overview?.totalTransactionCount ?? 0}</div>
          <div className="kpi-hint">
            <span style={{ color: 'var(--accent-amber)' }}>
              {overview?.pendingDepositCount ?? 0} pending deposit(s)
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Flagged Count</div>
          <div className="kpi-value red">{overview?.flaggedTransactionCount ?? 0}</div>
          <div className="kpi-hint">Marked for owner review</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Platform Tax ID</div>
          <div className="kpi-value mono" style={{ fontSize: '1.08rem' }}>
            {overview?.taxId ?? '—'}
          </div>
          <div className="kpi-hint">
            {/* TODO: SECURITY - Apply field-level masking to taxId */}
            Fee Rate: {((overview?.feeRate ?? 0.005) * 100).toFixed(2)}% on transfers
          </div>
        </div>
      </section>

      {/* Sub-Header Section Tabs */}
      <nav className="business-subnav" aria-label="Platform owner sections">
        <button
          type="button"
          className={`business-subnav-tab ${activeTab === 'deposits' ? 'active' : ''}`}
          onClick={() => setActiveTab('deposits')}
        >
          <CheckCircle2 size={16} style={{ color: 'var(--accent-amber)' }} />
          <span>Local Payment Deposit Verification Queue</span>
          {(overview?.pendingDepositCount ?? 0) > 0 && (
            <span className="badge badge-amber">({overview?.pendingDepositCount})</span>
          )}
        </button>

        <button
          type="button"
          className={`business-subnav-tab ${activeTab === 'profit' ? 'active' : ''}`}
          onClick={() => setActiveTab('profit')}
        >
          <TrendingUp size={16} style={{ color: 'var(--accent-emerald)' }} />
          <span>Profit by User Analytics</span>
        </button>

        <button
          type="button"
          className={`business-subnav-tab ${activeTab === 'transactions' ? 'active' : ''}`}
          onClick={() => setActiveTab('transactions')}
        >
          <ListOrdered size={16} style={{ color: 'var(--accent-sky)' }} />
          <span>Platform Transaction Tracking</span>
        </button>
      </nav>

      {/* Local Payment Deposit Verification Queue */}
      {activeTab === 'deposits' && (
      <section className="card business-section">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <CheckCircle2 size={18} style={{ color: 'var(--accent-amber)' }} />
              <span>Local Payment Deposit Verification Queue</span>
            </h2>
            <p className="card-subtitle">
              Verify last 6 digits &amp; transaction photo before crediting MMK (0% deposit fee)
            </p>
          </div>

          <div className="deposit-tabs">
            {(['PENDING', 'COMPLETED', 'DECLINED', 'ALL'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                className={`deposit-tab ${depositStatusTab === tab ? 'active' : ''}`}
                onClick={() => setDepositStatusTab(tab)}
              >
                <span>{tab}</span>
                {tab === 'PENDING' && (overview?.pendingDepositCount ?? 0) > 0 && (
                  <span className="badge badge-amber">({overview?.pendingDepositCount})</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Search size={15} />
            <input
              className="form-input"
              placeholder="Search by user, wallet #, payment method, last 6 digits..."
              value={depositSearch}
              onChange={(e) => setDepositSearch(e.target.value)}
            />
          </div>

          <TimePeriodFilter
            value={depositPeriod}
            onChange={setDepositPeriod}
            ariaLabel="Deposit queue time period"
          />
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>User / Wallet</th>
                <th>Local Method</th>
                <th>Last 6 Digits</th>
                <th className="text-right">Amount (MMK)</th>
                <th>Status</th>
                <th>Submitted</th>
                <th>Proof</th>
                <th>Owner Action</th>
              </tr>
            </thead>
            <tbody>
              {depositPagination.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty-state">
                    No {depositStatusTab.toLowerCase()} local payment deposits found.
                  </td>
                </tr>
              ) : (
                depositPagination.pageItems.map((dep) => (
                  <tr key={dep.id}>
                    <td className="mono" style={{ fontSize: '0.8rem' }}>
                      {dep.referenceCode}
                    </td>
                    <td>
                      <div>
                        <strong>{dep.attributedFullName}</strong> (@{dep.attributedUsername})
                      </div>
                      <div className="form-hint mono">{dep.receiverWalletNumber}</div>
                    </td>
                    <td>{dep.paymentMethod ?? 'Local Payment'}</td>
                    <td className="mono">••••••{dep.externalTxLast6 ?? '------'}</td>
                    <td className="text-right mono" style={{ color: 'var(--accent-emerald)', fontWeight: 700 }}>
                      {formatMmk(dep.amount)}
                    </td>
                    <td>
                      {renderStatusBadge(dep.status)}
                      {dep.declineReason && (
                        <div className="form-hint" style={{ color: '#fca5a5', maxWidth: 220 }}>
                          {dep.declineReason}
                        </div>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                      {formatDateTime(dep.createdAt)}
                    </td>
                    <td>
                      {dep.hasReceipt ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setSelectedReceiptTx(dep)}
                        >
                          <Eye size={14} />
                          <span>View Photo</span>
                        </button>
                      ) : (
                        <span className="form-hint">No file</span>
                      )}
                    </td>
                    <td>
                      {dep.status === 'PENDING' ? (
                        <div className="action-btn-group">
                          <button
                            type="button"
                            className="btn btn-emerald btn-sm"
                            disabled={actionBusyId === dep.id}
                            onClick={() => void handleConfirmDeposit(dep)}
                          >
                            <CheckCircle2 size={14} />
                            <span>Confirm</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={actionBusyId === dep.id}
                            onClick={() => {
                              setDecliningTx(dep);
                              setDeclineReason('');
                            }}
                          >
                            <XCircle size={14} />
                            <span>Decline</span>
                          </button>
                        </div>
                      ) : (
                        <span className="form-hint">
                          Reviewed by {dep.reviewedBy ?? 'owner'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={depositPagination.totalItems}
          page={depositPagination.safePage}
          pageSize={depositPageSize}
          onPageChange={setDepositPage}
          onPageSizeChange={setDepositPageSize}
        />
      </section>
      )}

      {/* Profit by User Analytics Section */}
      {activeTab === 'profit' && (
      <section className="card business-section">
        <div className="card-header">
          <div>
            <h2 className="card-title">Profit by User Analytics</h2>
            <p className="card-subtitle">
              Track 0.5% transfer fee profit per user • Click a row to view that user&apos;s transactions
            </p>
          </div>

          <div className="export-group">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleExportProfitStub('pdf')}
            >
              <Download size={14} />
              <span>Export Profit Report (PDF)</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void handleExportProfitStub('csv')}
            >
              <Download size={14} />
              <span>CSV</span>
            </button>
          </div>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Search size={15} />
            <input
              className="form-input"
              placeholder="Filter users by username or full name..."
              value={profitSearch}
              onChange={(e) => setProfitSearch(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            aria-label="Sort Profit By User"
            value={`${profitSortBy}:${profitSortDir}`}
            onChange={(e) => {
              const [col, dir] = e.target.value.split(':') as [string, 'asc' | 'desc'];
              setProfitSortBy(col);
              setProfitSortDir(dir);
            }}
          >
            {PROFIT_SORT_OPTIONS.map((opt) => (
              <option key={`${opt.sortBy}:${opt.sortDir}`} value={`${opt.sortBy}:${opt.sortDir}`}>
                Sort: {opt.label}
              </option>
            ))}
          </select>

          <TimePeriodFilter
            value={profitPeriod}
            onChange={setProfitPeriod}
            ariaLabel="Profit analytics time period"
          />
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th className="sortable" onClick={() => handleProfitHeaderSort('username')}>
                  <span className="sort-th-content">
                    User <ArrowUpDown size={13} />
                  </span>
                </th>
                <th>Wallet Number</th>
                <th
                  className="sortable text-right"
                  onClick={() => handleProfitHeaderSort('transactionCount')}
                >
                  <span className="sort-th-content">
                    Tx Count <ArrowUpDown size={13} />
                  </span>
                </th>
                <th className="sortable text-right" onClick={() => handleProfitHeaderSort('volume')}>
                  <span className="sort-th-content">
                    Total Volume <ArrowUpDown size={13} />
                  </span>
                </th>
                <th className="sortable text-right" onClick={() => handleProfitHeaderSort('profit')}>
                  <span className="sort-th-content">
                    Owner Profit (0.5%) <ArrowUpDown size={13} />
                  </span>
                </th>
                <th className="text-right">Avg Fee / Tx</th>
                <th className="sortable" onClick={() => handleProfitHeaderSort('lastActivity')}>
                  <span className="sort-th-content">
                    Last Activity <ArrowUpDown size={13} />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {profitPagination.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    No users match the selected search or time period.
                  </td>
                </tr>
              ) : (
                profitPagination.pageItems.map((row) => {
                  const isSelected = selectedUserFilter?.userId === row.userId;
                  return (
                    <tr
                      key={row.userId}
                      className={`clickable-row ${isSelected ? 'selected-row' : ''}`}
                      onClick={() => {
                        setSelectedUserFilter((prev) =>
                          prev?.userId === row.userId ? null : row
                        );
                        setActiveTab('transactions');
                      }}
                    >
                      <td>
                        <div>
                          <strong>{row.fullName}</strong>
                        </div>
                        <div className="form-hint">@{row.username}</div>
                      </td>
                      <td className="mono">{row.walletNumber}</td>
                      <td className="text-right mono">{row.transactionCount}</td>
                      <td className="text-right mono">{formatMmk(row.totalVolume)}</td>
                      <td
                        className="text-right mono"
                        style={{ color: 'var(--accent-emerald)', fontWeight: 700 }}
                      >
                        {formatMmk(row.totalProfit)}
                      </td>
                      <td className="text-right mono" style={{ color: 'var(--text-secondary)' }}>
                        {formatMmk(row.avgFeePerTx)}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                        {formatDateTime(row.lastTransactionAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={profitPagination.totalItems}
          page={profitPagination.safePage}
          pageSize={profitPageSize}
          onPageChange={setProfitPage}
          onPageSizeChange={setProfitPageSize}
        />
      </section>
      )}

      {/* Platform Transaction Tracking Table */}
      {activeTab === 'transactions' && (
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Platform Transaction Tracking</h2>
            <p className="card-subtitle">
              Audit all MMK transfers &amp; deposits, flag suspicious entries, and export reports
            </p>
          </div>

          <div className="export-group">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleExportTransactionsStub('pdf')}
            >
              <Download size={14} />
              <span>Export Transactions (PDF)</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void handleExportTransactionsStub('csv')}
            >
              <Download size={14} />
              <span>CSV</span>
            </button>
          </div>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Search size={15} />
            <input
              className="form-input"
              placeholder="Search ref code, wallet, user, note..."
              value={txSearch}
              onChange={(e) => setTxSearch(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            value={txStatusFilter}
            onChange={(e) => setTxStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="PENDING">PENDING</option>
            <option value="FLAGGED">FLAGGED</option>
            <option value="DECLINED">DECLINED</option>
          </select>

          <select
            className="form-select"
            value={txTypeFilter}
            onChange={(e) => setTxTypeFilter(e.target.value)}
          >
            <option value="ALL">All Types</option>
            <option value="TRANSFER">TRANSFER</option>
            <option value="DEPOSIT">DEPOSIT</option>
          </select>

          <TimePeriodFilter
            value={txPeriod}
            onChange={setTxPeriod}
            ariaLabel="Platform transactions time period"
          />

          {selectedUserFilter && (
            <span className="active-filter-chip">
              <span>User: @{selectedUserFilter.username}</span>
              <button
                type="button"
                onClick={() => setSelectedUserFilter(null)}
                title="Clear user filter"
              >
                <X size={14} />
              </button>
            </span>
          )}
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Initiator</th>
                <th>Type</th>
                <th>Flow / Method</th>
                <th className="sortable text-right" onClick={() => handleTxHeaderSort('amount')}>
                  <span className="sort-th-content">
                    Amount <ArrowUpDown size={13} />
                  </span>
                </th>
                <th
                  className="sortable text-right"
                  onClick={() => handleTxHeaderSort('platformFee')}
                >
                  <span className="sort-th-content">
                    Owner Fee <ArrowUpDown size={13} />
                  </span>
                </th>
                <th>Status</th>
                <th className="sortable" onClick={() => handleTxHeaderSort('createdAt')}>
                  <span className="sort-th-content">
                    Date <ArrowUpDown size={13} />
                  </span>
                </th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {txPagination.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty-state">
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                txPagination.pageItems.map((tx) => (
                  <tr key={tx.id}>
                    <td className="mono" style={{ fontSize: '0.8rem' }}>
                      {tx.referenceCode}
                    </td>
                    <td>
                      <strong>@{tx.attributedUsername}</strong>
                      <div className="form-hint">{tx.attributedFullName}</div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          tx.type === 'DEPOSIT' ? 'badge-emerald' : 'badge-sky'
                        }`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td>
                      {tx.type === 'TRANSFER' ? (
                        <span className="mono" style={{ fontSize: '0.82rem' }}>
                          {tx.senderWalletNumber} → {tx.receiverWalletNumber}
                        </span>
                      ) : (
                        <span>
                          {tx.paymentMethod} ••••{tx.externalTxLast6} →{' '}
                          <span className="mono">{tx.receiverWalletNumber}</span>
                        </span>
                      )}
                      {tx.description && <div className="form-hint">{tx.description}</div>}
                    </td>
                    <td className="text-right mono">{formatMmk(tx.amount)}</td>
                    <td className="text-right mono" style={{ color: 'var(--accent-emerald)' }}>
                      {formatMmk(tx.platformFee)}
                    </td>
                    <td>{renderStatusBadge(tx.status)}</td>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td>
                      <div className="action-btn-group">
                        {(tx.status === 'COMPLETED' || tx.status === 'FLAGGED') && (
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              tx.status === 'FLAGGED' ? 'btn-secondary' : 'btn-amber'
                            }`}
                            disabled={actionBusyId === tx.id}
                            onClick={() => void handleToggleFlag(tx)}
                          >
                            <Flag size={13} />
                            <span>{tx.status === 'FLAGGED' ? 'Unflag' : 'Flag'}</span>
                          </button>
                        )}
                        {tx.hasReceipt && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setSelectedReceiptTx(tx)}
                          >
                            <Eye size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={txPagination.totalItems}
          page={txPagination.safePage}
          pageSize={txPageSize}
          onPageChange={setTxPage}
          onPageSizeChange={setTxPageSize}
        />
      </section>
      )}

      <ReceiptModal
        transaction={selectedReceiptTx}
        onClose={() => setSelectedReceiptTx(null)}
      />

      {/* Decline Deposit Reason Modal */}
      {decliningTx && (
        <div className="modal-backdrop" onClick={() => setDecliningTx(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={20} style={{ color: 'var(--accent-red)' }} />
                <h3>Decline Deposit Request</h3>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setDecliningTx(null)}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ color: 'var(--text-secondary)', marginBottom: 14 }}>
              Declining <strong className="mono">{decliningTx.referenceCode}</strong> (
              {formatMmk(decliningTx.amount)} via {decliningTx.paymentMethod} ••••
              {decliningTx.externalTxLast6}) for <strong>@{decliningTx.attributedUsername}</strong>.
              No funds will be credited.
            </p>

            <form className="form-stack" onSubmit={handleDeclineSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="decline-reason">
                  Decline Reason (Shown to User)
                </label>
                <textarea
                  id="decline-reason"
                  rows={3}
                  className="form-textarea"
                  placeholder="e.g. Last 6 digits do not match the uploaded KBZPay receipt screenshot."
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  required
                />
              </div>

              <div className="header-actions" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setDecliningTx(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-danger"
                  disabled={actionBusyId === decliningTx.id || !declineReason.trim()}
                >
                  <XCircle size={15} />
                  <span>Confirm Decline</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
