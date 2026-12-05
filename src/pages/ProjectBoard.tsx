import type { Activity } from '@teamflow/shared';
import { formatDistanceToNow } from 'date-fns';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from '../app/hooks';
import { Layout } from '../components/Layout';
import { Board } from '../components/board/Board';
import { AddMemberDialog } from '../components/projects/AddMemberDialog';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { fetchActivity } from '../features/activity/activitySlice';
import { fetchBoard } from '../features/board/boardSlice';
import { getSocket } from '../lib/socket';

const NO_ACTIVITY: Activity[] = [];

function describeActivity(activity: Activity): string {
  const title = typeof activity.meta.title === 'string' ? activity.meta.title : 'a task';
  const quoted = `"${title}"`;

  switch (activity.verb) {
    case 'created':
      return `created ${quoted}`;
    case 'updated':
      return `updated ${quoted}`;
    case 'moved':
      return `moved ${quoted}`;
    case 'deleted':
      return `deleted ${quoted}`;
    case 'commented':
      return `commented on ${quoted}`;
    case 'member_added':
      return 'added a project member';
    case 'password_reset':
      return 'issued a password reset';
    default:
      return 'made a change';
  }
}

export default function ProjectBoard() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const dispatch = useAppDispatch();
  const { project, status, error } = useAppSelector((state) => state.board);
  const activity = useAppSelector(
    (state) => (id ? state.activity.byProject[id] : undefined) ?? NO_ACTIVITY,
  );
  const [activityOpen, setActivityOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);

  useEffect(() => {
    if (!id) return;

    const socket = getSocket();
    // Buffered until the socket connects if this runs first.
    socket.emit('project:join', id);
    void dispatch(fetchBoard(id));

    return () => {
      socket.emit('project:leave', id);
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (!activityOpen || !id) return;
    void dispatch(fetchActivity({ projectId: id }));
  }, [activityOpen, dispatch, id]);

  if (status === 'error') {
    return (
      <Layout>
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </p>
        <Link to="/" className="mt-4 inline-block text-sm font-medium text-brand-600">
          ← Back to projects
        </Link>
      </Layout>
    );
  }

  if (!project || status === 'loading' || status === 'idle') {
    return (
      <Layout>
        <p className="text-sm text-slate-500">Loading board…</p>
      </Layout>
    );
  }

  return (
    <Layout>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/" className="text-xs font-medium text-slate-500 hover:text-slate-700">
            ← Projects
          </Link>
          <div className="mt-1 flex items-center gap-3">
            <span
              aria-hidden="true"
              className="h-7 w-7 rounded-lg"
              style={{ backgroundColor: project.color }}
            />
            <h1 className="text-xl font-semibold tracking-tight">{project.name}</h1>
            <Badge tone="brand">{project.key}</Badge>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            className="px-3 py-1.5 text-xs"
            onClick={() => setActivityOpen((open) => !open)}
          >
            Activity
          </Button>
          <button
            type="button"
            onClick={() => setMembersOpen(true)}
            className="flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-slate-100"
            aria-label="Project members"
          >
            <span className="flex -space-x-1.5">
              {project.members.map(({ user }) => (
                <Avatar key={user._id} name={user.name} />
              ))}
            </span>
            <span className="text-xs font-medium text-slate-600">
              Members ({project.members.length})
            </span>
          </button>
        </div>
      </header>

      <Board project={project} initialTaskId={searchParams.get('task')} />

      {membersOpen ? (
        <AddMemberDialog project={project} onClose={() => setMembersOpen(false)} />
      ) : null}

      {activityOpen ? (
        <aside
          aria-label="Project activity"
          className="fixed right-0 top-14 z-40 h-[calc(100vh-3.5rem)] w-80 overflow-y-auto border-l border-slate-200 bg-white p-4 shadow-xl"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Activity</h2>
            <Button
              variant="ghost"
              className="px-2 py-1 text-xs"
              onClick={() => setActivityOpen(false)}
            >
              Close
            </Button>
          </div>

          <ul className="mt-3 space-y-3">
            {activity.length === 0 ? (
              <li className="text-xs text-slate-500">Nothing has happened yet.</li>
            ) : (
              activity.map((item) => (
                <li key={item._id} className="flex gap-2">
                  <Avatar name={item.actor.name} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs text-slate-700">
                      <span className="font-medium text-slate-900">{item.actor.name}</span>{' '}
                      {describeActivity(item)}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                </li>
              ))
            )}
          </ul>
        </aside>
      ) : null}
    </Layout>
  );
}
