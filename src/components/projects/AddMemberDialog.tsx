import type { Project } from '@teamflow/shared';
import { canManageProject, PROJECT_ROLES, ROLE_REQUIRED } from '@teamflow/shared';
import { AlertTriangle, KeyRound, RefreshCw, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { ApiFailure } from '../../features/auth/authSlice';
import { addMember, issuePasswordReset } from '../../features/board/boardSlice';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input, controlClass } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface AddMemberDialogProps {
  project: Project;
  onClose: () => void;
}

/** Owner is assigned at creation, so it is not up for grabs here. */
const INVITABLE_ROLES = PROJECT_ROLES.filter(
  (role): role is 'admin' | 'member' => role !== 'owner',
);

interface ResetGrant {
  name: string;
  token: string;
  expiresAt: string;
}

/**
 * Both manager actions answer 403, so the code decides what to say: a member
 * whose role is too low is not the same thing as one who lost access.
 */
function describeFailure(failure: unknown, fallback: string): string {
  const { code, message } = (failure ?? {}) as Partial<ApiFailure>;

  if (code === ROLE_REQUIRED) return 'Only owners and admins can do that';
  if (code === 'forbidden') return 'You no longer have access to this project';
  return typeof message === 'string' ? message : fallback;
}

/**
 * Invites an existing account by email and hands out one-time reset tokens.
 * The response replaces the project in the board store, so the new member shows
 * up in the list above and in the task assignee picker without a reload.
 */
export function AddMemberDialog({ project, onClose }: AddMemberDialogProps) {
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector((state) => state.auth.user?._id ?? null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'member'>('member');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [grant, setGrant] = useState<ResetGrant | null>(null);

  // Same rule the server enforces: owners and admins invite and issue resets.
  const canManage = canManageProject(project.members, currentUserId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = email.trim();
    if (!trimmed) {
      setError('Enter the email they signed up with');
      return;
    }

    setAdding(true);
    setError(null);

    try {
      await dispatch(addMember({ projectId: project._id, email: trimmed, role })).unwrap();
      setEmail('');
    } catch (failure) {
      setError(describeFailure(failure, 'Could not add that member'));
    } finally {
      setAdding(false);
    }
  }

  async function handleResetAccess(userId: string, name: string) {
    setResettingId(userId);
    setError(null);

    try {
      const issued = await dispatch(
        issuePasswordReset({ projectId: project._id, userId }),
      ).unwrap();
      setGrant({ name, token: issued.token, expiresAt: issued.expiresAt });
    } catch (failure) {
      setError(describeFailure(failure, 'Could not issue a reset token'));
    } finally {
      setResettingId(null);
    }
  }

  return (
    <Modal labelledBy="members-dialog-title" onClose={onClose}>
      <div className="pr-10">
        <h2
          id="members-dialog-title"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900"
        >
          <Users className="h-4 w-4 text-slate-400" aria-hidden="true" />
          Members
        </h2>
        <p className="mt-0.5 truncate text-xs text-slate-500">{project.name}</p>
      </div>

      <ul className="mt-4 space-y-2">
        {project.members.map(({ user, role: memberRole }) => (
          <li
            key={user._id}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5"
          >
            <Avatar name={user.name} size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">
              {user.name}
            </span>

            {canManage && memberRole !== 'owner' && user._id !== currentUserId ? (
              <button
                type="button"
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-brand-600 transition-all duration-200 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                disabled={resettingId !== null}
                aria-label={`Reset access for ${user.name}`}
                onClick={() => void handleResetAccess(user._id, user.name)}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${resettingId === user._id ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                {resettingId === user._id ? 'Issuing…' : 'Reset access'}
              </button>
            ) : null}

            <Badge
              tone={
                memberRole === 'owner' ? 'brand' : memberRole === 'admin' ? 'success' : 'neutral'
              }
              className="shrink-0"
            >
              {memberRole}
            </Badge>
          </li>
        ))}
      </ul>

      {grant ? (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-semibold">
            <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
            Reset token for {grant.name}
          </p>
          <p className="mt-1 text-xs">
            Shown once — it cannot be looked up again. Expires{' '}
            {new Date(grant.expiresAt).toLocaleString()}. Share it privately; they set their own
            password at <span className="font-semibold">/reset</span>.
          </p>
          <code className="mt-2 block break-all rounded-lg border border-amber-200 bg-white/80 px-2.5 py-2 font-mono text-xs">
            {grant.token}
          </code>
          <button
            type="button"
            className="mt-2 text-xs font-semibold text-amber-800 underline underline-offset-2 transition-colors duration-200 hover:text-amber-900"
            onClick={() => setGrant(null)}
          >
            I have copied it
          </button>
        </div>
      ) : null}

      {canManage ? (
        <form
          className="mt-5 space-y-3 border-t border-slate-200 pt-4"
          onSubmit={handleSubmit}
          noValidate
        >
          <p className="section-title">Invite a teammate</p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem]">
            <Input
              id="member-email"
              label="Email"
              type="email"
              value={email}
              placeholder="teammate@example.com"
              onChange={(event) => setEmail(event.target.value)}
            />

            <div className="space-y-1.5">
              <label htmlFor="member-role" className="field-label">
                Role
              </label>
              <select
                id="member-role"
                value={role}
                onChange={(event) => setRole(event.target.value as 'admin' | 'member')}
                className={`${controlClass} capitalize`}
              >
                {INVITABLE_ROLES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            They need an account already — invite the email they signed up with.
          </p>

          {error ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">{error}</span>
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={onClose}
              disabled={adding}
            >
              Done
            </Button>
            <Button type="submit" className="w-full sm:w-auto" loading={adding}>
              Add member
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-5 space-y-3 border-t border-slate-200 pt-4">
          <p className="text-xs text-slate-500">
            Only project owners and admins can invite people. Ask one of them to add a teammate.
          </p>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={onClose}
            >
              Done
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
