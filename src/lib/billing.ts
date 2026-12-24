import { supabase } from '@/lib/supabase';

export type BillingAction = 'checkout' | 'sync' | 'cancel' | 'resume';

export async function createBillingSession(action: BillingAction, payload: Record<string, unknown> = {}): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('You need to be signed in to manage billing.');

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-billing`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action, ...payload }),
    },
  );

  if (!response.ok) {
    let message = `Billing request failed (${response.status}).`;
    try {
      const body = await response.json();
      if (body?.error) message = body.error;
    } catch {
      // non-JSON error body — keep the generic message
    }
    throw new Error(message);
  }

  const data = await response.json().catch(() => null);
  if (!data) throw new Error('Unexpected empty response from billing.');

  if (action === 'checkout') {
    if (typeof data.url !== 'string' || !data.url.startsWith('https://')) {
      throw new Error('Checkout could not be started. Please try again.');
    }
    window.location.assign(data.url);
  }
}
