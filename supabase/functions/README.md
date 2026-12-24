# Stripe billing functions

## Required configuration

Create a Stripe recurring Price for USD 9.99/month. The seven-day trial is set
when the Checkout subscription is created.

Set these Supabase Edge Function secrets:

- `STRIPE_SECRET_KEY`
- `STRIPE_PRICE_ID`
- `STRIPE_WEBHOOK_SECRET`
- `APP_URL` (the public app origin, such as `https://example.com`)

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` to deployed Edge Functions. Do not expose the
service-role or Stripe secret key as frontend `VITE_` variables.

Apply the database migration, then deploy `create-checkout-session`,
`verify-checkout-session`, `complete-family-setup`, `cancel-subscription`, and
`stripe-webhook`.

From the repository root, apply the migration and deploy the functions:

```sh
supabase db push
supabase functions deploy create-checkout-session
supabase functions deploy verify-checkout-session
supabase functions deploy complete-family-setup
supabase functions deploy cancel-subscription
supabase functions deploy stripe-webhook
```

Set the four required secrets with the values from your Stripe account and
production site URL before deploying:

```sh
supabase secrets set STRIPE_SECRET_KEY=... STRIPE_PRICE_ID=... STRIPE_WEBHOOK_SECRET=... APP_URL=...
```

Configure a Stripe webhook at
`https://<project-ref>.supabase.co/functions/v1/stripe-webhook` for:

- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`

The webhook endpoint has JWT verification disabled in `config.toml`; it
authenticates requests with Stripe's webhook signature instead.
