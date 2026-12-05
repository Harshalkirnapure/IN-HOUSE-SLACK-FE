import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from '../app/hooks';
import { Layout } from '../components/Layout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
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

  return (
    <Layout>
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <header className="mb-4 flex items-center justify-between">
            <h1 className="text-xl font-semibold tracking-tight">Your projects</h1>
            <span className="text-sm text-slate-500">{items.length}</span>
          </header>

          {error ? (
            <p
              role="alert"
              className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {error}
            </p>
          ) : null}

          {status === 'loading' || status === 'idle' ? (
            <p className="text-sm text-slate-500">Loading projects…</p>
          ) : null}

          {status === 'ready' && items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
              No projects yet. Create your first one on the right.
            </p>
          ) : null}

          <ul className="space-y-2">
            {items.map((project) => (
              <li key={project._id}>
                <Link
                  to={`/projects/${project._id}`}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm transition hover:border-brand-300"
                >
                  <span
                    aria-hidden="true"
                    className="h-8 w-8 shrink-0 rounded-lg"
                    style={{ backgroundColor: project.color }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">
                      {project.name}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {project.key} · {project.members.length} member
                      {project.members.length === 1 ? '' : 's'}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">New project</h2>
          <p className="mt-1 text-xs text-slate-500">
            Starts with To Do, In Progress and Done columns.
          </p>

          {formError ? (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {formError}
            </p>
          ) : null}

          <form className="mt-4 space-y-4" onSubmit={handleCreate} noValidate>
            <Input
              id="project-name"
              label="Name"
              value={name}
              onChange={(event) => handleNameChange(event.target.value)}
            />
            <div className="grid grid-cols-2 gap-4">
              <Input
                id="project-key"
                label="Key"
                value={key}
                maxLength={8}
                onChange={(event) => {
                  setKeyEdited(true);
                  setKey(event.target.value.toUpperCase());
                }}
              />
              <div className="space-y-1.5">
                <label htmlFor="project-color" className="block text-sm font-medium text-slate-700">
                  Color
                </label>
                <input
                  id="project-color"
                  type="color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  className="h-9 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                />
              </div>
            </div>

            <Button type="submit" className="w-full" loading={creating}>
              Create project
            </Button>
          </form>
        </section>
      </div>
    </Layout>
  );
}
