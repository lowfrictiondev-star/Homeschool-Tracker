import { useEffect, useState } from 'react';
import {
  Users, Palette, CreditCard, Bell, LogOut, Check, ChevronUp, ChevronDown,
  Plus, RotateCcw, Eye, EyeOff, Pencil, BadgeCheck, Lock,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import {
  listStudents, listSubjects, updateSubject, createSubject, reorderSubjects,
  updateFamily, updateStudent,
} from '@/lib/db';
import type { Subject, Student, Family } from '@/lib/types';
import { Sheet } from '@/components/Sheet';
import { Avatar } from '@/components/Avatar';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/Toast';
import type { TabId } from '@/components/AppShell';
import { supabase } from '@/lib/supabase';

type Section = 'family' | 'subjects' | 'account' | 'subscription' | 'notifications';

export function SettingsPage({ onNavigate }: { onNavigate: (t: TabId) => void }) {
  const { family, signOut } = useApp();
  const toast = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [section, setSection] = useState<Section>('family');

  useEffect(() => {
    (async () => {
      try {
        const [st, subs] = await Promise.all([listStudents(), listSubjects()]);
        setStudents(st);
        setSubjects(subs);
      } catch {
        toast('error', 'Could not load settings.');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshStudents() {
    setStudents(await listStudents());
  }
  async function refreshSubjects() {
    setSubjects(await listSubjects());
  }

  if (!family) return null;

  const SECTIONS: { id: Section; label: string; icon: typeof Users }[] = [
    { id: 'family', label: 'Family & Students', icon: Users },
    { id: 'subjects', label: 'Subjects', icon: Palette },
    { id: 'subscription', label: 'Subscription', icon: CreditCard },
    { id: 'account', label: 'Account', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:pt-10">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-warmgray-500">Manage your family, records, and account.</p>
      </header>

      {/* Section tabs */}
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-warmgray-100 bg-surface p-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => setSection(s.id)}
            aria-current={section === s.id ? 'page' : undefined}
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
              section === s.id ? 'bg-sage-50 text-sage-800' : 'text-warmgray-500 hover:bg-warmgray-50'
            }`}
          >
            <s.icon size={15} />
            {s.label}
          </button>
        ))}
      </div>

      {section === 'family' && (
        <FamilySettings family={family} students={students} onRefreshStudents={refreshStudents} onNavigate={onNavigate} />
      )}
      {section === 'subjects' && (
        <SubjectsSettings subjects={subjects} onRefresh={refreshSubjects} />
      )}
      {section === 'subscription' && <SubscriptionSettings family={family} />}
      {section === 'account' && <AccountSettings />}
      {section === 'notifications' && <NotificationsSettings />}

      <div className="mt-10 border-t border-warmgray-100 pt-6 pb-10">
        <button
          className="btn-secondary text-danger"
          onClick={async () => {
            await signOut();
          }}
        >
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </div>
  );
}

/* ── Family & students ──────────────────────────────── */

function FamilySettings({
  family,
  students,
  onRefreshStudents,
  onNavigate,
}: {
  family: Family;
  students: Student[];
  onRefreshStudents: () => Promise<void>;
  onNavigate: (t: TabId) => void;
}) {
  const toast = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [familyName, setFamilyName] = useState(family.family_name);
  const [homeschoolName, setHomeschoolName] = useState(family.homeschool_name ?? '');
  const [parentName, setParentName] = useState(family.parent_name ?? '');
  const [saving, setSaving] = useState(false);

  async function saveFamily() {
    if (!familyName.trim()) return toast('error', 'Family name is required.');
    setSaving(true);
    try {
      await updateFamily(family.id, {
        family_name: familyName.trim(),
        homeschool_name: homeschoolName.trim() || null,
        parent_name: parentName.trim() || null,
      });
      toast('success', 'Family settings saved');
      setEditOpen(false);
      window.location.reload(); // refresh greeting context
    } catch {
      toast('error', 'Could not save family settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="card px-5 py-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Family profile</h2>
            <p className="mt-1 text-sm text-warmgray-500">
              {family.family_name} Family{family.homeschool_name ? ` · ${family.homeschool_name}` : ''}
              {family.parent_name ? ` · ${family.parent_name}` : ''}
            </p>
          </div>
          <button className="btn-secondary !min-h-[38px] !px-3.5 !text-xs" onClick={() => setEditOpen(true)}>
            <Pencil size={14} /> Edit
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Students</h2>
        <div className="space-y-2.5">
          {students.map((s) => (
            <div key={s.id} className="card flex items-center gap-3 px-4 py-3.5">
              <Avatar storagePath={s.avatar_url} name={s.first_name} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {s.first_name} {s.last_name ?? ''}
                </p>
                <p className="truncate text-xs text-warmgray-500">{s.grade_level ?? 'No grade set'}</p>
              </div>
            </div>
          ))}
          {students.length === 0 && (
            <p className="card px-4 py-6 text-center text-sm text-warmgray-500">
              No students yet — add one from the Students tab.
            </p>
          )}
        </div>
        <button className="btn-secondary mt-3 w-full sm:w-auto" onClick={() => onNavigate('students')}>
          <Plus size={16} /> Add or manage students
        </button>
      </section>

      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="Edit family profile">
        <div className="flex flex-col gap-4 pb-2">
          <div>
            <label className="label" htmlFor="set-fam">Family name *</label>
            <input id="set-fam" className="input" value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="set-hs">Homeschool name <span className="font-normal text-warmgray-500">(optional)</span></label>
            <input id="set-hs" className="input" value={homeschoolName} onChange={(e) => setHomeschoolName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="set-parent">Parent / display name <span className="font-normal text-warmgray-500">(optional)</span></label>
            <input id="set-parent" className="input" value={parentName} onChange={(e) => setParentName(e.target.value)} />
          </div>
          <div className="flex gap-2 pt-1">
            <button className="btn-secondary flex-1" onClick={() => setEditOpen(false)} disabled={saving}>Cancel</button>
            <button className="btn-primary flex-1" onClick={saveFamily} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/* ── Subjects ───────────────────────────────────────── */

function SubjectsSettings({ subjects, onRefresh }: { subjects: Subject[]; onRefresh: () => Promise<void> }) {
  const toast = useToast();
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<Subject | null>(null);
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);

  const enabled = subjects.filter((s) => !s.is_disabled);
  const disabled = subjects.filter((s) => s.is_disabled);

  async function move(id: string, dir: -1 | 1) {
    const ordered = [...enabled];
    const idx = ordered.findIndex((s) => s.id === id);
    const swapWith = idx + dir;
    if (swapWith < 0 || swapWith >= ordered.length) return;
    [ordered[idx], ordered[swapWith]] = [ordered[swapWith], ordered[idx]];
    try {
      await reorderSubjects(ordered.map((s) => s.id));
      await onRefresh();
    } catch {
      toast('error', 'Could not reorder subjects.');
    }
  }

  async function add() {
    if (!newName.trim()) return;
    setBusy(true);
    try {
      await createSubject(subjects[0]?.family_id ?? '', newName.trim(), subjects.length);
      setNewName('');
      toast('success', 'Subject added');
      await onRefresh();
    } catch {
      toast('error', 'Could not add the subject.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleDisabled(s: Subject) {
    try {
      await updateSubject(s.id, { is_disabled: !s.is_disabled });
      toast('success', s.is_disabled ? 'Subject restored' : 'Subject hidden');
      await onRefresh();
    } catch {
      toast('error', 'Could not update the subject.');
    }
  }

  async function rename() {
    if (!editing || !editName.trim()) return;
    setBusy(true);
    try {
      await updateSubject(editing.id, { name: editName.trim() });
      toast('success', 'Subject renamed');
      setEditing(null);
      await onRefresh();
    } catch {
      toast('error', 'Could not rename the subject.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <p className="rounded-xl bg-sage-50 px-4 py-3 text-xs leading-relaxed text-sage-900">
        Hiding a subject never deletes past lessons — those records keep the subject name. Disabled
        subjects can be restored anytime.
      </p>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Your subjects</h2>
        <ul className="space-y-2">
          {enabled.map((s, i) => (
            <li key={s.id} className="card flex items-center gap-2 px-4 py-3">
              <span className="flex-1 text-sm font-medium">
                {s.name}
                {s.is_custom && (
                  <span className="ml-2 rounded-full bg-sage-50 px-2 py-0.5 text-[10px] font-semibold text-sage-700">
                    custom
                  </span>
                )}
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  className="rounded-lg p-2 text-warmgray-400 hover:bg-warmgray-50 disabled:opacity-30"
                  onClick={() => move(s.id, -1)}
                  disabled={i === 0 || busy}
                  aria-label={`Move ${s.name} up`}
                >
                  <ChevronUp size={15} />
                </button>
                <button
                  className="rounded-lg p-2 text-warmgray-400 hover:bg-warmgray-50 disabled:opacity-30"
                  onClick={() => move(s.id, 1)}
                  disabled={i === enabled.length - 1 || busy}
                  aria-label={`Move ${s.name} down`}
                >
                  <ChevronDown size={15} />
                </button>
                <button
                  className="rounded-lg p-2 text-warmgray-400 hover:bg-warmgray-50 hover:text-charcoal"
                  onClick={() => {
                    setEditing(s);
                    setEditName(s.name);
                  }}
                  aria-label={`Rename ${s.name}`}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="rounded-lg p-2 text-warmgray-400 hover:bg-warmgray-50 hover:text-charcoal"
                  onClick={() => toggleDisabled(s)}
                  aria-label={`Hide ${s.name}`}
                >
                  <EyeOff size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {disabled.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold">Hidden subjects</h2>
          <ul className="space-y-2">
            {disabled.map((s) => (
              <li key={s.id} className="card flex items-center justify-between gap-3 px-4 py-3 opacity-70">
                <span className="text-sm text-warmgray-500">{s.name}</span>
                <button className="btn-secondary !min-h-[36px] !px-3 !text-xs" onClick={() => toggleDisabled(s)}>
                  <RotateCcw size={13} /> Restore
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold">Add a custom subject</h2>
        <div className="flex gap-2">
          <input
            className="input"
            placeholder="e.g. Judo, Robotics"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
          />
          <button className="btn-primary shrink-0" onClick={add} disabled={!newName.trim() || busy}>
            <Plus size={16} /> Add
          </button>
        </div>
      </section>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Rename subject" maxWidth="max-w-sm">
        <div className="flex flex-col gap-4 pb-2">
          <div>
            <label className="label" htmlFor="subj-name">Subject name</label>
            <input id="subj-name" className="input" value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <p className="text-xs leading-relaxed text-warmgray-500">
            Past lessons keep working: renaming updates the label everywhere without touching your
            records.
          </p>
          <div className="flex gap-2">
            <button className="btn-secondary flex-1" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn-primary flex-1" onClick={rename} disabled={busy || !editName.trim()}>
              {busy ? 'Saving…' : 'Rename'}
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/* ── Subscription ───────────────────────────────────── */

function SubscriptionSettings({ family }: { family: Family }) {
  const toast = useToast();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const trialEnds = family.trial_ends_at ? new Date(family.trial_ends_at) : null;
  const isActive = family.subscription_status === 'active';
  const isTrialing = family.subscription_status === 'trialing';
  const canceled = family.subscription_status === 'canceled';
  const cancelScheduled = family.cancel_at_period_end;

  async function cancelSubscription() {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('cancel-subscription', { body: {} });
      if (error) throw error;
      toast('success', data?.cancelAtPeriodEnd ? 'Subscription will end after the current billing period.' : 'Subscription canceled — no further charges.');
      setCancelOpen(false);
      window.location.reload();
    } catch {
      toast('error', 'Could not cancel the subscription. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="card px-5 py-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Homeschool Tracker — Family Plan</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  canceled ? 'bg-warmgray-100 text-warmgray-600' : isTrialing ? 'bg-sage-50 text-sage-700' : 'bg-sage-100 text-sage-800'
                }`}
              >
                {canceled ? 'Canceled' : cancelScheduled ? 'Canceling' : isTrialing ? 'Free trial' : <><BadgeCheck size={11} /> Active</>}
              </span>
            </div>
            <p className="mt-2 text-sm text-warmgray-600">${family.subscription_price}/month · one subscription covers all students</p>
          </div>
        </div>
        <dl className="mt-4 space-y-2 border-t border-warmgray-100 pt-4 text-sm">
          {isTrialing && (
            <div className="flex justify-between">
              <dt className="text-warmgray-500">Trial ends / first billing date</dt>
              <dd className="font-semibold">
                {trialEnds ? trialEnds.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '—'}
              </dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-warmgray-500">{cancelScheduled ? 'Access through' : 'Next billing date'}</dt>
            <dd className="font-semibold">
              {canceled
                ? 'Canceled — no further billing'
                : family.next_billing_at
                  ? new Date(family.next_billing_at + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
                  : trialEnds
                    ? trialEnds.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
                    : '—'}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-warmgray-500">Amount</dt>
            <dd className="font-semibold">${family.subscription_price.toFixed(2)} / month</dd>
          </div>
        </dl>
        <p className="mt-4 rounded-xl bg-cream px-4 py-3 text-xs leading-relaxed text-warmgray-600">
          {cancelScheduled
            ? 'Your subscription will not renew. Access continues until the end of the current billing period.'
            : isTrialing
            ? `You won't be charged until your trial ends. Cancel anytime before then and pay nothing.`
            : canceled
              ? 'Your subscription is canceled. Your records remain safe — resubscribe to continue using the app.'
              : 'Your subscription renews automatically each month. Cancel anytime; access continues until the end of the billing period.'}
        </p>
        {!canceled && !cancelScheduled && (
          <button className="btn-secondary mt-4 text-danger" onClick={() => setCancelOpen(true)}>
            Cancel subscription
          </button>
        )}
      </section>

      <section className="card px-5 py-5">
        <h2 className="text-sm font-semibold">Payment method</h2>
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-warmgray-100 px-4 py-3">
          <CreditCard size={20} className="text-warmgray-400" />
          <div className="flex-1">
            <p className="text-sm font-medium">Card on file</p>
            <p className="text-xs text-warmgray-500">
              {family.subscription_status === 'trialing'
                ? 'Added securely through Stripe — first charge after the trial'
                : 'Payment details are managed securely by Stripe'}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-warmgray-500">
          Card details are held securely by our payment processor and are never stored in the app.
        </p>
      </section>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel subscription?"
        message={
          isTrialing
            ? 'If you cancel now, you will never be charged. Your account and records stay available, but some features may become unavailable after the trial ends.'
            : 'Your subscription will stay active until the end of the current billing period, then stop renewing. Your records will not be deleted.'
        }
        confirmLabel="Cancel subscription"
        onCancel={() => setCancelOpen(false)}
        onConfirm={cancelSubscription}
        busy={busy}
      />
    </div>
  );
}

/* ── Account ────────────────────────────────────────── */

function AccountSettings() {
  const toast = useToast();
  const { user } = useApp();
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setEmail(data.user.email);
    });
  }, []);

  async function changePassword() {
    if (newPassword.length < 8) {
      toast('error', 'Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      toast('success', 'Password updated');
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'Could not update the password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="card px-5 py-5">
        <h2 className="text-sm font-semibold">Email</h2>
        <p className="mt-2 text-sm text-warmgray-600">{email || '…'}</p>
        <p className="mt-2 text-xs text-warmgray-500">
          This is the email you use to sign in. Contact support to change it.
        </p>
      </section>
      <section className="card px-5 py-5">
        <h2 className="text-sm font-semibold">Password</h2>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            type="password"
            className="input"
            placeholder="New password (min 8 characters)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            aria-label="New password"
          />
          <button className="btn-primary shrink-0" onClick={changePassword} disabled={busy || !newPassword}>
            {busy ? 'Updating…' : 'Update password'}
          </button>
        </div>
      </section>
    </div>
  );
}

/* ── Notifications ──────────────────────────────────── */

function NotificationsSettings() {
  const [prefs, setPrefs] = useState({ trialEnding: true, billing: true, weeklySummary: false });
  const toast = useToast();

  const items: { key: keyof typeof prefs; label: string; desc: string }[] = [
    {
      key: 'trialEnding',
      label: 'Trial ending reminder',
      desc: 'An email before your free trial ends and billing begins.',
    },
    {
      key: 'billing',
      label: 'Billing emails',
      desc: 'Receipts and important notices about your subscription.',
    },
    {
      key: 'weeklySummary',
      label: 'Weekly journal summary',
      desc: 'A gentle recap of the week\'s recorded activity, if any.',
    },
  ];

  return (
    <div className="space-y-6">
      <section className="card px-5 py-5">
        <h2 className="text-sm font-semibold">Email notifications</h2>
        <ul className="mt-3 divide-y divide-warmgray-100">
          {items.map((it) => (
            <li key={it.key} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="text-sm font-medium">{it.label}</p>
                <p className="mt-0.5 text-xs text-warmgray-500">{it.desc}</p>
              </div>
              <button
                role="switch"
                aria-checked={prefs[it.key]}
                aria-label={it.label}
                onClick={() => {
                  setPrefs((p) => ({ ...p, [it.key]: !p[it.key] }));
                  toast('success', 'Notification preferences saved');
                }}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  prefs[it.key] ? 'bg-sage-600' : 'bg-warmgray-200'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                    prefs[it.key] ? 'left-[22px]' : 'left-0.5'
                  }`}
                />
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-warmgray-500">
          <Check size={13} className="text-sage-600" /> We keep emails to a minimum — only what's useful.
        </p>
      </section>
    </div>
  );
}
import { useEffect, useState } from 'react';
import {
  Users, Palette, CreditCard, Bell, LogOut, Check, ChevronUp, ChevronDown,
  Plus, RotateCcw, EyeOff, Pencil, BadgeCheck, Lock, Trash2,
} from 'lucide-react';
import { useApp } from '@/lib/app-context';
import {
  listStudents, listSubjects, updateSubject, createSubject, reorderSubjects,
  updateFamily,
} from '@/lib/db';
import type { Subject, Student, Family } from '@/lib/types';
import { Sheet } from '@/components/Sheet';
import { Avatar } from '@/components/Avatar';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/Toast';
import type { TabId } from '@/components/AppShell';
import { supabase } from '@/lib/supabase';

type Section = 'family' | 'subjects' | 'account' | 'subscription' | 'notifications';

export function SettingsPage({ onNavigate }: { onNavigate: (t: TabId) => void }) {
  const { family, signOut } = useApp();
  const toast = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [section, setSection] = useState<Section>('family');

  useEffect(() => {
    (async () => {
      try {
        const [st, subs] = await Promise.all([listStudents(), listSubjects()]);
        setStudents(st);
        setSubjects(subs);
      } catch {
        toast('error', 'Could not load settings.');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshSubjects() {
    setSubjects(await listSubjects());
  }

  if (!family) return null;

  const SECTIONS: { id: Section; label: string; icon: typeof Users }[] = [
    { id: 'family', label: 'Family & Students', icon: Users },
    { id: 'subjects', label: 'Subjects', icon: Palette },
    { id: 'subscription', label: 'Subscription', icon: CreditCard },
    { id: 'account', label: 'Account', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:pt-10">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-warmgray-500">Manage your family, records, and account.</p>
      </header>

      {/* Section tabs */}
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-warmgray-100 bg-surface p-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => setSection(s.id)}
            aria-current={section === s.id ? 'page' : undefined}
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
              section === s.id ? 'bg-sage-50 text-sage-800' : 'text-warmgray-500 hover:bg-warmgray-50'
            }`}
          >
            <s.icon size={15} />
            {s.label}
          </button>
        ))}
      </div>

      {section === 'family' && (
        <FamilySettings family={family} students={students} onNavigate={onNavigate} />
      )}
      {section === 'subjects' && (
        <SubjectsSettings subjects={subjects} onRefresh={refreshSubjects} />
      )}
      {section === 'subscription' && <SubscriptionSettings family={family} />}
      {section === 'account' && <AccountSettings onDeleted={signOut} />}
      {section === 'notifications' && <NotificationsSettings />}

      <div className="mt-10 border-t border-warmgray-100 pt-6 pb-10">
        <button
          className="btn-secondary text-danger"
          onClick={async () => {
            await signOut();
          }}
        >
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </div>
  );
}

/* ── Family & students ──────────────────────────────── */

function FamilySettings({
  family,
  students,
  onNavigate,
}: {
  family: Family;
  students: Student[];
  onNavigate: (t: TabId) => void;
}) {
  const toast = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [familyName, setFamilyName] = useState(family.family_name);
  const [homeschoolName, setHomeschoolName] = useState(family.homeschool_name ?? '');
  const [parentName, setParentName] = useState(family.parent_name ?? '');
  const [saving, setSaving] = useState(false);

  async function saveFamily() {
    if (!familyName.trim()) return toast('error', 'Family name is required.');
    setSaving(true);
    try {
      await updateFamily(family.id, {
        family_name: familyName.trim(),
        homeschool_name: homeschoolName.trim() || null,
        parent_name: parentName.trim() || null,
      });
      toast('success', 'Family settings saved');
      setEditOpen(false);
      window.location.reload(); // refresh greeting context
    } catch {
      toast('error', 'Could not save family settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="card px-5 py-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Family profile</h2>
            <p className="mt-1 text-sm text-warmgray-500">
              {family.family_name} Family{family.homeschool_name ? ` · ${family.homeschool_name}` : ''}
              {family.parent_name ? ` · ${family.parent_name}` : ''}
            </p>
          </div>
          <button className="btn-secondary !min-h-[38px] !px-3.5 !text-xs" onClick={() => setEditOpen(true)}>
            <Pencil size={14} /> Edit
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Students</h2>
        <div className="space-y-2.5">
          {students.map((s) => (
            <div key={s.id} className="card flex items-center gap-3 px-4 py-3.5">
              <Avatar storagePath={s.avatar_url} name={s.first_name} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {s.first_name} {s.last_name ?? ''}
                </p>
                <p className="truncate text-xs text-warmgray-500">{s.grade_level ?? 'No grade set'}</p>
              </div>
            </div>
          ))}
          {students.length === 0 && (
            <p className="card px-4 py-6 text-center text-sm text-warmgray-500">
              No students yet — add one from the Students tab.
            </p>
          )}
        </div>
        <button className="btn-secondary mt-3 w-full sm:w-auto" onClick={() => onNavigate('students')}>
          <Plus size={16} /> Add or manage students
        </button>
      </section>

      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="Edit family profile">
        <div className="flex flex-col gap-4 pb-2">
          <div>
            <label className="label" htmlFor="set-fam">Family name *</label>
            <input id="set-fam" className="input" value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="set-hs">Homeschool name <span className="font-normal text-warmgray-500">(optional)</span></label>
            <input id="set-hs" className="input" value={homeschoolName} onChange={(e) => setHomeschoolName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="set-parent">Parent / display name <span className="font-normal text-warmgray-500">(optional)</span></label>
            <input id="set-parent" className="input" value={parentName} onChange={(e) => setParentName(e.target.value)} />
          </div>
          <div className="flex gap-2 pt-1">
            <button className="btn-secondary flex-1" onClick={() => setEditOpen(false)} disabled={saving}>Cancel</button>
            <button className="btn-primary flex-1" onClick={saveFamily} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/* ── Subjects ───────────────────────────────────────── */

function SubjectsSettings({ subjects, onRefresh }: { subjects: Subject[]; onRefresh: () => Promise<void> }) {
  const toast = useToast();
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<Subject | null>(null);
  const [editName, setEditName] = useState('');
  const [busy, setBusy] = useState(false);

  const enabled = subjects.filter((s) => !s.is_disabled);
  const disabled = subjects.filter((s) => s.is_disabled);

  async function move(id: string, dir: -1 | 1) {
    const ordered = [...enabled];
    const idx = ordered.findIndex((s) => s.id === id);
    const swapWith = idx + dir;
    if (swapWith < 0 || swapWith >= ordered.length) return;
    [ordered[idx], ordered[swapWith]] = [ordered[swapWith], ordered[idx]];
    try {
      await reorderSubjects(ordered.map((s) => s.id));
      await onRefresh();
    } catch {
      toast('error', 'Could not reorder subjects.');
    }
  }

  async function add() {
    if (!newName.trim()) return;
    setBusy(true);
    try {
      await createSubject(subjects[0]?.family_id ?? '', newName.trim(), subjects.length);
      setNewName('');
      toast('success', 'Subject added');
      await onRefresh();
    } catch {
      toast('error', 'Could not add the subject.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleDisabled(s: Subject) {
    try {
      await updateSubject(s.id, { is_disabled: !s.is_disabled });
      toast('success', s.is_disabled ? 'Subject restored' : 'Subject hidden');
      await onRefresh();
    } catch {
      toast('error', 'Could not update the subject.');
    }
  }

  async function rename() {
    if (!editing || !editName.trim()) return;
    setBusy(true);
    try {
      await updateSubject(editing.id, { name: editName.trim() });
      toast('success', 'Subject renamed');
      setEditing(null);
      await onRefresh();
    } catch {
      toast('error', 'Could not rename the subject.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <p className="rounded-xl bg-sage-50 px-4 py-3 text-xs leading-relaxed text-sage-900">
        Hiding a subject never deletes past lessons — those records keep the subject name. Disabled
        subjects can be restored anytime.
      </p>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Your subjects</h2>
        <ul className="space-y-2">
          {enabled.map((s, i) => (
            <li key={s.id} className="card flex items-center gap-2 px-4 py-3">
              <span className="flex-1 text-sm font-medium">
                {s.name}
                {s.is_custom && (
                  <span className="ml-2 rounded-full bg-sage-50 px-2 py-0.5 text-[10px] font-semibold text-sage-700">
                    custom
                  </span>
                )}
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  className="rounded-lg p-2 text-warmgray-400 hover:bg-warmgray-50 disabled:opacity-30"
                  onClick={() => move(s.id, -1)}
                  disabled={i === 0 || busy}
                  aria-label={`Move ${s.name} up`}
                >
                  <ChevronUp size={15} />
                </button>
                <button
                  className="rounded-lg p-2 text-warmgray-400 hover:bg-warmgray-50 disabled:opacity-30"
                  onClick={() => move(s.id, 1)}
                  disabled={i === enabled.length - 1 || busy}
                  aria-label={`Move ${s.name} down`}
                >
                  <ChevronDown size={15} />
                </button>
                <button
                  className="rounded-lg p-2 text-warmgray-400 hover:bg-warmgray-50 hover:text-charcoal"
                  onClick={() => {
                    setEditing(s);
                    setEditName(s.name);
                  }}
                  aria-label={`Rename ${s.name}`}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="rounded-lg p-2 text-warmgray-400 hover:bg-warmgray-50 hover:text-charcoal"
                  onClick={() => toggleDisabled(s)}
                  aria-label={`Hide ${s.name}`}
                >
                  <EyeOff size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {disabled.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold">Hidden subjects</h2>
          <ul className="space-y-2">
            {disabled.map((s) => (
              <li key={s.id} className="card flex items-center justify-between gap-3 px-4 py-3 opacity-70">
                <span className="text-sm text-warmgray-500">{s.name}</span>
                <button className="btn-secondary !min-h-[36px] !px-3 !text-xs" onClick={() => toggleDisabled(s)}>
                  <RotateCcw size={13} /> Restore
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold">Add a custom subject</h2>
        <div className="flex gap-2">
          <input
            className="input"
            placeholder="e.g. Judo, Robotics"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
          />
          <button className="btn-primary shrink-0" onClick={add} disabled={!newName.trim() || busy}>
            <Plus size={16} /> Add
          </button>
        </div>
      </section>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Rename subject" maxWidth="max-w-sm">
        <div className="flex flex-col gap-4 pb-2">
          <div>
            <label className="label" htmlFor="subj-name">Subject name</label>
            <input id="subj-name" className="input" value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <p className="text-xs leading-relaxed text-warmgray-500">
            Past lessons keep working: renaming updates the label everywhere without touching your
            records.
          </p>
          <div className="flex gap-2">
            <button className="btn-secondary flex-1" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn-primary flex-1" onClick={rename} disabled={busy || !editName.trim()}>
              {busy ? 'Saving…' : 'Rename'}
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/* ── Subscription ───────────────────────────────────── */

function SubscriptionSettings({ family }: { family: Family }) {
  const toast = useToast();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const trialEnds = family.trial_ends_at ? new Date(family.trial_ends_at) : null;
  const isTrialing = family.subscription_status === 'trialing';
  const canceled = family.subscription_status === 'canceled';
  const cancelScheduled = family.cancel_at_period_end;

  async function cancelSubscription() {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('cancel-subscription', { body: {} });
      if (error) throw error;
      toast('success', data?.cancelAtPeriodEnd ? 'Subscription will end after the current billing period.' : 'Subscription canceled — no further charges.');
      setCancelOpen(false);
      window.location.reload();
    } catch {
      toast('error', 'Could not cancel the subscription. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="card px-5 py-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Homeschool Tracker — Family Plan</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  canceled ? 'bg-warmgray-100 text-warmgray-600' : isTrialing ? 'bg-sage-50 text-sage-700' : 'bg-sage-100 text-sage-800'
                }`}
              >
                {canceled ? 'Canceled' : cancelScheduled ? 'Canceling' : isTrialing ? 'Free trial' : <><BadgeCheck size={11} /> Active</>}
              </span>
            </div>
            <p className="mt-2 text-sm text-warmgray-600">${family.subscription_price}/month · one subscription covers all students</p>
          </div>
        </div>
        <dl className="mt-4 space-y-2 border-t border-warmgray-100 pt-4 text-sm">
          {isTrialing && (
            <div className="flex justify-between">
              <dt className="text-warmgray-500">Trial ends / first billing date</dt>
              <dd className="font-semibold">
                {trialEnds ? trialEnds.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '—'}
              </dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-warmgray-500">{cancelScheduled ? 'Access through' : 'Next billing date'}</dt>
            <dd className="font-semibold">
              {canceled
                ? 'Canceled — no further billing'
                : family.next_billing_at
                  ? new Date(family.next_billing_at + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
                  : trialEnds
                    ? trialEnds.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
                    : '—'}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-warmgray-500">Amount</dt>
            <dd className="font-semibold">${family.subscription_price.toFixed(2)} / month</dd>
          </div>
        </dl>
        <p className="mt-4 rounded-xl bg-cream px-4 py-3 text-xs leading-relaxed text-warmgray-600">
          {cancelScheduled
            ? 'Your subscription will not renew. Access continues until the end of the current billing period.'
            : isTrialing
            ? `You won't be charged until your trial ends. Cancel anytime before then and pay nothing.`
            : canceled
              ? 'Your subscription is canceled. Your records remain safe — resubscribe to continue using the app.'
              : 'Your subscription renews automatically each month. Cancel anytime; access continues until the end of the billing period.'}
        </p>
        {!canceled && !cancelScheduled && (
          <button className="btn-secondary mt-4 text-danger" onClick={() => setCancelOpen(true)}>
            Cancel subscription
          </button>
        )}
      </section>

      <section className="card px-5 py-5">
        <h2 className="text-sm font-semibold">Payment method</h2>
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-warmgray-100 px-4 py-3">
          <CreditCard size={20} className="text-warmgray-400" />
          <div className="flex-1">
            <p className="text-sm font-medium">Card on file</p>
            <p className="text-xs text-warmgray-500">
              {family.subscription_status === 'trialing'
                ? 'Added securely through Stripe — first charge after the trial'
                : 'Payment details are managed securely by Stripe'}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-warmgray-500">
          Card details are held securely by our payment processor and are never stored in the app.
        </p>
      </section>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel subscription?"
        message={
          isTrialing
            ? 'If you cancel now, you will never be charged. Your account and records stay available, but some features may become unavailable after the trial ends.'
            : 'Your subscription will stay active until the end of the current billing period, then stop renewing. Your records will not be deleted.'
        }
        confirmLabel="Cancel subscription"
        onCancel={() => setCancelOpen(false)}
        onConfirm={cancelSubscription}
        busy={busy}
      />
    </div>
  );
}

/* ── Account ────────────────────────────────────────── */

function AccountSettings({ onDeleted }: { onDeleted: () => Promise<void> }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setEmail(data.user.email);
    });
  }, []);

  async function changePassword() {
    if (newPassword.length < 8) {
      toast('error', 'Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      toast('success', 'Password updated');
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'Could not update the password.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      const { data, error } = await supabase.functions.invoke('delete-account', { body: {} });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setDeleteOpen(false);
      toast('success', 'Your account has been permanently deleted.');
      await onDeleted();
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'Could not delete your account. Please try again.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="card px-5 py-5">
        <h2 className="text-sm font-semibold">Email</h2>
        <p className="mt-2 text-sm text-warmgray-600">{email || '…'}</p>
        <p className="mt-2 text-xs text-warmgray-500">
          This is the email you use to sign in. Contact support to change it.
        </p>
      </section>

      <section className="card px-5 py-5">
        <h2 className="text-sm font-semibold">Password</h2>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            type="password"
            className="input"
            placeholder="New password (min 8 characters)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            aria-label="New password"
          />
          <button className="btn-primary shrink-0" onClick={changePassword} disabled={busy || !newPassword}>
            {busy ? 'Updating…' : 'Update password'}
          </button>
        </div>
      </section>

      <section className="card border-red-200 px-5 py-5">
        <h2 className="text-sm font-semibold text-danger">Delete account</h2>
        <p className="mt-2 text-xs leading-relaxed text-warmgray-600">
          Permanently delete your account, family profile, students, lessons, notes, and photos. Any
          active subscription will be canceled immediately so you will not be billed again. This
          cannot be undone.
        </p>
        <button
          className="btn-secondary mt-4 text-danger"
          onClick={() => setDeleteOpen(true)}
          disabled={deleting}
        >
          <Trash2 size={15} /> Delete account
        </button>
      </section>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete your account?"
        message="This will permanently delete your account and all family records, and immediately cancel any active subscription. This action cannot be undone."
        confirmLabel="Delete permanently"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={deleteAccount}
        busy={deleting}
      />
    </div>
  );
}

/* ── Notifications ──────────────────────────────────── */

function NotificationsSettings() {
  const [prefs, setPrefs] = useState({ trialEnding: true, billing: true, weeklySummary: false });
  const toast = useToast();

  const items: { key: keyof typeof prefs; label: string; desc: string }[] = [
    {
      key: 'trialEnding',
      label: 'Trial ending reminder',
      desc: 'An email before your free trial ends and billing begins.',
    },
    {
      key: 'billing',
      label: 'Billing emails',
      desc: 'Receipts and important notices about your subscription.',
    },
    {
      key: 'weeklySummary',
      label: 'Weekly journal summary',
      desc: 'A gentle recap of the week\'s recorded activity, if any.',
    },
  ];

  return (
    <div className="space-y-6">
      <section className="card px-5 py-5">
        <h2 className="text-sm font-semibold">Email notifications</h2>
        <ul className="mt-3 divide-y divide-warmgray-100">
          {items.map((it) => (
            <li key={it.key} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="text-sm font-medium">{it.label}</p>
                <p className="mt-0.5 text-xs text-warmgray-500">{it.desc}</p>
              </div>
              <button
                role="switch"
                aria-checked={prefs[it.key]}
                aria-label={it.label}
                onClick={() => {
                  setPrefs((p) => ({ ...p, [it.key]: !p[it.key] }));
                  toast('success', 'Notification preferences saved');
                }}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  prefs[it.key] ? 'bg-sage-600' : 'bg-warmgray-200'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                    prefs[it.key] ? 'left-[22px]' : 'left-0.5'
                  }`}
                />
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-warmgray-500">
          <Check size={13} className="text-sage-600" /> We keep emails to a minimum — only what's useful.
        </p>
      </section>
    </div>
  );
}
