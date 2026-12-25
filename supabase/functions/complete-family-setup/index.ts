import { authenticatedUser, isOptions, jsonResponse, serviceClient } from '../_shared/http.ts';
import { familyStatus, saveSubscription, stripeRequest, type StripeSubscription } from '../_shared/stripe.ts';

interface SetupBody {
  familyName?: unknown;
  homeschoolName?: unknown;
  parentName?: unknown;
}

function optionalText(value: unknown, label: string): string | null {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || value.trim().length > 120) {
    throw new Error(`${label} must be 120 characters or fewer.`);
  }
  return value.trim() || null;
}

Deno.serve(async (request: Request) => {
  if (isOptions(request)) return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' } });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  try {
    const user = await authenticatedUser(request);
    if (!user) return jsonResponse({ error: 'Sign in to set up your family.' }, 401);
    const body = await request.json() as SetupBody;
    if (typeof body.familyName !== 'string' || !body.familyName.trim() || body.familyName.trim().length > 120) {
      return jsonResponse({ error: 'Enter a family name of 120 characters or fewer.' }, 400);
    }
    const familyName = body.familyName.trim();
    const homeschoolName = optionalText(body.homeschoolName, 'Homeschool name');
    const parentName = optionalText(body.parentName, 'Parent name');

    const service = serviceClient();
    const { data: billing, error: billingError } = await service
      .from('billing_accounts')
      .select('checkout_verified, payment_method_collected, subscription_status, stripe_subscription_id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (billingError) throw new Error(`Could not verify subscription: ${billingError.message}`);
    if (
      !billing?.checkout_verified ||
      !billing.payment_method_collected ||
      !['trialing', 'active'].includes(billing.subscription_status) ||
      !billing.stripe_subscription_id
    ) {
      return jsonResponse({ error: 'Complete Stripe checkout before setting up your family profile.' }, 403);
    }

    const expand = new URLSearchParams();
    expand.append('expand[]', 'default_payment_method');
    const subscription = await stripeRequest<StripeSubscription>(
      `subscriptions/${encodeURIComponent(billing.stripe_subscription_id)}`,
      'GET',
      expand,
    );
    if (!['trialing', 'active'].includes(subscription.status) || !subscription.default_payment_method) {
      return jsonResponse({ error: 'Stripe no longer confirms an active subscription and payment method.' }, 403);
    }
    const customerId = typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer.id;
    await saveSubscription(service, user.id, subscription, customerId);

    const { data: existing, error: existingError } = await service
      .from('families')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    if (existingError) throw new Error(`Could not check family profile: ${existingError.message}`);
    if (existing) return jsonResponse({ family: existing });

    const { data: family, error: insertError } = await service.from('families').insert({
      user_id: user.id,
      family_name: familyName,
      homeschool_name: homeschoolName,
      parent_name: parentName,
      trial_started_at: subscription.trial_start ? new Date(subscription.trial_start * 1000).toISOString() : null,
      trial_ends_at: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
      next_billing_at: subscription.current_period_end
        ? new Date(subscription.current_period_end * 1000).toISOString().slice(0, 10)
        : null,
      cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
      subscription_status: familyStatus(subscription.status),
      onboarded: false,
    }).select().single();
    if (insertError) throw new Error(`Could not create family profile: ${insertError.message}`);
    return jsonResponse({ family });
  } catch (error) {
    console.error('Family setup failed', error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Family setup could not be completed.' }, 400);
  }
});

// Deployed as part of the verified billing flow.
