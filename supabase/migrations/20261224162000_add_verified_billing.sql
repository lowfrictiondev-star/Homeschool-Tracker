CREATE TABLE IF NOT EXISTS public.billing_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_customer_id text UNIQUE,
  stripe_subscription_id text UNIQUE,
  checkout_session_id text,
  subscription_status text NOT NULL DEFAULT 'incomplete',
  checkout_verified boolean NOT NULL DEFAULT false,
  payment_method_collected boolean NOT NULL DEFAULT false,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  next_billing_at date,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_families_user_id_unique
  ON public.families(user_id);

ALTER TABLE public.families
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean NOT NULL DEFAULT false;

ALTER TABLE public.billing_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "billing_accounts_select_own" ON public.billing_accounts;
CREATE POLICY "billing_accounts_select_own" ON public.billing_accounts
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

REVOKE ALL ON public.billing_accounts FROM anon, authenticated;
GRANT SELECT ON public.billing_accounts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.billing_accounts TO service_role;

DROP POLICY IF EXISTS "families_insert_own" ON public.families;

CREATE OR REPLACE FUNCTION public.prevent_client_family_billing_changes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.trial_started_at IS DISTINCT FROM OLD.trial_started_at OR
    NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at OR
    NEW.subscription_status IS DISTINCT FROM OLD.subscription_status OR
    NEW.subscription_price IS DISTINCT FROM OLD.subscription_price OR
    NEW.next_billing_at IS DISTINCT FROM OLD.next_billing_at OR
    NEW.cancel_at_period_end IS DISTINCT FROM OLD.cancel_at_period_end
  ) THEN
    RAISE EXCEPTION 'Subscription details are managed by the billing service';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_client_family_billing_changes ON public.families;
CREATE TRIGGER prevent_client_family_billing_changes
  BEFORE UPDATE ON public.families
  FOR EACH ROW EXECUTE FUNCTION public.prevent_client_family_billing_changes();
