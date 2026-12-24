import Stripe from 'npm:stripe@14.25.0';
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const PRICE = 9.99;
const TRIAL_DAYS = 7;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (userErr || !user) return json({ error: 'Not signed in' }, 401);

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const { data: family, error: famErr } = await admin
      .from('families')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    if (famErr) return json({ error: famErr.message }, 500);
    if (!family) return json({ error: 'Family profile not found' }, 404);

    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
      apiVersion: '2024-06-20',
    });

    // Find (or lazily create) the $9.99/month price in Stripe.
    const prices = await stripe.prices.list({
      active: true,
      type: 'recurring',
      limit: 100,
    });
    let price = prices.data.find(
      (p) => p.unit_amount === Math.round(PRICE * 100) && p.currency === 'usd' && p.recurring?.interval === 'month',
    );
    if (!price) {
      const product =
        (await stripe.products.list({ limit: 100 })).data.find((p) => p.name === 'Homeschool Tracker — Family Plan') ??
        (await stripe.products.create({ name: 'Homeschool Tracker — Family Plan' }));
      price = await stripe.prices.create({
        product: product.id,
        currency: 'usd',
        unit_amount: Math.round(PRICE * 100),
        recurring: { interval: 'month' },
      });
    }

    let customer: string = family.stripe_customer_id;
    if (!customer) {
      const c = await stripe.customers.create({
        email: user.email ?? undefined,
        metadata: { family_id: family.id, user_id: user.id },
      });
      customer = c.id;
      await admin
        .from('families')
        .update({ stripe_customer_id: customer })
        .eq('id', family.id);
    }

    const body = await req.json().catch(() => ({}));
    const action = body?.action ?? 'checkout';
    const origin = req.headers.get('Origin') ?? new URL(req.url).origin;

    if (action === 'checkout') {
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer,
        line_items: [{ price: price.id, quantity: 1 }],
        subscription_data: { trial_period_days: TRIAL_DAYS },
        success_url: `${origin}/?billing=success`,
        cancel_url: `${origin}/?billing=cancel`,
      });
      return json({ url: session.url });
    }

    if (action === 'sync') {
      if (!family.stripe_subscription_id) return json({ status: family.subscription_status });
      const sub = await stripe.subscriptions.retrieve(family.stripe_subscription_id);
      const status =
        sub.status === 'active' && sub.trial_end && sub.trial_end * 1000 > Date.now()
          ? 'trialing'
          : sub.status === 'active'
            ? 'active'
            : sub.status === 'canceled' || sub.status === 'unpaid'
              ? 'canceled'
              : 'past_due';
      const trialEnd = sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null;
      const nextBilling = sub.current_period_end
        ? new Date(sub.current_period_end * 1000).toISOString().slice(0, 10)
        : null;
      await admin
        .from('families')
        .update({ subscription_status: status, trial_ends_at: trialEnd, next_billing_at: nextBilling })
        .eq('id', family.id);
      return json({ status });
    }

    if (action === 'cancel') {
      if (!family.stripe_subscription_id) return json({ error: 'No active subscription' }, 400);
      await stripe.subscriptions.update(family.stripe_subscription_id, {
        cancel_at_period_end: true,
      });
      const sub = await stripe.subscriptions.retrieve(family.stripe_subscription_id);
      await admin
        .from('families')
        .update({
          subscription_status: sub.status === 'active' ? 'active' : 'canceled',
          next_billing_at: null,
        })
        .eq('id', family.id);
      return json({ ok: true, accessUntil: sub.current_period_end });
    }

    if (action === 'resume') {
      if (!family.stripe_subscription_id) return json({ error: 'No subscription to resume' }, 400);
      await stripe.subscriptions.update(family.stripe_subscription_id, {
        cancel_at_period_end: false,
      });
      await admin
        .from('families')
        .update({ subscription_status: 'active' })
        .eq('id', family.id);
      return json({ ok: true });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Billing error' }, 500);
  }
});
