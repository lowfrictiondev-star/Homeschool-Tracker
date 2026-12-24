import { supabase } from '@/lib/supabase';
import type { Family, Student, Subject, Lesson, LessonPhoto, JournalNote, DailyInstructionalTime, JournalPhoto } from '@/lib/types';
import { DEFAULT_SUBJECTS } from '@/lib/types';

export class AppError extends Error {}

async function requireFamily(): Promise<Family> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new AppError('Not signed in');
  const { data, error } = await supabase
    .from('families')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw new AppError(error.message);
  if (!data) throw new AppError('Family profile not found');
  return data as Family;
}

export async function getFamily(): Promise<Family | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('families')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw new AppError(error.message);
  return (data as Family) ?? null;
}

export async function updateFamily(id: string, updates: Partial<Family>): Promise<Family> {
  const { data, error } = await supabase
    .from('families')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as Family;
}

// ── Students ────────────────────────────────────────────

export async function listStudents(): Promise<Student[]> {
  const { data, error } = await supabase
    .from('students')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw new AppError(error.message);
  return (data as Student[]) ?? [];
}

export async function createStudent(input: {
  family_id: string;
  first_name: string;
  last_name?: string | null;
  grade_level?: string | null;
  date_of_birth?: string | null;
  avatar_url?: string | null;
  sort_order?: number;
}): Promise<Student> {
  const { data, error } = await supabase
    .from('students')
    .insert(input)
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as Student;
}

export async function updateStudent(id: string, updates: Partial<Student>): Promise<Student> {
  const { data, error } = await supabase
    .from('students')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as Student;
}

export async function deleteStudent(id: string): Promise<void> {
  const { error } = await supabase.from('students').delete().eq('id', id);
  if (error) throw new AppError(error.message);
}

// ── Subjects ────────────────────────────────────────────

export async function listSubjects(): Promise<Subject[]> {
  const { data, error } = await supabase
    .from('subjects')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw new AppError(error.message);
  return (data as Subject[]) ?? [];
}

export async function seedDefaultSubjects(familyId: string): Promise<void> {
  const rows = DEFAULT_SUBJECTS.map((name, i) => ({
    family_id: familyId,
    name,
    is_custom: false,
    sort_order: i,
  }));
  const { error } = await supabase.from('subjects').insert(rows);
  if (error) throw new AppError(error.message);
}

export async function createSubject(familyId: string, name: string, sortOrder: number): Promise<Subject> {
  const { data, error } = await supabase
    .from('subjects')
    .insert({ family_id: familyId, name, is_custom: true, sort_order: sortOrder })
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as Subject;
}

export async function updateSubject(id: string, updates: Partial<Subject>): Promise<Subject> {
  const { data, error } = await supabase
    .from('subjects')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as Subject;
}

export async function reorderSubjects(orderedIds: string[]): Promise<void> {
  const updates = orderedIds.map((id, i) =>
    supabase.from('subjects').update({ sort_order: i }).eq('id', id)
  );
  const results = await Promise.all(updates.map((p) => p.then((r) => r.error)));
  const firstError = results.find((e) => e);
  if (firstError) throw new AppError(firstError.message);
}

// ── Lessons ─────────────────────────────────────────────

export interface LessonFilters {
  studentId?: string;
  startDate?: string;
  endDate?: string;
}

export async function listLessons(filters: LessonFilters = {}): Promise<Lesson[]> {
  let query = supabase
    .from('lessons')
    .select('*, lesson_photos(*)')
    .order('created_at', { ascending: true });
  if (filters.studentId) query = query.eq('student_id', filters.studentId);
  if (filters.startDate) query = query.gte('entry_date', filters.startDate);
  if (filters.endDate) query = query.lte('entry_date', filters.endDate);
  const { data, error } = await query;
  if (error) throw new AppError(error.message);
  return (data as Lesson[]) ?? [];
}

