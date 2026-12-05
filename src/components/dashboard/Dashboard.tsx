import type { BoardData, Project, ProjectAnalytics } from '@teamflow/shared';
import { useEffect, useMemo, useState } from 'react';

import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { extractApiError } from '../../features/auth/authSlice';
import { fetchProjects } from '../../features/projects/projectsSlice';
import { api } from '../../lib/api';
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

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Your work across every project. Press ⌘K to capture a task.
        </p>
      </header>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Open tasks" value={openCount} hint="Assigned to you" />
        <StatCard label="Overdue" value={overdueCount} hint="Past due date" tone="danger" />
        <StatCard label="Done this week" value={doneThisWeek} hint="Last 7 days" tone="success" />
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-slate-900">My tasks</h2>
        {loading && myTasks.length === 0 ? (
          <p className="text-sm text-slate-500">Loading your tasks…</p>
        ) : (
          <MyTasksList items={myTasks} />
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Board health</h2>

        {snapshots.length === 0 ? (
          <p className="text-sm text-slate-500">
            {status === 'ready' ? 'Create a project to see its board health.' : 'Loading projects…'}
          </p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {snapshots.map(({ project, analytics }) => (
              <div
                key={project._id}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
              >
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 rounded"
                    style={{ backgroundColor: project.color }}
                  />
                  <p className="text-sm font-medium text-slate-900">{project.name}</p>
                  <span className="text-xs text-slate-400">{project.key}</span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {analytics.perColumn.map((column) => (
                    <span
                      key={column.columnId}
                      className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
                    >
                      {column.title} <span className="font-semibold">{column.count}</span>
                    </span>
                  ))}
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  {analytics.overdue} overdue · {analytics.upcoming} due in 7 days
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
