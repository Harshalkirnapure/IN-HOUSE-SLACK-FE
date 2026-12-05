import { passwordResetRedeemSchema } from '@teamflow/shared';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { useAppDispatch } from '../app/hooks';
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
    <main className="flex min-h-full items-center justify-center px-6 py-16">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <header className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight">Set a new password</h1>
          <p className="mt-1 text-sm text-slate-500">
            Paste the reset token you were given. It works once and expires.
          </p>
        </header>

        {done ? (
          <div className="space-y-4">
            <p
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
            >
              Your password is set and any other session has been signed out.
            </p>
            <Link
              className="inline-block font-medium text-brand-600 hover:text-brand-700"
              to="/login"
            >
              Sign in with the new password
            </Link>
          </div>
        ) : (
          <>
            {serverError ? (
              <p
                role="alert"
                className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
              >
                {serverError}
              </p>
            ) : null}

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <Input
                id="reset-token"
                label="Reset token"
                value={token}
                autoComplete="one-time-code"
                error={errors.token}
                onChange={(event) => setToken(event.target.value)}
              />
              <Input
                id="new-password"
                label="New password"
                type="password"
                autoComplete="new-password"
                value={password}
                error={errors.password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <Input
                id="confirm-password"
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                value={confirm}
                error={errors.confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />

              <Button type="submit" className="w-full" loading={submitting}>
                Set password
              </Button>
            </form>

            <p className="mt-6 text-sm text-slate-600">
              <Link className="font-medium text-brand-600 hover:text-brand-700" to="/login">
                Back to sign in
              </Link>
            </p>
          </>
        )}
      </section>
    </main>
  );
}
