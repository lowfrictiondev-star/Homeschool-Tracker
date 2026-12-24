import { authenticatedUser, corsHeaders, isOptions, jsonResponse, requiredEnv, serviceClient } from '../_shared/http.ts';
import { stripeRequest } from '../_shared/stripe.ts';

Deno.serve(async (request: Request) => {
  if (isOptions(request)) return new Response('ok', { headers: { ...corsHeaders, 'Content-Type': 'text/plain' } });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  try {
    const user = await authenticatedUser(request);
    if (!user) return jsonResponse({ error: 'Sign in before starting checkout.' }, 401);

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

    const siteUrl = new URL(requiredEnv('APP_URL'));
    const params = new URLSearchParams();
    params.set('mode', 'subscription');
    params.set('payment_method_collection', 'always');
    params.set('line_items[0][price]', requiredEnv('STRIPE_PRICE_ID'));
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

    const { error: saveError } = await service.from('billing_accounts').upsert({
      user_id: user.id,
      stripe_customer_id: typeof session.customer === 'string' ? session.customer : billing?.stripe_customer_id ?? null,
      checkout_session_id: session.id,
      subscription_status: 'incomplete',
      checkout_verified: false,
      payment_method_collected: false,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (saveError) throw new Error(`Could not save checkout session: ${saveError.message}`);

    if (!session.url) throw new Error('Stripe did not return a checkout URL.');
    return jsonResponse({ url: session.url });
  } catch (error) {
    console.error('Checkout session creation failed', error);
    return jsonResponse({ error: 'Could not start secure checkout. Please try again.' }, 500);
  }
});
