import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Lock,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldBan,
  Snowflake,
  Unlock,
} from 'lucide-react';
import { walletApi } from '../api/walletApi';
import { PaginationBar, TimePeriodFilter } from '../components/TableControls';
import { useToast } from '../context/ToastContext';
import type {
  AccountStatus,
  AdminUserWallet,
  SecurityEvent,
  SecurityOverview,
  Severity,
  WalletStatus,
} from '../types/models';
import { extractApiError, formatDateTime, formatMmk } from '../utils/formatters';
import {
  DEFAULT_TIME_PERIOD,
  matchesTimePeriod,
  paginateSlice,
  resolveDateBounds,
  type TimePeriodValue,
} from '../utils/tableFilters';
import './SecurityAdminPage.css';

export const SecurityAdminPage: React.FC = () => {
  const { showToast } = useToast();

  const [overview, setOverview] = useState<SecurityOverview | null>(null);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [users, setUsers] = useState<AdminUserWallet[]>([]);

  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [eventPeriod, setEventPeriod] = useState<TimePeriodValue>(DEFAULT_TIME_PERIOD);
  const [eventPage, setEventPage] = useState(1);
  const [eventPageSize, setEventPageSize] = useState(10);
  const [userSearch, setUserSearch] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [streamStatus, setStreamStatus] = useState<'connecting' | 'live' | 'disconnected'>('connecting');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const severityFilterRef = useRef(severityFilter);
  const eventTypeFilterRef = useRef(eventTypeFilter);
  severityFilterRef.current = severityFilter;
  eventTypeFilterRef.current = eventTypeFilter;

  const loadSecurityData = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, ev, us] = await Promise.all([
        walletApi.getSecurityOverview(),
        walletApi.getSecurityEvents({
          severity: severityFilter !== 'ALL' ? severityFilter : undefined,
          eventType: eventTypeFilter.trim() || undefined,
        }),
        walletApi.getAdminUsers(),
      ]);
      setOverview(ov);
      setEvents(ev);
      setUsers(us);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load security telemetry'), 'error');
    } finally {
      setLoading(false);
    }
  }, [severityFilter, eventTypeFilter, showToast]);

  useEffect(() => {
    void loadSecurityData();
  }, [loadSecurityData]);

  // Real-time SSE stream authenticated with Bearer JWT
  useEffect(() => {
    return walletApi.subscribeSecurityEvents(
      (incoming) => {
        const sev = severityFilterRef.current;
        const typeQ = eventTypeFilterRef.current.trim().toLowerCase();
        const matchesSev = sev === 'ALL' || incoming.severity === sev;
        const matchesType = !typeQ || incoming.eventType.toLowerCase().includes(typeQ);

        if (matchesSev && matchesType) {
          setEvents((prev) =>
            prev.some((e) => e.id === incoming.id) ? prev : [incoming, ...prev]
          );
        }

        setOverview((prev) =>
          prev
            ? {
                ...prev,
                totalAlerts: prev.totalAlerts + 1,
                criticalAlerts: prev.criticalAlerts + (incoming.severity === 'CRITICAL' ? 1 : 0),
                highAlerts: prev.highAlerts + (incoming.severity === 'HIGH' ? 1 : 0),
              }
            : prev
        );

        if (incoming.severity === 'HIGH' || incoming.severity === 'CRITICAL') {
          showToast(`Security Alert (${incoming.severity}): ${incoming.eventType}`, 'warning');
        }
      },
      (status) => setStreamStatus(status)
    );
  }, [showToast]);

  const handleUpdateAccountStatus = async (userId: string, status: AccountStatus) => {
    setBusyKey(`user-${userId}`);
    try {
      const updated = await walletApi.updateUserAccountStatus(userId, status);
      showToast(`Account @${updated.username} set to ${updated.accountStatus}`, 'info');
      await loadSecurityData();
    } catch (err) {
      showToast(extractApiError(err, 'Failed to update account status'), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateWalletStatus = async (walletId: string, status: WalletStatus) => {
    setBusyKey(`wallet-${walletId}`);
    try {
      const updated = await walletApi.updateWalletStatus(walletId, status);
      showToast(`Wallet ${updated.walletNumber} set to ${updated.walletStatus}`, 'info');
      await loadSecurityData();
    } catch (err) {
      showToast(extractApiError(err, 'Failed to update wallet status'), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const filteredEvents = useMemo(
    () => events.filter((ev) => matchesTimePeriod(ev.createdAt, eventPeriod)),
    [events, eventPeriod]
  );

  const eventPagination = useMemo(
    () => paginateSlice(filteredEvents, eventPage, eventPageSize),
    [filteredEvents, eventPage, eventPageSize]
  );

  useEffect(() => {
    setEventPage(1);
  }, [severityFilter, eventTypeFilter, eventPeriod]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      u.fullName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q) ||
      u.authProvider.toLowerCase().includes(q) ||
      u.accountStatus.toLowerCase().includes(q) ||
      (u.walletNumber ?? '').toLowerCase().includes(q) ||
      (u.walletStatus ?? '').toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const userPagination = useMemo(
    () => paginateSlice(filteredUsers, userPage, userPageSize),
    [filteredUsers, userPage, userPageSize]
  );

  useEffect(() => {
    setUserPage(1);
  }, [userSearch]);

  const handleExportThreatsStub = async (format: 'pdf' | 'csv') => {
    try {
      const bounds = resolveDateBounds(eventPeriod);
      const res = await walletApi.exportReportStub('threats', {
        severity: severityFilter !== 'ALL' ? severityFilter : undefined,
        startDate: bounds.startDate,
        endDate: bounds.endDate,
        format,
      });
      showToast(
        `${res.message} (${res.format.toUpperCase()} • ${res.recordCount} threat events ready)`,
        'info'
      );
    } catch (err) {
      showToast(extractApiError(err, 'Threat export stub failed'), 'error');
    }
  };

  const renderSeverityBadge = (severity: Severity) => {
    const badgeClass =
      severity === 'CRITICAL'
        ? 'badge-red'
        : severity === 'HIGH'
        ? 'badge-amber'
        : severity === 'MEDIUM'
        ? 'badge-sky'
        : 'badge-muted';

    return (
      <span className={`badge ${badgeClass}`}>
        <span className={`severity-dot severity-${severity}`} />
        <span>{severity}</span>
      </span>
    );
  };

  const streamLabel =
    streamStatus === 'live'
      ? 'LIVE SSE'
      : streamStatus === 'connecting'
      ? 'CONNECTING...'
      : 'RECONNECTING...';

  const streamClass =
    streamStatus === 'live'
      ? 'badge-emerald'
      : streamStatus === 'connecting'
      ? 'badge-sky'
      : 'badge-amber';

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1>
            <ShieldAlert size={24} />
            <span>Security Admin Portal</span>
          </h1>
          <p>
            Live Spring Security event feed (SSE) and instant account/wallet containment
          </p>
        </div>
        <div className="header-actions">
          <span className={`badge ${streamClass}`}>
            <Radio size={13} />
            <span>{streamLabel}</span>
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadSecurityData()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Security KPI Cards */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Security Alerts</div>
          <div className="kpi-value sky">{overview?.totalAlerts ?? 0}</div>
          <div className="kpi-hint">Recorded in security_events</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Critical Alerts</div>
          <div className="kpi-value red">{overview?.criticalAlerts ?? 0}</div>
          <div className="kpi-hint">Immediate containment triage</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">High Severity Alerts</div>
          <div className="kpi-value amber">{overview?.highAlerts ?? 0}</div>
          <div className="kpi-hint">IDOR / Access Denied / Banned Login</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Locked / Banned Users</div>
          <div className="kpi-value red">{overview?.lockedOrBannedUsers ?? 0}</div>
          <div className="kpi-hint">Accounts restricted from login/transfer</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Frozen Wallets</div>
          <div className="kpi-value amber">{overview?.frozenWallets ?? 0}</div>
          <div className="kpi-hint">MMK wallets blocked from movement</div>
        </div>
      </section>

      {/* Real-Time Threat Feed Table */}
      <section className="card sec-section">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Radio size={18} style={{ color: 'var(--accent-emerald)' }} />
              <span>Real-Time Threat Feed</span>
            </h2>
            <p className="card-subtitle">
              Streams live LOGIN_FAILED, ACCESS_DENIED, INVALID_TOKEN, IDOR_ATTEMPT, CRYPTO_TRADING_ALERT &amp; WALLET_AUTO_FROZEN events via SSE
            </p>
          </div>

          <div className="containment-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleExportThreatsStub('pdf')}
            >
              <Download size={14} />
              <span>Export Threat Report (PDF)</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void handleExportThreatsStub('csv')}
            >
              <Download size={14} />
              <span>CSV</span>
            </button>
          </div>
        </div>

        <div className="toolbar">
          <select
            className="form-select"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>

          <input
            className="form-input"
            placeholder="Filter by event type (e.g. LOGIN_FAILED)..."
            value={eventTypeFilter}
            onChange={(e) => setEventTypeFilter(e.target.value)}
          />

          <TimePeriodFilter
            value={eventPeriod}
            onChange={setEventPeriod}
            ariaLabel="Threat feed time period"
          />
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Severity</th>
                <th>Timestamp</th>
                <th>Event Type</th>
                <th>Username</th>
                <th>IP Address</th>
                <th>Endpoint</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {eventPagination.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    {events.length === 0
                      ? 'No security events recorded yet. Failed logins, forbidden requests, IDOR probes, and containment actions appear here live.'
                      : 'No security events match the selected time period.'}
                  </td>
                </tr>
              ) : (
                eventPagination.pageItems.map((ev) => (
                  <tr key={ev.id}>
                    <td>{renderSeverityBadge(ev.severity)}</td>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                      {formatDateTime(ev.createdAt)}
                    </td>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {ev.eventType}
                    </td>
                    <td className="mono">{ev.username || '—'}</td>
                    <td className="mono" style={{ color: 'var(--text-secondary)' }}>
                      {ev.ipAddress}
                    </td>
                    <td className="mono" style={{ fontSize: '0.8rem', color: 'var(--accent-sky)' }}>
                      {ev.endpoint}
                    </td>
                    <td style={{ maxWidth: 340, color: 'var(--text-secondary)' }}>{ev.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={eventPagination.totalItems}
          page={eventPagination.safePage}
          pageSize={eventPageSize}
          onPageChange={setEventPage}
          onPageSizeChange={setEventPageSize}
        />
      </section>

      {/* Containment Controls Panel */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Containment Controls Panel</h2>
            <p className="card-subtitle">
              Lock/Unlock user accounts and Freeze/Unfreeze MMK wallets in one click
            </p>
          </div>
          <span className="badge badge-muted">
            {filteredUsers.length} {userSearch.trim() ? `of ${users.length} ` : ''}accounts
          </span>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Search size={15} />
            <input
              className="form-input"
              placeholder="Search user, @username, email, wallet #, role, status..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role / Auth</th>
                <th>Account Status</th>
                <th>Wallet</th>
                <th className="text-right">Balance (MMK)</th>
                <th>Wallet Status</th>
                <th>Containment Actions</th>
              </tr>
            </thead>
            <tbody>
              {userPagination.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    {users.length === 0
                      ? 'No accounts found.'
                      : 'No accounts match your search.'}
                  </td>
                </tr>
              ) : (
              userPagination.pageItems.map((u) => (
                <tr key={u.userId}>
                  <td>
                    <div>
                      <strong>{u.fullName}</strong>
                    </div>
                    <div className="form-hint">
                      @{u.username} • {u.email}
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-muted">{u.role.replace('ROLE_', '')}</span>
                    <div className="form-hint">{u.authProvider}</div>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        u.accountStatus === 'ACTIVE'
                          ? 'badge-emerald'
                          : u.accountStatus === 'LOCKED'
                          ? 'badge-amber'
                          : 'badge-red'
                      }`}
                    >
                      {u.accountStatus}
                    </span>
                  </td>
                  <td className="mono">{u.walletNumber ?? '—'}</td>
                  <td className="text-right mono">
                    {u.balance !== null ? formatMmk(u.balance) : '—'}
                  </td>
                  <td>
                    {u.walletStatus ? (
                      <span
                        className={`badge ${
                          u.walletStatus === 'ACTIVE' ? 'badge-emerald' : 'badge-red'
                        }`}
                      >
                        {u.walletStatus}
                      </span>
                    ) : (
                      <span className="form-hint">None</span>
                    )}
                  </td>
                  <td>
                    <div className="containment-actions">
                      {u.accountStatus === 'ACTIVE' ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-amber btn-sm"
                            disabled={busyKey === `user-${u.userId}`}
                            onClick={() => void handleUpdateAccountStatus(u.userId, 'LOCKED')}
                          >
                            <Lock size={13} />
                            <span>Lock</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={busyKey === `user-${u.userId}`}
                            onClick={() => void handleUpdateAccountStatus(u.userId, 'BANNED')}
                          >
                            <ShieldBan size={13} />
                            <span>Ban</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-emerald btn-sm"
                          disabled={busyKey === `user-${u.userId}`}
                          onClick={() => void handleUpdateAccountStatus(u.userId, 'ACTIVE')}
                        >
                          <Unlock size={13} />
                          <span>Unlock</span>
                        </button>
                      )}

                      {u.walletId && (
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            u.walletStatus === 'ACTIVE' ? 'btn-danger' : 'btn-secondary'
                          }`}
                          disabled={busyKey === `wallet-${u.walletId}`}
                          onClick={() =>
                            void handleUpdateWalletStatus(
                              u.walletId!,
                              u.walletStatus === 'ACTIVE' ? 'FROZEN' : 'ACTIVE'
                            )
                          }
                        >
                          <Snowflake size={13} />
                          <span>{u.walletStatus === 'ACTIVE' ? 'Freeze Wallet' : 'Unfreeze Wallet'}</span>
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
          totalItems={userPagination.totalItems}
          page={userPagination.safePage}
          pageSize={userPageSize}
          onPageChange={setUserPage}
          onPageSizeChange={setUserPageSize}
        />
      </section>
    </div>
  );
};