export async function getLesson(id: string): Promise<Lesson | null> {
  const { data, error } = await supabase
    .from('lessons')
    .select('*, lesson_photos(*)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new AppError(error.message);
  return (data as Lesson) ?? null;
}

export interface LessonInput {
  family_id: string;
  student_id: string;
  subject_id: string | null;
  subject_name: string;
  entry_date: string;
  activity_type: Lesson['activity_type'];
  title: string;
  description: string;
  duration_minutes: number | null;
  status: Lesson['status'];
}

export async function createLesson(input: LessonInput): Promise<Lesson> {
  const { data, error } = await supabase
    .from('lessons')
    .insert(input)
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as Lesson;
}

export async function updateLesson(id: string, updates: Partial<LessonInput>): Promise<Lesson> {
  const { data, error } = await supabase
    .from('lessons')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as Lesson;
}

export async function deleteLesson(id: string): Promise<void> {
  const { error } = await supabase.from('lessons').delete().eq('id', id);
  if (error) throw new AppError(error.message);
}

// ── Photos ──────────────────────────────────────────────

export async function uploadPhoto(
  file: File,
  familyId: string,
  bucket: 'photos' | 'avatars'
): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `${familyId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  });
  if (error) throw new AppError(error.message);
  return path;
}

export async function deletePhotoFile(storagePath: string, bucket: 'photos' | 'avatars'): Promise<void> {
  const { error } = await supabase.storage.from(bucket).remove([storagePath]);
  if (error) throw new AppError(error.message);
}

export async function addLessonPhoto(lessonId: string, familyId: string, storagePath: string, sortOrder: number): Promise<LessonPhoto> {
  const { data, error } = await supabase
    .from('lesson_photos')
    .insert({ lesson_id: lessonId, family_id: familyId, storage_path: storagePath, sort_order: sortOrder })
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as LessonPhoto;
}

export async function deleteLessonPhoto(id: string): Promise<void> {
  const { error } = await supabase.from('lesson_photos').delete().eq('id', id);
  if (error) throw new AppError(error.message);
}

export async function listJournalPhotos(studentId: string, startDate?: string, endDate?: string): Promise<JournalPhoto[]> {
  let query = supabase
    .from('journal_photos')
    .select('*')
    .eq('student_id', studentId)
    .order('entry_date', { ascending: false });
  if (startDate) query = query.gte('entry_date', startDate);
  if (endDate) query = query.lte('entry_date', endDate);
  const { data, error } = await query;
  if (error) throw new AppError(error.message);
  return (data as JournalPhoto[]) ?? [];
}

export async function addJournalPhoto(
  familyId: string,
  studentId: string,
  entryDate: string,
  storagePath: string
): Promise<JournalPhoto> {
  const { data, error } = await supabase
    .from('journal_photos')
    .insert({ family_id: familyId, student_id: studentId, entry_date: entryDate, storage_path: storagePath })
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as JournalPhoto;
}

export async function deleteJournalPhoto(id: string): Promise<void> {
  const { error } = await supabase.from('journal_photos').delete().eq('id', id);
  if (error) throw new AppError(error.message);
}

export async function getPhotoUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from('photos').createSignedUrl(storagePath, 3600);
  if (error) throw new AppError(error.message);
  return data.signedUrl;
}

export async function getAvatarUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from('avatars').createSignedUrl(storagePath, 3600);
  if (error) throw new AppError(error.message);
  return data.signedUrl;
}

// ── Journal notes ───────────────────────────────────────

export async function getJournalNote(studentId: string, entryDate: string): Promise<JournalNote | null> {
  const { data, error } = await supabase
    .from('journal_notes')
    .select('*')
    .eq('student_id', studentId)
    .eq('entry_date', entryDate)
    .maybeSingle();
  if (error) throw new AppError(error.message);
  return (data as JournalNote) ?? null;
}

export async function upsertJournalNote(
  familyId: string,
  studentId: string,
  entryDate: string,
  note: string
): Promise<JournalNote> {
  const { data, error } = await supabase
    .from('journal_notes')
    .upsert(
      { family_id: familyId, student_id: studentId, entry_date: entryDate, note, updated_at: new Date().toISOString() },
      { onConflict: 'student_id,entry_date' }
    )
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as JournalNote;
}

export async function listJournalNotes(studentId: string, startDate?: string, endDate?: string): Promise<JournalNote[]> {
  let query = supabase
    .from('journal_notes')
    .select('*')
    .eq('student_id', studentId)
    .order('entry_date', { ascending: false });
  if (startDate) query = query.gte('entry_date', startDate);
  if (endDate) query = query.lte('entry_date', endDate);
  const { data, error } = await query;
  if (error) throw new AppError(error.message);
  return (data as JournalNote[]) ?? [];
}

// ── Daily instructional time ────────────────────────────

export async function getDailyTime(studentId: string, entryDate: string): Promise<DailyInstructionalTime | null> {
  const { data, error } = await supabase
    .from('daily_instructional_time')
    .select('*')
    .eq('student_id', studentId)
    .eq('entry_date', entryDate)
    .maybeSingle();
  if (error) throw new AppError(error.message);
  return (data as DailyInstructionalTime) ?? null;
}

export async function upsertDailyTime(
  familyId: string,
  studentId: string,
  entryDate: string,
  values: { manual_total_minutes: number | null; reported_source: DailyInstructionalTime['reported_source'] }
): Promise<DailyInstructionalTime> {
  const { data, error } = await supabase
    .from('daily_instructional_time')
    .upsert(
      {
        family_id: familyId,
        student_id: studentId,
        entry_date: entryDate,
        ...values,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id,entry_date' }
    )
    .select()
    .single();
  if (error) throw new AppError(error.message);
  return data as DailyInstructionalTime;
}

export async function listDailyTime(studentId: string, startDate?: string, endDate?: string): Promise<DailyInstructionalTime[]> {
  let query = supabase
    .from('daily_instructional_time')
    .select('*')
    .eq('student_id', studentId)
    .order('entry_date', { ascending: false });
  if (startDate) query = query.gte('entry_date', startDate);
  if (endDate) query = query.lte('entry_date', endDate);
  const { data, error } = await query;
  if (error) throw new AppError(error.message);
  return (data as DailyInstructionalTime[]) ?? [];
}
