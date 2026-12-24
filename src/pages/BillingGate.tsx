import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { Onboarding } from '@/pages/Onboarding';
import { useApp } from '@/lib/app-context';
import { supabase } from '@/lib/supabase';

type GateState = 'loading' | 'ready' | 'verifying' | 'error' | 'verified';

interface BillingStatus {
  checkout_verified: boolean;
  payment_method_collected: boolean;
  subscription_status: string;
}

function clearCheckoutParams() {
  window.history.replaceState(null, '', window.location.pathname);
}

export function BillingGate() {
  const { signOut } = useApp();
  const [state, setState] = useState<GateState>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const verifyCheckout = useCallback(async (id: string, active = true) => {
    setState('verifying');
    setMessage(null);
    try {
      const { data, error } = await supabase.functions.invoke('verify-checkout-session', {
        body: { sessionId: id },
      });
      if (error) throw error;
      if (!data?.verified) throw new Error(data?.error || 'Stripe has not confirmed your subscription yet.');
      if (active) {
        clearCheckoutParams();
        setState('verified');
      }
    } catch (error) {
      if (active) {
        setMessage(error instanceof Error ? error.message : 'Checkout could not be verified.');
        setState('error');
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialize() {
      const params = new URLSearchParams(window.location.search);
      const returnedSession = params.get('session_id');
      if (params.get('checkout') === 'success' && returnedSession) {
        setSessionId(returnedSession);
        await verifyCheckout(returnedSession, active);
        return;
      }

      if (params.get('checkout') === 'cancel') {
        setMessage('Checkout was canceled. Your account is ready; finish secure checkout to set up your family.');
        clearCheckoutParams();
      }

      try {
        const { data, error } = await supabase
          .from('billing_accounts')
          .select('checkout_verified, payment_method_collected, subscription_status')
          .maybeSingle();
        if (error) throw error;
        if (active && isVerified(data as BillingStatus | null)) setState('verified');
        else if (active) setState('ready');
      } catch {
        if (active) {
          setMessage('Could not check your billing status. Please retry.');
          setState('error');
        }
      }
    }

    void initialize();
    return () => {
      active = false;
    };
  }, [verifyCheckout]);

  async function startCheckout() {
    setState('verifying');
    setMessage(null);
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout-session', { body: {} });
      if (error) throw error;
      if (data?.verified) {
        setState('verified');
        return;
      }
      if (typeof data?.url !== 'string') throw new Error(data?.error || 'Stripe did not return a checkout link.');
      window.location.assign(data.url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not start secure checkout.');
      setState('error');
    }
  }

  if (state === 'verified') {
    return <Onboarding onDone={() => window.location.reload()} />;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-5 py-10">
      <section className="w-full max-w-md rounded-3xl bg-surface px-6 py-8 shadow-sheet">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-100 text-sage-700">
          <BookOpen size={23} />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Finish setting up your trial</h1>
        <p className="mt-2 text-sm leading-relaxed text-warmgray-600">
          Secure checkout with Stripe is required before you can create your family profile.
          Your 7-day trial is $0 today; the subscription is $9.99/month after the trial.
        </p>
        <div className="mt-5 flex items-start gap-2 rounded-xl bg-sage-50 px-4 py-3 text-sm text-sage-800">
          <ShieldCheck size={17} className="mt-0.5 shrink-0" />
          <span>Your card details are entered on Stripe and are never handled by this app.</span>
        </div>
        {message && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">{message}</p>}
        <button
          className="btn-primary mt-6 w-full !py-3"
          onClick={() => sessionId && state === 'error' ? void verifyCheckout(sessionId) : void startCheckout()}
          disabled={state === 'loading' || state === 'verifying'}
        >
          {state === 'loading'
            ? 'Checking account…'
            : state === 'verifying'
              ? 'Verifying…'
              : sessionId && state === 'error'
                ? 'Retry checkout verification'
                : 'Continue to secure checkout'}
        </button>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-warmgray-500">
          <Lock size={12} /> Processed securely by Stripe
        </p>
        <button
          className="mx-auto mt-5 flex items-center gap-1.5 text-sm text-warmgray-500 hover:text-charcoal"
          onClick={() => void signOut()}
        >
          <LogOut size={14} /> Sign out
        </button>
      </section>
    </main>
  );
}

function isVerified(status: BillingStatus | null): boolean {
  return Boolean(
    status?.checkout_verified &&
    status.payment_method_collected &&
    ['trialing', 'active'].includes(status.subscription_status),
  );
}
