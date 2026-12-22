import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, RefreshCw, Search } from 'lucide-react';
import { walletApi } from '../api/walletApi';
import { PaginationBar, TimePeriodFilter } from '../components/TableControls';
import { useToast } from '../context/ToastContext';
import type { SystemLogEntry } from '../types/models';
import { extractApiError, formatDateTime } from '../utils/formatters';
import {
  DEFAULT_TIME_PERIOD,
  matchesTimePeriod,
  paginateSlice,
  type TimePeriodValue,
} from '../utils/tableFilters';
import './SystemLogsPage.css';

const LOG_CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Log Categories' },
  { value: 'APP', label: 'Application (com.miniwallet)' },
  { value: 'SQL', label: 'Hibernate SQL (org.hibernate.SQL)' },
  { value: 'BIND', label: 'JDBC Bind Params (TRACE)' },
  { value: 'HIBERNATE', label: 'Hibernate Other' },
  { value: 'SPRING', label: 'Spring Framework' },
  { value: 'OTHER', label: 'Root / Other' },
];

const LOG_LEVEL_OPTIONS = ['ALL', 'ERROR', 'WARN', 'INFO', 'DEBUG', 'TRACE'];

export const SystemLogsPage: React.FC = () => {
  const { showToast } = useToast();

  const [entries, setEntries] = useState<SystemLogEntry[]>([]);
  const [logFilePath, setLogFilePath] = useState('logs/ojt-dev.log');
  const [fileExists, setFileExists] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [periodFilter, setPeriodFilter] = useState<TimePeriodValue>(DEFAULT_TIME_PERIOD);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await walletApi.getSystemLogs({
        level: levelFilter,
        category: categoryFilter,
        search: search.trim() || undefined,
      });
      setLogFilePath(res.logFilePath);
      setFileExists(res.fileExists);
      setEntries(res.entries);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to read system logs'), 'error');
    } finally {
      setLoading(false);
    }
  }, [levelFilter, categoryFilter, search, showToast]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filteredEntries = useMemo(
    () => entries.filter((ev) => matchesTimePeriod(ev.timestamp, periodFilter)),
    [entries, periodFilter]
  );

  const pagination = useMemo(
    () => paginateSlice(filteredEntries, page, pageSize),
    [filteredEntries, page, pageSize]
  );

  useEffect(() => {
    setPage(1);
  }, [categoryFilter, levelFilter, search, periodFilter]);

  const renderLevelBadge = (level: string) => {
    const cls =
      level === 'ERROR'
        ? 'badge-red'
        : level === 'WARN'
        ? 'badge-amber'
        : level === 'INFO'
        ? 'badge-sky'
        : level === 'DEBUG'
        ? 'badge-emerald'
        : 'badge-muted';
    return <span className={`badge ${cls}`}>{level}</span>;
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1>
            <FileText size={24} />
            <span>System Logs</span>
          </h1>
          <p>
            Live viewer for <span className="mono">{logFilePath}</span> (application DEBUG, Hibernate SQL, JDBC bind TRACE &amp; Spring WARN)
          </p>
        </div>
        <div className="header-actions">
          <span className="log-file-meta">
            {fileExists ? 'FILE ACTIVE' : 'WAITING FOR FIRST RESTART'}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadLogs()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>{loading ? 'Refreshing...' : 'Refresh Logs'}</span>
          </button>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Application &amp; SQL Log Entries</h2>
            <p className="card-subtitle">
              Newest entries first (shows up to last 1,000 matching entries from <span className="mono">{logFilePath}</span>)
            </p>
          </div>
          <span className="badge badge-muted">{filteredEntries.length} entries</span>
        </div>

        <div className="toolbar">
          <select
            className="form-select"
            aria-label="Filter by log category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            {LOG_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            className="form-select"
            aria-label="Filter by log level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
          >
            {LOG_LEVEL_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl === 'ALL' ? 'All Levels' : lvl}
              </option>
            ))}
          </select>

          <div className="search-box">
            <Search size={15} />
            <input
              className="form-input"
              placeholder="Search message, logger, SQL, thread..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <TimePeriodFilter
            value={periodFilter}
            onChange={setPeriodFilter}
            ariaLabel="System logs time period"
          />
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Level</th>
                <th>Category</th>
                <th>Timestamp</th>
                <th>Logger</th>
                <th>Message / SQL</th>
              </tr>
            </thead>
            <tbody>
              {pagination.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    {!fileExists
                      ? `Log file '${logFilePath}' has not been created yet. Restart the Spring Boot backend (dev profile) to start writing logs.`
                      : 'No log entries match the selected filters.'}
                  </td>
                </tr>
              ) : (
                pagination.pageItems.map((entry, idx) => (
                  <tr key={`${entry.timestamp}-${entry.logger}-${idx}`}>
                    <td>{renderLevelBadge(entry.level)}</td>
                    <td>
                      <span className="badge badge-muted">{entry.category}</span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                      {entry.timestamp ? formatDateTime(entry.timestamp) : '—'}
                    </td>
                    <td className="log-logger-cell">
                      <div>{entry.logger}</div>
                      <div className="form-hint">[{entry.thread}]</div>
                    </td>
                    <td className="log-message-cell">{entry.message}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={pagination.totalItems}
          page={pagination.safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[10, 25, 50, 100]}
        />
      </section>
    </div>
  );
};
