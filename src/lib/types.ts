export type SubscriptionStatus = 'trialing' | 'active' | 'canceled' | 'past_due';

export type ActivityType =
  | 'regular_lesson'
  | 'field_trip'
  | 'experiment'
  | 'project'
  | 'specialized_course'
  | 'extracurricular'
  | 'other';

export type LessonStatus = 'completed' | 'in_progress' | 'skipped';

export type ReportedSource = 'calculated' | 'manual';

export interface Family {
  id: string;
  user_id: string;
  family_name: string;
  homeschool_name: string | null;
  parent_name: string | null;
  avatar_url: string | null;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  subscription_status: SubscriptionStatus;
  subscription_price: number;
  next_billing_at: string | null;
  cancel_at_period_end: boolean;
  onboarded: boolean;
  created_at: string;
}

export interface Student {
  id: string;
  family_id: string;
  first_name: string;
  last_name: string | null;
  grade_level: string | null;
  date_of_birth: string | null;
  avatar_url: string | null;
  sort_order: number;
  created_at: string;
}

export interface Subject {
  id: string;
  family_id: string;
  name: string;
  is_custom: boolean;
  is_disabled: boolean;
  sort_order: number;
  created_at: string;
}

export interface Lesson {
  id: string;
  family_id: string;
  student_id: string;
  subject_id: string | null;
  subject_name: string;
  entry_date: string;
  activity_type: ActivityType;
  title: string;
  description: string;
  duration_minutes: number | null;
  status: LessonStatus;
  created_at: string;
  updated_at: string;
  lesson_photos?: LessonPhoto[];
}

export interface LessonPhoto {
  id: string;
  lesson_id: string;
  family_id: string;
  storage_path: string;
  caption: string | null;
  sort_order: number;
  created_at: string;
}

export interface JournalPhoto {
  id: string;
  family_id: string;
  student_id: string;
  entry_date: string;
  storage_path: string;
  caption: string | null;
  created_at: string;
}

export interface JournalNote {
  id: string;
  family_id: string;
  student_id: string;
  entry_date: string;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface DailyInstructionalTime {
  id: string;
  family_id: string;
  student_id: string;
  entry_date: string;
  manual_total_minutes: number | null;
  reported_source: ReportedSource;
  created_at: string;
  updated_at: string;
}

export const ACTIVITY_TYPES: { value: ActivityType; label: string }[] = [
  { value: 'regular_lesson', label: 'Regular lesson' },
  { value: 'field_trip', label: 'Field trip' },
  { value: 'experiment', label: 'Experiment' },
  { value: 'project', label: 'Project' },
  { value: 'specialized_course', label: 'Specialized course' },
  { value: 'extracurricular', label: 'Extracurricular activity' },
  { value: 'other', label: 'Other' },
];

export const DEFAULT_SUBJECTS: string[] = [
  'Language Arts',
  'Reading',
  'Writing',
  'Mathematics',
  'Science',
  'History',
  'Social Studies',
  'Geography',
  'Art',
  'Music',
  'Physical Education',
  'Foreign Language',
  'Bible/Religious Studies',
  'Life Skills',
  'Computer Science',
  'Other',
];

export const GRADE_LEVELS: string[] = [
  'Preschool',
  'Kindergarten',
  '1st Grade',
  '2nd Grade',
  '3rd Grade',
  '4th Grade',
  '5th Grade',
  '6th Grade',
  '7th Grade',
  '8th Grade',
  '9th Grade',
  '10th Grade',
  '11th Grade',
  '12th Grade',
  'Mixed / Ungraded',
];

export function activityTypeLabel(t: ActivityType): string {
  return ACTIVITY_TYPES.find((a) => a.value === t)?.label ?? 'Other';
}

export function formatMinutes(mins: number | null | undefined): string {
  if (mins == null) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatDateLong(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function todayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function isoWeekStart(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dow = (dt.getDay() + 6) % 7; // Monday = 0
  return addDays(dateStr, -dow);
}
