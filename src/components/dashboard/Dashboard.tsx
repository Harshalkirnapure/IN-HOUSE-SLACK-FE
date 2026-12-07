import type { BoardData, Project, ProjectAnalytics } from '@teamflow/shared';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { extractApiError } from '../../features/auth/authSlice';
import { fetchProjects } from '../../features/projects/projectsSlice';
import { api } from '../../lib/api';
import { EmptyState } from '../ui/EmptyState';
import { SkeletonCard, SkeletonRows } from '../ui/Skeleton';
import { MyTasksList, type MyTaskItem } from './MyTasksList';
import { StatCard } from './StatCard';

interface ProjectSnapshot {
  project: Project;
  board: BoardData;
  analytics: ProjectAnalytics;
}

const DONE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function DashboardView() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const { items: projects, status } = useAppSelector((state) => state.projects);

  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'idle') void dispatch(fetchProjects());
  }, [dispatch, status]);

  useEffect(() => {
    if (projects.length === 0) {
      setSnapshots([]);
      return;
    }

    let cancelled = false;
    setLoading(true);

    void Promise.all(
      projects.map(async (project) => {
        const [board, analytics] = await Promise.all([
          api.get<BoardData>(`/projects/${project._id}/board`, { skipGlobalError: true }),
          api.get<ProjectAnalytics>(`/projects/${project._id}/analytics`, {
            skipGlobalError: true,
          }),
        ]);

        return { project, board: board.data, analytics: analytics.data };
      }),
    )
      .then((result) => {
        if (cancelled) return;
        setSnapshots(result);
        setError(null);
        setLoading(false);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(extractApiError(loadError));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [projects]);

  const { myTasks, openCount, overdueCount, doneThisWeek } = useMemo(() => {
    const items: MyTaskItem[] = [];
    const weekAgo = Date.now() - DONE_WINDOW_MS;
    let doneRecently = 0;

    if (!user) {
      return { myTasks: items, openCount: 0, overdueCount: 0, doneThisWeek: 0 };
    }

    for (const snapshot of snapshots) {
      const columns = [...snapshot.board.columns].sort((a, b) => a.rank.localeCompare(b.rank));
      const doneColumnId = columns[columns.length - 1]?._id;

      for (const task of snapshot.board.tasks) {
        if (!task.assignees.some((assignee) => assignee._id === user._id)) continue;

        const done = task.column === doneColumnId;
        const overdue =
          !done && Boolean(task.dueDate) && new Date(task.dueDate as string).getTime() < Date.now();

        if (done && new Date(task.updatedAt).getTime() >= weekAgo) doneRecently += 1;

        items.push({
          taskId: task._id,
          title: task.title,
          projectId: snapshot.project._id,
          projectName: snapshot.project.name,
          dueDate: task.dueDate ?? null,
          priority: task.priority,
          done,
          overdue,
        });
      }
    }

    items.sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      const left = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY;
      const right = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY;
      return left - right;
    });

    return {
      myTasks: items,
      openCount: items.filter((item) => !item.done).length,
      overdueCount: items.filter((item) => item.overdue).length,
      doneThisWeek: doneRecently,
    };
  }, [snapshots, user]);

  const loadingTasks = loading && myTasks.length === 0;
  const loadingHealth = loading && snapshots.length === 0;

  return (
    <div className="space-y-6 md:space-y-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">Your work across every project.</p>
        </div>
        <p className="hidden items-center gap-1.5 text-xs text-slate-500 sm:flex">
          <kbd className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-medium text-slate-600 shadow-sm">
            Ctrl
          </kbd>
          <kbd className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-medium text-slate-600 shadow-sm">
            K
          </kbd>
          <span className="ml-1">to capture a task</span>
        </p>
      </header>

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 2xl:gap-6">
        <StatCard
          label="Open tasks"
          value={openCount}
          hint="Assigned to you"
          icon={ClipboardList}
        />
        <StatCard
          label="Overdue"
          value={overdueCount}
          hint="Past due date"
          tone="danger"
          icon={AlertTriangle}
        />
        <StatCard
          label="Done this week"
          value={doneThisWeek}
          hint="Last 7 days"
          tone="success"
          icon={CheckCircle2}
        />
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="section-title">My tasks</h2>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            {myTasks.length}
          </span>
        </div>
        {loadingTasks ? <SkeletonRows rows={4} /> : <MyTasksList items={myTasks} />}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="section-title">Board health</h2>
          {snapshots.length > 0 ? (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              {snapshots.length} project{snapshots.length === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>

        {loadingHealth ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3 2xl:gap-6">
            {Array.from({ length: 2 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : snapshots.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No boards to report on yet"
            description="Create a project and its column counts, overdue work and upcoming deadlines show up here."
            action={
              <Link
                to="/"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition-all duration-200 hover:border-slate-400 hover:bg-slate-50 sm:w-auto"
              >
                Go to projects
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3 2xl:gap-6">
            {snapshots.map(({ project, analytics }) => (
              <Link
                key={project._id}
                to={`/projects/${project._id}`}
                className="card-interactive block min-w-0 p-4 md:p-6"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0 rounded"
                    style={{ backgroundColor: project.color }}
                  />
                  <p className="truncate text-sm font-semibold text-slate-900">{project.name}</p>
                  <span className="ml-auto shrink-0 text-xs font-medium text-slate-400">
                    {project.key}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {analytics.perColumn.map((column) => (
                    <span
                      key={column.columnId}
                      className="max-w-full truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600"
                    >
                      {column.title}{' '}
                      <span className="font-semibold text-slate-900">{column.count}</span>
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-xs">
                  <span
                    className={
                      analytics.overdue > 0
                        ? 'inline-flex items-center gap-1 font-medium text-rose-600'
                        : 'inline-flex items-center gap-1 text-slate-500'
                    }
                  >
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    {analytics.overdue} overdue
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                    {analytics.upcoming} due in 7 days
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
