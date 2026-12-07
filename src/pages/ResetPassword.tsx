import { passwordResetRedeemSchema } from '@teamflow/shared';
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { useAppDispatch } from '../app/hooks';
import { AuthShell } from '../components/auth/AuthShell';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { redeemPasswordReset } from '../features/auth/authSlice';

type FieldErrors = Partial<Record<'token' | 'password' | 'confirm', string>>;

/**
 * Where a reset token is spent. The token arrives from whoever issued it, so the
 * form works without a session and never asks for the old password.
 */
export default function ResetPassword() {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();

  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = passwordResetRedeemSchema.safeParse({ token, password });
    const nextErrors: FieldErrors = {};

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'token' || field === 'password') nextErrors[field] = issue.message;
      }
    }
    if (password !== confirm) nextErrors.confirm = 'Passwords do not match';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setServerError(null);
    setSubmitting(true);

    try {
      await dispatch(redeemPasswordReset({ token: token.trim(), password })).unwrap();
      setDone(true);
    } catch (failure) {
      setServerError(typeof failure === 'string' ? failure : 'Could not reset the password');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Paste the reset token you were given. It works once and expires."
    >
      {done ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p role="status">Your password is set and any other session has been signed out.</p>
          </div>
          <Link
            to="/login"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:bg-brand-700 hover:shadow active:bg-brand-800"
          >
            Sign in with the new password
          </Link>
        </div>
      ) : (
        <>
          {serverError ? (
            <p
              role="alert"
              className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">{serverError}</span>
            </p>
          ) : null}

          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <Input
              id="reset-token"
              label="Reset token"
              value={token}
              autoComplete="one-time-code"
              placeholder="Paste the token"
              error={errors.token}
              onChange={(event) => setToken(event.target.value)}
            />
            <Input
              id="new-password"
              label="New password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              error={errors.password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <Input
              id="confirm-password"
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirm}
              error={errors.confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />

            <Button type="submit" size="lg" className="w-full" loading={submitting}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Set password
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            <Link
              className="font-semibold text-brand-600 underline-offset-4 transition-colors duration-200 hover:text-brand-700 hover:underline"
              to="/login"
            >
              Back to sign in
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
