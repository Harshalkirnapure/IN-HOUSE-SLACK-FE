import type { Column, Project, Task } from '@teamflow/shared';
import { configureStore } from '@reduxjs/toolkit';
import { AxiosError, type AxiosResponse } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { rootReducer } from '../../app/rootReducer';
import { api } from '../../lib/api';
import { fetchBoard, moveTask, selectAllTasks, updateTask } from './boardSlice';

function makeTask(): Task {
  return {
    _id: 'task-1',
    project: 'project-1',
    column: 'column-1',
    title: 'Draggable',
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
  } as Task;
}

const columns = [
  { _id: 'column-1', project: 'project-1', title: 'To Do', rank: 'a0' },
  { _id: 'column-2', project: 'project-1', title: 'In Progress', rank: 'a1' },
  { _id: 'column-3', project: 'project-1', title: 'Done', rank: 'a2' },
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

describe('moveTask', () => {
  it('restores the previous column and rank when the server rejects the move', async () => {
    const store = makeStore();

    // Hold the request open so the optimistic state can be observed.
    let failRequest: (() => void) | null = null;
    api.defaults.adapter = () =>
      new Promise((_resolve, reject) => {
        failRequest = () => reject(new AxiosError('Network Error', 'ERR_NETWORK'));
      });

    const pending = store.dispatch(
      moveTask({
        taskId: 'task-1',
        columnId: 'column-2',
        beforeId: null,
        afterId: null,
        prev: { taskId: 'task-1', columnId: 'column-1', rank: 'a0' },
      }),
    );

    // Optimistic update landed before the response.
    expect(selectAllTasks(store.getState())[0].column).toBe('column-2');

    await vi.waitFor(() => expect(failRequest).not.toBeNull());
    // Still on the optimistic column while the request hangs.
    expect(selectAllTasks(store.getState())[0].column).toBe('column-2');

    failRequest!();
    const result = await pending;

    expect(result.type).toBe(moveTask.rejected.type);

    const [task] = selectAllTasks(store.getState());
    expect(task.column).toBe('column-1');
    expect(task.rank).toBe('a0');
    // A rollback must not touch the version: nothing was written server-side.
    expect(task.version).toBe(1);
  });

  it('keeps the server rank when the move is accepted', async () => {
    const store = makeStore();

    api.defaults.adapter = async (config) => ({
      data: {
        task: { ...makeTask(), column: 'column-2', rank: 'a7', version: 2 },
        prev: { columnId: 'column-1', rank: 'a0' },
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    });

    const result = await store.dispatch(
      moveTask({
        taskId: 'task-1',
        columnId: 'column-2',
        beforeId: null,
        afterId: null,
        prev: { taskId: 'task-1', columnId: 'column-1', rank: 'a0' },
      }),
    );

    expect(result.type).toBe(moveTask.fulfilled.type);

    const [task] = selectAllTasks(store.getState());
    expect(task.column).toBe('column-2');
    // The server's authoritative rank wins over the optimistic one.
    expect(task.rank).toBe('a7');
    // The move response also carries the bumped version, which the upsert keeps.
    expect(task.version).toBe(2);
  });

  it("adopts the server's column and rank when the drag is stale", async () => {
    const store = makeStore();
    const elsewhere = {
      ...makeTask(),
      column: 'column-3',
      rank: 'b1',
      version: 4,
      title: 'Moved by a teammate',
    };

    api.defaults.adapter = async (config) => {
      throw new AxiosError(
        'Request failed with status code 409',
        'ERR_BAD_REQUEST',
        config,
        undefined,
        {
          data: {
            error: 'stale_move',
            message: 'The card moved while you were dragging it',
            task: elsewhere,
          },
          status: 409,
          statusText: 'Conflict',
          headers: {},
          config,
        } as AxiosResponse,
      );
    };

    const result = await store.dispatch(
      moveTask({
        taskId: 'task-1',
        columnId: 'column-2',
        beforeId: null,
        afterId: null,
        prev: { taskId: 'task-1', columnId: 'column-1', rank: 'a0' },
      }),
    );

    expect(result.type).toBe(moveTask.rejected.type);
    expect(result.payload).toMatchObject({ kind: 'stale' });

    const [task] = selectAllTasks(store.getState());
    // Not the dropped column, and not the pre-drag column either.
    expect(task.column).toBe('column-3');
    expect(task.rank).toBe('b1');
    expect(task.version).toBe(4);

    // A stale drop is a notice, not an error banner.
    expect(store.getState().board.toast).toBe('That card moved — showing its latest position');
  });

  it('lets an edit follow a drag without a conflict', async () => {
    const store = makeStore();

    api.defaults.adapter = async (config) => ({
      data: {
        task: { ...makeTask(), column: 'column-2', rank: 'a7', version: 2 },
        prev: { columnId: 'column-1', rank: 'a0' },
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    });

    await store.dispatch(
      moveTask({
        taskId: 'task-1',
        columnId: 'column-2',
        beforeId: null,
        afterId: null,
        prev: { taskId: 'task-1', columnId: 'column-1', rank: 'a0' },
      }),
    );

    // What the modal would send if reopened straight after the drop.
    let sentVersion: unknown = null;
    api.defaults.adapter = async (config) => {
      sentVersion = config.data ? JSON.parse(String(config.data)).version : null;
      return {
        data: { ...makeTask(), column: 'column-2', rank: 'a7', title: 'Retitled', version: 3 },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    const result = await store.dispatch(
      updateTask({
        id: 'task-1',
        version: selectAllTasks(store.getState())[0].version,
        patch: { title: 'Retitled' },
      }),
    );

    expect(sentVersion).toBe(2);
    expect(result.type).toBe(updateTask.fulfilled.type);
    expect(selectAllTasks(store.getState())[0].title).toBe('Retitled');
  });
});
