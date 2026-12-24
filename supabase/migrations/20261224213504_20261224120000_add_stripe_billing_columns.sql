/*
# Add Stripe billing columns to families

1. Modified Tables
- `families`
  - `stripe_customer_id` (text, nullable): the Stripe customer created at checkout, used to
    reconcile billing records with the families row.
  - `stripe_subscription_id` (text, nullable): the Stripe subscription created after the
    trial, the source of truth for renewal and cancellation state.
2. Security
- No policy changes: `families` already has RLS enabled and owner-scoped policies.
- The new columns are granted to `authenticated` (SELECT only, via the table-wide SELECT
  the app already uses) and to `service_role` (SELECT/UPDATE) for the billing edge function.
3. Notes
- Subscription price stays $9.99/month, managed in Stripe as the subscription amount.
*/

ALTER TABLE families ADD COLUMN IF NOT EXISTS stripe_customer_id text;
ALTER TABLE families ADD COLUMN IF NOT EXISTS stripe_subscription_id text;

GRANT SELECT, UPDATE ON families TO service_role;

CREATE INDEX IF NOT EXISTS families_stripe_customer_id_idx ON families (stripe_customer_id);
