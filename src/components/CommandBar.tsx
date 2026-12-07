import type { BoardData, Priority, Project, Task, User } from '@teamflow/shared';
import { FolderKanban, Search, UserRound } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';

import { useAppDispatch, useAppSelector } from '../app/hooks';
import { extractApiError } from '../features/auth/authSlice';
import { fetchProjects } from '../features/projects/projectsSlice';
import { api } from '../lib/api';

const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'urgent'];

interface ParsedCommand {
  title: string;
  project: string | null;
  users: string[];
  priority: Priority | null;
  due: Date | null;
}

/** Parses `title #project @user !priority tomorrow`. */
function parseCommand(input: string): ParsedCommand {
  let project: string | null = null;
  let priority: Priority | null = null;
  let due: Date | null = null;
  const users: string[] = [];
  const words: string[] = [];

  for (const raw of input.trim().split(/\s+/)) {
    if (!raw) continue;

    const token = raw.toLowerCase();

    if (raw.startsWith('#') && raw.length > 1) {
      project = raw.slice(1);
      continue;
    }

    if (raw.startsWith('@') && raw.length > 1) {
      users.push(raw.slice(1));
      continue;
    }

    if (raw.startsWith('!') && PRIORITIES.includes(token.slice(1) as Priority)) {
      priority = token.slice(1) as Priority;
      continue;
    }

    if (token === 'tomorrow') {
      const base = new Date();
      due = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + 1));
      continue;
    }

    words.push(raw);
  }

  return { title: words.join(' '), project, users, priority, due };
}

function matchProject(projects: Project[], query: string | null): Project | null {
  if (!query) return null;

  const needle = query.toLowerCase().replace(/\s+/g, '');

  return (
    projects.find((project) => project.key.toLowerCase() === needle) ??
    projects.find((project) => project.name.toLowerCase().replace(/\s+/g, '') === needle) ??
    projects.find(
      (project) =>
        project.name.toLowerCase().includes(needle) || project.key.toLowerCase().includes(needle),
    ) ??
    null
  );
}

function membersOf(projects: Project[]): User[] {
  const seen = new Map<string, User>();
  for (const project of projects) {
    for (const member of project.members) seen.set(member.user._id, member.user);
  }
  return [...seen.values()];
}

