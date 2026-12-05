import type {
  BoardData,
  Column,
  PasswordResetGrant,
  PresencePayload,
  Priority,
  Project,
  Task,
} from '@teamflow/shared';
import { isAxiosError } from 'axios';
import {
  createAsyncThunk,
  createEntityAdapter,
  createSlice,
  type EntityState,
  type PayloadAction,
} from '@reduxjs/toolkit';

import type { RootState } from '../../app/store';
import { api } from '../../lib/api';
import { rankBetween } from '../../lib/rank';
import { extractApiError, toApiFailure, type ApiFailure } from '../auth/authSlice';

export const tasksAdapter = createEntityAdapter<Task, string>({
  selectId: (task) => task._id,
  sortComparer: (a, b) => a.rank.localeCompare(b.rank),
});

export type BoardStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface BoardState {
  projectId: string | null;
  project: Project | null;
  columns: Column[];
  tasks: EntityState<Task, string>;
  status: BoardStatus;
  error: string | null;
  toast: string | null;
  presence: string[];
}

const initialState: BoardState = {
  projectId: null,
  project: null,
  columns: [],
  tasks: tasksAdapter.getInitialState(),
  status: 'idle',
  error: null,
  toast: null,
  presence: [],
};

export const fetchBoard = createAsyncThunk<
  BoardData & { project: Project },
  string,
  { rejectValue: string }
>('board/fetch', async (projectId, { rejectWithValue }) => {
  try {
    const [board, project] = await Promise.all([
      api.get<BoardData>(`/projects/${projectId}/board`, { skipGlobalError: true }),
      api.get<Project>(`/projects/${projectId}`, { skipGlobalError: true }),
    ]);

    return { ...board.data, project: project.data };
  } catch (error) {
    return rejectWithValue(extractApiError(error));
  }
});

export interface CreateTaskArgs {
  projectId: string;
  columnId: string;
  title: string;
  description?: string;
  priority?: Priority;
  dueDate?: string | null;
  labels?: string[];
  assignees?: string[];
}

export interface TaskPatch {
  title?: string;
  description?: string;
  priority?: Priority;
  dueDate?: string | null;
  labels?: string[];
  assignees?: string[];
}

export interface AddMemberArgs {
  projectId: string;
  email: string;
  role?: 'admin' | 'member';
}

/**
 * Invite an existing account. The board's project owns the member list, so the
 * response replaces it here and the assignee picker updates without a reload.
 */
export const addMember = createAsyncThunk<Project, AddMemberArgs, { rejectValue: ApiFailure }>(
  'board/addMember',
  async ({ projectId, email, role = 'member' }, { rejectWithValue }) => {
    try {
      const { data } = await api.post<Project>(
        `/projects/${projectId}/members`,
        { email, role },
        { skipGlobalError: true },
      );
      return data;
    } catch (error) {
      return rejectWithValue(toApiFailure(error));
    }
  },
);

export interface IssuePasswordResetArgs {
  projectId: string;
  userId: string;
}

/**
 * Asks the server for a one-time reset token for a member. The token comes back
 * exactly once; the caller must show it before the dialog closes.
 */
export const issuePasswordReset = createAsyncThunk<
  PasswordResetGrant,
  IssuePasswordResetArgs,
  { rejectValue: ApiFailure }
>('board/issuePasswordReset', async ({ projectId, userId }, { rejectWithValue }) => {
  try {
    const { data } = await api.post<PasswordResetGrant>(
      `/projects/${projectId}/members/${userId}/reset-password`,
      undefined,
      { skipGlobalError: true },
    );
    return data;
  } catch (error) {
    return rejectWithValue(toApiFailure(error));
  }
});

export interface UpdateTaskArgs {
  id: string;
  patch: TaskPatch;
  /** The version the caller loaded; the server 409s if the task has moved on. */
  version: number;
}

/**
 * A conflicting edit carries the server's current task, so the modal can offer
 * to load it or to save on top of it; everything else is just a message.
 */
export type UpdateTaskFailure =
  { kind: 'conflict'; task: Task } | { kind: 'error'; message: string };

