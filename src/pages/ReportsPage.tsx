import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Printer, Download, BookOpen } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { listStudents, listLessons, listJournalNotes, listDailyTime, listJournalPhotos, getPhotoUrl } from '@/lib/db';
import {
  todayStr, addDays, isoWeekStart, formatMinutes, activityTypeLabel,
  formatDateLong, type Student, type Lesson, type JournalNote, type JournalPhoto, type Family,
} from '@/lib/types';
import { StudentPicker } from '@/components/StudentPicker';
import { EmptyState } from '@/components/EmptyState';
import { PhotoThumb } from '@/components/PhotoThumb';
import { useToast } from '@/components/Toast';
import { lessonsBySubject, dailyActivity, weeklyTrend, monthlyTrend, HBarChart, VBarChart, dayLabel, weekLabel, monthLabel } from '@/components/Charts';

type Period = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'custom';

export function ReportsPage() {
  const { family } = useApp();
  const toast = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [selected, setSelected] = useState<string>('family');
  const [period, setPeriod] = useState<Period>('weekly');
  const [anchor, setAnchor] = useState(todayStr());
  const [customStart, setCustomStart] = useState(addDays(todayStr(), -30));
  const [customEnd, setCustomEnd] = useState(todayStr());
  const [includeDescriptions, setIncludeDescriptions] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [includePhotos, setIncludePhotos] = useState(false);
  const [photoMode, setPhotoMode] = useState<'all' | 'selected' | 'none'>('all');
  const [includeGraphs, setIncludeGraphs] = useState(true);
  const [includeHours, setIncludeHours] = useState(true);
  const [photoSelection, setPhotoSelection] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState(false);

  const start = useMemo(() => rangeFor(period, anchor, customStart, customEnd)[0], [period, anchor, customStart, customEnd]);
  const end = useMemo(() => rangeFor(period, anchor, customStart, customEnd)[1], [period, anchor, customStart, customEnd]);

  const [data, setData] = useState<{
    lessons: Lesson[];
    notes: JournalNote[];
    photos: (JournalPhoto & { lessonId: string | null; lessonTitle?: string })[];
    dailyTotals: { entry_date: string; manual_total_minutes: number | null; reported_source: string; student_id?: string }[];
  }>({ lessons: [], notes: [], photos: [], dailyTotals: [] });
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!family) return;
    setLoading(true);
    try {
      const allStudents = await listStudents();
      setStudents(allStudents);

      const studentId = selected !== 'family' ? selected : undefined;
      const studentIds = studentId ? [studentId] : allStudents.map((s) => s.id);

      const [allLessons, notesResults, photosResults, totalsResults] = await Promise.all([
        listLessons({ studentId, startDate: start, endDate: end }),
        Promise.all(studentIds.map((id) => listJournalNotes(id, start, end))),
        Promise.all(studentIds.map((id) => listJournalPhotos(id, start, end))),
        Promise.all(studentIds.map((id) => listDailyTime(id, start, end))),
      ]);

      setData({
        lessons: allLessons,
        notes: notesResults.flat(),
        photos: photosResults.flat().map((p) => ({ ...p, lessonId: null })),
        dailyTotals: totalsResults.flat(),
      });
    } catch {
      toast('error', 'Could not build the report. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [family, selected, start, end, toast]);

  useEffect(() => {
    load();
  }, [load]);

  // Reset photo selection when the range changes
  useEffect(() => {
    setPhotoSelection(new Set());
  }, [start, end, selected]);

  const studentsInScope = students.filter((s) => selected === 'family' || s.id === selected);
  const photosInPeriod = data.photos;

  const shownPhotos = photoMode === 'all' ? photosInPeriod : photosInPeriod.filter((p) => photoSelection.has(p.id));
  const lessonPhotosForSelection = includePhotos && photoMode !== 'none' ? shownPhotos : [];

  if (students.length === 0 && !loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold tracking-tight">Reports</h1>
        <EmptyState
          icon={BookOpen}
          title="No students yet"
          message="Your educational records will appear here as you document your days. Start by adding a student."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:pt-10 print:max-w-none print:p-0">
      <header className="mb-6 no-print">
        <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
        <p className="mt-1 text-sm text-warmgray-500">
          Build a professional record of what your family has learned.
        </p>
      </header>

      {data.lessons.length === 0 && !loading && (
        <div className="mb-6 no-print">
          <EmptyState
            icon={FileText}
            title="No records in this period"
            message="Your educational records will appear here as you document your days. Try a different date range, or add lessons in the journal."
          />
        </div>
      )}

      {/* Configuration */}
      <section className="card mb-6 px-5 py-5 no-print">
        <h2 className="mb-4 text-sm font-semibold">Report options</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Student</label>
            <StudentPicker students={students} value={selected} onChange={setSelected} />
          </div>
          <div>
            <label className="label" htmlFor="rp-period">Reporting period</label>
            <select id="rp-period" className="input" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="custom">Custom range</option>
            </select>
          </div>
          {period === 'daily' && (
            <div>
              <label className="label" htmlFor="rp-day">Date</label>
              <input id="rp-day" type="date" className="input" value={anchor} max={todayStr()} onChange={(e) => e.target.value && setAnchor(e.target.value)} />
            </div>
          )}
          {period === 'weekly' && (
            <div>
              <label className="label" htmlFor="rp-week">Week of</label>
              <input id="rp-week" type="date" className="input" value={anchor} max={todayStr()} onChange={(e) => e.target.value && setAnchor(e.target.value)} />
            </div>
          )}
          {period === 'monthly' && (
            <div>
              <label className="label" htmlFor="rp-month">Month</label>
              <input id="rp-month" type="month" className="input" value={anchor.slice(0, 7)} onChange={(e) => e.target.value && setAnchor(`${e.target.value}-01`)} />
            </div>
          )}
          {period === 'quarterly' && (
            <div>
              <label className="label" htmlFor="rp-quarter">Any date in the quarter</label>
              <input id="rp-quarter" type="date" className="input" value={anchor} max={todayStr()} onChange={(e) => e.target.value && setAnchor(e.target.value)} />
            </div>
          )}
          {period === 'custom' && (
            <>
              <div>
                <label className="label" htmlFor="rp-start">From</label>
                <input id="rp-start" type="date" className="input" value={customStart} max={todayStr()} onChange={(e) => e.target.value && setCustomStart(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="rp-end">To</label>
                <input id="rp-end" type="date" className="input" value={customEnd} max={todayStr()} onChange={(e) => e.target.value && setCustomEnd(e.target.value)} />
              </div>
            </>
          )}
        </div>

        <fieldset className="mt-5">
          <legend className="label">Include in report</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Toggle label="Descriptions" checked={includeDescriptions} onChange={setIncludeDescriptions} />
            <Toggle label="Daily notes" checked={includeNotes} onChange={setIncludeNotes} />
            <Toggle label="Graphs" checked={includeGraphs} onChange={setIncludeGraphs} />
            <Toggle label="Hour summaries" checked={includeHours} onChange={setIncludeHours} />
          </div>
        </fieldset>

        <div className="mt-4">
          <Toggle label="Include photographs" checked={includePhotos} onChange={setIncludePhotos} />
          {includePhotos && (
            <div className="mt-3 rounded-xl bg-cream p-3.5">
              <div className="flex flex-wrap gap-2">
                {(['all', 'selected', 'none'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setPhotoMode(m)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      photoMode === m ? 'bg-sage-700 text-white' : 'bg-surface text-warmgray-600 border border-warmgray-100'
                    }`}
                  >
                    {m === 'all' ? `All photos in period (${photosInPeriod.length})` : m === 'selected' ? 'Selected only' : 'No photos'}
                  </button>
                ))}
              </div>
              {photoMode === 'selected' && (
                <>
                  {photosInPeriod.length === 0 ? (
                    <p className="mt-3 text-xs text-warmgray-500">No photos in this period to select.</p>
                  ) : (
                    <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                      {photosInPeriod.map((p) => {
                        const isSel = photoSelection.has(p.id);
                        return (
                          <button
                            key={p.id}
                            onClick={() =>
                              setPhotoSelection((prev) => {
                                const next = new Set(prev);
                                if (next.has(p.id)) next.delete(p.id);
                                else next.add(p.id);
                                return next;
                              })
                            }
                            className={`relative overflow-hidden rounded-lg border-2 transition-colors ${
                              isSel ? 'border-sage-600' : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                            aria-pressed={isSel}
                          >
                            <PhotoThumb storagePath={p.storage_path} className="aspect-square w-full" />
                            {isSel && <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-sage-600 text-[9px] text-white">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-2 border-t border-warmgray-100 pt-4 sm:flex-row">
          <button className="btn-primary flex-1" onClick={() => setPreview(true)} disabled={data.lessons.length === 0}>
            Preview report
          </button>
        </div>
      </section>

      {/* Quick inline summary */}
      {data.lessons.length > 0 && (
        <section className="card mb-6 grid grid-cols-2 gap-4 px-5 py-4 sm:grid-cols-4 no-print">
          <div>
            <p className="text-xs font-medium text-warmgray-500">Lessons</p>
            <p className="text-xl font-bold">{data.lessons.length}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-warmgray-500">Reported hours</p>
            <p className="text-xl font-bold">
              {formatMinutes(sumReportedMinutes(data.lessons, data.dailyTotals, studentsInScope))}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-warmgray-500">Subjects covered</p>
            <p className="text-xl font-bold">{lessonsBySubject(data.lessons).length}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-warmgray-500">Photos</p>
            <p className="text-xl font-bold">{photosInPeriod.length}</p>
          </div>
        </section>
      )}

      {preview && (
        <ReportPreviewModal
          onClose={() => setPreview(false)}
          family={family}
          students={studentsInScope}
          lessons={data.lessons}
          notes={data.notes}
          dailyTotals={data.dailyTotals}
          start={start}
          end={end}
          periodLabel={periodLabel(period, anchor, customStart, customEnd)}
          includeDescriptions={includeDescriptions}
          includeNotes={includeNotes}
          includeGraphs={includeGraphs}
          includeHours={includeHours}
          photos={lessonPhotosForSelection}
        />
      )}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-warmgray-100 bg-surface px-3.5 text-sm font-medium">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-sage-700"
      />
      {label}
    </label>
  );
}

function rangeFor(period: Period, anchor: string, customStart: string, customEnd: string): [string, string] {
  switch (period) {
    case 'daily':
      return [anchor, anchor];
    case 'weekly': {
      const ws = isoWeekStart(anchor);
      return [ws, addDays(ws, 6)];
    }
    case 'monthly': {
      const [y, m] = anchor.split('-').map(Number);
      const first = `${y}-${String(m).padStart(2, '0')}-01`;
      const lastDay = new Date(y, m, 0).getDate();
      return [first, `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`];
    }
    case 'quarterly': {
      const [y, m] = anchor.split('-').map(Number);
      const qStartM = Math.floor((m - 1) / 3) * 3 + 1;
      const qEndM = qStartM + 2;
      const lastDay = new Date(y, qEndM, 0).getDate();
      return [`${y}-${String(qStartM).padStart(2, '0')}-01`, `${y}-${String(qEndM).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`];
    }
    case 'custom':
      return [customStart, customEnd];
  }
}

export function periodLabel(period: Period, anchor: string, customStart: string, customEnd: string): string {
  switch (period) {
    case 'daily':
      return formatDateLong(anchor);
    case 'weekly': {
      const [s] = rangeFor('weekly', anchor, customStart, customEnd);
      return `Week of ${formatDateLong(s).replace(/,? \d{4}$/, '')} – ${formatDateLong(addDays(s, 6)).replace(/,? \d{4}$/, '')}`;
    }
    case 'monthly': {
      const [y, m] = anchor.split('-').map(Number);
      return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    case 'quarterly': {
      const [y, m] = anchor.split('-').map(Number);
      const q = Math.floor((m - 1) / 3) + 1;
      return `Q${q} ${y}`;
    }
    case 'custom':
      return `${formatDateLong(customStart)} – ${formatDateLong(customEnd)}`;
  }
}

function sumReportedMinutes(
  lessons: Lesson[],
  dailyTotals: { entry_date: string; manual_total_minutes: number | null; reported_source: string; student_id?: string }[],
  studentsInScope: Student[],
): number {
  let total = 0;
  const lessonMinutesByStudentDate = new Map<string, number>();
  for (const l of lessons) {
    const key = `${l.student_id}|${l.entry_date}`;
    lessonMinutesByStudentDate.set(key, (lessonMinutesByStudentDate.get(key) ?? 0) + (l.duration_minutes ?? 0));
  }
  const countedDates = new Set<string>();
  for (const dt of dailyTotals) {
    const key = `${dt.student_id ?? ''}|${dt.entry_date}`;
    countedDates.add(key);
    if (dt.reported_source === 'manual' && dt.manual_total_minutes) {
      total += dt.manual_total_minutes;
    } else {
      total += lessonMinutesByStudentDate.get(key) ?? 0;
    }
  }
  for (const l of lessons) {
    const key = `${l.student_id}|${l.entry_date}`;
    if (!countedDates.has(key)) total += l.duration_minutes ?? 0;
  }
  void studentsInScope;
  return total;
}

/* ── Preview modal + print sheet ─────────────────────────── */

function ReportPreviewModal({
  onClose,
  ...props
}: {
  onClose: () => void;
  family: Family | null;
  students: Student[];
  lessons: Lesson[];
  notes: JournalNote[];
  dailyTotals: { entry_date: string; manual_total_minutes: number | null; reported_source: string; student_id?: string }[];
  start: string;
  end: string;
  periodLabel: string;
  includeDescriptions: boolean;
  includeNotes: boolean;
  includeGraphs: boolean;
  includeHours: boolean;
  photos: (JournalPhoto & { lessonId: string | null; lessonTitle?: string })[];
}) {
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let mounted = true;
    (async () => {
      const map: Record<string, string> = {};
      for (const p of props.photos) {
        try {
          map[p.storage_path] = await getPhotoUrl(p.storage_path);
        } catch {
          // leave missing; PhotoThumb shows placeholder
        }
      }
      if (mounted) setUrls(map);
    })();
    return () => {
      mounted = false;
    };
  }, [props.photos]);

  const bySubject = lessonsBySubject(props.lessons);
  const daily = dailyActivity(props.lessons, props.start, props.end);
  const weekly = weeklyTrend(props.lessons, props.start, props.end);
  const monthly = monthlyTrend(props.lessons);
  const singleStudent = props.students.length === 1 ? props.students[0] : null;

  const byDate = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    for (const l of props.lessons) {
      const arr = map.get(l.entry_date) ?? [];
      arr.push(l);
      map.set(l.entry_date, arr);
    }
    return map;
  }, [props.lessons]);
  const dates = [...byDate.keys()].sort();

  function handlePrint() {
    window.print();
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/50 print:static print:overflow-visible print:bg-white"
      role="dialog"
      aria-modal="true"
    >
      <div className="mx-auto my-6 w-[calc(100%-2rem)] max-w-3xl rounded-3xl bg-surface shadow-sheet print:my-0 print:w-full print:max-w-none print:rounded-none print:bg-white print:shadow-none">
        <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-3xl border-b border-warmgray-100 bg-surface px-5 py-4 no-print">
          <h2 className="text-base font-semibold">Report preview</h2>
          <div className="flex gap-2">
            <button className="btn-secondary !min-h-[38px] !px-3 !text-xs" onClick={onClose}>
              Close
            </button>
            <button className="btn-secondary !min-h-[38px] !px-3 !text-xs" onClick={handlePrint}>
              <Printer size={15} /> Print
            </button>
            <button className="btn-primary !min-h-[38px] !px-3 !text-xs" onClick={handlePrint}>
              <Download size={15} /> Save as PDF
            </button>
          </div>
        </div>
        <div className="px-5 py-5 print:p-0">
          <p className="mb-4 rounded-xl bg-sage-50 px-4 py-3 text-xs leading-relaxed text-sage-900 no-print">
            Tip: "Save as PDF" opens your browser's print dialog — choose "Save as PDF" as the
            destination to download a copy.
          </p>

          {/* The printable sheet */}
          <div className="print-area rounded-2xl border border-warmgray-100 bg-white p-6 sm:p-10 print:rounded-none print:border-0 print:p-0">
            <header className="border-b-2 border-sage-700 pb-4 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-sage-700">
                Homeschool Progress Report
              </p>
              <h1 className="mt-2 text-2xl font-bold">
                {props.family?.family_name} Family
              </h1>
              {props.family?.homeschool_name && (
                <p className="mt-0.5 text-sm text-warmgray-500">{props.family.homeschool_name}</p>
              )}
              <p className="mt-2 text-sm font-medium text-charcoal">{props.periodLabel}</p>
            </header>

            {/* Student summary blocks */}
            <section className="mt-6 space-y-4">
              {props.students.map((s) => {
                const sLessons = props.lessons.filter((l) => l.student_id === s.id);
                const sMinutes = sLessons.reduce((acc, l) => acc + (l.duration_minutes ?? 0), 0);
                return (
                  <div key={s.id} className="rounded-xl border border-warmgray-100 px-4 py-3.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-base font-bold">{s.first_name} {s.last_name ?? ''}</p>
                      <p className="text-xs text-warmgray-500">{s.grade_level ?? ''}</p>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-6 text-sm">
                      <span>
                        <span className="font-bold">{sLessons.length}</span>{' '}
                        <span className="text-warmgray-500">lessons recorded</span>
                      </span>
                      {props.includeHours && (
                        <span>
                          <span className="font-bold">{sMinutes > 0 ? formatMinutes(sMinutes) : '—'}</span>{' '}
                          <span className="text-warmgray-500">instructional time</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              {singleStudent === null && (
                <p className="text-xs text-warmgray-400">
                  Family report — totals combine all students. Lesson counts and instructional hours
                  are reported separately.
                </p>
              )}
            </section>

            {/* Graphs */}
            {props.includeGraphs && bySubject.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-warmgray-500">
                  Lessons by subject
                </h2>
                <HBarChart data={bySubject} valueKey="count" />
                {props.includeHours && bySubject.some((s) => s.minutes > 0) && (
                  <>
                    <h2 className="mb-3 mt-6 text-sm font-bold uppercase tracking-wide text-warmgray-500">
                      Instructional hours by subject
                    </h2>
                    <HBarChart data={bySubject.filter((s) => s.minutes > 0)} valueKey="minutes" />
                  </>
                )}
                <h2 className="mb-3 mt-6 text-sm font-bold uppercase tracking-wide text-warmgray-500">
                  Daily activity
                </h2>
                <VBarChart data={daily.filter((d) => d.count > 0)} valueKey="count" labelFormatter={dayLabel} emptyLabel="No daily activity recorded" />
                {weekly.length > 1 && (
                  <>
                    <h2 className="mb-3 mt-6 text-sm font-bold uppercase tracking-wide text-warmgray-500">
                      Weekly trend
                    </h2>
                    <VBarChart data={weekly} valueKey="count" labelFormatter={weekLabel} />
                  </>
                )}
                {monthly.length > 1 && (
                  <>
                    <h2 className="mb-3 mt-6 text-sm font-bold uppercase tracking-wide text-warmgray-500">
                      Monthly trend
                    </h2>
                    <VBarChart data={monthly} valueKey="count" labelFormatter={monthLabel} />
                  </>
                )}
                <p className="mt-3 text-[10px] text-warmgray-400">
                  Graphs are generated only from records actually entered. Days without records are
                  never filled with example data.
                </p>
              </section>
            )}

            {/* Lesson records by date */}
            {props.includeDescriptions && dates.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-warmgray-500">
                  Lesson records
                </h2>
                <div className="space-y-4">
                  {dates.map((d) => (
                    <div key={d} className="break-inside-avoid">
                      <p className="text-xs font-bold text-sage-800">{formatDateLong(d)}</p>
                      <table className="mt-1.5 w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-warmgray-100 text-[10px] uppercase tracking-wide text-warmgray-400">
                            <th className="py-1 pr-2 font-semibold">Student</th>
                            <th className="py-1 pr-2 font-semibold">Subject</th>
                            <th className="py-1 pr-2 font-semibold">Activity</th>
                            <th className="py-1 font-semibold">Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(byDate.get(d) ?? []).map((l) => (
                            <tr key={l.id} className="border-b border-warmgray-100 align-top">
                              <td className="py-1.5 pr-2">
                                {props.students.find((s) => s.id === l.student_id)?.first_name ?? ''}
                              </td>
                              <td className="py-1.5 pr-2 font-medium">{l.subject_name}</td>
                              <td className="py-1.5 pr-2">
                                <span className="font-semibold">{l.title}</span>
                                <span className="block text-warmgray-500">
                                  {activityTypeLabel(l.activity_type)} — {l.description}
                                </span>
                              </td>
                              <td className="py-1.5">{l.duration_minutes ? formatMinutes(l.duration_minutes) : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Personal notes */}
            {props.includeNotes && props.notes.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-warmgray-500">
                  Personal daily notes
                </h2>
                <ul className="space-y-2.5">
                  {props.notes
                    .filter((n) => n.note.trim())
                    .sort((a, b) => (a.entry_date < b.entry_date ? -1 : 1))
                    .map((n) => (
                      <li key={n.id} className="rounded-xl bg-cream px-4 py-3 text-xs leading-relaxed">
                        <span className="font-bold">
                          {formatDateLong(n.entry_date)} —{' '}
                          {props.students.find((s) => s.id === n.student_id)?.first_name ?? ''}:{' '}
                        </span>
                        {n.note}
                      </li>
                    ))}
                </ul>
              </section>
            )}

            {/* Photos */}
            {props.photos.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-warmgray-500">
                  Educational photographs
                </h2>
                <div className="grid grid-cols-3 gap-3">
                  {props.photos.slice(0, 12).map((p) => (
                    <figure key={p.id} className="break-inside-avoid">
                      {urls[p.storage_path] ? (
                        <img src={urls[p.storage_path]} alt="Educational photo" className="aspect-square w-full rounded-lg border border-warmgray-100 object-cover" />
                      ) : (
                        <PhotoThumb storagePath={p.storage_path} className="aspect-square w-full rounded-lg border border-warmgray-100" />
                      )}
                      <figcaption className="mt-1 text-[10px] text-warmgray-500">
                        {props.students.find((s) => s.id === p.student_id)?.first_name} ·{' '}
                        {formatDateLong(p.entry_date)}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            )}

            {props.lessons.length === 0 && (
              <p className="mt-8 text-center text-sm text-warmgray-500">
                No lessons were recorded in this period.
              </p>
            )}

            <footer className="mt-10 border-t border-warmgray-100 pt-3 text-center text-[10px] text-warmgray-400">
              Generated by Homeschool Tracker · {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
