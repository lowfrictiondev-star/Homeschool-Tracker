/*
# Homeschool Tracker — core schema

1. Plain-English summary
Creates the data foundation for the Homeschool Tracker app. Each signed-up
family gets a "families" row tied to their login account. Within a family,
parents create "students", pick "subjects", and record "lessons" (with
optional duration, activity type, completion status and photos), one
"journal_notes" entry per student per day, and an optional
"daily_instructional_time" row per student per day for a manually entered
daily total and which total (calculated or manual) to report.

2. New Tables
- `families` — one row per family account: family name, optional homeschool
  name, parent display name, subscription fields (trial start/end, price,
  active/cancelled).
- `students` — student profiles: names, grade level, date of birth, photo url.
- `subjects` — per-family subject list: name, sort order, custom flag,
  disabled flag.
- `lessons` — journal entries: student, date, subject, activity type, title,
  description, optional duration (minutes), completion status.
- `lesson_photos` — photos attached to a lesson (image path in storage).
- `journal_photos` — photos attached to the daily journal itself.
- `journal_notes` — one free-text daily personal note per student per date.
- `daily_instructional_time` — optional manual daily total per student/date
  plus which total to report (calculated vs manual).

3. Modified Tables
- None (first migration).

4. Security
- RLS enabled on every table.
- All policies scoped `TO authenticated`, keyed on the owning family:
  family rows by `auth.uid() = user_id`; child rows by family membership
  via `EXISTS (...)` subqueries so users can only ever see and change their
  own family's data.
- GRANTs: `authenticated` gets the CRUD privileges the app uses;
  `service_role` gets full grants for any future server-side code.

5. Notes
- No sample or seed data is inserted; new accounts start empty.
- Photos store storage object paths; buckets are managed separately.
- Lesson subjects are referenced by uuid; disabling/renaming a subject never
  deletes lessons.
*/

-- ───────────────────────── families ─────────────────────────
CREATE TABLE IF NOT EXISTS families (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  family_name text NOT NULL,
  homeschool_name text,
  parent_name text,
  avatar_url text,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  subscription_status text NOT NULL DEFAULT 'trialing'
    CHECK (subscription_status IN ('trialing', 'active', 'canceled', 'past_due')),
  subscription_price numeric(10,2) NOT NULL DEFAULT 9.99,
  next_billing_at date,
  onboarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ───────────────────────── students ─────────────────────────
CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text,
  grade_level text,
  date_of_birth date,
  avatar_url text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ───────────────────────── subjects ─────────────────────────
CREATE TABLE IF NOT EXISTS subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_custom boolean NOT NULL DEFAULT false,
  is_disabled boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ───────────────────────── lessons ─────────────────────────
CREATE TABLE IF NOT EXISTS lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES subjects(id) ON DELETE SET NULL,
  subject_name text NOT NULL,
  entry_date date NOT NULL,
  activity_type text NOT NULL DEFAULT 'regular_lesson'
    CHECK (activity_type IN ('regular_lesson','field_trip','experiment','project','specialized_course','extracurricular','other')),
  title text NOT NULL,
  description text NOT NULL,
  duration_minutes integer CHECK (duration_minutes IS NULL OR (duration_minutes > 0 AND duration_minutes <= 1440)),
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','in_progress','skipped')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ───────────────────── lesson photos ─────────────────────
CREATE TABLE IF NOT EXISTS lesson_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  caption text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ───────────────────── journal photos ─────────────────────
CREATE TABLE IF NOT EXISTS journal_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  storage_path text NOT NULL,
  caption text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ───────────────────── journal notes ─────────────────────
CREATE TABLE IF NOT EXISTS journal_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, entry_date)
);

-- ─────────────── daily instructional time ───────────────
CREATE TABLE IF NOT EXISTS daily_instructional_time (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  manual_total_minutes integer CHECK (manual_total_minutes IS NULL OR (manual_total_minutes > 0 AND manual_total_minutes <= 1440)),
  reported_source text NOT NULL DEFAULT 'calculated'
    CHECK (reported_source IN ('calculated','manual')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, entry_date)
);

