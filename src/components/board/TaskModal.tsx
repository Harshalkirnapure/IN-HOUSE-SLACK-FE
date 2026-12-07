import type { Comment, Priority, Project, Task } from '@teamflow/shared';
import { canManageProject, PRIORITIES } from '@teamflow/shared';
import { formatDistanceToNow } from 'date-fns';
import { AlertTriangle, MessageSquare, RefreshCw, Send, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  createTask,
  deleteTask,
  updateTask,
  type UpdateTaskFailure,
} from '../../features/board/boardSlice';
import { hasVersionDrift } from '../../features/board/versionDrift';
import { addComment, fetchComments } from '../../features/comments/commentsSlice';
import { getSocket } from '../../lib/socket';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Input, controlClass } from '../ui/Input';
import { Modal } from '../ui/Modal';

const NO_COMMENTS: Comment[] = [];
const NO_TYPING: string[] = [];

interface TaskModalProps {
  project: Project;
  task: Task | null;
  columnId: string | null;
  onClose: () => void;
}

function toDateInput(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : '';
}

export function TaskModal({ project, task, columnId, onClose }: TaskModalProps) {
  const dispatch = useAppDispatch();

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium');
  const [dueDate, setDueDate] = useState(toDateInput(task?.dueDate));
  const [labels, setLabels] = useState(task?.labels.join(', ') ?? '');
  const [assigneeIds, setAssigneeIds] = useState<string[]>(
    task?.assignees.map((assignee) => assignee._id) ?? [],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Set when the server rejected the edit because someone else saved first. */
  const [conflict, setConflict] = useState<Task | null>(null);
  /** The version these fields were filled from; drift means they are out of date. */
  const loadedVersion = useRef<number | null>(task?.version ?? null);

  const drifted = !!task && hasVersionDrift(task.version, loadedVersion.current);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const taskId = task?._id ?? null;
  const comments = useAppSelector(
    (state) => (taskId ? state.comments.byTask[taskId] : undefined) ?? NO_COMMENTS,
  );
  const typingUserIds = useAppSelector(
    (state) => (taskId ? state.comments.typing[taskId] : undefined) ?? NO_TYPING,
  );
  const currentUserId = useAppSelector((state) => state.auth.user?._id ?? null);
  // Same rule DELETE /tasks/:id enforces, so a member never confirms a 403.
  const canDelete = canManageProject(project.members, currentUserId);

  const [commentBody, setCommentBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const typingTimer = useRef<number | null>(null);
  const lastTypingAt = useRef(0);

  useEffect(() => {
    if (!taskId) return;
    void dispatch(fetchComments(taskId));
  }, [dispatch, taskId]);

  useEffect(() => {
    if (!taskId) return;
    const socket = getSocket();

    return () => {
      if (typingTimer.current) window.clearTimeout(typingTimer.current);
      socket.emit('typing:stop', { taskId });
    };
  }, [taskId]);

  function handleCommentChange(value: string): void {
    setCommentBody(value);
    if (!taskId) return;

    const socket = getSocket();
    const now = Date.now();

    if (now - lastTypingAt.current > 2_000) {
      socket.emit('typing:start', { taskId });
      lastTypingAt.current = now;
    }

    if (typingTimer.current) window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      socket.emit('typing:stop', { taskId });
      lastTypingAt.current = 0;
    }, 1_500);
  }

  async function handleCommentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!taskId || !commentBody.trim() || posting) return;

    setPosting(true);
    setCommentError(null);

    try {
      await dispatch(addComment({ taskId, body: commentBody.trim() })).unwrap();
      setCommentBody('');
      getSocket().emit('typing:stop', { taskId });
      lastTypingAt.current = 0;
    } catch (commentFailure) {
      setCommentError(
        typeof commentFailure === 'string' ? commentFailure : 'Could not post the comment',
      );
    } finally {
      setPosting(false);
    }
  }

  function toggleAssignee(userId: string): void {
    setAssigneeIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    );
  }

  /** `overrideVersion` is used by "Save mine" to write on top of the conflict copy. */
  async function save(overrideVersion?: number) {
    if (!title.trim()) {
      setError('Title is required');
      return;
    }

    if (!task && !columnId) {
      setError('Pick a column first');
      return;
    }

    setSaving(true);
    setError(null);

    const patch = {
      title: title.trim(),
      description,
      priority,
      dueDate: dueDate ? new Date(`${dueDate}T00:00:00.000Z`).toISOString() : null,
      labels: labels
        .split(',')
        .map((label) => label.trim())
        .filter(Boolean),
      assignees: assigneeIds,
    };

    try {
      if (task) {
        await dispatch(
          updateTask({ id: task._id, patch, version: overrideVersion ?? task.version }),
        ).unwrap();
      } else {
        await dispatch(
          createTask({ projectId: project._id, columnId: columnId as string, ...patch }),
        ).unwrap();
      }
      setConflict(null);
      onClose();
    } catch (submitError) {
      const failure = submitError as UpdateTaskFailure | string | undefined;

      // Keep the user's edits on screen; they choose which version wins.
      if (typeof failure === 'object' && failure !== null && failure.kind === 'conflict') {
        setConflict(failure.task);
      } else {
        setError(
          typeof failure === 'string'
            ? failure
            : (failure?.kind === 'error' && failure.message) || 'Could not save the task',
        );
      }

      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void save();
  }

  /** Fill the fields from a task and treat that version as the loaded one. */
  function fillFrom(source: Task): void {
    setTitle(source.title);
    setDescription(source.description);
    setPriority(source.priority);
    setDueDate(toDateInput(source.dueDate));
    setLabels(source.labels.join(', '));
    setAssigneeIds(source.assignees.map((assignee) => assignee._id));
    loadedVersion.current = source.version;
    setConflict(null);
    setError(null);
  }

  /** Replace the form with the server's copy, discarding the local edits. */
  function loadTheirVersion(): void {
    if (!conflict) return;

    fillFrom(conflict);
  }

  /** Follow a change that arrived before saving, keeping the fields in sync. */
  function reloadFields(): void {
    if (task) fillFrom(task);
  }

  async function handleDelete() {
    if (!task) return;

    setSaving(true);
    setError(null);

    try {
      await dispatch(deleteTask(task._id)).unwrap();
      onClose();
    } catch (deleteError) {
      setError(typeof deleteError === 'string' ? deleteError : 'Could not delete the task');
      setSaving(false);
    }
  }

  const typingNames = project.members
    .filter(({ user }) => user._id !== currentUserId && typingUserIds.includes(user._id))
    .map(({ user }) => user.name);

  return (
    <Modal labelledBy="task-modal-title" maxWidth="max-w-lg" onClose={onClose}>
      <>
        <div className="pr-10">
          <h2 id="task-modal-title" className="text-lg font-semibold tracking-tight text-slate-900">
            {task ? 'Edit task' : 'New task'}
          </h2>
          <p className="mt-0.5 truncate text-xs text-slate-500">{project.name}</p>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{error}</span>
          </p>
        ) : null}

        {drifted && !conflict ? (
          <div
            role="status"
            className="mt-4 flex flex-col gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm text-sky-800 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="min-w-0">
              Someone else changed this task while it was open. These fields may be out of date.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full shrink-0 sm:w-auto"
              onClick={reloadFields}
              disabled={saving}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Reload their changes
            </Button>
          </div>
        ) : null}

        {conflict ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900"
          >
            <p className="font-medium">
              Someone else changed this task while you were editing. Your changes were not saved.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                className="w-full sm:w-auto"
                onClick={loadTheirVersion}
                disabled={saving}
              >
                Load their version
              </Button>
              <Button
                type="button"
                className="w-full sm:w-auto"
                onClick={() => void save(conflict.version)}
                loading={saving}
              >
                Save mine
              </Button>
            </div>
          </div>
        ) : null}

        <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
          <Input
            id="task-title"
            label="Title"
            value={title}
            autoFocus
            placeholder="What needs to happen?"
            onChange={(event) => setTitle(event.target.value)}
          />

          <div className="space-y-1.5">
            <label htmlFor="task-description" className="field-label">
              Description
            </label>
            <textarea
              id="task-description"
              rows={4}
              value={description}
              placeholder="Add context, links or acceptance criteria…"
              onChange={(event) => setDescription(event.target.value)}
              className={`${controlClass} resize-y`}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="task-priority" className="field-label">
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value as Priority)}
                className={`${controlClass} capitalize`}
              >
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="task-due" className="field-label">
                Due date
              </label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className={controlClass}
              />
            </div>
          </div>

          <Input
            id="task-labels"
            label="Labels (comma separated)"
            value={labels}
            placeholder="frontend, auth"
            onChange={(event) => setLabels(event.target.value)}
          />

          <fieldset className="space-y-2">
            <legend className="field-label">Assignees</legend>
            {project.members.length === 0 ? (
              <p className="text-xs text-slate-500">No project members yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {project.members.map(({ user }) => {
                  const selected = assigneeIds.includes(user._id);
                  return (
                    <label
                      key={user._id}
                      className={`flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full border px-3 text-sm transition-all duration-200 ${
                        selected
                          ? 'border-brand-300 bg-brand-50 text-brand-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleAssignee(user._id)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span className="max-w-[10rem] truncate">{user.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          {/* Action bar stays reachable at the bottom of the sheet on phones. */}
          <div className="sticky bottom-0 -mx-5 flex flex-col-reverse gap-2 border-t border-slate-200 bg-white/95 px-5 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between md:-mx-6 md:px-6">
            <div className="flex flex-wrap items-center gap-1">
              {task && canDelete ? (
                confirmingDelete ? (
                  <>
                    <span className="text-xs font-medium text-slate-600">Delete this task?</span>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={handleDelete}
                      disabled={saving}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Confirm
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmingDelete(false)}
                      disabled={saving}
                    >
                      Keep
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    onClick={() => setConfirmingDelete(true)}
                    disabled={saving}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </Button>
                )
              ) : null}
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <Button
                type="button"
                variant="secondary"
                className="flex-1 sm:flex-none"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" className="flex-1 sm:flex-none" loading={saving}>
                {task ? 'Save changes' : 'Create task'}
              </Button>
            </div>
          </div>
        </form>

        {task ? (
          <section className="mt-6 border-t border-slate-200 pt-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <MessageSquare className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Comments
            </h3>

            <div className="scroll-slim mt-3 max-h-56 space-y-3 overflow-y-auto pr-1">
              {comments.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
                  No comments yet. Start the thread.
                </p>
              ) : (
                comments.map((comment) => (
                  <div key={comment._id} className="flex gap-2.5">
                    <Avatar name={comment.author.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-700">
                        {comment.author.name}{' '}
                        <span className="font-normal text-slate-400">
                          {formatDistanceToNow(new Date(comment.createdAt), {
                            addSuffix: true,
                          })}
                        </span>
                      </p>
                      <p className="whitespace-pre-wrap break-words text-sm text-slate-700">
                        {comment.body}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form className="mt-3 space-y-2" onSubmit={handleCommentSubmit}>
              <textarea
                id="comment-body"
                rows={2}
                value={commentBody}
                onChange={(event) => handleCommentChange(event.target.value)}
                placeholder="Write a comment…"
                className={`${controlClass} resize-none`}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-xs text-slate-500">
                  {typingNames.length > 0 ? `${typingNames.join(', ')} typing…` : ''}
                </span>
                <Button
                  type="submit"
                  size="sm"
                  loading={posting}
                  disabled={!commentBody.trim()}
                  className="shrink-0"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Comment
                </Button>
              </div>
            </form>

            {commentError ? (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                {commentError}
              </p>
            ) : null}
          </section>
        ) : null}
      </>
    </Modal>
  );
}
