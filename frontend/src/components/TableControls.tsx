import React from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import type { TimePeriodPreset, TimePeriodValue } from '../utils/tableFilters';
import './TableControls.css';

interface TimePeriodFilterProps {
  value: TimePeriodValue;
  onChange: (next: TimePeriodValue) => void;
  ariaLabel?: string;
}

export const TimePeriodFilter: React.FC<TimePeriodFilterProps> = ({
  value,
  onChange,
  ariaLabel = 'Time period filter',
}) => {
  return (
    <div className="time-filter-group">
      <span className="time-filter-label">
        <Calendar size={14} />
        <span>Period</span>
      </span>
      <select
        className="form-select"
        aria-label={ariaLabel}
        value={value.preset}
        onChange={(e) => {
          const preset = e.target.value as TimePeriodPreset;
          onChange({
            preset,
            startDate: preset === 'CUSTOM' ? value.startDate : '',
            endDate: preset === 'CUSTOM' ? value.endDate : '',
          });
        }}
      >
        <option value="ALL">All Time</option>
        <option value="TODAY">Today</option>
        <option value="7D">Last 7 Days</option>
        <option value="30D">Last 30 Days</option>
        <option value="CUSTOM">Custom Range</option>
      </select>

      {value.preset === 'CUSTOM' && (
        <>
          <input
            type="date"
            className="form-input"
            aria-label="From date"
            value={value.startDate}
            onChange={(e) => onChange({ ...value, startDate: e.target.value })}
          />
          <span className="form-hint">to</span>
          <input
            type="date"
            className="form-input"
            aria-label="To date"
            value={value.endDate}
            onChange={(e) => onChange({ ...value, endDate: e.target.value })}
          />
        </>
      )}
    </div>
  );
};

interface PaginationBarProps {
  totalItems: number;
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  pageSizeOptions?: number[];
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, totalItems);

  return (
    <div className="pagination-bar">
      <div className="pagination-info">
        <span>
          Showing <strong className="mono">{startIndex}–{endIndex}</strong> of{' '}
          <strong className="mono">{totalItems}</strong>
        </span>
        <label className="pagination-size">
          <span>Rows</span>
          <select
            className="form-select"
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="pagination-controls">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          <ChevronLeft size={14} />
          <span>Prev</span>
        </button>
        <span className="pagination-page-label">
          Page {safePage} / {totalPages}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          <span>Next</span>
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
};
