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
- Payments resolved: real Stripe billing after trial (user-confirmed). Not yet wired — no Stripe account/credentials connected; app currently records trial/billing dates but never charges. Once Stripe is connected, the card step becomes a secure Stripe payment form, trial converts to a real $9.99/mo subscription on day 7, and Settings cancellation truly stops future charges. User was directed to connect Stripe via the project's Stripe setup flow.
- One subscription covers all students in a family.
- Instructional time: totals derived from lesson durations OR manual daily total; explicit choice prevents double-counting.
- One personal daily note per student per day, saved independently of lessons.
- Subjects: defaults preloaded during onboarding; custom subjects can be created/renamed/reordered/disabled/restored — never delete historical lesson records.
- Photos: per-entry multiple images, camera or upload on mobile, previews with removal before saving; gallery preserves photo→student/date/activity relationships; report photo options: all / selected / none.
- Suggested using built-in database and file storage for photos (pending user confirmation).

## Open questions & assumptions

- Report export: browser print/Save-as-PDF vs dedicated direct download button — unanswered.
- Photo storage location preference — unanswered (file storage recommended).
- Awaiting user to connect Stripe account; billing wiring is the next build task once credentials exist.