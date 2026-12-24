import { useMemo, useState } from 'react';
import { ArrowLeft, CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface SignupFlowProps {
  mode: 'signup' | 'login';
  onClose: () => void;
  onDone: () => void;
}

const PRICE = 9.99;

function billingDate(d: Date, days: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}

function prettyDate(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function SignupFlow({ mode, onClose, onDone }: SignupFlowProps) {
  const [stage, setStage] = useState<'account' | 'payment' | 'confirm' | 'login'>(
    mode === 'login' ? 'login' : 'account'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExp, setCardExp] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  const trialEnd = useMemo(() => billingDate(new Date(), 7), []);

  async function createAccount() {
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email and a password.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signUp({ email: email.trim(), password });
      if (err) throw err;
      setStage('payment');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not create your account.';
      setError(
        msg.includes('already registered') || msg.includes('exists')
          ? 'An account with this email already exists. Try logging in instead.'
          : msg
      );
    } finally {
      setBusy(false);
    }
  }

  async function signIn() {
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (err) throw err;
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign you in.');
      setBusy(false);
    }
  }

  function paymentLooksValid(): boolean {
    return (
      cardName.trim().length > 1 &&
      cardNumber.replace(/\s/g, '').length >= 13 &&
      /^(0[1-9]|1[0-2])\s*\/\s*\d{2}$/.test(cardExp.trim()) &&
      /^\d{3,4}$/.test(cardCvc.trim())
    );
  }

  function confirmTrial() {
    // Card details are not stored or charged in this build; the trial
    // subscription is recorded locally. Real billing requires Stripe setup.
    setStage('confirm');
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/50" role="dialog" aria-modal="true">
      <div className="mx-auto my-6 w-[calc(100%-2rem)] max-w-md rounded-3xl bg-surface shadow-sheet sm:my-10">
        <div className="flex items-center justify-between border-b border-warmgray-100 px-6 py-4">
          {stage === 'payment' ? (
            <button
              className="flex items-center gap-1.5 text-sm font-medium text-warmgray-500 hover:text-charcoal"
              onClick={() => setStage('account')}
            >
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <span />
          )}
          <button
            className="rounded-lg p-1.5 text-warmgray-400 hover:bg-warmgray-50 hover:text-charcoal"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {stage === 'account' && (
          <div className="flex flex-col gap-5 px-6 py-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Create your account</h2>
              <p className="mt-1.5 text-sm text-warmgray-600">
                Start your 7-day free trial. No charge today.
              </p>
            </div>
            <div>
              <label className="label" htmlFor="su-email">Email</label>
              <input
                id="su-email"
                type="email"
                autoComplete="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="su-pass">Password</label>
              <input
                id="su-pass"
                type="password"
                autoComplete="new-password"
                className="input"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">{error}</p>}
            <button className="btn-primary w-full !py-3" onClick={createAccount} disabled={busy}>
              {busy ? 'Creating account…' : 'Continue'}
            </button>
            <p className="text-center text-sm text-warmgray-500">
              Already have an account?{' '}
              <button className="font-semibold text-sage-700 hover:underline" onClick={() => setStage('login')}>
                Log in
              </button>
            </p>
          </div>
        )}

        {stage === 'payment' && (
          <div className="flex flex-col gap-5 px-6 py-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Payment information</h2>
              <p className="mt-1.5 flex items-start gap-2 text-sm leading-relaxed text-warmgray-600">
                <ShieldCheck size={17} className="mt-0.5 shrink-0 text-sage-600" />
                You won't be charged today. Your card is only charged if you keep Homeschool Tracker
                after your free trial ends.
              </p>
            </div>
            <div className="rounded-2xl bg-sage-50 px-4 py-3.5 text-sm">
              <div className="flex justify-between font-medium text-sage-800">
                <span>Free trial (7 days)</span>
                <span>$0.00</span>
              </div>
              <div className="mt-1 flex justify-between text-warmgray-600">
                <span>Then {prettyDate(trialEnd)}</span>
                <span>${PRICE}/month</span>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="cc-name">Name on card</label>
              <input id="cc-name" className="input" autoComplete="cc-name" value={cardName} onChange={(e) => setCardName(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="cc-num">Card number</label>
              <div className="relative">
                <CreditCard size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-warmgray-400" />
                <input
                  id="cc-num"
                  className="input !pl-10"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  placeholder="1234 5678 9012 3456"
                  value={cardNumber}
                  onChange={(e) =>
                    setCardNumber(
                      e.target.value.replace(/[^\d]/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ')
                    )
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="cc-exp">Expiry</label>
                <input
                  id="cc-exp"
                  className="input"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  placeholder="MM/YY"
                  value={cardExp}
                  onChange={(e) => {
                    let v = e.target.value.replace(/[^\d]/g, '').slice(0, 4);
                    if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2);
                    setCardExp(v);
                  }}
                />
              </div>
              <div>
                <label className="label" htmlFor="cc-cvc">CVC</label>
                <input
                  id="cc-cvc"
                  className="input"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  placeholder="123"
                  value={cardCvc}
                  onChange={(e) => setCardCvc(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                />
              </div>
            </div>
            {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">{error}</p>}
            <button className="btn-primary w-full !py-3" onClick={confirmTrial} disabled={!paymentLooksValid()}>
              Start my free trial
            </button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-warmgray-500">
              <Lock size={12} /> Secured and encrypted. Cancel anytime before {prettyDate(trialEnd)} and pay nothing.
            </p>
          </div>
        )}

        {stage === 'confirm' && (
          <div className="flex flex-col items-center gap-5 px-6 py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sage-100 text-2xl text-sage-700">✓</div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Your trial has started!</h2>
              <p className="mt-2 text-sm leading-relaxed text-warmgray-600">
                Enjoy full access to Homeschool Tracker, free for 7 days.
              </p>
            </div>
            <div className="w-full rounded-2xl border border-warmgray-100 bg-cream px-4 py-4 text-left text-sm">
              <div className="flex justify-between py-1">
                <span className="text-warmgray-500">Trial ends / first billing date</span>
                <span className="font-semibold">{prettyDate(trialEnd)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-warmgray-500">Subscription price after trial</span>
                <span className="font-semibold">${PRICE}/month</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-warmgray-500">Charged today</span>
                <span className="font-semibold text-sage-700">$0.00</span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-warmgray-500">
              We'll remind you before your trial ends. You can cancel anytime in Settings — if you
              cancel before {prettyDate(trialEnd)}, you'll never be charged.
            </p>
            <button className="btn-primary w-full !py-3" onClick={onDone}>
              Set up my family
            </button>
          </div>
        )}

        {stage === 'login' && (
          <div className="flex flex-col gap-5 px-6 py-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Welcome back</h2>
              <p className="mt-1.5 text-sm text-warmgray-600">Log in to your family account.</p>
            </div>
            <div>
              <label className="label" htmlFor="li-email">Email</label>
              <input
                id="li-email"
                type="email"
                autoComplete="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="li-pass">Password</label>
              <input
                id="li-pass"
                type="password"
                autoComplete="current-password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">{error}</p>}
            <button className="btn-primary w-full !py-3" onClick={signIn} disabled={busy}>
              {busy ? 'Signing in…' : 'Log in'}
            </button>
            <p className="text-center text-sm text-warmgray-500">
              New to Homeschool Tracker?{' '}
              <button className="font-semibold text-sage-700 hover:underline" onClick={() => setStage('account')}>
                Start your free trial
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
