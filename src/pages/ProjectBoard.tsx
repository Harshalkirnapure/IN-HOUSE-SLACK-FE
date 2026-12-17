import type { Activity } from '@teamflow/shared';
import { formatDistanceToNow } from 'date-fns';
import { ArrowLeft, History, UserPlus } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from '../app/hooks';
import { Layout } from '../components/Layout';
import { AddMemberDialog } from '../components/projects/AddMemberDialog';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { BoardSkeleton, Skeleton } from '../components/ui/Skeleton';
import { fetchActivity } from '../features/activity/activitySlice';
import { fetchBoard } from '../features/board/boardSlice';
import { getSocket } from '../lib/socket';

const NO_ACTIVITY: Activity[] = [];

// The board carries drag-and-drop, which no other screen needs.
const Board = lazy(() =>
  import('../components/board/Board').then((module) => ({ default: module.Board })),
);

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
        <div className="space-y-4 rounded-xl border border-rose-200 bg-white p-5 md:p-6">
          <p role="alert" className="text-sm font-medium text-rose-700">
            {error}
          </p>
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-all duration-200 hover:border-slate-400 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to projects
          </Link>
        </div>
      </Layout>
    );
  }

  if (!project || status === 'loading' || status === 'idle') {
    return (
      <Layout>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-48" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-10 w-24 rounded-xl" />
              <Skeleton className="h-10 w-10 rounded-xl" />
            </div>
          </div>
          <BoardSkeleton />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3 md:mb-6 md:items-center">
        <div className="min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg text-xs font-medium text-slate-500 transition-colors duration-200 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Projects
          </Link>
          <div className="mt-1.5 flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-8 w-8 shrink-0 rounded-xl shadow-sm ring-1 ring-black/5"
              style={{ backgroundColor: project.color }}
            />
            <h1 className="truncate text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              {project.name}
            </h1>
            <Badge tone="brand" className="shrink-0">
              {project.key}
            </Badge>
          </div>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Button
            variant="secondary"
            size="sm"
            className="flex-1 sm:flex-none"
            onClick={() => setActivityOpen((open) => !open)}
          >
            <History className="h-4 w-4" aria-hidden="true" />
            Activity
          </Button>

          <button
            type="button"
            onClick={() => setMembersOpen(true)}
            aria-label="Project members"
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 shadow-sm transition-all duration-200 hover:border-slate-400 hover:bg-slate-50 sm:flex-none"
          >
            <span className="flex -space-x-1.5">
              {project.members.slice(0, 3).map(({ user }) => (
                <Avatar key={user._id} name={user.name} size="sm" />
              ))}
            </span>
            <span className="truncate text-xs font-medium text-slate-600">
              Members ({project.members.length})
            </span>
          </button>
        </div>
      </header>

      <Suspense fallback={<BoardSkeleton />}>
        <Board project={project} initialTaskId={searchParams.get('task')} />
      </Suspense>

      {membersOpen ? (
        <AddMemberDialog project={project} onClose={() => setMembersOpen(false)} />
      ) : null}

      {activityOpen ? (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close activity"
            onClick={() => setActivityOpen(false)}
            className="absolute inset-0 h-full w-full bg-slate-900/30 backdrop-blur-sm animate-fade-in md:hidden"
          />
          <aside
            aria-label="Project activity"
            className="absolute right-0 top-0 flex h-full w-full max-w-sm flex-col border-l border-slate-200 bg-white shadow-2xl animate-slide-in-right"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <h2 className="section-title">Activity</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActivityOpen(false)}
                aria-label="Close activity"
              >
                Close
              </Button>
            </div>

            <div className="scroll-slim flex-1 overflow-y-auto p-4">
              {activity.length === 0 ? (
                <EmptyState
                  icon={UserPlus}
                  title="Nothing has happened yet"
                  description="Task changes and new members show up here."
                  className="border-0 bg-transparent px-2 py-8"
                />
              ) : (
                <ul className="space-y-4">
                  {activity.map((item) => (
                    <li key={item._id} className="flex gap-2.5">
                      <Avatar name={item.actor.name} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs leading-5 text-slate-700">
                          <span className="font-semibold text-slate-900">{item.actor.name}</span>{' '}
                          {describeActivity(item)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </Layout>
  );
}
