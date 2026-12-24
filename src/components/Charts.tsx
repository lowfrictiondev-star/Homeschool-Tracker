import { useMemo } from 'react';
import type { Lesson } from '@/lib/types';

export interface BarDatum {
  label: string;
  count: number;
  minutes: number;
}

export function lessonsBySubject(lessons: Lesson[]): BarDatum[] {
  const map = new Map<string, { count: number; minutes: number }>();
  for (const l of lessons) {
    const cur = map.get(l.subject_name) ?? { count: 0, minutes: 0 };
    cur.count += 1;
    cur.minutes += l.duration_minutes ?? 0;
    map.set(l.subject_name, cur);
  }
  return [...map.entries()]
    .map(([label, v]) => ({ label, ...v }))
    .sort((a, b) => b.count - a.count);
}

export function dailyActivity(lessons: Lesson[], startDate: string, endDate: string): BarDatum[] {
  const out: BarDatum[] = [];
  const byDate = new Map<string, { count: number; minutes: number }>();
  for (const l of lessons) {
    const cur = byDate.get(l.entry_date) ?? { count: 0, minutes: 0 };
    cur.count += 1;
    cur.minutes += l.duration_minutes ?? 0;
    byDate.set(l.entry_date, cur);
  }
  // iterate dates
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const v = byDate.get(key) ?? { count: 0, minutes: 0 };
    out.push({ label: key, ...v });
  }
  return out;
}

export function weeklyTrend(lessons: Lesson[], startDate: string, endDate: string): BarDatum[] {
  const buckets = new Map<string, { count: number; minutes: number }>();
  for (const l of lessons) {
    // Monday-start week key
    const [y, m, d] = l.entry_date.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dow = (dt.getDay() + 6) % 7;
    dt.setDate(dt.getDate() - dow);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const cur = buckets.get(key) ?? { count: 0, minutes: 0 };
    cur.count += 1;
    cur.minutes += l.duration_minutes ?? 0;
    buckets.set(key, cur);
  }
  return [...buckets.entries()]
    .filter(([wk]) => wk >= startDate && wk <= endDate)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([label, v]) => ({ label, ...v }));
}

export function monthlyTrend(lessons: Lesson[]): BarDatum[] {
  const buckets = new Map<string, { count: number; minutes: number }>();
  for (const l of lessons) {
    const key = l.entry_date.slice(0, 7);
    const cur = buckets.get(key) ?? { count: 0, minutes: 0 };
    cur.count += 1;
    cur.minutes += l.duration_minutes ?? 0;
    buckets.set(key, cur);
  }
  return [...buckets.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([label, v]) => ({ label, ...v }));
}

/** Horizontal bar chart rendered with divs; prints reliably. */
export function HBarChart({
  data,
  valueKey,
  emptyLabel = 'No data for this period',
}: {
  data: BarDatum[];
  valueKey: 'count' | 'minutes';
  emptyLabel?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  if (data.length === 0) {
    return <p className="py-6 text-center text-sm text-warmgray-500">{emptyLabel}</p>;
  }
  return (
    <ul className="space-y-2">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-0.5 flex justify-between text-xs">
            <span className="font-medium text-charcoal">{d.label}</span>
            <span className="text-warmgray-500">
              {valueKey === 'count' ? `${d.count} lesson${d.count !== 1 ? 's' : ''}` : `${Math.round((d.minutes / 60) * 10) / 10} hrs`}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-warmgray-100">
            <div
              className="h-full rounded-full bg-sage-500"
              style={{ width: `${Math.max(2, (d[valueKey] / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Vertical column chart for daily / weekly / monthly series. */
export function VBarChart({
  data,
  valueKey,
  labelFormatter,
  emptyLabel = 'No data for this period',
}: {
  data: BarDatum[];
  valueKey: 'count' | 'minutes';
  labelFormatter?: (label: string) => string;
  emptyLabel?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  if (data.length === 0) {
    return <p className="py-6 text-center text-sm text-warmgray-500">{emptyLabel}</p>;
  }
  return (
    <div className="flex items-end gap-1.5" style={{ height: 130 }}>
      {data.map((d, i) => {
        const v = d[valueKey];
        const heightPct = v === 0 ? 2 : Math.max(6, (v / max) * 100);
        return (
          <div key={d.label + i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className={`text-[10px] font-semibold ${v > 0 ? 'text-sage-700' : 'text-warmgray-300'}`}>
              {v > 0 ? (valueKey === 'count' ? v : (v / 60).toFixed(1)) : ''}
            </span>
            <div
              className="w-full max-w-8 rounded-t-md bg-sage-400"
              style={{ height: `${heightPct}%` }}
              role="img"
              aria-label={`${d.label}: ${v}`}
            />
            <span className="w-full truncate text-center text-[9px] text-warmgray-400">
              {labelFormatter ? labelFormatter(d.label) : d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function dayLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });
}

export function weekLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function useSubjectColors(data: BarDatum[]): string[] {
  return useMemo(() => data.map((_, i) => SHADES[i % SHADES.length]), [data]);
}

const SHADES = ['#455B4B', '#5C7666', '#75917E', '#8FA895', '#B0C7B8', '#CDDCD2', '#E5EDE7'];
