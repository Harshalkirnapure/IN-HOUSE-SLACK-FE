import type { Activity } from '@teamflow/shared';
import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { api } from '../../lib/api';
import { extractApiError } from '../auth/authSlice';

export type ActivityStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ActivityState {
  byProject: Record<string, Activity[]>;
  status: ActivityStatus;
  error: string | null;
}

const initialState: ActivityState = {
  byProject: {},
  status: 'idle',
  error: null,
};

const FEED_LIMIT = 50;

export const fetchActivity = createAsyncThunk<
  Activity[],
  { projectId: string; limit?: number },
  { rejectValue: string }
>('activity/fetch', async ({ projectId, limit = FEED_LIMIT }, { rejectWithValue }) => {
  try {
    const { data } = await api.get<Activity[]>(`/projects/${projectId}/activity`, {
      params: { limit },
      skipGlobalError: true,
    });
    return data;
  } catch (error) {
    return rejectWithValue(extractApiError(error));
  }
});

const activitySlice = createSlice({
  name: 'activity',
  initialState,
  reducers: {
    activityPrepended(state, action: PayloadAction<Activity>) {
      const { project } = action.payload;
      const current = state.byProject[project] ?? [];
      if (current.some((item) => item._id === action.payload._id)) return;
      state.byProject[project] = [action.payload, ...current].slice(0, FEED_LIMIT);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchActivity.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchActivity.fulfilled, (state, action) => {
        state.status = 'ready';
        state.byProject[action.meta.arg.projectId] = action.payload;
      })
      .addCase(fetchActivity.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload ?? 'Could not load activity';
      });
  },
});

export const { activityPrepended } = activitySlice.actions;
export const activityReducer = activitySlice.reducer;
