import type { Project } from '@teamflow/shared';
import { canManageProject, PROJECT_ROLES, ROLE_REQUIRED } from '@teamflow/shared';
import { useState, type FormEvent } from 'react';

import { useAppDispatch, useAppSelector } from '../../app/hooks';
import type { ApiFailure } from '../../features/auth/authSlice';
import { addMember, issuePasswordReset } from '../../features/board/boardSlice';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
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
      <h2 id="members-dialog-title" className="text-lg font-semibold tracking-tight">
        Members
      </h2>

      <ul className="mt-4 space-y-2">
        {project.members.map(({ user, role: memberRole }) => (
          <li key={user._id} className="flex items-center gap-2">
            <Avatar name={user.name} size="sm" />
            <span className="truncate text-sm text-slate-700">{user.name}</span>
            {canManage && memberRole !== 'owner' && user._id !== currentUserId ? (
              <button
                type="button"
                className="ml-auto text-xs font-medium text-brand-600 hover:text-brand-700 disabled:text-slate-400"
                disabled={resettingId !== null}
                aria-label={`Reset access for ${user.name}`}
                onClick={() => void handleResetAccess(user._id, user.name)}
              >
                {resettingId === user._id ? 'Issuing…' : 'Reset access'}
              </button>
            ) : null}
            <span
              className={`text-[11px] uppercase tracking-wide text-slate-400 ${
                canManage && memberRole !== 'owner' && user._id !== currentUserId ? '' : 'ml-auto'
              }`}
            >
              {memberRole}
            </span>
          </li>
        ))}
      </ul>

      {grant ? (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900">
          <p className="font-medium">Reset token for {grant.name}</p>
          <p className="mt-1 text-xs">
            Shown once — it cannot be looked up again. Expires{' '}
            {new Date(grant.expiresAt).toLocaleString()}. Share it privately; they set their own
            password at <span className="font-medium">/reset</span>.
          </p>
          <code className="mt-2 block break-all rounded bg-white/70 px-2 py-1 font-mono text-xs">
            {grant.token}
          </code>
          <button
            type="button"
            className="mt-2 text-xs font-medium text-amber-800 underline"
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
          <Input
            id="member-email"
            label="Invite by email"
            type="email"
            value={email}
            placeholder="teammate@example.com"
            onChange={(event) => setEmail(event.target.value)}
          />

          <div className="space-y-1.5">
            <label htmlFor="member-role" className="block text-sm font-medium text-slate-700">
              Role
            </label>
            <select
              id="member-role"
              value={role}
              onChange={(event) => setRole(event.target.value as 'admin' | 'member')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            >
              {INVITABLE_ROLES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>

          <p className="text-xs text-slate-500">
            They need an account already — invite the email they signed up with.
          </p>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={adding}>
              Done
            </Button>
            <Button type="submit" loading={adding}>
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
            <Button type="button" variant="secondary" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
