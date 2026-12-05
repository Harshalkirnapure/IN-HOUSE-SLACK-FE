import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface GlobalError {
  id: string;
  message: string;
}

export interface UiState {
  errors: GlobalError[];
}

const initialState: UiState = {
  errors: [],
};

const MAX_ERRORS = 3;

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    errorShown(state, action: PayloadAction<string>) {
      const message = action.payload.trim();
      if (!message) return;
      // Collapse repeats instead of stacking the same text.
      if (state.errors.some((error) => error.message === message)) return;

      state.errors.push({ id: crypto.randomUUID(), message });
      if (state.errors.length > MAX_ERRORS) state.errors.shift();
    },
    errorDismissed(state, action: PayloadAction<string>) {
      state.errors = state.errors.filter((error) => error.id !== action.payload);
    },
  },
});

export const { errorShown, errorDismissed } = uiSlice.actions;
export const uiReducer = uiSlice.reducer;
