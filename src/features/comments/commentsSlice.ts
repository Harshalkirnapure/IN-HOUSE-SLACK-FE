import type { Comment, TypingPayload } from '@teamflow/shared';
import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { api } from '../../lib/api';
import { extractApiError } from '../auth/authSlice';

export type CommentsStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CommentsState {
  /** taskId → comments, oldest first. */
  byTask: Record<string, Comment[]>;
  status: CommentsStatus;
  error: string | null;
  /** taskId → userIds currently typing a comment. */
  typing: Record<string, string[]>;
}

const initialState: CommentsState = {
  byTask: {},
  status: 'idle',
  error: null,
  typing: {},
};

export const fetchComments = createAsyncThunk<Comment[], string, { rejectValue: string }>(
  'comments/fetch',
  async (taskId, { rejectWithValue }) => {
    try {
      const { data } = await api.get<Comment[]>(`/tasks/${taskId}/comments`, {
        skipGlobalError: true,
      });
      return data;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

export interface AddCommentArgs {
  taskId: string;
  body: string;
  mentions?: string[];
}

export const addComment = createAsyncThunk<Comment, AddCommentArgs, { rejectValue: string }>(
  'comments/add',
  async ({ taskId, body, mentions = [] }, { rejectWithValue }) => {
    try {
      const { data } = await api.post<Comment>(
        `/tasks/${taskId}/comments`,
        { body, mentions },
        { skipGlobalError: true },
      );
      return data;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

function appendUnique(list: Comment[] | undefined, comment: Comment): Comment[] {
  const current = list ?? [];
  if (current.some((item) => item._id === comment._id)) return current;
  return [...current, comment];
}

const commentsSlice = createSlice({
  name: 'comments',
  initialState,
  reducers: {
    commentAdded(state, action: PayloadAction<Comment>) {
      state.byTask[action.payload.task] = appendUnique(
        state.byTask[action.payload.task],
        action.payload,
      );
    },
    typingChanged(state, action: PayloadAction<TypingPayload>) {
      const { taskId, userId, typing } = action.payload;
      const users = new Set(state.typing[taskId] ?? []);
      if (typing) users.add(userId);
      else users.delete(userId);
      state.typing[taskId] = [...users];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchComments.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchComments.fulfilled, (state, action) => {
        state.status = 'ready';
        state.byTask[action.meta.arg] = action.payload;
      })
      .addCase(fetchComments.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload ?? 'Could not load comments';
      })
      .addCase(addComment.fulfilled, (state, action) => {
        state.byTask[action.payload.task] = appendUnique(
          state.byTask[action.payload.task],
          action.payload,
        );
      })
      .addCase(addComment.rejected, (state, action) => {
        state.error = action.payload ?? 'Could not post the comment';
      });
  },
});

export const { commentAdded, typingChanged } = commentsSlice.actions;
export const commentsReducer = commentsSlice.reducer;
