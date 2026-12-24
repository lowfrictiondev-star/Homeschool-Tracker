import { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface SignupFlowProps {
  mode: 'signup' | 'login';
  onClose: () => void;
  onDone: () => void;
}

type Stage = 'account' | 'verify' | 'login';

export function SignupFlow({ mode, onClose, onDone }: SignupFlowProps) {
  const [stage, setStage] = useState<Stage>(mode === 'login' ? 'login' : 'account');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
      const { data, error: signupError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (signupError) throw signupError;
      if (!data.session) {
        setStage('verify');
        return;
      }
      onDone();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not create your account.';
      setError(
        message.includes('already registered') || message.includes('exists')
          ? 'An account with this email already exists. Try logging in instead.'
          : message,
      );
    } finally {
      setBusy(false);
    }
  }

  async function signIn() {
    setError(null);
    setBusy(true);
    try {
      const { error: signinError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signinError) throw signinError;
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign you in.');
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-charcoal/50" role="dialog" aria-modal="true">
      <div className="mx-auto my-6 w-[calc(100%-2rem)] max-w-md rounded-3xl bg-surface shadow-sheet sm:my-10">
        <div className="flex items-center justify-between border-b border-warmgray-100 px-6 py-4">
          <span />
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
                Create your login first, then securely add a card through Stripe to start your 7-day trial.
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

        {stage === 'verify' && (
          <div className="flex flex-col items-center gap-5 px-6 py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sage-100 text-sage-700">
              <ShieldCheck size={26} />
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Check your email</h2>
              <p className="mt-2 text-sm leading-relaxed text-warmgray-600">
                Confirm your email, then log in to continue to secure Stripe checkout and start your trial.
              </p>
            </div>
            <button className="btn-primary w-full !py-3" onClick={() => setStage('login')}>
              Continue to log in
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
            <p className="flex items-center justify-center gap-1.5 text-xs text-warmgray-500">
              <Lock size={12} /> New accounts continue to Stripe checkout after sign-in.
            </p>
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
