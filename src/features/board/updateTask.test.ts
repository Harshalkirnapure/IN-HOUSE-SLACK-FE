import type { Column, Project, Task } from '@teamflow/shared';
import { configureStore } from '@reduxjs/toolkit';
import { AxiosError, type AxiosResponse } from 'axios';
import { afterEach, describe, expect, it } from 'vitest';

import { rootReducer } from '../../app/rootReducer';
import { api } from '../../lib/api';
import { fetchBoard, selectAllTasks, updateTask } from './boardSlice';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    _id: 'task-1',
    project: 'project-1',
    column: 'column-1',
    title: 'Original',
    description: '',
    assignees: [],
    priority: 'medium',
    dueDate: null,
    labels: [],
    rank: 'a0',
    createdBy: 'user-1',
    version: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  } as Task;
}

const columns = [
  { _id: 'column-1', project: 'project-1', title: 'To Do', rank: 'a0' },
] as unknown as Column[];

function makeStore() {
  const store = configureStore({ reducer: rootReducer });

  store.dispatch(
    fetchBoard.fulfilled(
      {
        columns,
        tasks: [makeTask()],
        project: { _id: 'project-1', name: 'Board', key: 'BRD' } as Project,
      },
      'seed',
      'project-1',
    ),
  );

  return store;
}

const originalAdapter = api.defaults.adapter;

afterEach(() => {
  api.defaults.adapter = originalAdapter;
});

/** Reject the way axios does for a non-2xx response. */
function rejectWith(status: number, data: unknown): void {
  api.defaults.adapter = async (config) => {
    throw new AxiosError(
      `Request failed with status code ${status}`,
      'ERR_BAD_REQUEST',
      config,
      undefined,
      {
        data,
        status,
        statusText: status === 409 ? 'Conflict' : 'Bad Request',
        headers: {},
        config,
      } as AxiosResponse,
    );
  };
}

describe('updateTask', () => {
  it('sends the loaded version and stores the server copy on success', async () => {
    const store = makeStore();
    let sent: unknown = null;

    api.defaults.adapter = async (config) => {
      sent = config.data ? JSON.parse(String(config.data)) : null;
      return {
        data: makeTask({ title: 'Mine', version: 2 }),
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    const result = await store.dispatch(
      updateTask({ id: 'task-1', version: 1, patch: { title: 'Mine' } }),
    );

    expect(result.type).toBe(updateTask.fulfilled.type);
    expect(sent).toMatchObject({ title: 'Mine', version: 1 });

    const [task] = selectAllTasks(store.getState());
    expect(task.title).toBe('Mine');
    expect(task.version).toBe(2);
  });

  it('surfaces a conflict with the server copy instead of overwriting', async () => {
    const store = makeStore();
    const theirs = makeTask({ title: 'Theirs', version: 3 });
    rejectWith(409, {
      error: 'stale_version',
      message: 'Task changed since you loaded it',
      task: theirs,
    });

    const result = await store.dispatch(
      updateTask({ id: 'task-1', version: 1, patch: { title: 'Mine' } }),
    );

    expect(result.type).toBe(updateTask.rejected.type);
    // The modal reads the winning task from here to offer load-theirs/save-mine.
    expect(result.payload).toEqual({ kind: 'conflict', task: theirs });
    expect(selectAllTasks(store.getState())[0].title).toBe('Original');
  });

  it('reports other failures as a plain message', async () => {
    const store = makeStore();
    rejectWith(400, { error: 'bad_request', message: 'Invalid request' });

    const result = await store.dispatch(
      updateTask({ id: 'task-1', version: 1, patch: { title: 'Mine' } }),
    );

    expect(result.type).toBe(updateTask.rejected.type);
    expect(result.payload).toEqual({ kind: 'error', message: 'Invalid request' });
  });
});
