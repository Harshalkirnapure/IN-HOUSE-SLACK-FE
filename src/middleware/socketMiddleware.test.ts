import type { Column, Project, Task } from '@teamflow/shared';
import { configureStore, type Middleware } from '@reduxjs/toolkit';
import type { Socket } from 'socket.io-client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { rootReducer } from '../app/rootReducer';
import { api } from '../lib/api';
import { fetchBoard, selectAllTasks } from '../features/board/boardSlice';
import { createSocketMiddleware } from './socketMiddleware';

const SELF = 'self-socket';

/** Minimal stand-in for a socket: tests drive inbound events by hand. */
class FakeSocket {
  id = SELF;

  /** Every outbound emit, so tests can assert what the client sent. */
  readonly emitted: unknown[][] = [];

  private handlers = new Map<string, Set<(payload: unknown) => void>>();

  on(event: string, handler: (payload: unknown) => void): this {
    const handlers = this.handlers.get(event) ?? new Set();
    handlers.add(handler);
    this.handlers.set(event, handlers);
    return this;
  }

  off(event: string, handler: (payload: unknown) => void): this {
    this.handlers.get(event)?.delete(handler);
    return this;
  }

  emit(...args: unknown[]): this {
    this.emitted.push(args);
    return this;
  }

  /** Delivers a server event to whatever the middleware registered. */
  receive(event: string, payload?: unknown): void {
    for (const handler of this.handlers.get(event) ?? []) handler(payload);
  }
}

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    _id: 'task-1',
    project: 'project-1',
    column: 'column-1',
    title: 'Remote change',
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

function makeStore(onDispatch?: (action: unknown) => void) {
  const socket = new FakeSocket();

  // Sits outside the socket middleware, so it sees everything they dispatch,
  // including the thunks and their resulting actions.
  const recorder: Middleware = () => (next) => (action) => {
    onDispatch?.(action);
    return next(action);
  };

  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(
        recorder,
        createSocketMiddleware(socket as unknown as Socket) as Middleware,
      ),
  });

  return { socket, store };
}

const columns = [
  { _id: 'column-1', project: 'project-1', title: 'To Do', rank: 'a0' },
] as unknown as Column[];

const originalAdapter = api.defaults.adapter;

afterEach(() => {
  api.defaults.adapter = originalAdapter;
});

/** Answers the board refetch a reconnect triggers: board first, then project. */
function stubBoardRefetch(): void {
  api.defaults.adapter = async (config) => ({
    data: config.url?.endsWith('/board')
      ? { columns, tasks: [makeTask()] }
      : ({ _id: 'project-1', name: 'Board', key: 'BRD' } as Project),
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  });
}

describe('socket middleware', () => {
  it('ignores a task event that this tab originated', () => {
    const { socket, store } = makeStore();

    socket.receive('task:created', { task: makeTask(), originSocketId: SELF });

    expect(selectAllTasks(store.getState())).toHaveLength(0);
  });

  it('ignores its own move echo', () => {
    const { socket, store } = makeStore();

    socket.receive('task:moved', {
      task: makeTask({ column: 'column-2', rank: 'a5' }),
      originSocketId: SELF,
    });

    expect(selectAllTasks(store.getState())).toHaveLength(0);
  });

  it("applies another tab's event", () => {
    const { socket, store } = makeStore();

    socket.receive('task:created', {
      task: makeTask({ title: 'From another tab' }),
      originSocketId: 'other-socket',
    });

    const tasks = selectAllTasks(store.getState());
    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toBe('From another tab');
  });

  it('applies events that carry no origin socket at all', () => {
    const { socket, store } = makeStore();

    // Activity payloads never identify a socket, so the filter must not drop them.
    socket.receive('activity:new', {
      activity: {
        _id: 'activity-1',
        project: 'project-1',
        actor: { _id: 'user-1', name: 'Ada' },
        verb: 'created',
        target: { type: 'task', id: 'task-1' },
        meta: { title: 'Remote change' },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });

    expect(store.getState().activity.byProject['project-1']).toHaveLength(1);
  });
});

describe('socket middleware reconnect', () => {
  it('re-joins the open project and refetches the board', async () => {
    const dispatchSpy = vi.fn();
    const { socket, store } = makeStore(dispatchSpy);

    // Seed an open board the way a successful first load would.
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
    dispatchSpy.mockClear();
    stubBoardRefetch();

    // socket.io fires this after every reconnect, including the first.
    socket.receive('connect');

    expect(socket.emitted).toEqual([['project:join', 'project-1']]);
    // The refetch thunk ran for the open project, not just a re-join.
    expect(dispatchSpy.mock.calls[0]?.[0]).toMatchObject({
      type: fetchBoard.pending.type,
      meta: { arg: 'project-1' },
    });

    await vi.waitFor(() => {
      const types = dispatchSpy.mock.calls.map(([action]) =>
        typeof action === 'object' && action !== null
          ? (action as { type?: string }).type
          : undefined,
      );
      expect(types).toContain(fetchBoard.fulfilled.type);
    });

    // A fetch that succeeded proves the request went out for the open project.
    expect(store.getState().board.projectId).toBe('project-1');
    expect(store.getState().board.status).toBe('ready');
  });

  it('does nothing on connect when no project is open', () => {
    const dispatchSpy = vi.fn();
    const { socket, store } = makeStore(dispatchSpy);

    socket.receive('connect');

    expect(socket.emitted).toEqual([]);
    expect(dispatchSpy).not.toHaveBeenCalled();
    expect(store.getState().board.projectId).toBeNull();
  });
});