-- ───────────────────────── indexes ─────────────────────────
CREATE INDEX IF NOT EXISTS idx_students_family ON students(family_id);
CREATE INDEX IF NOT EXISTS idx_subjects_family ON subjects(family_id);
CREATE INDEX IF NOT EXISTS idx_lessons_family_date ON lessons(family_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_lessons_student_date ON lessons(student_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_lesson_photos_lesson ON lesson_photos(lesson_id);
CREATE INDEX IF NOT EXISTS idx_lesson_photos_family ON lesson_photos(family_id);
CREATE INDEX IF NOT EXISTS idx_journal_photos_family_student_date ON journal_photos(family_id, student_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_journal_notes_student_date ON journal_notes(student_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_daily_time_student_date ON daily_instructional_time(student_id, entry_date);

-- ──────────────────────── enable RLS ────────────────────────
ALTER TABLE families ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_instructional_time ENABLE ROW LEVEL SECURITY;

-- ──────────────────── families policies ─────────────────────
DROP POLICY IF EXISTS "families_select_own" ON families;
CREATE POLICY "families_select_own" ON families
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "families_insert_own" ON families;
CREATE POLICY "families_insert_own" ON families
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "families_update_own" ON families;
CREATE POLICY "families_update_own" ON families
FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "families_delete_own" ON families;
CREATE POLICY "families_delete_own" ON families
FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- helper predicate reused by child policies
CREATE OR REPLACE FUNCTION public.family_member(fam uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM families f WHERE f.id = fam AND f.user_id = auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION public.family_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.family_member(uuid) TO authenticated;

-- ──────────────────── students policies ─────────────────────
DROP POLICY IF EXISTS "students_select_own" ON students;
CREATE POLICY "students_select_own" ON students
FOR SELECT TO authenticated USING (public.family_member(family_id));

DROP POLICY IF EXISTS "students_insert_own" ON students;
CREATE POLICY "students_insert_own" ON students
FOR INSERT TO authenticated WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "students_update_own" ON students;
CREATE POLICY "students_update_own" ON students
FOR UPDATE TO authenticated
USING (public.family_member(family_id)) WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "students_delete_own" ON students;
CREATE POLICY "students_delete_own" ON students
FOR DELETE TO authenticated USING (public.family_member(family_id));

-- ──────────────────── subjects policies ─────────────────────
DROP POLICY IF EXISTS "subjects_select_own" ON subjects;
CREATE POLICY "subjects_select_own" ON subjects
FOR SELECT TO authenticated USING (public.family_member(family_id));

DROP POLICY IF EXISTS "subjects_insert_own" ON subjects;
CREATE POLICY "subjects_insert_own" ON subjects
FOR INSERT TO authenticated WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "subjects_update_own" ON subjects;
CREATE POLICY "subjects_update_own" ON subjects
FOR UPDATE TO authenticated
USING (public.family_member(family_id)) WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "subjects_delete_own" ON subjects;
CREATE POLICY "subjects_delete_own" ON subjects
FOR DELETE TO authenticated USING (public.family_member(family_id));

-- ──────────────────── lessons policies ─────────────────────
DROP POLICY IF EXISTS "lessons_select_own" ON lessons;
CREATE POLICY "lessons_select_own" ON lessons
FOR SELECT TO authenticated USING (public.family_member(family_id));

DROP POLICY IF EXISTS "lessons_insert_own" ON lessons;
CREATE POLICY "lessons_insert_own" ON lessons
FOR INSERT TO authenticated WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "lessons_update_own" ON lessons;
CREATE POLICY "lessons_update_own" ON lessons
FOR UPDATE TO authenticated
USING (public.family_member(family_id)) WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "lessons_delete_own" ON lessons;
CREATE POLICY "lessons_delete_own" ON lessons
FOR DELETE TO authenticated USING (public.family_member(family_id));

-- ───────────────── lesson_photos policies ─────────────────
DROP POLICY IF EXISTS "lesson_photos_select_own" ON lesson_photos;
CREATE POLICY "lesson_photos_select_own" ON lesson_photos
FOR SELECT TO authenticated USING (public.family_member(family_id));

DROP POLICY IF EXISTS "lesson_photos_insert_own" ON lesson_photos;
CREATE POLICY "lesson_photos_insert_own" ON lesson_photos
FOR INSERT TO authenticated WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "lesson_photos_update_own" ON lesson_photos;
CREATE POLICY "lesson_photos_update_own" ON lesson_photos
FOR UPDATE TO authenticated
USING (public.family_member(family_id)) WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "lesson_photos_delete_own" ON lesson_photos;
CREATE POLICY "lesson_photos_delete_own" ON lesson_photos
FOR DELETE TO authenticated USING (public.family_member(family_id));

-- ───────────────── journal_photos policies ─────────────────
DROP POLICY IF EXISTS "journal_photos_select_own" ON journal_photos;
CREATE POLICY "journal_photos_select_own" ON journal_photos
FOR SELECT TO authenticated USING (public.family_member(family_id));

DROP POLICY IF EXISTS "journal_photos_insert_own" ON journal_photos;
CREATE POLICY "journal_photos_insert_own" ON journal_photos
FOR INSERT TO authenticated WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "journal_photos_update_own" ON journal_photos;
CREATE POLICY "journal_photos_update_own" ON journal_photos
FOR UPDATE TO authenticated
USING (public.family_member(family_id)) WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "journal_photos_delete_own" ON journal_photos;
CREATE POLICY "journal_photos_delete_own" ON journal_photos
FOR DELETE TO authenticated USING (public.family_member(family_id));

-- ───────────────── journal_notes policies ─────────────────
DROP POLICY IF EXISTS "journal_notes_select_own" ON journal_notes;
CREATE POLICY "journal_notes_select_own" ON journal_notes
FOR SELECT TO authenticated USING (public.family_member(family_id));

DROP POLICY IF EXISTS "journal_notes_insert_own" ON journal_notes;
CREATE POLICY "journal_notes_insert_own" ON journal_notes
FOR INSERT TO authenticated WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "journal_notes_update_own" ON journal_notes;
CREATE POLICY "journal_notes_update_own" ON journal_notes
FOR UPDATE TO authenticated
USING (public.family_member(family_id)) WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "journal_notes_delete_own" ON journal_notes;
CREATE POLICY "journal_notes_delete_own" ON journal_notes
FOR DELETE TO authenticated USING (public.family_member(family_id));

-- ─────────────── daily_instructional_time policies ───────────────
DROP POLICY IF EXISTS "daily_time_select_own" ON daily_instructional_time;
CREATE POLICY "daily_time_select_own" ON daily_instructional_time
FOR SELECT TO authenticated USING (public.family_member(family_id));

DROP POLICY IF EXISTS "daily_time_insert_own" ON daily_instructional_time;
CREATE POLICY "daily_time_insert_own" ON daily_instructional_time
FOR INSERT TO authenticated WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "daily_time_update_own" ON daily_instructional_time;
CREATE POLICY "daily_time_update_own" ON daily_instructional_time
FOR UPDATE TO authenticated
USING (public.family_member(family_id)) WITH CHECK (public.family_member(family_id));

DROP POLICY IF EXISTS "daily_time_delete_own" ON daily_instructional_time;
CREATE POLICY "daily_time_delete_own" ON daily_instructional_time
FOR DELETE TO authenticated USING (public.family_member(family_id));

-- ───────────────────────── grants ─────────────────────────
GRANT SELECT, INSERT, UPDATE, DELETE ON families TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON students TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON subjects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON lessons TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON lesson_photos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON journal_photos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON journal_notes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON daily_instructional_time TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON families TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON students TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON subjects TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON lessons TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON lesson_photos TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON journal_photos TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON journal_notes TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON daily_instructional_time TO service_role;