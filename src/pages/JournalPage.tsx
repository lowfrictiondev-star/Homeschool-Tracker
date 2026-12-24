import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Plus, BookOpen, Clock, StickyNote,
  Pencil, Trash2, Camera, CalendarDays,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import {
  listStudents, listLessons, listSubjects, getJournalNote, upsertJournalNote,
  getDailyTime, upsertDailyTime, deleteLesson, uploadPhoto, addJournalPhoto,
  deleteJournalPhoto,
} from '@/lib/db';
import {
  todayStr, addDays, formatDateLong, formatMinutes, activityTypeLabel,
  type Student, type Lesson, type Subject, type JournalPhoto,
} from '@/lib/types';
import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { LessonSheet } from '@/components/LessonSheet';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PhotoThumb } from '@/components/PhotoThumb';
import { useToast } from '@/components/Toast';

export function JournalPage() {
  const { family } = useApp();
  const toast = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [date, setDate] = useState(todayStr());
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [photos, setPhotos] = useState<JournalPhoto[]>([]);
  const [note, setNote] = useState('');
  const [noteDirty, setNoteDirty] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [manualTotal, setManualTotal] = useState('');
  const [reportedSource, setReportedSource] = useState<'calculated' | 'manual'>('calculated');
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Lesson | null>(null);
  const [deleting, setDeleting] = useState<Lesson | null>(null);
  const [savingTime, setSavingTime] = useState(false);
  const [timeDirty, setTimeDirty] = useState(false);

  const load = useCallback(async () => {
    if (!family || !studentId) return;
    setLoading(true);
    try {
      const [ls, noteRow, timeRow, jrPhotos] = await Promise.all([
        listLessons({ studentId, startDate: date, endDate: date }),
        getJournalNote(studentId, date),
        getDailyTime(studentId, date),
        import('@/lib/db').then((m) => m.listJournalPhotos(studentId, date, date)),
      ]);
      setLessons(ls);
      setNote(noteRow?.note ?? '');
      setNoteDirty(false);
      setManualTotal(timeRow?.manual_total_minutes ? String(timeRow.manual_total_minutes) : '');
      setReportedSource(timeRow?.reported_source ?? 'calculated');
      setTimeDirty(false);
      setPhotos(jrPhotos);
    } catch {
      toast('error', 'Could not load this journal day.');
    } finally {
      setLoading(false);
    }
  }, [family, studentId, date, toast]);

  useEffect(() => {
    (async () => {
      if (!family) return;
      try {
      const [st, subs] = await Promise.all([listStudents(), listSubjects()]);
        setStudents(st);
        setSubjects(subs);
        if (st.length > 0 && !studentId) setStudentId(st[0].id);
      } catch {
        toast('error', 'Could not load your students.');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [family]);

  useEffect(() => {
    load();
  }, [load]);

  const calculated = useMemo(
    () => lessons.reduce((acc, l) => acc + (l.duration_minutes ?? 0), 0),
    [lessons]
  );
  const manualMins = manualTotal.trim() ? parseInt(manualTotal, 10) : null;
  const effectiveMinutes = reportedSource === 'manual' && manualMins ? manualMins : calculated;

  async function saveNote() {
    if (!family || !studentId) return;
    setNoteSaving(true);
    try {
      await upsertJournalNote(family.id, studentId, date, note);
      setNoteDirty(false);
      toast('success', 'Note saved');
    } catch {
      toast('error', 'Could not save the note.');
    } finally {
      setNoteSaving(false);
    }
  }

  async function saveTime() {
    if (!family || !studentId) return;
    setSavingTime(true);
    try {
      const mins = manualTotal.trim() ? parseInt(manualTotal, 10) : null;
      if (mins != null && (isNaN(mins) || mins <= 0 || mins > 1440)) {
        toast('error', 'Daily total must be between 1 and 1440 minutes.');
        return;
      }
      await upsertDailyTime(family.id, studentId, date, {
        manual_total_minutes: mins,
        reported_source: reportedSource,
      });
      setTimeDirty(false);
      toast('success', 'Instructional time saved');
    } catch {
      toast('error', 'Could not save instructional time.');
    } finally {
      setSavingTime(false);
    }
  }

  async function handleJournalPhotos(files: FileList) {
    if (!family || !studentId) return;
    try {
      for (const file of Array.from(files).slice(0, 6)) {
        const path = await uploadPhoto(file, family.id, 'photos');
        await addJournalPhoto(family.id, studentId, date, path);
      }
      const fresh = await import('@/lib/db').then((m) => m.listJournalPhotos(studentId, date, date));
      setPhotos(fresh);
      toast('success', 'Photos added to the day');
    } catch {
      toast('error', 'Could not upload photos.');
    }
  }

  if (students.length === 0 && !loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold tracking-tight">Daily Journal</h1>
        <EmptyState
          icon={BookOpen}
          title="Let's add your first student."
          message="Your journal is organized per student. Add a student to start recording your days."
        />
      </div>
    );
  }

  const student = students.find((s) => s.id === studentId);

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:pt-10">
      <header className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight">Daily Journal</h1>
      </header>

      {/* Controls */}
      <div className="card mb-6 flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Date nav */}
        <div className="flex items-center justify-between gap-2 sm:justify-start">
          <button
            className="btn-secondary !px-3"
            onClick={() => setDate((d) => addDays(d, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="min-w-0 text-center sm:px-2">
            <p className="truncate text-sm font-bold">{formatDateLong(date)}</p>
            {date === todayStr() && (
              <p className="text-[11px] font-medium text-sage-700">Today</p>
            )}
          </div>
          <button
            className="btn-secondary !px-3"
            onClick={() => setDate((d) => addDays(d, 1))}
            aria-label="Next day"
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="flex items-center gap-2">
          {date !== todayStr() && (
            <button className="btn-secondary" onClick={() => setDate(todayStr())}>
              <CalendarDays size={16} /> Today
            </button>
          )}
          <input
            type="date"
            className="input !w-40"
            value={date}
            max={todayStr()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            aria-label="Select date"
          />
        </div>
      </div>

      {/* Student chips */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {students.map((s) => (
          <button
            key={s.id}
            onClick={() => setStudentId(s.id)}
            className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              studentId === s.id
                ? 'border-sage-400 bg-sage-50 text-sage-800'
                : 'border-warmgray-100 bg-surface text-warmgray-600 hover:bg-warmgray-50'
            }`}
          >
            <Avatar storagePath={s.avatar_url} name={s.first_name} size={22} />
            {s.first_name}
          </button>
        ))}
      </div>

      {/* Section 1: Lessons */}
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Lessons &amp; Activities</h2>
          <button
            className="btn-primary !min-h-[38px] !px-3 !text-xs"
            onClick={() => {
              setEditing(null);
              setSheetOpen(true);
            }}
          >
            <Plus size={15} /> Add Lesson
          </button>
        </div>
        {lessons.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No lessons recorded"
            message="Your journal is ready. Add your first lesson or activity to get started."
            action={
              <button
                className="btn-primary"
                onClick={() => {
                  setEditing(null);
                  setSheetOpen(true);
                }}
              >
                <Plus size={16} /> Add Lesson
              </button>
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {lessons.map((l) => (
              <li key={l.id} className="card px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-sage-50 px-2.5 py-0.5 text-[11px] font-semibold text-sage-800">
                        {l.subject_name}
                      </span>
                      <span className="rounded-full bg-warmgray-50 px-2.5 py-0.5 text-[11px] font-medium text-warmgray-600">
                        {activityTypeLabel(l.activity_type)}
                      </span>
                      {l.duration_minutes != null && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warmgray-500">
                          <Clock size={11} /> {formatMinutes(l.duration_minutes)}
                        </span>
                      )}
                      {(l.lesson_photos?.length ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warmgray-500">
                          <Camera size={11} /> {l.lesson_photos!.length}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-sm font-semibold">{l.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-warmgray-600">{l.description}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      className="rounded-lg p-2 text-warmgray-400 hover:bg-warmgray-50 hover:text-charcoal"
                      onClick={() => {
                        setEditing(l);
                        setSheetOpen(true);
                      }}
                      aria-label={`Edit ${l.title}`}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="rounded-lg p-2 text-warmgray-400 hover:bg-red-50 hover:text-danger"
                      onClick={() => setDeleting(l)}
                      aria-label={`Delete ${l.title}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Section 2: Instructional time */}
      <section className="mb-8">
        <h2 className="mb-3 text-base font-semibold">Daily Instructional Time</h2>
        <div className="card px-4 py-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-warmgray-500">Calculated from lessons</p>
              <p className="mt-1 text-2xl font-bold">{formatMinutes(calculated)}</p>
              <p className="mt-0.5 text-[11px] text-warmgray-400">
                {calculated === 0
                  ? 'Add durations to lessons to use this total'
                  : `Sum of ${lessons.filter((l) => l.duration_minutes).length} lesson duration(s)`}
              </p>
            </div>
            <div>
              <label className="label" htmlFor="jt-manual">
                Manual daily total <span className="font-normal text-warmgray-500">(optional)</span>
              </label>
              <input
                id="jt-manual"
                className="input"
                inputMode="numeric"
                placeholder="Total minutes for the day"
                value={manualTotal}
                onChange={(e) => {
                  setManualTotal(e.target.value.replace(/[^\d]/g, '').slice(0, 4));
                  setTimeDirty(true);
                }}
              />
              <p className="mt-1 text-[11px] text-warmgray-400">
                Use when individual durations weren't recorded. Never added on top of lesson durations.
              </p>
            </div>
          </div>
          {manualMins != null && manualMins > 0 && calculated > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs font-medium text-warmgray-500">
                Both totals exist — which should reports use?
              </p>
              <div className="flex gap-2">
                {(['calculated', 'manual'] as const).map((src) => (
                  <button
                    key={src}
                    onClick={() => {
                      setReportedSource(src);
                      setTimeDirty(true);
                    }}
                    className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                      reportedSource === src
                        ? 'border-sage-400 bg-sage-50 text-sage-800'
                        : 'border-warmgray-100 text-warmgray-600 hover:bg-warmgray-50'
                    }`}
                  >
                    {src === 'calculated' ? `Lesson durations (${formatMinutes(calculated)})` : `Manual total (${formatMinutes(manualMins)})`}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-4 flex items-center justify-between border-t border-warmgray-100 pt-3">
            <p className="text-sm">
              <span className="text-warmgray-500">Reported total: </span>
              <span className="font-bold">{formatMinutes(effectiveMinutes)}</span>
            </p>
            <button
              className="btn-primary !min-h-[38px] !px-4 !text-xs"
              onClick={saveTime}
              disabled={savingTime || (!timeDirty && !manualTotal)}
            >
              {savingTime ? 'Saving…' : 'Save time'}
            </button>
          </div>
        </div>
      </section>

      {/* Section 3: Daily note */}
      <section className="mb-8">
        <h2 className="mb-3 text-base font-semibold">Daily Note</h2>
        <div className="card px-4 py-4">
          <label className="label" htmlFor="jn-note">
            <span className="inline-flex items-center gap-1.5">
              <StickyNote size={14} /> Observations for {student?.first_name ?? 'your student'} —{' '}
              {formatDateLong(date)}
            </span>
            <span className="font-normal text-warmgray-500"> (optional)</span>
          </label>
          <textarea
            id="jn-note"
            className="input min-h-[110px] resize-y"
            placeholder="e.g. Showed real improvement in reading today; struggled a bit with fractions but kept trying."
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setNoteDirty(true);
            }}
          />
          <div className="mt-3 flex justify-end">
            <button
              className="btn-primary !min-h-[38px] !px-4 !text-xs"
              onClick={saveNote}
              disabled={noteSaving || !noteDirty}
            >
              {noteSaving ? 'Saving…' : 'Save note'}
            </button>
          </div>
        </div>
      </section>

      {/* Day photos */}
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Day Photos</h2>
          <label className="btn-secondary !min-h-[38px] !px-3 !text-xs cursor-pointer">
            <Camera size={15} /> Add photos
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && handleJournalPhotos(e.target.files)}
            />
          </label>
        </div>
        {photos.length === 0 ? (
          <p className="card px-4 py-6 text-center text-sm text-warmgray-500">
            Photos added here are tied to this day and student. You can also attach photos to
            individual lessons.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {photos.map((p) => (
              <div key={p.id} className="relative overflow-hidden rounded-xl border border-warmgray-100">
                <PhotoThumb storagePath={p.storage_path} className="aspect-square w-full" />
                <button
                  className="absolute right-1.5 top-1.5 rounded-full bg-charcoal/70 p-1 text-white"
                  onClick={async () => {
                    await deleteJournalPhoto(p.id);
                    setPhotos((prev) => prev.filter((x) => x.id !== p.id));
                    toast('success', 'Photo removed');
                  }}
                  aria-label="Remove photo"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <LessonSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        students={students}
        lesson={editing}
        defaultDate={date}
        defaultStudentId={studentId ?? undefined}
        onSaved={load}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="Delete lesson?"
        message={`"${deleting?.title ?? ''}" will be permanently removed from the journal, along with any photos attached to it. This can't be undone.`}
        confirmLabel="Delete lesson"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteLesson(deleting.id);
            toast('success', 'Lesson deleted');
            load();
          } catch {
            toast('error', 'Could not delete the lesson.');
          } finally {
            setDeleting(null);
          }
        }}
      />
    </div>
  );
}
