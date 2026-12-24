import { useMemo } from 'react';
import { formatMinutes, addDays, type Lesson, type Student } from '@/lib/types';

interface WeeklyChartProps {
  lessons: Lesson[];
  weekStart: string;
  students: Student[];
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function WeeklyChart({ lessons, weekStart, students }: WeeklyChartProps) {
  const data = useMemo(() => {
    return DAYS.map((label, i) => {
      const date = addDays(weekStart, i);
      const dayLessons = lessons.filter((l) => l.entry_date === date);
      return {
        label,
        date,
        count: dayLessons.length,
        minutes: dayLessons.reduce((acc, l) => acc + (l.duration_minutes ?? 0), 0),
      };
    });
  }, [lessons, weekStart]);

  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const todayDow = (new Date().getDay() + 6) % 7;
  const todayDate = addDays(weekStart, todayDow);
  const studentName = (id: string) => students.find((s) => s.id === id)?.first_name ?? '';

  return (
    <div className="card px-5 py-5">
      <div className="flex items-end justify-between gap-2" style={{ height: 140 }}>
        {data.map((d) => {
          const isToday = d.date === todayDate;
          const heightPct = d.count === 0 ? 3 : Math.max(8, (d.count / maxCount) * 100);
          return (
            <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className={`text-[11px] font-semibold ${d.count > 0 ? 'text-sage-700' : 'text-warmgray-300'}`}>
                {d.count > 0 ? d.count : ''}
              </span>
              <div
                role="img"
                aria-label={`${d.label}: ${d.count} lessons${d.minutes > 0 ? `, ${formatMinutes(d.minutes)}` : ''}`}
                className={`w-full max-w-10 rounded-lg transition-all ${
                  d.count > 0 ? (isToday ? 'bg-sage-600' : 'bg-sage-300') : 'bg-warmgray-100'
                }`}
                style={{ height: `${heightPct}%` }}
                title={d.count > 0 ? `${d.count} lessons · ${formatMinutes(d.minutes)}` : 'No lessons'}
              />
              <span className={`text-[11px] font-medium ${isToday ? 'text-sage-700' : 'text-warmgray-400'}`}>
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-3 border-t border-warmgray-100 pt-3 text-xs text-warmgray-500">
        Lessons recorded per day this week
        {students.length > 0 && lessons.length > 0
          ? ` · ${students.map((s) => s.first_name).join(', ')}`
          : ''}
      </p>
    </div>
  );
}
