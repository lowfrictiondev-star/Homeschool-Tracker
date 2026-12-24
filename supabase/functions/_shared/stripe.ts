import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { requiredEnv } from './http.ts';

export interface StripeSubscription {
  id: string;
  status: string;
  customer: string | { id: string };
  metadata?: Record<string, string>;
  default_payment_method?: string | { id: string } | null;
  trial_start?: number | null;
  trial_end?: number | null;
  current_period_end?: number | null;
  cancel_at_period_end?: boolean;
}

interface StripeCheckoutSession {
  id: string;
  mode: string;
  status: string;
  client_reference_id: string | null;
  metadata?: Record<string, string>;
  customer: string | { id: string } | null;
  subscription: string | StripeSubscription | null;
}

export interface VerifiedCheckout {
  customerId: string;
  subscription: StripeSubscription;
}

export async function stripeRequest<T>(
  path: string,
  method: 'GET' | 'POST' | 'DELETE' = 'GET',
  params?: URLSearchParams,
): Promise<T> {
  const url = new URL(`https://api.stripe.com/v1/${path}`);
  const headers = new Headers({ Authorization: `Bearer ${requiredEnv('STRIPE_SECRET_KEY')}` });
  const request: RequestInit = { method, headers };
  if (method === 'GET' && params) url.search = params.toString();
  if (method !== 'GET' && params) {
    headers.set('Content-Type', 'application/x-www-form-urlencoded');
    request.body = params.toString();
  }

  const response = await fetch(url, request);
  const result = await response.json() as T & { error?: { message?: string } };
  if (!response.ok) {
    console.error('Stripe API request failed', response.status, result.error?.message);
    throw new Error(`Stripe API request failed (${response.status})`);
  }
  return result;
}

export async function verifyCheckoutSession(sessionId: string, userId: string): Promise<VerifiedCheckout> {
  const expand = new URLSearchParams();
  expand.append('expand[]', 'subscription.default_payment_method');
  const session = await stripeRequest<StripeCheckoutSession>(
    `checkout/sessions/${encodeURIComponent(sessionId)}`,
    'GET',
    expand,
  );

  if (
    session.status !== 'complete' ||
    session.mode !== 'subscription' ||
    session.client_reference_id !== userId ||
    session.metadata?.supabase_user_id !== userId
  ) {
    throw new Error('Stripe Checkout has not been completed for this account.');
  }

  let subscription: StripeSubscription;
  if (typeof session.subscription === 'string') {
    const expandSubscription = new URLSearchParams();
    expandSubscription.append('expand[]', 'default_payment_method');
    subscription = await stripeRequest<StripeSubscription>(
      `subscriptions/${encodeURIComponent(session.subscription)}`,
      'GET',
      expandSubscription,
    );
  } else if (session.subscription) {
    subscription = session.subscription;
  } else {
    throw new Error('Stripe did not create a subscription for this checkout.');
  }

  const hasPaymentMethod = Boolean(subscription.default_payment_method);
  if (!['trialing', 'active'].includes(subscription.status) || !hasPaymentMethod) {
    throw new Error('Stripe has not confirmed an eligible subscription and payment method.');
  }

  const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id;
  if (!customerId) throw new Error('Stripe checkout is missing its customer.');

  return { customerId, subscription };
}

export function familyStatus(stripeStatus: string): 'trialing' | 'active' | 'canceled' | 'past_due' {
  if (stripeStatus === 'trialing') return 'trialing';
  if (stripeStatus === 'active') return 'active';
  if (stripeStatus === 'past_due' || stripeStatus === 'incomplete' || stripeStatus === 'unpaid') {
    return 'past_due';
  }
  return 'canceled';
}

function isoDate(timestamp: number | null | undefined): string | null {
  return timestamp ? new Date(timestamp * 1000).toISOString() : null;
}

function dateOnly(timestamp: number | null | undefined): string | null {
  return timestamp ? new Date(timestamp * 1000).toISOString().slice(0, 10) : null;
}

export async function saveSubscription(
  client: SupabaseClient,
  userId: string,
  subscription: StripeSubscription,
  customerId: string,
  checkoutSessionId?: string,
): Promise<void> {
  const status = familyStatus(subscription.status);
  const paymentMethodCollected = Boolean(subscription.default_payment_method);
  let previouslyVerified = false;
  if (!checkoutSessionId) {
    const { data: billing, error } = await client
      .from('billing_accounts')
      .select('checkout_verified')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw new Error(`Could not read checkout status: ${error.message}`);
    previouslyVerified = Boolean(billing?.checkout_verified);
  }
  const verified =
    ['trialing', 'active'].includes(subscription.status) &&
    paymentMethodCollected &&
    (Boolean(checkoutSessionId) || previouslyVerified);
  const values: Record<string, unknown> = {
    user_id: userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    subscription_status: subscription.status,
    checkout_verified: verified,
    payment_method_collected: paymentMethodCollected,
    trial_started_at: isoDate(subscription.trial_start),
    trial_ends_at: isoDate(subscription.trial_end),
    next_billing_at: dateOnly(subscription.current_period_end),
    cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
    updated_at: new Date().toISOString(),
  };
  if (checkoutSessionId) values.checkout_session_id = checkoutSessionId;

  const { error } = await client.from('billing_accounts').upsert(values, { onConflict: 'user_id' });
  if (error) throw new Error(`Could not save subscription status: ${error.message}`);

  const { error: familyError } = await client
    .from('families')
    .update({
      subscription_status: status,
      trial_started_at: isoDate(subscription.trial_start),
      trial_ends_at: isoDate(subscription.trial_end),
      next_billing_at: dateOnly(subscription.current_period_end),
      cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
    })
    .eq('user_id', userId);
  if (familyError) throw new Error(`Could not sync family subscription: ${familyError.message}`);
}

export async function verifyWebhookSignature(payload: string, signatureHeader: string): Promise<boolean> {
  const values = signatureHeader.split(',').reduce<Record<string, string[]>>((parsed, part) => {
    const [key, value] = part.split('=', 2);
    if (key && value) (parsed[key] ??= []).push(value);
    return parsed;
  }, {});
  const timestamp = Number(values.t?.[0]);
  if (!timestamp || Math.abs(Date.now() / 1000 - timestamp) > 300 || !values.v1?.length) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(requiredEnv('STRIPE_WEBHOOK_SECRET')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`)),
  );
  const expected = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return values.v1.some((candidate) => {
    if (candidate.length !== expected.length) return false;
    let difference = 0;
    for (let index = 0; index < candidate.length; index += 1) {
      difference |= candidate.charCodeAt(index) ^ expected.charCodeAt(index);
    }
    return difference === 0;
  });
}
