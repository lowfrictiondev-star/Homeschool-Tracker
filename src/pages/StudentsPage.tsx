import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Users, Pencil, Trash2, BookOpen, ChevronLeft } from 'lucide-react';
import { useApp } from '@/lib/app-context';
import {
  listStudents, createStudent, updateStudent, deleteStudent,
  listLessons, listJournalNotes, listJournalPhotos, uploadPhoto,
} from '@/lib/db';
import {
  GRADE_LEVELS, formatDateLong, formatMinutes, activityTypeLabel,
  type Student, type Lesson, type JournalNote, type JournalPhoto, type Subject, type LessonPhoto,
} from '@/lib/types';
import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { Sheet } from '@/components/Sheet';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PhotoThumb } from '@/components/PhotoThumb';
import { useToast } from '@/components/Toast';

export function StudentsPage() {
  const { family } = useApp();
  const toast = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState<Student | null>(null);

  const load = useCallback(async () => {
    if (!family) return;
    setLoading(true);
    try {
      setStudents(await listStudents());
    } catch {
      toast('error', 'Could not load students.');
    } finally {
      setLoading(false);
    }
  }, [family, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = students.find((s) => s.id === selectedId) ?? null;

  if (selected) {
    return (
      <StudentProfile
        student={selected}
        onBack={() => {
          setSelectedId(null);
          load();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:pt-10">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Students</h1>
          <p className="mt-1 text-sm text-warmgray-500">
            {students.length === 0
              ? 'One subscription covers your whole family.'
              : `${students.length} student${students.length > 1 ? 's' : ''} on your family plan`}
          </p>
        </div>
        <button className="btn-primary" onClick={() => setAddOpen(true)}>
          <Plus size={17} /> Add Student
        </button>
      </header>

      {students.length === 0 && !loading ? (
        <EmptyState
          icon={Users}
          title="Let's add your first student."
          message="Each student gets their own journal, photo gallery, and progress reports. It takes less than a minute."
          action={
            <button className="btn-primary" onClick={() => setAddOpen(true)}>
              <Plus size={16} /> Add a student
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {students.map((s) => (
            <StudentCard key={s.id} student={s} onOpen={() => setSelectedId(s.id)} onEdit={() => setEditing(s)} onDelete={() => setDeleting(s)} />
          ))}
        </div>
      )}

      <StudentFormSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add a student"
        initial={null}
        nextOrder={students.length}
        onSaved={() => {
          setAddOpen(false);
          load();
        }}
      />
      <StudentFormSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Edit student"
        initial={editing}
        nextOrder={editing?.sort_order ?? 0}
        onSaved={() => {
          setEditing(null);
          load();
        }}
      />

      <ConfirmDialog
        open={deleting !== null}
        title={`Remove ${deleting?.first_name ?? 'student'}?`}
        message={`${deleting?.first_name ?? 'This student'}'s lessons, notes, and photos will be permanently deleted. This can't be undone. Consider double-checking that you don't need these records for your homeschool documentation.`}
        confirmLabel="Remove student"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteStudent(deleting.id);
            toast('success', 'Student removed');
            load();
          } catch {
            toast('error', 'Could not remove the student.');
          } finally {
            setDeleting(null);
          }
        }}
      />
    </div>
  );
}

function StudentCard({
  student,
  onOpen,
  onEdit,
  onDelete,
}: {
  student: Student;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="card flex items-center gap-3 px-4 py-4">
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Avatar storagePath={student.avatar_url} name={student.first_name} size={48} />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold">
            {student.first_name} {student.last_name ?? ''}
          </p>
          <p className="truncate text-xs text-warmgray-500">
            {student.grade_level ?? 'No grade set'}
          </p>
        </div>
      </button>
      <button className="rounded-lg p-2 text-warmgray-400 hover:bg-warmgray-50 hover:text-charcoal" onClick={onEdit} aria-label={`Edit ${student.first_name}`}>
        <Pencil size={16} />
      </button>
      <button className="rounded-lg p-2 text-warmgray-400 hover:bg-red-50 hover:text-danger" onClick={onDelete} aria-label={`Remove ${student.first_name}`}>
        <Trash2 size={16} />
      </button>
    </div>
  );
}

/* ── Student profile ─────────────────────────────────── */

type ProfileTab = 'overview' | 'history' | 'gallery' | 'reports';

function StudentProfile({ student, onBack }: { student: Student; onBack: () => void }) {
  const [tab, setTab] = useState<ProfileTab>('overview');
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [notes, setNotes] = useState<JournalNote[]>([]);
  const [photos, setPhotos] = useState<JournalPhoto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    (async () => {
      try {
        const [ls, nt, ph] = await Promise.all([
          listLessons({ studentId: student.id }),
          listJournalNotes(student.id),
          listJournalPhotos(student.id),
        ]);
        if (!mounted) return;
        setLessons(ls);
        setNotes(nt);
        setPhotos(ph);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [student.id]);

  const totalMinutes = lessons.reduce((acc, l) => acc + (l.duration_minutes ?? 0), 0);
  const bySubject = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of lessons) map.set(l.subject_name, (map.get(l.subject_name) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [lessons]);
  const maxSubject = Math.max(1, ...bySubject.map(([, c]) => c));
  const recentLessons = [...lessons]
    .sort((a, b) => (a.entry_date < b.entry_date ? 1 : -1))
    .slice(0, 8);

  const TABS: { id: ProfileTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'history', label: 'Journal History' },
    { id: 'gallery', label: 'Photo Gallery' },
    { id: 'reports', label: 'Reports' },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:pt-10">
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-warmgray-500 hover:text-charcoal">
        <ChevronLeft size={16} /> All students
      </button>

      <div className="card mb-6 flex items-center gap-4 px-5 py-5">
        <Avatar storagePath={student.avatar_url} name={`${student.first_name} ${student.last_name ?? ''}`} size={64} />
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            {student.first_name} {student.last_name ?? ''}
          </h1>
          <p className="mt-0.5 text-sm text-warmgray-500">
            {student.grade_level ?? 'No grade set'}
            {student.date_of_birth ? ` · Born ${student.date_of_birth}` : ''}
          </p>
        </div>
      </div>

      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-warmgray-100 bg-surface p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === t.id ? 'bg-sage-50 text-sage-800' : 'text-warmgray-500 hover:bg-warmgray-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="card px-4 py-4">
              <p className="text-xs font-medium text-warmgray-500">Total lessons</p>
              <p className="mt-1 text-2xl font-bold">{lessons.length}</p>
            </div>
            <div className="card px-4 py-4">
              <p className="text-xs font-medium text-warmgray-500">Instructional time</p>
              <p className="mt-1 text-2xl font-bold">
                {totalMinutes > 0 ? formatMinutes(totalMinutes) : '—'}
              </p>
            </div>
            <div className="card px-4 py-4">
              <p className="text-xs font-medium text-warmgray-500">Photos</p>
              <p className="mt-1 text-2xl font-bold">{photos.length}</p>
            </div>
          </div>

          <div className="card px-5 py-5">
            <h2 className="text-sm font-semibold">Subject activity</h2>
            {bySubject.length === 0 ? (
              <p className="mt-2 text-sm text-warmgray-500">No lessons recorded yet.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {bySubject.map(([name, count]) => (
                  <li key={name}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-charcoal">{name}</span>
                      <span className="text-warmgray-500">{count} lesson{count > 1 ? 's' : ''}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-warmgray-100">
                      <div
                        className="h-full rounded-full bg-sage-400"
                        style={{ width: `${(count / maxSubject) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold">Recent journal entries</h2>
            {recentLessons.length === 0 ? (
              <p className="card px-4 py-6 text-center text-sm text-warmgray-500">
                Journal entries will appear here as you document {student.first_name}'s days.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {recentLessons.map((l) => (
                  <li key={l.id} className="card px-4 py-3.5">
                    <p className="text-xs text-warmgray-500">
                      {formatDateLong(l.entry_date)} · {l.subject_name} · {activityTypeLabel(l.activity_type)}
                    </p>
                    <p className="mt-1 text-sm font-semibold">{l.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-warmgray-600">{l.description}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <JournalHistory
          student={student}
          lessons={lessons}
          notes={notes}
          loading={loading}
        />
      )}

      {tab === 'gallery' && (
        <PhotoGallery
          photos={photos}
          lessonPhotos={lessons.flatMap((l) =>
            (l.lesson_photos ?? []).map((p) => ({ photo: p, lesson: l }))
          )}
          lessons={lessons}
        />
      )}

      {tab === 'reports' && (
        <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
          <p className="max-w-sm text-sm leading-relaxed text-warmgray-600">
            Reports for {student.first_name} are generated in the Reports section — choose the date
            range and what to include there.
          </p>
        </div>
      )}
    </div>
  );
}

function JournalHistory({
  student,
  lessons,
  notes,
  loading,
}: {
  student: Student;
  lessons: Lesson[];
  notes: JournalNote[];
  loading: boolean;
}) {
  const dates = useMemo(() => {
    const set = new Set<string>();
    for (const l of lessons) set.add(l.entry_date);
    for (const n of notes) set.add(n.entry_date);
    return [...set].sort((a, b) => (a < b ? 1 : -1));
  }, [lessons, notes]);

  if (loading) return <p className="card px-4 py-8 text-center text-sm text-warmgray-500">Loading…</p>;

  if (dates.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No journal history yet"
        message={`Days you document for ${student.first_name} will appear here, with every lesson and note.`}
      />
    );
  }

  return (
    <div className="space-y-4">
      {dates.map((d) => {
        const dayLessons = lessons.filter((l) => l.entry_date === d);
        const dayNote = notes.find((n) => n.entry_date === d);
        const mins = dayLessons.reduce((acc, l) => acc + (l.duration_minutes ?? 0), 0);
        return (
          <div key={d} className="card px-5 py-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">{formatDateLong(d)}</h3>
              <p className="text-xs text-warmgray-500">
                {dayLessons.length} lesson{dayLessons.length !== 1 ? 's' : ''}
                {mins > 0 ? ` · ${formatMinutes(mins)}` : ''}
              </p>
            </div>
            <ul className="space-y-2">
              {dayLessons.map((l) => (
                <li key={l.id} className="rounded-xl bg-cream px-3.5 py-3">
                  <p className="text-xs font-medium text-sage-800">
                    {l.subject_name} · {activityTypeLabel(l.activity_type)}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold">{l.title}</p>
                  <p className="mt-0.5 text-sm text-warmgray-600">{l.description}</p>
                </li>
              ))}
            </ul>
            {dayNote?.note && (
              <p className="mt-3 rounded-xl bg-sage-50 px-3.5 py-3 text-sm leading-relaxed text-sage-900">
                <span className="font-semibold">Daily note: </span>
                {dayNote.note}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface GalleryPhoto {
  id: string;
  storage_path: string;
  entry_date: string;
  student_id: string;
  kind: 'lesson' | 'journal';
  lessonTitle?: string;
  subjectName?: string;
}

function PhotoGallery({
  photos,
  lessonPhotos,
  lessons,
}: {
  photos: JournalPhoto[];
  lessonPhotos: { photo: LessonPhoto; lesson: Lesson }[];
  lessons: Lesson[];
}) {
  const all: GalleryPhoto[] = useMemo(
    () =>
      [
        ...lessonPhotos.map(({ photo, lesson }) => ({
          id: photo.id,
          storage_path: photo.storage_path,
          entry_date: lesson.entry_date,
          student_id: lesson.student_id,
          kind: 'lesson' as const,
          lessonTitle: lesson.title,
          subjectName: lesson.subject_name,
        })),
        ...photos.map((p) => ({
          id: p.id,
          storage_path: p.storage_path,
          entry_date: p.entry_date,
          student_id: p.student_id,
          kind: 'journal' as const,
        })),
      ].sort((a, b) => (a.entry_date < b.entry_date ? 1 : -1)),
    [photos, lessonPhotos]
  );

  const subjects = useMemo(() => [...new Set(lessons.map((l) => l.subject_name))].sort(), [lessons]);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  const filtered = all.filter((p) => {
    if (subjectFilter !== 'all' && p.kind === 'lesson' && p.subjectName !== subjectFilter) return false;
    if (subjectFilter !== 'all' && p.kind === 'journal') return subjectFilter === 'all';
    if (dateFilter && p.entry_date !== dateFilter) return false;
    return true;
  });

  if (all.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No photographs yet"
        message="Your educational memories will appear here. Attach photos to lessons or journal days as you go."
      />
    );
  }

  const dates = [...new Set(all.map((p) => p.entry_date))];

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <select className="input sm:max-w-48" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} aria-label="Filter by subject">
          <option value="all">All subjects</option>
          {subjects.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select className="input sm:max-w-48" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} aria-label="Filter by date">
          <option value="">All dates</option>
          {dates.map((d) => (
            <option key={d} value={d}>{formatDateLong(d)}</option>
          ))}
        </select>
      </div>
      {filtered.length === 0 ? (
        <p className="card px-4 py-8 text-center text-sm text-warmgray-500">No photos match these filters.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {filtered.map((p) => (
            <button
              key={p.id + p.kind}
              className="group relative overflow-hidden rounded-xl border border-warmgray-100 text-left"
              title={p.kind === 'lesson' ? p.lessonTitle : 'Daily journal photo'}
            >
              <PhotoThumb storagePath={p.storage_path} className="aspect-square w-full transition-transform group-hover:scale-105" />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-charcoal/70 to-transparent px-2 pb-1 pt-4 text-[10px] font-medium text-white">
                {p.kind === 'lesson' ? p.lessonTitle : formatDateLong(p.entry_date)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Add/edit student sheet ──────────────────────────── */

function StudentFormSheet({
  open,
  onClose,
  title,
  initial,
  nextOrder,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  initial: Student | null;
  nextOrder: number;
  onSaved: () => void;
}) {
  const { family } = useApp();
  const toast = useToast();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [grade, setGrade] = useState('');
  const [dob, setDob] = useState('');
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFirstName(initial?.first_name ?? '');
    setLastName(initial?.last_name ?? '');
    setGrade(initial?.grade_level ?? '');
    setDob(initial?.date_of_birth ?? '');
    setAvatarPath(initial?.avatar_url ?? null);
    setError(null);
  }, [open, initial]);

  async function handlePhoto(file: File) {
    if (!family) return;
    try {
      const path = await uploadPhoto(file, family.id, 'avatars');
      setAvatarPath(path);
    } catch {
      toast('error', 'Photo upload failed.');
    }
  }

  async function save() {
    if (!family) return;
    if (!firstName.trim()) return setError('Please enter a first name.');
    setSaving(true);
    setError(null);
    try {
      const values = {
        first_name: firstName.trim(),
        last_name: lastName.trim() || null,
        grade_level: grade || null,
        date_of_birth: dob || null,
        avatar_url: avatarPath,
      };
      if (initial) {
        await updateStudent(initial.id, values);
        toast('success', 'Student updated');
      } else {
        await createStudent({ family_id: family.id, ...values, sort_order: nextOrder });
        toast('success', 'Student added');
      }
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the student.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="flex flex-col gap-4 pb-2">
        <div className="flex items-center gap-4">
          <Avatar storagePath={avatarPath} name={firstName || 'Student'} size={56} />
          <label className="btn-secondary cursor-pointer">
            {avatarPath ? 'Change photo' : 'Choose photo'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handlePhoto(e.target.files[0])}
            />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="sf-first">First name *</label>
            <input id="sf-first" className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="sf-last">Last name <span className="font-normal text-warmgray-500">(optional)</span></label>
            <input id="sf-last" className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="sf-grade">Grade level <span className="font-normal text-warmgray-500">(optional)</span></label>
            <select id="sf-grade" className="input" value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="">Select grade…</option>
              {GRADE_LEVELS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="sf-dob">Date of birth <span className="font-normal text-warmgray-500">(optional)</span></label>
            <input id="sf-dob" type="date" className="input" value={dob} onChange={(e) => setDob(e.target.value)} />
          </div>
        </div>
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">{error}</p>}
        <div className="flex gap-2 pt-1">
          <button className="btn-secondary flex-1" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn-primary flex-1" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save student'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