export function CommandBar() {
  const dispatch = useAppDispatch();
  const projects = useAppSelector((state) => state.projects.items);
  const boardProject = useAppSelector((state) => state.board.project);

  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseCommand(value), [value]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }

      if (event.key === 'Escape') setOpen(false);
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;

    setError(null);
    if (projects.length === 0) void dispatch(fetchProjects());
    // Let the panel mount before focusing.
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [dispatch, open, projects.length]);

  const projectMatches = useMemo(() => {
    if (!parsed.project) return projects.slice(0, 4);

    const needle = parsed.project.toLowerCase();
    return projects
      .filter(
        (project) =>
          project.key.toLowerCase().includes(needle) || project.name.toLowerCase().includes(needle),
      )
      .slice(0, 6);
  }, [parsed.project, projects]);

  const userMatches = useMemo(() => {
    const all = membersOf(projects);
    const query = parsed.users[parsed.users.length - 1];

    if (!query) return [];
    return all.filter((user) => user.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6);
  }, [parsed.users, projects]);

  function applySuggestion(token: string): void {
    setValue((current) => {
      const parts = current.trimEnd().split(/\s+/).filter(Boolean);
      if (parts.length > 0 && /^[#@]/.test(parts[parts.length - 1] ?? '')) {
        parts[parts.length - 1] = token;
      } else {
        parts.push(token);
      }
      return `${parts.join(' ')} `;
    });
    inputRef.current?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (!parsed.title.trim()) {
      setError('Add a task title first');
      return;
    }

    const project = parsed.project
      ? matchProject(projects, parsed.project)
      : (boardProject ?? projects[0] ?? null);

    if (!project) {
      setError(
        parsed.project
          ? `No project matches #${parsed.project}`
          : 'Create a project before adding tasks',
      );
      return;
    }

    const pool = project.members.map((member) => member.user);
    const assignees: string[] = [];

    for (const query of parsed.users) {
      const match = pool.find((user) => user.name.toLowerCase().includes(query.toLowerCase()));

      if (!match) {
        setError(`No member of ${project.name} matches @${query}`);
        return;
      }

      if (!assignees.includes(match._id)) assignees.push(match._id);
    }

    setSubmitting(true);
    setError(null);

    try {
      const { data: board } = await api.get<BoardData>(`/projects/${project._id}/board`, {
        skipGlobalError: true,
      });
      const firstColumn = [...board.columns].sort((a, b) => a.rank.localeCompare(b.rank))[0];

      if (!firstColumn) {
        setError('That project has no columns yet');
        return;
      }

      await api.post<Task>(
        '/tasks',
        {
          projectId: project._id,
          columnId: firstColumn._id,
          title: parsed.title.trim(),
          assignees,
          priority: parsed.priority ?? 'medium',
          ...(parsed.due ? { dueDate: parsed.due.toISOString() } : {}),
        },
        { skipGlobalError: true },
      );

      setValue('');
      setOpen(false);
    } catch (submitError) {
      setError(extractApiError(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-900/40 p-4 pt-20 backdrop-blur-sm animate-fade-in sm:pt-28"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command bar"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-slide-up"
        onClick={(event) => event.stopPropagation()}
      >
        <form onSubmit={(event) => void handleSubmit(event)}>
          <div className="flex items-center gap-3 border-b border-slate-100 px-4">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              ref={inputRef}
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setError(null);
              }}
              placeholder="fix login #Realtime @Linus !high tomorrow"
              aria-label="Command"
              className="h-14 w-full bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400 md:text-sm"
            />
            <kbd className="hidden shrink-0 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 sm:block">
              Esc
            </kbd>
          </div>

          <div className="space-y-3 p-4">
            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
              >
                {error}
              </p>
            ) : null}

            <p className="truncate text-xs text-slate-500">
              {parsed.title ? (
                <span className="font-medium text-slate-800">{parsed.title}</span>
              ) : (
                'Title'
              )}
              {parsed.project ? ` · #${parsed.project}` : ''}
              {parsed.users.length > 0 ? ` · @${parsed.users.join(' @')}` : ''}
              {` · !${parsed.priority ?? 'medium'}`}
              {parsed.due ? ` · due ${parsed.due.toISOString().slice(0, 10)}` : ''}
            </p>

            {projectMatches.length > 0 || userMatches.length > 0 ? (
              <div className="space-y-3">
                {projectMatches.length > 0 ? (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Projects
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {projectMatches.map((project) => (
                        <button
                          key={project._id}
                          type="button"
                          onClick={() => applySuggestion(`#${project.key}`)}
                          className="inline-flex min-h-[34px] max-w-full items-center gap-1.5 rounded-full border border-slate-200 px-2.5 text-xs text-slate-600 transition-all duration-200 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                        >
                          <FolderKanban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {project.name} · {project.key}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {userMatches.length > 0 ? (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      People
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {userMatches.map((user) => (
                        <button
                          key={user._id}
                          type="button"
                          onClick={() => applySuggestion(`@${user.name.split(' ')[0]}`)}
                          className="inline-flex min-h-[34px] max-w-full items-center gap-1.5 rounded-full border border-slate-200 px-2.5 text-xs text-slate-600 transition-all duration-200 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                        >
                          <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{user.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 text-[11px] text-slate-500">
            <span className="truncate">#project · @person · !priority · tomorrow</span>
            <span className="font-medium text-slate-600">
              {submitting ? 'Creating…' : 'Enter to create · Esc to close'}
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}
