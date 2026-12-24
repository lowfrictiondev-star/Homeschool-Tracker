import { useState } from 'react';
import {
  BookOpen, Camera, Clock, FileText, Users, Check, Star,
  ChevronDown, Sparkles, ShieldCheck, Heart,
} from 'lucide-react';
import { usePexels } from '@/lib/pexels';
import { SignupFlow } from '@/auth/SignupFlow';

export function LandingPage({ onDone }: { onDone: () => void }) {
  const [authMode, setAuthMode] = useState<'none' | 'signup' | 'login'>('none');
  const hero = usePexels('children learning at home kitchen table homeschool', 1);
  const previewA = usePexels('child science experiment home', 1);
  const previewB = usePexels('kids painting art project table', 1);
  const previewC = usePexels('family reading book together couch', 1);

  return (
    <div className="min-h-screen bg-cream text-charcoal">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-warmgray-100 bg-cream/90 backdrop-blur no-print">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sage-700 text-white">
              <BookOpen size={18} />
            </div>
            <span className="text-[15px] font-bold tracking-tight">Homeschool Tracker</span>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-secondary !min-h-[40px] hidden sm:inline-flex" onClick={() => setAuthMode('login')}>
              Log in
            </button>
            <button className="btn-primary !min-h-[40px]" onClick={() => setAuthMode('signup')}>
              Start free trial
            </button>
          </div>
        </div>
      </header>

      {authMode !== 'none' && (
        <SignupFlow mode={authMode} onClose={() => setAuthMode('none')} onDone={onDone} />
      )}

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="flex flex-col items-start gap-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-3.5 py-1.5 text-xs font-semibold text-sage-800">
              <Sparkles size={13} /> 7-day free trial · no charge today
            </span>
            <h1 className="text-4xl font-extrabold leading-[1.12] tracking-tight sm:text-5xl">
              Keep track of everything your children learn,{' '}
              <span className="text-sage-700">one day at a time.</span>
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-warmgray-600">
              Simple homeschool recordkeeping, beautiful progress reports, and a place to preserve
              your family's educational journey.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button className="btn-primary !px-6 !py-3 !text-base" onClick={() => setAuthMode('signup')}>
                Start free trial
              </button>
              <button className="btn-secondary !px-6 !py-3 !text-base" onClick={() => setAuthMode('login')}>
                Log in
              </button>
            </div>
            <p className="flex items-center gap-2 text-xs text-warmgray-500">
              <ShieldCheck size={14} className="text-sage-600" />
              $9.99/month after trial. Cancel anytime.
            </p>
          </div>
          <div className="relative">
            {hero ? (
              <img
                src={hero}
                alt="Family learning together at home"
                className="aspect-[4/3] w-full rounded-3xl object-cover shadow-raised"
              />
            ) : (
              <div className="aspect-[4/3] w-full animate-pulse rounded-3xl bg-warmgray-100" />
            )}
            <div className="absolute -bottom-5 -left-2 flex items-center gap-3 rounded-2xl border border-warmgray-100 bg-surface px-4 py-3 shadow-raised sm:left-6">
              <div className="rounded-xl bg-sage-100 p-2 text-sage-700">
                <Clock size={20} />
              </div>
              <div>
                <p className="text-sm font-bold">2h 45m</p>
                <p className="text-xs text-warmgray-500">recorded this morning</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-y border-warmgray-100 bg-surface py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center text-3xl font-bold tracking-tight">Everything you need to document your days</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-warmgray-600">
            Built for real homeschool life — quick to use on a phone, powerful enough for your end-of-year records.
          </p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <FeatureCard
              icon={BookOpen}
              title="Daily journal"
              text="Record lessons, subjects, and activities in under 30 seconds — from math worksheets to museum field trips and judo class."
            />
            <FeatureCard
              icon={Camera}
              title="Photo memories"
              text="Attach photos to any lesson or day. Art projects, experiments, and field trips stay connected to the learning they captured."
            />
            <FeatureCard
              icon={Clock}
              title="Instructional hours"
              text="Log time per lesson or per day. Totals are calculated for you — no spreadsheets required."
            />
            <FeatureCard
              icon={FileText}
              title="Professional reports"
              text="Daily, weekly, monthly, or quarterly progress reports with graphs, notes, and photos — ready to print or save as PDF."
            />
            <FeatureCard
              icon={Users}
              title="Every student, one place"
              text="Each child gets their own profile, journal history, and photo gallery. One subscription covers the whole family."
            />
            <FeatureCard
              icon={Heart}
              title="Personal notes"
              text="Capture the moments records alone can't: breakthroughs, struggles, and the little things you want to remember."
            />
          </div>
        </div>
      </section>

      {/* Preview */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-center text-3xl font-bold tracking-tight">A record you'll love to look back on</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {[previewA, previewB, previewC].map((img, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-warmgray-100 bg-surface shadow-card">
              {img ? (
                <img src={img} alt="Homeschool activity preview" className="aspect-[4/3] w-full object-cover" />
              ) : (
                <div className="aspect-[4/3] w-full animate-pulse bg-warmgray-100" />
              )}
              <div className="px-4 py-3 text-sm font-medium text-warmgray-600">
                {['Science experiments', 'Art projects', 'Everyday reading'][i]}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="border-y border-warmgray-100 bg-surface py-16" id="pricing">
        <div className="mx-auto max-w-md px-5">
          <div className="card relative overflow-hidden p-8">
            <span className="absolute right-4 top-4 rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-sage-800">
              7-day free trial
            </span>
            <h2 className="text-2xl font-bold">One simple plan</h2>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-4xl font-extrabold">$9.99</span>
              <span className="text-warmgray-500">/month</span>
            </div>
            <p className="mt-2 text-sm text-warmgray-500">
              One subscription covers your whole family — add all of your children.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                'Unlimited students and lessons',
                'Daily journal with photo attachments',
                'Instructional hour tracking',
                'Professional progress reports',
                'Photo galleries per student',
                'Print and PDF export',
              ].map((f) => (
                <li key={f} className="flex items-center gap-2.5">
                  <Check size={17} className="shrink-0 text-sage-600" />
                  {f}
                </li>
              ))}
            </ul>
            <button className="btn-primary mt-8 w-full !py-3" onClick={() => setAuthMode('signup')}>
              Start your free trial
            </button>
            <p className="mt-3 text-center text-xs leading-relaxed text-warmgray-500">
              Your 7-day trial starts today. If you don't cancel, your subscription begins automatically
              and your card is charged $9.99 on day 7. Cancel anytime during the trial and pay nothing.
            </p>
          </div>
          <div className="mt-6 flex items-center justify-center gap-1.5 text-sm text-warmgray-500">
            <div className="flex text-warning">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={15} fill="currentColor" strokeWidth={0} />
              ))}
            </div>
            Loved by homeschooling families
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-5 py-16">
        <h2 className="text-center text-3xl font-bold tracking-tight">Frequently asked questions</h2>
        <div className="mt-8 space-y-3">
          {FAQS.map((f) => (
            <FaqItem key={f.q} {...f} />
          ))}
        </div>
      </section>

      {/* Footer CTA */}
      <section className="border-t border-warmgray-100 bg-sage-700 py-14 text-center text-white">
        <h2 className="mx-auto max-w-2xl px-5 text-3xl font-bold tracking-tight">
          Start preserving your family's educational journey today.
        </h2>
        <button
          className="mt-7 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-white px-7 text-base font-semibold text-sage-800 shadow-sm transition-opacity hover:opacity-90"
          onClick={() => setAuthMode('signup')}
        >
          Start free trial
        </button>
      </section>
      <footer className="bg-sage-800 py-6 text-center text-sm text-sage-200">
        © {new Date().getFullYear()} Homeschool Tracker
      </footer>
    </div>
  );
}

