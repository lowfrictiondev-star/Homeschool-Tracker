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
- Mobile-first: primary tasks doable on a smartphone; large touch targets; bottom-sheet-style quick-add forms.
- Structure: dashboard (greeting, student cards, today/week summaries, weekly chart, quick actions), journal day view with prev/next navigation and Today shortcut, student profiles tabbed (Overview / Journal History / Photo Gallery / Reports), dedicated Reports and Settings sections.
- Reports: clean, professional print layout stripped of app chrome; graphs always from real data; lesson counts vs instructional hours clearly distinguished.
- Subtle success notifications on save, clear validation errors, confirmation dialogs before destructive deletes; never silently discard user input.

## Decisions, constraints & rationale

- Auth: email/password per-family accounts; all records scoped to family. Handle credentials only via secure storage — never commit secrets, keys, or demo values.
- Stripe billing now wired end to end: `STRIPE_SECRET_KEY` is saved in project secrets; billing service deployed, secured (rejects unauthenticated requests), app builds cleanly. Signup redirects to Stripe Checkout (card required, $0 today, 7-day trial, then $9.99/mo auto-renew handled by Stripe); local card-collection form removed so card data never touches the app. Settings "cancel" performs a real Stripe cancellation (access until period end) with a Resume option; Settings syncs trial/billing dates from Stripe on load.
- Live purchase untested — first real confirmation is a test signup + verifying the subscription in the Stripe Dashboard.
- One subscription covers all students in a family.
- Instructional time: totals derived from lesson durations OR manual daily total; explicit choice prevents double-counting.
- One personal daily note per student per day, saved independently of lessons.
- Subjects: defaults preloaded during onboarding; custom subjects can be created/renamed/reordered/disabled/restored — never delete historical lesson records.
- Photos: per-entry multiple images, camera or upload on mobile, previews with removal before saving; gallery preserves photo→student/date/activity relationships; report photo options: all / selected / none.
- Suggested using built-in database and file storage for photos (pending user confirmation).

## Open questions & assumptions

- Report export: browser print/Save-as-PDF vs dedicated direct download button — unanswered.
- Photo storage location preference — unanswered (file storage recommended).
- The saved Stripe key is a restricted key (`rk_`): checkout requires it to have permissions for customers, checkout sessions, products, prices, and subscriptions. If checkout fails, user should swap in a standard `sk_` key under the same secret name.
- If Stripe account is in test mode, real cards won't charge — test card needed for verification; live mode required for actual billing.