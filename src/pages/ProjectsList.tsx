import { AlertCircle, ArrowUpRight, FolderKanban, Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from '../app/hooks';
import { Layout } from '../components/Layout';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { SkeletonCard } from '../components/ui/Skeleton';
import { createProject, fetchProjects } from '../features/projects/projectsSlice';

export default function ProjectsList() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { items, status, error, creating } = useAppSelector((state) => state.projects);

  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [keyEdited, setKeyEdited] = useState(false);
  const [color, setColor] = useState('#6366f1');
  const [formError, setFormError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(fetchProjects());
    }
  }, [dispatch, status]);

  function handleNameChange(value: string): void {
    setName(value);
    if (!keyEdited) {
      setKey(
        value
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 4),
      );
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (name.trim().length < 2) {
      setFormError('Project name needs at least 2 characters');
      return;
    }

    if (key.trim().length < 2) {
      setFormError('Key needs at least 2 characters');
      return;
    }

    setFormError(null);

    try {
      const project = await dispatch(
        createProject({ name: name.trim(), key: key.trim().toUpperCase(), color }),
      ).unwrap();
      navigate(`/projects/${project._id}`);
    } catch (createError) {
      setFormError(typeof createError === 'string' ? createError : 'Could not create the project');
    }
  }

  const loading = status === 'loading' || status === 'idle';

  return (
    <Layout>
      <div className="space-y-6 md:space-y-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Your projects
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
              <span>Boards your team shares.</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                {items.length} total
              </span>
            </p>
          </div>

          <Button
            className="w-full shrink-0 sm:w-auto"
            onClick={() => {
              setFormError(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New project
          </Button>
        </header>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{error}</span>
          </p>
        ) : null}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 2xl:gap-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            description="Create your first project to get a board with To Do, In Progress and Done columns."
            action={
              <Button
                className="w-full sm:w-auto"
                onClick={() => {
                  setFormError(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create a project
              </Button>
            }
          />
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 2xl:gap-6">
            {items.map((project) => (
              <li key={project._id} className="min-w-0">
                <Link
                  to={`/projects/${project._id}`}
                  className="card-interactive group flex h-full flex-col overflow-hidden p-4 md:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      aria-hidden="true"
                      className="h-11 w-11 shrink-0 rounded-xl shadow-sm ring-1 ring-black/5"
                      style={{ backgroundColor: project.color }}
                    />
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-slate-400 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-600"
                      aria-hidden="true"
                    />
                  </div>

                  <h2 className="mt-4 truncate text-base font-semibold text-slate-900 md:text-lg">
                    {project.name}
                  </h2>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {project.key} · {project.members.length} member
                    {project.members.length === 1 ? '' : 's'}
                  </p>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-5">
                    <span className="flex -space-x-2">
                      {project.members.slice(0, 4).map(({ user }) => (
                        <Avatar key={user._id} name={user.name} size="sm" />
                      ))}
                    </span>
                    <span className="text-xs font-medium text-slate-500 transition-colors duration-200 group-hover:text-brand-600">
                      Open board
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {formOpen ? (
        <Modal
          labelledBy="new-project-title"
          maxWidth="max-w-lg"
          onClose={() => setFormOpen(false)}
        >
          <h2 id="new-project-title" className="pr-10 text-lg font-semibold tracking-tight">
            New project
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Starts with To Do, In Progress and Done columns.
          </p>

          {formError ? (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">{formError}</span>
            </p>
          ) : null}

          <form className="mt-5 space-y-4" onSubmit={handleCreate} noValidate>
            <Input
              id="project-name"
              label="Name"
              placeholder="Website redesign"
              value={name}
              onChange={(event) => handleNameChange(event.target.value)}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="project-key"
                label="Key"
                value={key}
                maxLength={8}
                hint="Short prefix, e.g. WEB"
                onChange={(event) => {
                  setKeyEdited(true);
                  setKey(event.target.value.toUpperCase());
                }}
              />
              <div className="space-y-1.5">
                <label htmlFor="project-color" className="field-label">
                  Colour
                </label>
                <input
                  id="project-color"
                  type="color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  className="h-[44px] w-full cursor-pointer rounded-xl border border-slate-300 bg-white p-1 shadow-sm transition-all duration-200 focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                className="w-full sm:w-auto"
                onClick={() => setFormOpen(false)}
                disabled={creating}
              >
                Cancel
              </Button>
              <Button type="submit" className="w-full sm:w-auto" loading={creating}>
                Create project
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </Layout>
  );
}
