import { authenticatedUser, corsHeaders, isOptions, jsonResponse, serviceClient } from '../_shared/http.ts';
import { stripeRequest } from '../_shared/stripe.ts';

Deno.serve(async (request: Request) => {
  if (isOptions(request)) {
    return new Response('ok', { headers: { ...corsHeaders, 'Content-Type': 'text/plain' } });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const user = await authenticatedUser(request);
    if (!user) return jsonResponse({ error: 'Sign in before deleting your account.' }, 401);

    const service = serviceClient();

    // 1. Cancel active Stripe subscription immediately (if one exists)
    const { data: billing } = await service
      .from('billing_accounts')
      .select('stripe_subscription_id, subscription_status')
      .eq('user_id', user.id)
      .maybeSingle();

    if (
      billing?.stripe_subscription_id &&
      billing.subscription_status !== 'canceled'
    ) {
      try {
        await stripeRequest(
          `subscriptions/${encodeURIComponent(billing.stripe_subscription_id)}`,
          'DELETE',
        );
      } catch (stripeError) {
        // Log and continue if the subscription was already canceled/removed in Stripe
        console.warn('Stripe cancellation warning during account delete:', stripeError);
      }
    }

    // 2. Delete the auth user (cascades to billing_accounts and related tables with ON DELETE CASCADE)
    const { error: deleteError } = await service.auth.admin.deleteUser(user.id);
    if (deleteError) {
      throw new Error(`Could not delete account: ${deleteError.message}`);
    }

    return jsonResponse({ deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Account deletion failed:', message);
    return jsonResponse({ error: message }, 500);
  }
});
