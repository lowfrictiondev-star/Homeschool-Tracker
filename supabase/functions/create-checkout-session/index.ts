import { authenticatedUser, corsHeaders, isOptions, jsonResponse, serviceClient } from '../_shared/http.ts';
import { stripeRequest } from '../_shared/stripe.ts';

interface StripePrice {
  id: string;
  unit_amount: number | null;
  currency: string;
  recurring: { interval: string } | null;
  active: boolean;
}

function getEnv(name: string): string | undefined {
  const configured = globalThis as typeof globalThis & {
    Deno?: { env: { get(key: string): string | undefined } };
  };
  return configured.Deno?.env.get(name);
}

async function resolvePriceId(): Promise<string> {
  const existing = getEnv('STRIPE_PRICE_ID');
  if (existing) return existing;

  const prices = await stripeRequest<{ data: StripePrice[] }>(
    'prices',
    'GET',
    new URLSearchParams({ active: 'true', limit: '100' }),
  );
  const match = prices.data.find(
    (p) => p.unit_amount === 999 && p.currency === 'usd' && p.recurring?.interval === 'month',
  );
  if (match) return match.id;

  const products = await stripeRequest<{ data: { id: string; name: string }[] }>(
    'products',
    'GET',
    new URLSearchParams({ limit: '100' }),
  );
  let productId = products.data.find((p) => p.name === 'Homeschool Tracker — Family Plan')?.id;
  if (!productId) {
    const created = await stripeRequest<{ id: string }>(
      'products',
      'POST',
      new URLSearchParams({ name: 'Homeschool Tracker — Family Plan' }),
    );
    productId = created.id;
  }

  const price = await stripeRequest<{ id: string }>(
    'prices',
    'POST',
    new URLSearchParams({
      product: productId,
      currency: 'usd',
      unit_amount: '999',
      'recurring[interval]': 'month',
    }),
  );
  return price.id;
}

Deno.serve(async (request: Request) => {
  if (isOptions(request)) {
    return new Response('ok', { headers: { ...corsHeaders, 'Content-Type': 'text/plain' } });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const user = await authenticatedUser(request);
    if (!user) return jsonResponse({ error: 'Sign in before starting checkout.' }, 401);

    if (!getEnv('STRIPE_SECRET_KEY')) {
      return jsonResponse({ error: 'Missing STRIPE_SECRET_KEY in Edge Function secrets.' }, 500);
    }

    const service = serviceClient();

    const { data: family, error: familyError } = await service
      .from('families')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (familyError) throw new Error(`Could not check family setup: ${familyError.message}`);
    if (family) return jsonResponse({ error: 'A family profile already exists for this account.' }, 409);

    const { data: billing, error: billingError } = await service
      .from('billing_accounts')
      .select('checkout_verified, stripe_customer_id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (billingError) throw new Error(`Could not check billing status: ${billingError.message}`);
    if (billing?.checkout_verified) return jsonResponse({ verified: true });

    const priceId = await resolvePriceId();
    const originFallback = 'https://lowfrictiondev-star-yc0p.bolt.host';
    const appUrl = getEnv('APP_URL') ?? originFallback;
    const siteUrl = new URL(appUrl);

    const params = new URLSearchParams();
    params.set('mode', 'subscription');
    params.set('payment_method_collection', 'always');
    params.set('line_items[0][price]', priceId);
    params.set('line_items[0][quantity]', '1');
    params.set('subscription_data[trial_period_days]', '7');
    params.set('client_reference_id', user.id);
    params.set('metadata[supabase_user_id]', user.id);
    params.set('subscription_data[metadata][supabase_user_id]', user.id);
    params.set('success_url', `${siteUrl.origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`);
    params.set('cancel_url', `${siteUrl.origin}/?checkout=cancel`);

    if (billing?.stripe_customer_id) {
      params.set('customer', billing.stripe_customer_id);
    } else if (user.email) {
      params.set('customer_email', user.email);
    }

    const session = await stripeRequest<{ id: string; url: string; customer?: string }>(
      'checkout/sessions',
      'POST',
      params,
    );

    const { error: saveError } = await service.from('billing_accounts').upsert(
      {
        user_id: user.id,
        stripe_customer_id: typeof session.customer === 'string' ? session.customer : billing?.stripe_customer_id ?? null,
        checkout_session_id: session.id,
        subscription_status: 'incomplete',
        checkout_verified: false,
        payment_method_collected: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
    if (saveError) throw new Error(`Could not save checkout session: ${saveError.message}`);

    if (!session.url) throw new Error('Stripe did not return a checkout URL.');
    return jsonResponse({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Checkout session creation failed:', message);
    return jsonResponse({ error: message }, 500);
  }
});
