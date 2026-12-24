import { useEffect, useRef, useState } from 'react';
import { Camera, Clock, ImagePlus, X } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import {
  listSubjects,
  createLesson,
  updateLesson,
  uploadPhoto,
  addLessonPhoto,
  deleteLessonPhoto,
  getPhotoUrl,
  type LessonInput,
} from '@/lib/db';
import { ACTIVITY_TYPES, todayStr, type Lesson, type Student, type Subject } from '@/lib/types';

interface LessonSheetProps {
  open: boolean;
  onClose: () => void;
  students: Student[];
  lesson: Lesson | null;
  defaultDate: string;
  defaultStudentId?: string;
  onSaved: () => void;
}

interface PendingPhoto {
  file: File | null;
  path: string | null; // already-uploaded storage path (existing photo)
  previewUrl: string | null;
}

export function LessonSheet({
  open,
  onClose,
  students,
  lesson,
  defaultDate,
  defaultStudentId,
  onSaved,
}: LessonSheetProps) {
  const toast = useToast();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [studentId, setStudentId] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [subjectId, setSubjectId] = useState('');
  const [activityType, setActivityType] = useState<LessonInput['activity_type']>('regular_lesson');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('');
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    listSubjects()
      .then((subs) => {
        setSubjects(subs);
        const famId = subs[0]?.family_id ?? null;
        setFamilyId(famId);
        if (lesson) {
          setStudentId(lesson.student_id);
          setDate(lesson.entry_date);
          setSubjectId(lesson.subject_id ?? '');
          setActivityType(lesson.activity_type);
          setTitle(lesson.title);
          setDescription(lesson.description);
          setDuration(lesson.duration_minutes ? String(lesson.duration_minutes) : '');
          setPhotos(
            (lesson.lesson_photos ?? []).map((p) => ({
              file: null,
              path: p.storage_path,
              previewUrl: null,
            }))
          );
        } else {
          setStudentId(defaultStudentId ?? students[0]?.id ?? '');
          setDate(defaultDate);
          setSubjectId(subs.find((s) => !s.is_disabled)?.id ?? '');
          setActivityType('regular_lesson');
          setTitle('');
          setDescription('');
          setDuration('');
          setPhotos([]);
        }
        setError(null);
      })
      .catch(() => setError('Could not load subjects.'));
  }, [open, lesson, defaultDate, defaultStudentId, students]);

  async function handleFiles(files: FileList) {
    const list = Array.from(files).slice(0, 8 - photos.length);
    const added = list.map((file) => ({
      file,
      path: null,
      previewUrl: URL.createObjectURL(file),
    }));
    setPhotos((prev) => [...prev, ...added]);
  }

  async function save() {
    setError(null);
    if (!studentId) return setError('Please choose a student.');
    if (!subjectId) return setError('Please choose a subject. You can add custom subjects in Settings.');
    if (!title.trim()) return setError('Please give the lesson a title.');
    if (!description.trim()) return setError('Please describe what was covered.');
    if (!familyId) return setError('Something went wrong. Please try again.');

    const mins = duration.trim() ? parseInt(duration, 10) : null;
    if (mins != null && (isNaN(mins) || mins <= 0 || mins > 1440)) {
      return setError('Duration must be between 1 and 1440 minutes.');
    }

    setSaving(true);
    try {
      const input: LessonInput = {
        family_id: familyId,
        student_id: studentId,
        subject_id: subjectId,
        subject_name: subjects.find((s) => s.id === subjectId)?.name ?? 'Other',
        entry_date: date,
        activity_type: activityType,
        title: title.trim(),
        description: description.trim(),
        duration_minutes: mins,
        status: 'completed',
      };

      let lessonId: string;
      if (lesson) {
        const updated = await updateLesson(lesson.id, input);
        lessonId = updated.id;
      } else {
        const created = await createLesson(input);
        lessonId = created.id;
      }

      // upload new photos
      let order = (lesson?.lesson_photos?.length ?? 0);
      for (const p of photos) {
        if (p.file && p.previewUrl) {
          const path = await uploadPhoto(p.file, familyId, 'photos');
          await addLessonPhoto(lessonId, familyId, path, order++);
        }
      }

      // delete removed existing photos
      const keepPaths = new Set(photos.filter((p) => p.path).map((p) => p.path));
      for (const existing of lesson?.lesson_photos ?? []) {
        if (!keepPaths.has(existing.storage_path)) {
          await deleteLessonPhoto(existing.id);
        }
      }

      toast('success', lesson ? 'Lesson updated' : 'Lesson saved');
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the lesson.');
    } finally {
      setSaving(false);
    }
  }

  const activeSubjects = subjects.filter((s) => !s.is_disabled);

  return (
    <Sheet open={open} onClose={onClose} title={lesson ? 'Edit Lesson' : 'Add Lesson'}>
      <div className="flex flex-col gap-4 pb-2">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="ls-student">Student *</label>
            <select id="ls-student" className="input" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.first_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ls-date">Date *</label>
            <input id="ls-date" type="date" className="input" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="ls-subject">Subject *</label>
            <select id="ls-subject" className="input" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {activeSubjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ls-type">Activity type</label>
            <select
              id="ls-type"
              className="input"
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as LessonInput['activity_type'])}
            >
              {ACTIVITY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="ls-title">Lesson / activity title *</label>
          <input
            id="ls-title"
            className="input"
            placeholder="e.g. Judo class, Fractions worksheet, Museum visit"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="ls-desc">What was covered? *</label>
          <textarea
            id="ls-desc"
            className="input min-h-[90px] resize-y"
            placeholder="e.g. Practiced breakfalls, gripping fundamentals, and basic throwing techniques."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="ls-duration">
            <span className="inline-flex items-center gap-1.5">
              <Clock size={14} /> Duration in minutes
            </span>
            <span className="font-normal text-warmgray-500"> (optional)</span>
          </label>
          <input
            id="ls-duration"
            className="input"
            inputMode="numeric"
            placeholder="e.g. 60"
            value={duration}
            onChange={(e) => setDuration(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
          />
        </div>

        <div>
          <span className="label">Photos <span className="font-normal text-warmgray-500">(optional)</span></span>
          <div className="flex flex-wrap gap-2.5">
            {photos.map((p, i) => (
              <PhotoPreview key={i} photo={p} onRemove={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))} />
            ))}
            {photos.length < 8 && (
              <>
                <button
                  type="button"
                  className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-warmgray-200 text-warmgray-400 transition-colors hover:border-sage-400 hover:text-sage-600"
                  onClick={() => cameraRef.current?.click()}
                  aria-label="Take a photo with camera"
                >
                  <Camera size={20} />
                  <span className="text-[10px] font-medium">Camera</span>
                </button>
                <button
                  type="button"
                  className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-warmgray-200 text-warmgray-400 transition-colors hover:border-sage-400 hover:text-sage-600"
                  onClick={() => fileRef.current?.click()}
                  aria-label="Upload photos"
                >
                  <ImagePlus size={20} />
                  <span className="text-[10px] font-medium">Upload</span>
                </button>
              </>
            )}
          </div>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
          />
        </div>

        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button className="btn-secondary flex-1" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button className="btn-primary flex-1" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : lesson ? 'Save changes' : 'Save lesson'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function PhotoPreview({ photo, onRemove }: { photo: PendingPhoto; onRemove: () => void }) {
  const [url, setUrl] = useState<string | null>(photo.previewUrl);

  useEffect(() => {
    let mounted = true;
    if (photo.previewUrl) {
      setUrl(photo.previewUrl);
    } else if (photo.path) {
      getPhotoUrl(photo.path)
        .then((u) => mounted && setUrl(u))
        .catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, [photo]);

  return (
    <div className="relative h-20 w-20 overflow-hidden rounded-xl border border-warmgray-100">
      {url ? (
        <img src={url} alt="Lesson photo" className="h-full w-full object-cover" />
      ) : (
        <div className="h-full w-full animate-pulse bg-warmgray-100" />
      )}
      <button
        type="button"
        onClick={onRemove}
        className="absolute right-1 top-1 rounded-full bg-charcoal/70 p-1 text-white"
        aria-label="Remove photo"
      >
        <X size={12} />
      </button>
    </div>
  );
}