function FeatureCard({ icon: Icon, title, text }: { icon: typeof BookOpen; title: string; text: string }) {
  return (
    <div className="card p-6 transition-shadow hover:shadow-raised">
      <div className="mb-4 inline-flex rounded-xl bg-sage-100 p-2.5 text-sage-700">
        <Icon size={22} />
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-warmgray-600">{text}</p>
    </div>
  );
}

const FAQS = [
  {
    q: 'What happens after the free trial?',
    a: 'Your 7-day trial starts when you sign up and no payment is collected today. On day 7, your subscription begins automatically at $9.99/month. You can cancel anytime before then from Settings and never be charged.',
  },
  {
    q: 'How many children can I track?',
    a: 'As many as you like. One $9.99 subscription covers your entire family — each child gets their own profile, journal, and photo gallery.',
  },
  {
    q: 'Can I record things that aren’t traditional lessons?',
    a: 'Yes. Field trips, experiments, sports instruction, museum visits, and specialized courses like martial arts can all be recorded, categorized by subject, and tracked for time.',
  },
  {
    q: 'What do reports look like?',
    a: 'Reports include totals, per-subject summaries, graphs, lesson descriptions, personal notes, and photos you choose. They print as a clean, professional educational record and can be saved as PDF.',
  },
  {
    q: 'Is my family’s data private?',
    a: 'Yes. Your records are visible only to your family account, and photos are stored securely. We never share your data.',
  },
  {
    q: 'Do I need to fill in instructional time?',
    a: 'Never. Time tracking is optional — record durations per lesson, enter a daily total, or skip time entirely. Your records are just as useful without it.',
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card overflow-hidden">
      <button
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-700"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className="text-sm font-semibold">{q}</span>
        <ChevronDown
          size={18}
          className={`shrink-0 text-warmgray-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && <p className="px-5 pb-5 text-sm leading-relaxed text-warmgray-600">{a}</p>}
    </div>
  );
}
