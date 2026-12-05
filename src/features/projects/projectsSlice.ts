import type { Project, ProjectCreateInput } from '@teamflow/shared';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import { api } from '../../lib/api';
import { extractApiError } from '../auth/authSlice';

export type ProjectsStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ProjectsState {
  items: Project[];
  status: ProjectsStatus;
  creating: boolean;
  error: string | null;
}

const initialState: ProjectsState = {
  items: [],
  status: 'idle',
  creating: false,
  error: null,
};

export const fetchProjects = createAsyncThunk<Project[], void, { rejectValue: string }>(
  'projects/fetch',
  async (_arg, { rejectWithValue }) => {
    try {
      const { data } = await api.get<Project[]>('/projects', { skipGlobalError: true });
      return data;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

export const createProject = createAsyncThunk<Project, ProjectCreateInput, { rejectValue: string }>(
  'projects/create',
  async (input, { rejectWithValue }) => {
    try {
      const { data } = await api.post<Project>('/projects', input, { skipGlobalError: true });
      return data;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

const projectsSlice = createSlice({
  name: 'projects',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.status = 'ready';
        state.items = action.payload;
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload ?? 'Could not load projects';
      })
      .addCase(createProject.pending, (state) => {
        state.creating = true;
        state.error = null;
      })
      .addCase(createProject.fulfilled, (state, action) => {
        state.creating = false;
        state.items.unshift(action.payload);
      })
      .addCase(createProject.rejected, (state, action) => {
        state.creating = false;
        state.error = action.payload ?? 'Could not create the project';
      });
  },
});

export const projectsReducer = projectsSlice.reducer;
