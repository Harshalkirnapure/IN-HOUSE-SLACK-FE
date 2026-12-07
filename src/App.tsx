import { useEffect, type ReactElement } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';

import { useAppDispatch, useAppSelector } from './app/hooks';
import { bootstrapSession } from './features/auth/authSlice';
import { connectSocket, disconnectSocket } from './lib/socket';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import ProjectBoard from './pages/ProjectBoard';
import ProjectsList from './pages/ProjectsList';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';

function FullPageSpinner() {
  return (
    <main className="flex min-h-full flex-col items-center justify-center gap-4 bg-slate-50">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-lg font-bold text-white shadow-card">
        T
      </span>
      <span
        role="status"
        aria-label="Loading"
        className="h-6 w-6 animate-spin rounded-full border-2 border-brand-600 border-r-transparent"
      />
    </main>
  );
}

function ProtectedRoute({ children }: { children: ReactElement }) {
  const status = useAppSelector((state) => state.auth.status);
  const location = useLocation();

  if (status === 'idle' || status === 'loading') return <FullPageSpinner />;
  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}

function PublicOnlyRoute({ children }: { children: ReactElement }) {
  const status = useAppSelector((state) => state.auth.status);

  if (status === 'idle' || status === 'loading') return <FullPageSpinner />;
  if (status === 'authenticated') return <Navigate to="/" replace />;

  return children;
}

export default function App() {
  const dispatch = useAppDispatch();
  const status = useAppSelector((state) => state.auth.status);

  useEffect(() => {
    void dispatch(bootstrapSession());
  }, [dispatch]);

  useEffect(() => {
    if (status === 'authenticated') {
      connectSocket();
    } else {
      disconnectSocket();
    }
  }, [status]);

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <Register />
            </PublicOnlyRoute>
          }
        />
        <Route path="/reset" element={<ResetPassword />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <ProjectsList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:id"
          element={
            <ProtectedRoute>
              <ProjectBoard />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