export const createTask = createAsyncThunk<Task, CreateTaskArgs, { rejectValue: string }>(
  'board/createTask',
  async (args, { rejectWithValue }) => {
    try {
      const { data } = await api.post<Task>('/tasks', args, { skipGlobalError: true });
      return data;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

export const updateTask = createAsyncThunk<
  Task,
  UpdateTaskArgs,
  { rejectValue: UpdateTaskFailure }
>('board/updateTask', async ({ id, patch, version }, { rejectWithValue }) => {
  try {
    const { data } = await api.patch<Task>(
      `/tasks/${id}`,
      { ...patch, version },
      { skipGlobalError: true },
    );
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 409) {
      const current = (error.response.data as { task?: Task }).task;

      if (current) return rejectWithValue({ kind: 'conflict', task: current });
    }

    return rejectWithValue({ kind: 'error', message: extractApiError(error) });
  }
});

export const deleteTask = createAsyncThunk<string, string, { rejectValue: string }>(
  'board/deleteTask',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/tasks/${id}`, { skipGlobalError: true });
      return id;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

export interface MovePrev {
  taskId: string;
  columnId: string;
  rank: string;
}

export interface MoveTaskArgs {
  taskId: string;
  columnId: string;
  beforeId: string | null;
  afterId: string | null;
  prev: MovePrev;
}

/**
 * A drag that lost a race carries the placement the card actually has; the
 * caller adopts it instead of treating the drop as a failure.
 */
export type MoveTaskFailure = { kind: 'stale'; task: Task } | { kind: 'error'; message: string };

/**
 * Optimistically applies the move, then replaces the rank with the server's
 * authoritative value. A failed request rolls the card back to `prev`; a stale
 * drag adopts wherever the card ended up.
 */
export const moveTask = createAsyncThunk<
  { task: Task | null },
  MoveTaskArgs,
  { state: RootState; rejectValue: MoveTaskFailure }
>('board/moveTask', async (args, { dispatch, getState, rejectWithValue }) => {
  const entities = getState().board.tasks.entities;
  const beforeRank = args.beforeId ? (entities[args.beforeId]?.rank ?? null) : null;
  const afterRank = args.afterId ? (entities[args.afterId]?.rank ?? null) : null;

  dispatch(
    taskMovedLocal({
      taskId: args.taskId,
      columnId: args.columnId,
      rank: rankBetween(beforeRank, afterRank),
    }),
  );

  try {
    const { data } = await api.patch<{ task?: Task; skipped?: boolean }>(
      `/tasks/${args.taskId}/move`,
      {
        columnId: args.columnId,
        beforeId: args.beforeId,
        afterId: args.afterId,
        clientMutationId: crypto.randomUUID(),
      },
      { skipGlobalError: true },
    );

    // A duplicate mutation is already applied server-side; keep optimistic state.
    return { task: data.task ?? null };
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 409) {
      const current = (error.response.data as { task?: Task }).task;

      if (current) {
        // Someone else moved the card: show where it actually is, and let the
        // reorder animator settle it there rather than back in the old column.
        dispatch(taskMoved(current));
        return rejectWithValue({ kind: 'stale', task: current });
      }
    }

    dispatch(taskMovedLocal(args.prev));
    return rejectWithValue({ kind: 'error', message: extractApiError(error) });
  }
});

const boardSlice = createSlice({
  name: 'board',
  initialState,
  reducers: {
    taskCreated(state, action: PayloadAction<Task>) {
      tasksAdapter.upsertOne(state.tasks, action.payload);
    },
    taskUpdated(state, action: PayloadAction<Task>) {
      tasksAdapter.upsertOne(state.tasks, action.payload);
    },
    taskMoved(state, action: PayloadAction<Task>) {
      tasksAdapter.upsertOne(state.tasks, action.payload);
    },
    taskDeleted(state, action: PayloadAction<string>) {
      tasksAdapter.removeOne(state.tasks, action.payload);
    },
    taskMovedLocal(
      state,
      action: PayloadAction<{ taskId: string; columnId: string; rank: string }>,
    ) {
      tasksAdapter.updateOne(state.tasks, {
        id: action.payload.taskId,
        changes: { column: action.payload.columnId, rank: action.payload.rank },
      });
    },
    clearToast(state) {
      state.toast = null;
    },
    presenceChanged(state, action: PayloadAction<PresencePayload>) {
      state.presence = action.payload.online;
    },
    /** A role change, invite or removal, applied to the list on this board. */
    membersChanged(state, action: PayloadAction<Project>) {
      if (state.project && state.project._id === action.payload._id) {
        state.project = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBoard.pending, (state, action) => {
        state.status = 'loading';
        state.error = null;
        state.projectId = action.meta.arg;
      })
      .addCase(fetchBoard.fulfilled, (state, action) => {
        state.status = 'ready';
        state.projectId = action.payload.project._id;
        state.project = action.payload.project;
        state.columns = action.payload.columns;
        tasksAdapter.setAll(state.tasks, action.payload.tasks);
      })
      .addCase(fetchBoard.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload ?? 'Could not load the board';
      })
      .addCase(createTask.fulfilled, (state, action) => {
        tasksAdapter.upsertOne(state.tasks, action.payload);
      })
      .addCase(updateTask.fulfilled, (state, action) => {
        tasksAdapter.upsertOne(state.tasks, action.payload);
      })
      .addCase(deleteTask.fulfilled, (state, action) => {
        tasksAdapter.removeOne(state.tasks, action.payload);
      })
      .addCase(moveTask.fulfilled, (state, action) => {
        if (action.payload.task) {
          tasksAdapter.upsertOne(state.tasks, action.payload.task);
        }
      })
      .addCase(moveTask.rejected, (state, action) => {
        // A stale drag is not an error: the card is already where it belongs.
        state.toast =
          action.payload?.kind === 'error'
            ? action.payload.message
            : 'That card moved — showing its latest position';
      })
      // A new member must show up in the assignee picker without a reload.
      .addCase(addMember.fulfilled, (state, action) => {
        if (state.project && state.project._id === action.payload._id) {
          state.project = action.payload;
        }
      });
  },
});

export const {
  taskCreated,
  taskUpdated,
  taskMoved,
  taskDeleted,
  taskMovedLocal,
  clearToast,
  presenceChanged,
  membersChanged,
} = boardSlice.actions;
export const boardReducer = boardSlice.reducer;

export const { selectAll: selectAllTasks, selectById: selectTaskById } = tasksAdapter.getSelectors<{
  board: BoardState;
}>((state) => state.board.tasks);
