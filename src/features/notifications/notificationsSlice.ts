import type { Notification, NotificationType } from '@teamflow/shared';
import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { api } from '../../lib/api';
import { extractApiError } from '../auth/authSlice';

export type NotificationsStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface NotificationToast {
  id: string;
  taskId: string | null;
  projectId: string | null;
  text: string;
  count: number;
  createdAt: number;
}

export interface NotificationsState {
  items: Notification[];
  unreadCount: number;
  status: NotificationsStatus;
  error: string | null;
  toasts: NotificationToast[];
}

const initialState: NotificationsState = {
  items: [],
  unreadCount: 0,
  status: 'idle',
  error: null,
  toasts: [],
};

/** Notifications about the same task inside this window collapse into one toast. */
const TOAST_BATCH_MS = 5_000;

const DEFAULT_TEXT: Record<NotificationType, string> = {
  assigned: 'You were assigned a task',
  mention: 'You were mentioned in a comment',
  due_soon: 'A task is due soon',
  comment: 'New comment on a task',
};

export const fetchNotifications = createAsyncThunk<
  Notification[],
  boolean | undefined,
  { rejectValue: string }
>('notifications/list', async (unreadOnly, { rejectWithValue }) => {
  try {
    const { data } = await api.get<Notification[]>('/notifications', {
      params: unreadOnly ? { unread: true } : {},
      skipGlobalError: true,
    });
    return data;
  } catch (error) {
    return rejectWithValue(extractApiError(error));
  }
});

export const fetchUnreadCount = createAsyncThunk<number, void, { rejectValue: string }>(
  'notifications/unreadCount',
  async (_arg, { rejectWithValue }) => {
    try {
      const { data } = await api.get<{ count: number }>('/notifications/unread-count');
      return data.count;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

export const markNotificationRead = createAsyncThunk<Notification, string, { rejectValue: string }>(
  'notifications/read',
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await api.post<Notification>(`/notifications/${id}/read`);
      return data;
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  },
);

export const markAllNotificationsRead = createAsyncThunk<void, void>(
  'notifications/readAll',
  async () => {
    await api.post('/notifications/read-all');
  },
);

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    notificationReceived(state, action: PayloadAction<Notification>) {
      const notification = action.payload;

      if (!state.items.some((item) => item._id === notification._id)) {
        state.items.unshift(notification);
        state.items = state.items.slice(0, 50);
      }

      if (!notification.read) state.unreadCount += 1;

      const text = notification.payload.text ?? DEFAULT_TEXT[notification.type];
      const taskId = notification.payload.taskId ?? null;
      const withinBatch = (toast: NotificationToast): boolean =>
        taskId !== null && toast.taskId === taskId && Date.now() - toast.createdAt < TOAST_BATCH_MS;

      const existing = state.toasts.find(withinBatch);

      if (existing) {
        existing.count += 1;
        existing.text = text;
        existing.createdAt = Date.now();
        return;
      }

      state.toasts.push({
        id: notification._id,
        taskId,
        projectId: notification.payload.projectId ?? null,
        text,
        count: 1,
        createdAt: Date.now(),
      });
    },
    toastDismissed(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((toast) => toast.id !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.status = 'ready';
        state.items = action.payload;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.payload ?? 'Could not load notifications';
      })
      .addCase(fetchUnreadCount.fulfilled, (state, action) => {
        state.unreadCount = action.payload;
      })
      .addCase(markNotificationRead.fulfilled, (state, action) => {
        const notification = state.items.find((item) => item._id === action.payload._id);
        if (notification && !notification.read) {
          notification.read = true;
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      })
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        for (const notification of state.items) notification.read = true;
        state.unreadCount = 0;
      });
  },
});

export const { notificationReceived, toastDismissed } = notificationsSlice.actions;
export const notificationsReducer = notificationsSlice.reducer;
