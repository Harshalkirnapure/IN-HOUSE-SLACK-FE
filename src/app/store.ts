import { configureStore } from '@reduxjs/toolkit';

import { bindApiStore } from '../lib/api';
import { bindSocketToken, getSocket } from '../lib/socket';
import { createSocketMiddleware } from '../middleware/socketMiddleware';
import { rootReducer, type AppState } from './rootReducer';

export type { AppState };

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(createSocketMiddleware(getSocket())),
});

// Give the axios layer access to the store without importing it there (cycle).
bindApiStore(store);
bindSocketToken(() => store.getState().auth.accessToken);

export type AppStore = typeof store;
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
