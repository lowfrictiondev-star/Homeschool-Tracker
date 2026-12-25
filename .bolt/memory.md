# Project memory

## Product intent & audience

- Homeschool recordkeeping SaaS ("Homeschool Tracker") for parents: document daily lessons/activities, track instructional hours, attach photos, generate professional reports.
- Core flows: 7-day-trial signup ($9.99/mo), guided onboarding, daily journal (<30s per lesson entry), photo documentation, student profiles, data-driven reports with print/PDF export.
- Strict MVP exclusions (per brief): no AI planning, curriculum tools, scheduling, student logins, social/messaging, native apps — but architecture should allow future expansion.

## Brand personality & voice

- Warm, dependable, low-friction; parents may enter records while supervising children.
- Friendly, encouraging empty-state copy ("Let's add your first student.").
- No fabricated data or placeholder functionality; every visible control must work.

## Visual design & UX direction

- Vite + React, Tailwind, lucide-react icons, `@/` path alias (per global instructions).
- Mobile-first: all primary tasks doable from a smartphone; large touch targets; bottom-sheet-style quick-add forms.
- Structure: dashboard (greeting, student cards, today/week summaries, weekly chart, quick actions), journal day view with prev/next navigation and Today shortcut, student profiles tabbed (Overview / Journal History / Photo Gallery / Reports), dedicated Reports and Settings sections.
- Reports: clean, professional print layout stripped of app chrome; graphs always from real data; lesson counts vs instructional hours clearly distinguished.
- Subtle success notifications on save, clear validation errors, confirmation dialogs before destructive deletes; never silently discard user input.

## Decisions, constraints & rationale

- Auth: email/password per-family accounts; all records scoped to family. Store trial start/expiration dates. Handle credentials only via secure storage — never commit secrets or demo values.
- Billing: real Stripe billing after trial (user-confirmed); one subscription covers all students in a family. Server functions for billing exist (create/verify checkout session, complete family setup, cancel subscription, webhook) plus a billing migration; not yet deployed.
- Deploy readiness audit (user asked to deploy server functions only): functions config lists only the webhook — five functions missing entries; webhook must keep no-sign-in-required so Stripe can reach it. Missing secrets: Stripe price ID, app URL for post-checkout redirect, webhook signing secret. Stripe secret key is saved; standard Supabase values are automatic.
- Newer billing code expects an existing Stripe price ID (`price_...`) rather than creating the $9.99/mo price itself (older code auto-created it) — user was asked which approach to use.
- Instructional time: totals derived from lesson durations OR manual daily total; explicit choice prevents double-counting.
- One personal daily note per student per day, saved independently of lessons.
- Subjects: defaults preloaded during onboarding; custom subjects can be created/renamed/reordered/disabled/restored — never delete historical lesson records.
- Photos: per-entry multiple images, camera or upload on mobile, previews with removal before saving; gallery preserves photo→student/date/activity relationships; report photo options: all / selected / none.
- Suggested using built-in database and file storage for photos (pending user confirmation).

## Open questions & assumptions

- Report export: browser print/Save-as-PDF vs dedicated direct download button — unanswered.
- Photo storage location preference — unanswered (file storage recommended).
- Stripe: user to answer whether a price ID exists in their Stripe Dashboard or checkout should look up/create the $9.99/mo price automatically.
- Next build task: add missing functions-config entries and secrets, then deploy all billing functions and verify (responses + unauthenticated requests refused).