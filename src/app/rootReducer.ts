import { combineReducers, type Reducer, type UnknownAction } from '@reduxjs/toolkit';

import { activityReducer } from '../features/activity/activitySlice';
import { authReducer, clearCredentials, logoutUser } from '../features/auth/authSlice';
import { boardReducer } from '../features/board/boardSlice';
import { commentsReducer } from '../features/comments/commentsSlice';
import { notificationsReducer } from '../features/notifications/notificationsSlice';
import { projectsReducer } from '../features/projects/projectsSlice';
import { uiReducer } from '../features/ui/uiSlice';

export const appReducer = combineReducers({
  auth: authReducer,
  projects: projectsReducer,
  board: boardReducer,
  comments: commentsReducer,
  activity: activityReducer,
  notifications: notificationsReducer,
  ui: uiReducer,
});

export type AppState = ReturnType<typeof appReducer>;

/**
 * Signing out (or losing the session) drops every cached slice, so a different
 * account never sees the previous user's projects, board or notifications.
 */
const RESETTING_ACTIONS = new Set<string>([logoutUser.fulfilled.type, clearCredentials.type]);

export const rootReducer: Reducer<AppState, UnknownAction> = (state, action) => {
  if (state && RESETTING_ACTIONS.has(action.type)) {
    const cleared = appReducer(undefined, action);

    return {
      ...cleared,
      // The auth slice still handles the action itself (status, user, token).
      auth: authReducer(state.auth, action),
    };
  }

  return appReducer(state, action);
};
