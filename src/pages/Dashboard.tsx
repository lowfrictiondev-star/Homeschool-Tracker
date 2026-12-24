import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, BookOpen, FileText, StickyNote } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import { listStudents, listLessons } from '@/lib/db';
import type { Student, Lesson } from '@/lib/types';
import { formatDateLong, formatMinutes, todayStr, isoWeekStart, addDays } from '@/lib/types';
import { Avatar } from '@/components/Avatar';
import { StudentPicker } from '@/components/StudentPicker';
import { EmptyState } from '@/components/EmptyState';
import { LessonSheet } from '@/components/LessonSheet';
import { useToast } from '@/components/Toast';
import type { TabId } from '@/components/AppShell';
import { WeeklyChart } from '@/components/WeeklyChart';

export function Dashboard({ onNavigate }: { onNavigate: (t: TabId) => void }) {
  const { family } = useApp();
  const toast = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selected, setSelected] = useState<string>('family');
  const [loading, setLoading] = useState(true);
  const [lessonSheetOpen, setLessonSheetOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [defaultDate] = useState(todayStr());

  const load = useCallback(async () => {
    if (!family) return;
    setLoading(true);
    try {
      const [st, ls] = await Promise.all([
        listStudents(),
        listLessons({ startDate: addDays(todayStr(), -30) }),
      ]);
      setStudents(st);
      setLessons(ls);
    } catch {
      toast('error', 'Could not load your records. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [family, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const studentId = selected !== 'family' ? selected : undefined;
  const visible = useMemo(
    () => (studentId ? lessons.filter((l) => l.student_id === studentId) : lessons),
    [lessons, studentId]
  );
  const weekStart = isoWeekStart(todayStr());
  const today = todayStr();

  const todayLessons = visible.filter((l) => l.entry_date === today);
  const weekLessons = visible.filter((l) => l.entry_date >= weekStart && l.entry_date <= today);
  const monthLessons = visible.filter((l) => l.entry_date.startsWith(today.slice(0, 7)));

  const sumDurations = (ls: Lesson[]) => ls.reduce((acc, l) => acc + (l.duration_minutes ?? 0), 0);

  const recent = [...visible]
    .sort((a, b) => (a.entry_date < b.entry_date ? 1 : a.entry_date > b.entry_date ? -1 : b.created_at.localeCompare(a.created_at)))
    .slice(0, 5);

  const studentName = (id: string) => students.find((s) => s.id === id)?.first_name ?? 'Student';

  function openAddLesson() {
    setEditingLesson(null);
    setLessonSheetOpen(true);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:pt-10">
      {/* Header */}
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {greeting()}, {family?.parent_name || family?.family_name || 'there'}
          </h1>
          <p className="mt-1 text-sm text-warmgray-500">{formatDateLong(today)}</p>
        </div>
      </header>

      {students.length === 0 && !loading ? (
        <EmptyState
          icon={BookOpen}
          title="Let's add your first student."
          message="Students keep their own journal, photos, and progress. It takes less than a minute."
          action={
            <button className="btn-primary" onClick={() => onNavigate('students')}>
              Add a student
            </button>
          }
        />
      ) : (
        <>
          {/* Student selector */}
          <div className="mb-6 flex items-center gap-3 overflow-x-auto pb-1">
            <StudentPicker students={students} value={selected} onChange={setSelected} />
            <button className="btn-primary ml-auto shrink-0" onClick={openAddLesson}>
              <Plus size={17} /> Add Lesson
            </button>
          </div>

          {/* Summary cards */}
          <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <SummaryCard
              label="Lessons today"
              value={String(todayLessons.length)}
              sub={todayLessons.length === 0 ? 'Nothing recorded yet' : 'Recorded today'}
            />
            <SummaryCard
              label="Time today"
              value={todayLessons.some((l) => l.duration_minutes) ? formatMinutes(sumDurations(todayLessons)) : '—'}
              sub={todayLessons.some((l) => l.duration_minutes) ? 'From lesson durations' : 'No time recorded'}
            />
            <SummaryCard
              label="Lessons this week"
              value={String(weekLessons.length)}
              sub="Since Monday"
            />
            <SummaryCard
              label="Hours this week"
              value={
                weekLessons.some((l) => l.duration_minutes)
                  ? formatMinutes(sumDurations(weekLessons))
                  : '—'
              }
              sub={weekLessons.some((l) => l.duration_minutes) ? 'From recorded time' : 'No time recorded'}
            />
            <SummaryCard
              label="This month"
              value={String(monthLessons.length)}
              sub="Lessons recorded"
              className="col-span-2 sm:col-span-1"
            />
          </section>

          {/* Quick actions */}
          <section aria-label="Quick actions" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <QuickAction icon={Plus} label="Add Lesson" onClick={openAddLesson} primary />
            <QuickAction icon={BookOpen} label="Today's Journal" onClick={() => onNavigate('journal')} />
            <QuickAction icon={FileText} label="Reports" onClick={() => onNavigate('reports')} />
            <QuickAction icon={StickyNote} label="Add Daily Note" onClick={() => onNavigate('journal')} />
          </section>

          {/* Weekly chart */}
          <section className="mt-8">
            <h2 className="mb-3 text-base font-semibold">This week's activity</h2>
            <WeeklyChart lessons={visible} weekStart={weekStart} students={students} />
          </section>

          {/* Recent activity */}
          <section className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">Recent activity</h2>
              <button className="text-sm font-medium text-sage-700 hover:underline" onClick={() => onNavigate('journal')}>
                View journal
              </button>
            </div>
            {recent.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No lessons recorded yet"
                message="Your journal is ready. Add your first lesson or activity to get started."
                action={
                  <button className="btn-primary" onClick={openAddLesson}>
                    <Plus size={17} /> Add Lesson
                  </button>
                }
              />
            ) : (
              <ul className="space-y-2.5">
                {recent.map((l) => (
                  <li key={l.id}>
                    <button
                      className="card flex w-full items-center gap-3 px-4 py-3.5 text-left transition-shadow hover:shadow-raised"
                      onClick={() => {
                        setEditingLesson(l);
                        setLessonSheetOpen(true);
                      }}
                    >
                      <Avatar
                        storagePath={students.find((s) => s.id === l.student_id)?.avatar_url ?? null}
                        name={studentName(l.student_id)}
                        size={36}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{l.title}</p>
                        <p className="truncate text-xs text-warmgray-500">
                          {formatDateShort(l.entry_date)} · {studentName(l.student_id)} · {l.subject_name}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          l.status === 'completed'
                            ? 'bg-sage-50 text-sage-700'
                            : l.status === 'in_progress'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-warmgray-50 text-warmgray-500'
                        }`}
                      >
                        {l.status === 'completed' ? 'Completed' : l.status === 'in_progress' ? 'In progress' : 'Skipped'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <LessonSheet
        open={lessonSheetOpen}
        onClose={() => setLessonSheetOpen(false)}
        students={students}
        lesson={editingLesson}
        defaultDate={defaultDate}
        defaultStudentId={studentId ?? students[0]?.id}
        onSaved={() => {
          load();
        }}
      />
    </div>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDateShort(d: string): string {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function SummaryCard({ label, value, sub, className = '' }: { label: string; value: string; sub: string; className?: string }) {
  return (
    <div className={`card px-4 py-4 ${className}`}>
      <p className="text-xs font-medium text-warmgray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
      <p className="mt-0.5 text-[11px] text-warmgray-400">{sub}</p>
    </div>
  );
}

function QuickAction({
  icon: Icon,
  label,
  onClick,
  primary = false,
}: {
  icon: typeof Plus;
  label: string;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex min-h-[60px] items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-700 ${
        primary
          ? 'bg-sage-700 text-white hover:bg-sage-600 shadow-sm'
          : 'card text-charcoal hover:bg-warmgray-50'
      }`}
    >
      <Icon size={18} />
      {label}
    </button>
  );
}
