import axios from 'axios';

import type { AuthResponse, LoginInput, RegisterInput, User } from '@teamflow/shared';
import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { api } from '../../lib/api';

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  status: AuthStatus;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  accessToken: null,
  status: 'idle',
  error: null,
};

/** Turn an axios/unknown failure into a message the UI can show. */
export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
    if (error.code === 'ERR_NETWORK') return 'Cannot reach the server';
    return error.message;
  }

  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

/** A failure the UI can branch on: `code` for decisions, `message` for display. */
export interface ApiFailure {
  code: string | null;
  message: string;
}

/** The machine-readable `error` the server sends next to its message. */
export function apiErrorCode(error: unknown): string | null {
  if (!axios.isAxiosError(error)) return null;

  const data = error.response?.data as { error?: unknown } | undefined;
  return typeof data?.error === 'string' ? data.error : null;
}

/** Keep the code so callers need not match the message text to know why. */
export function toApiFailure(error: unknown): ApiFailure {
  return { code: apiErrorCode(error), message: extractApiError(error) };
}

export const loginUser = createAsyncThunk<AuthResponse, LoginInput, { rejectValue: string }>(
  'auth/login',
  async (input, { rejectWithValue }) => {
    try {
      const { data } = await api.post<AuthResponse>('/auth/login', input, {
        skipGlobalError: true,
      });
      return data;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

export const registerUser = createAsyncThunk<AuthResponse, RegisterInput, { rejectValue: string }>(
  'auth/register',
  async (input, { rejectWithValue }) => {
    try {
      const { data } = await api.post<AuthResponse>('/auth/register', input, {
        skipGlobalError: true,
      });
      return data;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

/** Shared between the interceptor and callers so only one refresh is in flight. */
let refreshInFlight: Promise<string> | null = null;

export const refreshAccessToken = createAsyncThunk<string, void, { rejectValue: string }>(
  'auth/refreshAccessToken',
  async (_arg, { rejectWithValue }) => {
    try {
      if (!refreshInFlight) {
        refreshInFlight = api
          .post<{ accessToken: string }>('/auth/refresh')
          .then((response) => response.data.accessToken)
          .finally(() => {
            refreshInFlight = null;
          });
      }

      return await refreshInFlight;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

let bootstrapInFlight: Promise<AuthResponse> | null = null;

/** Restore the session from the httpOnly refresh cookie on app start. */
export const bootstrapSession = createAsyncThunk<
  AuthResponse | null,
  void,
  { rejectValue: string }
>('auth/bootstrap', async (_arg, { rejectWithValue }) => {
  try {
    if (!bootstrapInFlight) {
      bootstrapInFlight = (async () => {
        const refresh = await api.post<{ accessToken: string }>('/auth/refresh');
        const accessToken = refresh.data.accessToken;
        const me = await api.get<{ user: User }>('/auth/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        return { user: me.data.user, accessToken };
      })().finally(() => {
        bootstrapInFlight = null;
      });
    }

    return await bootstrapInFlight;
  } catch (error) {
    // No cookie / stale cookie simply means "not signed in".
    if (axios.isAxiosError(error) && error.response?.status === 401) return null;
    return rejectWithValue(extractApiError(error));
  }
});

export interface RedeemResetInput {
  token: string;
  password: string;
}

/**
 * Redeems an owner-issued reset token. The server ends every session the account
 * had, so the caller lands back on the sign-in screen afterwards.
 */
export const redeemPasswordReset = createAsyncThunk<
  void,
  RedeemResetInput,
  { rejectValue: string }
>('auth/redeemPasswordReset', async (input, { rejectWithValue }) => {
  try {
    await api.post('/auth/reset-password', input, { skipGlobalError: true });
  } catch (error) {
    return rejectWithValue(extractApiError(error));
  }
});

export const logoutUser = createAsyncThunk<void, void>('auth/logout', async () => {
  try {
    await api.post('/auth/logout');
  } catch {
    // Logging out locally must succeed even if the server call fails.
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAccessToken(state, action: PayloadAction<string>) {
      state.accessToken = action.payload;
    },
    clearCredentials(state) {
      state.user = null;
      state.accessToken = null;
      state.status = 'unauthenticated';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.status = 'authenticated';
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.error = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.status = 'unauthenticated';
        state.user = null;
        state.accessToken = null;
        state.error = action.payload ?? 'Login failed';
      })
      .addCase(registerUser.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.status = 'authenticated';
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.error = null;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.status = 'unauthenticated';
        state.user = null;
        state.accessToken = null;
        state.error = action.payload ?? 'Registration failed';
      })
      .addCase(refreshAccessToken.fulfilled, (state, action) => {
        state.accessToken = action.payload;
      })
      .addCase(bootstrapSession.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(bootstrapSession.fulfilled, (state, action) => {
        if (!action.payload) {
          state.status = 'unauthenticated';
          state.user = null;
          state.accessToken = null;
          return;
        }

        state.status = 'authenticated';
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
      })
      .addCase(bootstrapSession.rejected, (state, action) => {
        state.status = 'unauthenticated';
        state.user = null;
        state.accessToken = null;
        state.error = action.payload ?? null;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.accessToken = null;
        state.status = 'unauthenticated';
        state.error = null;
      });
  },
});

export const { setAccessToken, clearCredentials } = authSlice.actions;
export const authReducer = authSlice.reducer;
