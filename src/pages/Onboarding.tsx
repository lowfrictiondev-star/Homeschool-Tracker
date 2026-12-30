import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  createStudent,
  createSubject,
  getFamily,
  seedDefaultSubjects,
  updateFamily,
  uploadPhoto,
} from '@/lib/db';
import { DEFAULT_SUBJECTS, GRADE_LEVELS } from '@/lib/types';
import type { Student } from '@/lib/types';
import { Avatar } from '@/components/Avatar';

interface OnboardingProps {
  onDone: () => void;
}

const STEPS = ['Welcome', 'Family', 'Student', 'More students', 'Subjects', 'Done'] as const;

export function Onboarding({ onDone }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function ensureFamilyId(): Promise<string> {
    if (familyId) return familyId;
    const fam = await getFamily();
    if (!fam) throw new Error('Family not found. Please sign in again.');
    setFamilyId(fam.id);
    return fam.id;
  }

  async function completeStep1(
    familyName: string,
    homeschoolName: string,
    parentName: string,
    avatarFile: File | null,
  ) {
    setError(null);
    try {
      const existing = await getFamily();
      let id: string;

      if (existing) {
        id = existing.id;
        await updateFamily(id, {
          family_name: familyName,
          homeschool_name: homeschoolName || null,
          parent_name: parentName || null,
        });
      } else {
        const { data, error: setupError } = await supabase.functions.invoke(
          'complete-family-setup',
          {
            body: { familyName, homeschoolName, parentName },
          },
        );
        if (setupError) throw setupError;
        if (!data?.family?.id) {
          throw new Error(data?.error || 'Family setup could not be completed.');
        }
        id = data.family.id as string;
      }

      setFamilyId(id);

      if (avatarFile) {
        const avatarPath = await uploadPhoto(avatarFile, id, 'avatars');
        await updateFamily(id, { avatar_url: avatarPath });
      }

      setStep(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    }
  }

  async function addStudent(
    first: string,
    last: string,
    grade: string,
    dob: string,
    avatarPath: string | null,
  ) {
    setError(null);
    try {
      const id = await ensureFamilyId();
      const s = await createStudent({
        family_id: id,
        first_name: first,
        last_name: last || null,
        grade_level: grade || null,
        date_of_birth: dob || null,
        avatar_url: avatarPath,
        sort_order: students.length,
      });
      setStudents((prev) => [...prev, s]);
      setStep(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    }
  }

  async function finishOnboarding() {
    setError(null);
    try {
      const id = await ensureFamilyId();
      await updateFamily(id, { onboarded: true });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    }
  }

  if (step >= STEPS.length) return null;

  const stepNum = step + 1;
  const studentSummary =
    students.length > 0
      ? `${students.length} student${students.length > 1 ? 's' : ''}`
      : 'your family';

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-warmgray-100 bg-surface">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-5 py-4">
          {STEPS.map((label, i) => (
            <div key={label} className="flex flex-1 items-center gap-3">
              <div
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  i <= step ? 'bg-sage-600' : 'bg-warmgray-100'
                }`}
              />
            </div>
          ))}
        </div>
        <p className="mx-auto max-w-2xl px-5 pb-3 text-xs font-medium text-warmgray-500">
          Step {stepNum} of {STEPS.length} — {STEPS[step]}
        </p>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-8">
        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}

        {step === 0 && <WelcomeStep onNext={() => setStep(1)} />}
        {step === 1 && <FamilyStep onNext={completeStep1} />}
        {step === 2 && (
          <StudentStep
            onNext={addStudent}
            onBack={() => setStep(students.length > 0 ? 3 : 1)}
            ensureFamilyId={ensureFamilyId}
          />
        )}
        {step === 3 && (
          <MoreStudentsStep
            students={students}
            onAddAnother={() => setStep(2)}
            onContinue={() => setStep(4)}
          />
        )}
        {step === 4 && (
          <SubjectsStep
            ensureFamilyId={ensureFamilyId}
            onNext={() => setStep(5)}
            onBack={() => setStep(3)}
          />
        )}
        {step === 5 && (
          <FinishStep
            summary={studentSummary}
            onDone={finishOnboarding}
          />
        )}
      </main>
    </div>
  );
}

/* ── Step 0: Welcome ───────────────────────────────────── */
function WelcomeStep({ onNext }: { onNext: () => void }) {
  return (
    <div className="flex flex-col items-start gap-6">
      <div className="rounded-2xl bg-sage-100 p-4 text-sage-700">
        <BookIcon />
      </div>
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Welcome to Homeschool Tracker</h1>
        <p className="mt-3 leading-relaxed text-warmgray-600">
          This is your family's educational record book. Each day, you can jot down what your
          children learned, how long you spent, the photos you want to remember, and anything else
          worth keeping. When you need it, Homeschool Tracker turns those records into beautiful,
          professional progress reports.
        </p>
        <p className="mt-3 leading-relaxed text-warmgray-600">
          Let's set a few things up. It only takes a minute.
        </p>
      </div>
      <button className="btn-primary w-full !py-3 sm:w-auto sm:!px-8" onClick={onNext}>
        Get started
      </button>
    </div>
  );
}

function BookIcon() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
    </svg>
  );
}

/* ── Step 1: Family ────────────────────────────────────── */
function FamilyStep({
  onNext,
}: {
  onNext: (
    familyName: string,
    homeschool: string,
    parentName: string,
    avatarFile: File | null,
  ) => Promise<void>;
}) {
  const [familyName, setFamilyName] = useState('');
  const [homeschoolName, setHomeschoolName] = useState('');
  const [parentName, setParentName] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    try {
      await onNext(familyName.trim(), homeschoolName.trim(), parentName.trim(), avatarFile);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Tell us about your family</h1>
        <p className="mt-2 text-sm text-warmgray-600">You can change any of this later in Settings.</p>
      </div>
      <div>
        <label className="label" htmlFor="fam-name">
          Family name *
        </label>
        <input
          id="fam-name"
          className="input"
          placeholder="e.g. Carter"
          value={familyName}
          onChange={(e) => setFamilyName(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="hs-name">
          Homeschool name <span className="font-normal text-warmgray-500">(optional)</span>
        </label>
        <input
          id="hs-name"
          className="input"
          placeholder="e.g. Creekhaven Academy"
          value={homeschoolName}
          onChange={(e) => setHomeschoolName(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="parent-name">
          Parent / display name <span className="font-normal text-warmgray-500">(optional)</span>
        </label>
        <input
          id="parent-name"
          className="input"
          placeholder="e.g. Sarah"
          value={parentName}
          onChange={(e) => setParentName(e.target.value)}
        />
      </div>
      <div>
        <span className="label">
          Your profile photo <span className="font-normal text-warmgray-500">(optional)</span>
        </span>
        <div className="flex items-center gap-4">
          <Avatar storagePath={null} name={parentName || 'You'} size={56} />
          <label className="btn-secondary cursor-pointer">
            Choose photo
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
            />
          </label>
          {avatarFile && <span className="truncate text-xs text-warmgray-500">{avatarFile.name}</span>}
        </div>
      </div>
      <button
        className="btn-primary w-full !py-3"
        disabled={!familyName.trim() || saving}
        onClick={() => void submit()}
      >
        {saving ? 'Saving…' : 'Continue'}
      </button>
    </div>
  );
}

/* ── Step 2: Add Student ───────────────────────────────── */
function StudentStep({
  onNext,
  onBack,
  ensureFamilyId,
}: {
  onNext: (
    first: string,
    last: string,
    grade: string,
    dob: string,
    avatarPath: string | null,
  ) => Promise<void>;
  onBack: () => void;
  ensureFamilyId: () => Promise<string>;
}) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [grade, setGrade] = useState('');
  const [dob, setDob] = useState('');
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handlePhoto(file: File) {
    setErr(null);
    setUploading(true);
    try {
      const famId = await ensureFamilyId();
      const path = await uploadPhoto(file, famId, 'avatars');
      setAvatarPath(path);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Photo upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    setErr(null);
    setSaving(true);
    try {
      await onNext(firstName.trim(), lastName.trim(), grade, dob, avatarPath);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Add your student</h1>
        <p className="mt-2 text-sm text-warmgray-600">
          Only the first name is required — everything else is optional.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="s-first">
            First name *
          </label>
          <input
            id="s-first"
            className="input"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="s-last">
            Last name <span className="font-normal text-warmgray-500">(optional)</span>
          </label>
          <input
            id="s-last"
            className="input"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="s-grade">
            Grade level <span className="font-normal text-warmgray-500">(optional)</span>
          </label>
          <select
            id="s-grade"
            className="input"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
          >
            <option value="">Select grade…</option>
            {GRADE_LEVELS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="s-dob">
            Date of birth <span className="font-normal text-warmgray-500">(optional)</span>
          </label>
          <input
            id="s-dob"
            type="date"
            className="input"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
          />
        </div>
      </div>
      <div>
        <span className="label">
          Student photo <span className="font-normal text-warmgray-500">(optional)</span>
        </span>
        <div className="flex items-center gap-4">
          <Avatar storagePath={avatarPath} name={firstName || 'Student'} size={56} />
          <label className="btn-secondary cursor-pointer">
            {uploading ? 'Uploading…' : 'Choose photo'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading || saving}
              onChange={(e) => e.target.files?.[0] && void handlePhoto(e.target.files[0])}
            />
          </label>
        </div>
      </div>
      {err && <p className="text-sm text-danger">{err}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <button className="btn-secondary" onClick={onBack} disabled={saving || uploading}>
          Back
        </button>
        <button
          className="btn-primary"
          disabled={!firstName.trim() || saving || uploading}
          onClick={() => void submit()}
        >
          {saving ? 'Saving…' : 'Continue'}
        </button>
      </div>
    </div>
  );
}

/* ── Step 3: More students ─────────────────────────────── */
function MoreStudentsStep({
  students,
  onAddAnother,
  onContinue,
}: {
  students: Student[];
  onAddAnother: () => void;
  onContinue: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Anyone else?</h1>
        <p className="mt-2 text-sm leading-relaxed text-warmgray-600">
          One subscription covers your entire family. Add another student now, or later — you can
          add students anytime from the Students tab.
        </p>
      </div>
      <div className="space-y-2.5">
        {students.map((s) => (
          <div key={s.id} className="card flex items-center gap-3 px-4 py-3">
            <Avatar storagePath={s.avatar_url} name={s.first_name} size={40} />
            <div>
              <p className="text-sm font-semibold">
                {s.first_name} {s.last_name ?? ''}
              </p>
              <p className="text-xs text-warmgray-500">{s.grade_level ?? 'No grade set'}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button className="btn-secondary" onClick={onAddAnother}>
          Add another student
        </button>
        <button className="btn-primary" onClick={onContinue}>
          Continue
        </button>
      </div>
    </div>
  );
}

/* ── Step 4: Subjects ──────────────────────────────────── */
function SubjectsStep({
  ensureFamilyId,
  onNext,
  onBack,
}: {
  ensureFamilyId: () => Promise<string>;
  onNext: () => void;
  onBack: () => void;
}) {
  const [selected, setSelected] = useState<string[]>(DEFAULT_SUBJECTS);
  const [custom, setCustom] = useState('');
  const [customList, setCustomList] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function toggle(name: string) {
    setSelected((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name],
    );
  }

  async function save() {
    setSaving(true);
    setErr(null);
    try {
      const famId = await ensureFamilyId();
      await seedDefaultSubjects(famId);
      for (const [idx, name] of customList.entries()) {
        await createSubject(famId, name, DEFAULT_SUBJECTS.length + idx);
      }
      void selected;
      onNext();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Something went wrong');
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Choose your subjects</h1>
        <p className="mt-2 text-sm leading-relaxed text-warmgray-600">
          These are the subjects you can assign lessons to. Pick the ones you use — you can rename,
          add, or hide subjects anytime in Settings.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {DEFAULT_SUBJECTS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => toggle(name)}
            aria-pressed={selected.includes(name)}
            className={`min-h-[44px] rounded-xl border px-3.5 py-3 text-left text-sm font-medium transition-colors ${
              selected.includes(name)
                ? 'border-sage-400 bg-sage-50 text-sage-800'
                : 'border-warmgray-100 bg-surface text-warmgray-600 hover:bg-warmgray-50'
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      <div>
        <label className="label" htmlFor="custom-subj">
          Add a custom subject <span className="font-normal text-warmgray-500">(optional)</span>
        </label>
        <div className="flex gap-2">
          <input
            id="custom-subj"
            className="input"
            placeholder="e.g. Judo, Robotics, Sewing"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && custom.trim()) {
                e.preventDefault();
                setCustomList((l) => [...l, custom.trim()]);
                setCustom('');
              }
            }}
          />
          <button
            type="button"
            className="btn-secondary"
            disabled={!custom.trim()}
            onClick={() => {
              setCustomList((l) => [...l, custom.trim()]);
              setCustom('');
            }}
          >
            Add
          </button>
        </div>
        {customList.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {customList.map((name, i) => (
              <span
                key={`${name}-${i}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-sage-50 px-3 py-1.5 text-xs font-medium text-sage-800"
              >
                {name}
                <button
                  type="button"
                  aria-label={`Remove ${name}`}
                  className="text-sage-600 hover:text-sage-800"
                  onClick={() => setCustomList((l) => l.filter((_, idx) => idx !== i))}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
      {err && <p className="text-sm text-danger">{err}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <button className="btn-secondary" onClick={onBack} disabled={saving}>
          Back
        </button>
        <button className="btn-primary" onClick={() => void save()} disabled={saving}>
          {saving ? 'Saving…' : 'Finish setup'}
        </button>
      </div>
    </div>
  );
}

/* ── Step 5: Finish ────────────────────────────────────── */
function FinishStep({
  summary,
  onDone,
}: {
  summary: string;
  onDone: () => Promise<void>;
}) {
  const [finishing, setFinishing] = useState(false);

  async function handleDone() {
    setFinishing(true);
    try {
      await onDone();
    } finally {
      setFinishing(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-6 py-6 text-center">
      <div className="rounded-full bg-sage-100 p-4 text-sage-700">
        <CheckIcon />
      </div>
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">You're all set!</h1>
        <p className="mx-auto mt-3 max-w-md leading-relaxed text-warmgray-600">
          Your family account is ready with {summary}. From your dashboard, tap "Add Lesson" to
          record your first day of learning — it takes less than 30 seconds.
        </p>
      </div>
      <button
        className="btn-primary w-full !py-3 sm:w-auto sm:!px-10"
        onClick={() => void handleDone()}
        disabled={finishing}
      >
        {finishing ? 'Opening dashboard…' : 'Go to my dashboard'}
      </button>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
