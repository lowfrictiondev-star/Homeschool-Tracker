import { authenticatedUser, isOptions, jsonResponse, serviceClient } from '../_shared/http.ts';
import { saveSubscription, verifyCheckoutSession } from '../_shared/stripe.ts';

Deno.serve(async (request: Request) => {
  if (isOptions(request)) return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' } });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  try {
    const user = await authenticatedUser(request);
    if (!user) return jsonResponse({ error: 'Sign in to verify checkout.' }, 401);
    const body = await request.json() as { sessionId?: unknown };
    if (typeof body.sessionId !== 'string' || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(body.sessionId)) {
      return jsonResponse({ error: 'A valid Stripe Checkout Session ID is required.' }, 400);
    }

    const verified = await verifyCheckoutSession(body.sessionId, user.id);
    const service = serviceClient();
    await saveSubscription(service, user.id, verified.subscription, verified.customerId, body.sessionId);
    return jsonResponse({ verified: true });
  } catch (error) {
    console.error('Checkout verification failed', error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Checkout could not be verified.' }, 400);
  }
});

// Deployed as part of the verified billing flow.
