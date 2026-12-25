import { authenticatedUser, isOptions, jsonResponse, serviceClient } from '../_shared/http.ts';
import { saveSubscription, stripeRequest, type StripeSubscription } from '../_shared/stripe.ts';

Deno.serve(async (request: Request) => {
  if (isOptions(request)) return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' } });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  try {
    const user = await authenticatedUser(request);
    if (!user) return jsonResponse({ error: 'Sign in to manage your subscription.' }, 401);
    const service = serviceClient();
    const { data: billing, error } = await service
      .from('billing_accounts')
      .select('stripe_subscription_id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) throw new Error(`Could not load subscription: ${error.message}`);
    if (!billing?.stripe_subscription_id) {
      return jsonResponse({ error: 'No Stripe subscription was found for this account.' }, 404);
    }

    const expand = new URLSearchParams();
    expand.append('expand[]', 'default_payment_method');
    let subscription = await stripeRequest<StripeSubscription>(
      `subscriptions/${encodeURIComponent(billing.stripe_subscription_id)}`,
      'GET',
      expand,
    );
    if (['trialing', 'incomplete', 'incomplete_expired', 'unpaid', 'paused'].includes(subscription.status)) {
      const canceled = await stripeRequest<StripeSubscription>(
        `subscriptions/${encodeURIComponent(subscription.id)}`,
        'DELETE',
      );
      subscription = {
        ...canceled,
        default_payment_method: canceled.default_payment_method ?? subscription.default_payment_method,
      };
    } else if (['active', 'past_due'].includes(subscription.status)) {
      const params = new URLSearchParams({ cancel_at_period_end: 'true' });
      const scheduled = await stripeRequest<StripeSubscription>(
        `subscriptions/${encodeURIComponent(subscription.id)}`,
        'POST',
        params,
      );
      subscription = {
        ...scheduled,
        default_payment_method: scheduled.default_payment_method ?? subscription.default_payment_method,
      };
    }

    const customerId = typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer.id;
    await saveSubscription(service, user.id, subscription, customerId);
    return jsonResponse({ cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end) });
  } catch (error) {
    console.error('Subscription cancellation failed', error);
    return jsonResponse({ error: 'Could not cancel the subscription. Please try again.' }, 500);
  }
});

// Deployed as part of the verified billing flow.
