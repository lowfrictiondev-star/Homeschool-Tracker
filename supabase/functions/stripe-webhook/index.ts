import { isOptions, jsonResponse, serviceClient } from '../_shared/http.ts';
import {
  saveSubscription,
  stripeRequest,
  verifyCheckoutSession,
  verifyWebhookSignature,
  type StripeSubscription,
} from '../_shared/stripe.ts';

interface StripeEvent {
  type: string;
  data: { object: Record<string, unknown> };
}

Deno.serve(async (request: Request) => {
  if (isOptions(request)) return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' } });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  try {
    const payload = await request.text();
    const signature = request.headers.get('stripe-signature');
    if (!signature || !(await verifyWebhookSignature(payload, signature))) {
      return jsonResponse({ error: 'Invalid Stripe webhook signature.' }, 400);
    }

    const event = JSON.parse(payload) as StripeEvent;
    const service = serviceClient();

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const userId = typeof session.client_reference_id === 'string'
        ? session.client_reference_id
        : (session.metadata as Record<string, string> | undefined)?.supabase_user_id;
      if (typeof session.id !== 'string' || !userId) {
        return jsonResponse({ error: 'Checkout session is missing its account reference.' }, 400);
      }
      const verified = await verifyCheckoutSession(session.id, userId);
      await saveSubscription(service, userId, verified.subscription, verified.customerId, session.id);
    } else if (event.type.startsWith('customer.subscription.')) {
      const eventSubscription = event.data.object as unknown as StripeSubscription;
      const userId = eventSubscription.metadata?.supabase_user_id;
      if (userId && eventSubscription.id) {
        const expand = new URLSearchParams();
        expand.append('expand[]', 'default_payment_method');
        const subscription = await stripeRequest<StripeSubscription>(
          `subscriptions/${encodeURIComponent(eventSubscription.id)}`,
          'GET',
          expand,
        );
        const customerId = typeof subscription.customer === 'string'
          ? subscription.customer
          : subscription.customer.id;
        await saveSubscription(service, userId, subscription, customerId);
      }
    }

    return jsonResponse({ received: true });
  } catch (error) {
    console.error('Stripe webhook processing failed', error);
    return jsonResponse({ error: 'Webhook processing failed; Stripe may retry this event.' }, 500);
  }
});

// Deployed as part of the verified billing flow.
