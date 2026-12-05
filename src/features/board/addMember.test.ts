import type { Project, User } from '@teamflow/shared';
import { configureStore } from '@reduxjs/toolkit';
import { AxiosError, type AxiosResponse } from 'axios';
import { afterEach, describe, expect, it } from 'vitest';

import { rootReducer } from '../../app/rootReducer';
import { api } from '../../lib/api';
import { addMember, fetchBoard } from './boardSlice';

function makeUser(name: string): User {
  return {
    _id: `user-${name.toLowerCase()}`,
    name,
    email: `${name.toLowerCase()}@test.dev`,
    createdAt: '2026-01-01T00:00:00.000Z',
  } as User;
}

function makeProject(members: Project['members']): Project {
  return {
    _id: 'project-1',
    orgId: 'org-1',
    name: 'Board',
    key: 'BRD',
    color: '#6366f1',
    createdBy: 'user-ada',
    createdAt: '2026-01-01T00:00:00.000Z',
    members,
  } as Project;
}

const owner = { user: makeUser('Ada'), role: 'owner' as const };

function makeStore() {
  const store = configureStore({ reducer: rootReducer });

  store.dispatch(
    fetchBoard.fulfilled(
      { columns: [], tasks: [], project: makeProject([owner]) },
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

describe('addMember', () => {
  it('replaces the board project so the invitee is assignable', async () => {
    const store = makeStore();
    const invited = { user: makeUser('Grace'), role: 'member' as const };

    let sent: unknown = null;
    api.defaults.adapter = async (config) => {
      sent = config.data ? JSON.parse(String(config.data)) : null;
      return {
        data: makeProject([owner, invited]),
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    const result = await store.dispatch(
      addMember({ projectId: 'project-1', email: 'grace@test.dev' }),
    );

    expect(result.type).toBe(addMember.fulfilled.type);
    expect(sent).toMatchObject({ email: 'grace@test.dev', role: 'member' });
    // The assignee picker reads state.board.project, which is the whole point.
    expect(store.getState().board.project?.members).toHaveLength(2);
  });

  it('reports an unknown email instead of silently doing nothing', async () => {
    const store = makeStore();

    api.defaults.adapter = async (config) => {
      throw new AxiosError(
        'Request failed with status code 404',
        'ERR_BAD_REQUEST',
        config,
        undefined,
        {
          data: { error: 'user_not_found', message: 'No account uses that email yet' },
          status: 404,
          statusText: 'Not Found',
          headers: {},
          config,
        } as AxiosResponse,
      );
    };

    const result = await store.dispatch(
      addMember({ projectId: 'project-1', email: 'nobody@test.dev' }),
    );

    expect(result.type).toBe(addMember.rejected.type);
    expect(result.payload).toEqual({
      code: 'user_not_found',
      message: 'No account uses that email yet',
    });
    expect(store.getState().board.project?.members).toHaveLength(1);
  });
});
