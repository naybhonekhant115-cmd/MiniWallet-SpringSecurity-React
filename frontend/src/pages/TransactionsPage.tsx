import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, History, RefreshCw, Search, Wallet as WalletIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { walletApi } from '../api/walletApi';
import { ReceiptModal } from '../components/ReceiptModal';
import { PaginationBar, TimePeriodFilter } from '../components/TableControls';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { TransactionRecord, WalletInfo } from '../types/models';
import { extractApiError, formatDateTime, formatMmk } from '../utils/formatters';
import {
  DEFAULT_TIME_PERIOD,
  matchesTimePeriod,
  paginateSlice,
  type TimePeriodValue,
} from '../utils/tableFilters';

export const TransactionsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [periodFilter, setPeriodFilter] = useState<TimePeriodValue>(DEFAULT_TIME_PERIOD);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedReceiptTx, setSelectedReceiptTx] = useState<TransactionRecord | null>(null);

  const loadTransactions = useCallback(async () => {
    if (!user?.walletId) {
      setWallet(null);
      setTransactions([]);
      return;
    }
    setLoading(true);
    try {
      const w = await walletApi.getWalletByUserId(user.id);
      setWallet(w);
      const txs = await walletApi.getWalletTransactions(w.id);
      setTransactions(txs);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load transactions'), 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.walletId, showToast]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && tx.status !== statusFilter) return false;
      if (!matchesTimePeriod(tx.createdAt, periodFilter)) return false;
      if (!q) return true;
      return (
        tx.referenceCode.toLowerCase().includes(q) ||
        (tx.description ?? '').toLowerCase().includes(q) ||
        (tx.paymentMethod ?? '').toLowerCase().includes(q) ||
        (tx.externalTxLast6 ?? '').toLowerCase().includes(q) ||
        (tx.senderUsername ?? '').toLowerCase().includes(q) ||
        tx.receiverUsername.toLowerCase().includes(q) ||
        tx.receiverWalletNumber.toLowerCase().includes(q)
      );
    });
  }, [transactions, typeFilter, statusFilter, periodFilter, search]);

  const txPagination = useMemo(
    () => paginateSlice(filteredTransactions, page, pageSize),
    [filteredTransactions, page, pageSize]
  );

  useEffect(() => {
    setPage(1);
  }, [typeFilter, statusFilter, periodFilter, search]);

  const renderStatusBadge = (status: TransactionRecord['status']) => {
    switch (status) {
      case 'COMPLETED':
        return <span className="badge badge-emerald">Completed</span>;
      case 'PENDING':
        return <span className="badge badge-amber">Pending Owner</span>;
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
            <History size={24} />
            <span>Transaction History</span>
          </h1>
          <p>
            Recent MMK deposits, transfers, 0.5% platform fees, and payment receipts
            {wallet ? ` for ${wallet.walletNumber}` : ''}
          </p>
        </div>
        <div className="header-actions">
          <Link to="/wallet" className="btn btn-secondary">
            <WalletIcon size={15} />
            <span>Back to Wallet</span>
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadTransactions()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent Transactions</h2>
            <p className="card-subtitle">
              Showing {filteredTransactions.length} of {transactions.length} wallet record(s)
            </p>
          </div>
          <span className="badge badge-muted">{transactions.length} records</span>
        </div>

        <div className="toolbar" style={{ marginBottom: 16 }}>
          <div className="search-box">
            <Search size={15} />
            <input
              className="form-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference, counterparty, payment method..."
            />
          </div>

          <select
            className="form-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by type"
          >
            <option value="ALL">All Types</option>
            <option value="DEPOSIT">Deposits</option>
            <option value="TRANSFER">Transfers</option>
          </select>

          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="PENDING">Pending</option>
            <option value="FLAGGED">Flagged</option>
            <option value="DECLINED">Declined</option>
          </select>

          <TimePeriodFilter
            value={periodFilter}
            onChange={setPeriodFilter}
            ariaLabel="Transaction history time period"
          />
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Type</th>
                <th>Counterparty / Payment</th>
                <th className="text-right">Principal (MMK)</th>
                <th className="text-right">0.5% Fee</th>
                <th>Status</th>
                <th>Date</th>
                <th>Proof</th>
              </tr>
            </thead>
            <tbody>
              {txPagination.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty-state">
                    {transactions.length === 0
                      ? 'No transactions recorded for this wallet yet.'
                      : 'No transactions match your current filters.'}
                  </td>
                </tr>
              ) : (
                txPagination.pageItems.map((tx) => {
                  const isIncoming = tx.type === 'DEPOSIT' || tx.receiverWalletId === wallet?.id;
                  const counterparty =
                    tx.type === 'DEPOSIT'
                      ? `${tx.paymentMethod ?? 'Local'} ••••${tx.externalTxLast6 ?? '------'}`
                      : isIncoming
                      ? `From ${tx.senderUsername ?? tx.senderWalletNumber}`
                      : `To ${tx.receiverUsername} (${tx.receiverWalletNumber})`;

                  return (
                    <tr key={tx.id}>
                      <td className="mono" style={{ fontSize: '0.8rem' }}>
                        {tx.referenceCode}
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
                        <div>{counterparty}</div>
                        {tx.description && <div className="form-hint">{tx.description}</div>}
                        {tx.status === 'DECLINED' && tx.declineReason && (
                          <div style={{ marginTop: 4, fontSize: '0.78rem', color: '#fca5a5' }}>
                            Declined: {tx.declineReason}
                          </div>
                        )}
                      </td>
                      <td
                        className="text-right mono"
                        style={{
                          color: isIncoming ? 'var(--accent-emerald)' : 'var(--text-primary)',
                          fontWeight: 600,
                        }}
                      >
                        {isIncoming ? '+' : '-'}
                        {formatMmk(tx.amount)}
                      </td>
                      <td className="text-right mono" style={{ color: 'var(--text-secondary)' }}>
                        {formatMmk(tx.platformFee)}
                      </td>
                      <td>{renderStatusBadge(tx.status)}</td>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td>
                        {tx.hasReceipt ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setSelectedReceiptTx(tx)}
                          >
                            <Eye size={14} />
                            <span>Receipt</span>
                          </button>
                        ) : (
                          <span className="form-hint">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={txPagination.totalItems}
          page={txPagination.safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </section>

      <ReceiptModal
        transaction={selectedReceiptTx}
        onClose={() => setSelectedReceiptTx(null)}
      />
    </div>
  );
};
