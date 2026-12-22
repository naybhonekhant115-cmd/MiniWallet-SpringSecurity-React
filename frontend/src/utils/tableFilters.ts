export type TimePeriodPreset = 'ALL' | 'TODAY' | '7D' | '30D' | 'CUSTOM';

export interface TimePeriodValue {
  preset: TimePeriodPreset;
  startDate: string;
  endDate: string;
}

export const DEFAULT_TIME_PERIOD: TimePeriodValue = {
  preset: 'ALL',
  startDate: '',
  endDate: '',
};

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function resolveDateBounds(filter: TimePeriodValue): { startDate?: string; endDate?: string } {
  const today = new Date();
  const todayKey = toLocalDateKey(today);

  if (filter.preset === 'TODAY') {
    return { startDate: todayKey, endDate: todayKey };
  }
  if (filter.preset === '7D') {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return { startDate: toLocalDateKey(start), endDate: todayKey };
  }
  if (filter.preset === '30D') {
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    return { startDate: toLocalDateKey(start), endDate: todayKey };
  }
  if (filter.preset === 'CUSTOM') {
    return {
      startDate: filter.startDate || undefined,
      endDate: filter.endDate || undefined,
    };
  }
  return {};
}

export function matchesTimePeriod(
  dateIso: string | null | undefined,
  filter: TimePeriodValue
): boolean {
  if (filter.preset === 'ALL') return true;
  if (!dateIso) return false;

  const parsed = new Date(dateIso);
  if (Number.isNaN(parsed.getTime())) return false;

  const itemKey = toLocalDateKey(parsed);
  const { startDate, endDate } = resolveDateBounds(filter);
  if (startDate && itemKey < startDate) return false;
  if (endDate && itemKey > endDate) return false;
  return true;
}

export function paginateSlice<T>(items: T[], page: number, pageSize: number) {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startOffset = (safePage - 1) * pageSize;
  const pageItems = items.slice(startOffset, startOffset + pageSize);

  return {
    pageItems,
    safePage,
    totalPages,
    startIndex: totalItems === 0 ? 0 : startOffset + 1,
    endIndex: Math.min(startOffset + pageSize, totalItems),
    totalItems,
  };
}
