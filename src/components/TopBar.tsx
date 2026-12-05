import { formatDistanceToNow } from 'date-fns';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import type { Notification } from '@teamflow/shared';

import { useAppDispatch, useAppSelector } from '../app/hooks';
import { logoutUser } from '../features/auth/authSlice';
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  toastDismissed,
  type NotificationToast,
} from '../features/notifications/notificationsSlice';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';

function Toast({ toast }: { toast: NotificationToast }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    const timer = window.setTimeout(() => dispatch(toastDismissed(toast.id)), 5_000);
    return () => window.clearTimeout(timer);
  }, [dispatch, toast.id, toast.count]);

  return (
    <button
      type="button"
      onClick={() => {
        dispatch(toastDismissed(toast.id));
        if (toast.projectId) {
          navigate(
            toast.taskId
              ? `/projects/${toast.projectId}?task=${toast.taskId}`
              : `/projects/${toast.projectId}`,
          );
        }
      }}
      className="pointer-events-auto block w-72 rounded-lg border border-slate-200 bg-white px-4 py-3 text-left shadow-lg transition hover:border-brand-300"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-slate-800">{toast.text}</p>
        {toast.count > 1 ? (
          <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700">
            ×{toast.count}
          </span>
        ) : null}
      </div>
    </button>
  );
}

export function TopBar() {
  const user = useAppSelector((state) => state.auth.user);
  const project = useAppSelector((state) => state.board.project);
  const presence = useAppSelector((state) => state.board.presence);
  const notifications = useAppSelector((state) => state.notifications.items);
  const unreadCount = useAppSelector((state) => state.notifications.unreadCount);
  const toasts = useAppSelector((state) => state.notifications.toasts);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => {
    void dispatch(fetchUnreadCount());
    void dispatch(fetchNotifications());
  }, [dispatch]);

  const online = project
    ? project.members.filter(({ user: member }) => presence.includes(member._id))
    : [];

  function handleNotificationClick(notification: Notification): void {
    if (!notification.read) void dispatch(markNotificationRead(notification._id));
    setBellOpen(false);

    const { projectId, taskId } = notification.payload;
    if (projectId) {
      navigate(taskId ? `/projects/${projectId}?task=${taskId}` : `/projects/${projectId}`);
    }
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-5">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
              T
            </span>
            <span className="text-sm font-semibold tracking-tight text-slate-900">TeamFlow</span>
          </Link>
          <Link to="/dashboard" className="text-sm text-slate-600 transition hover:text-slate-900">
            Dashboard
          </Link>
        </div>

        <div className="flex items-center gap-4">
          {project && online.length > 0 ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">{online.length} online</span>
              <div className="flex -space-x-1.5" aria-label="Online members">
                {online.map(({ user: member }) => (
                  <Avatar key={member._id} name={member.name} size="sm" />
                ))}
              </div>
            </div>
          ) : null}

          <div className="relative">
            <button
              type="button"
              aria-label={
                unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
              }
              aria-expanded={bellOpen}
              onClick={() => setBellOpen((open) => !open)}
              className="relative rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-200"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                className="h-5 w-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14.9 18a3 3 0 1 1-5.8 0M6 18h12l-1.2-2.2A2 2 0 0 1 16.5 14V10a4.5 4.5 0 1 0-9 0v4a2 2 0 0 1-.3 1.8L6 18Z"
                />
              </svg>
              {unreadCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] font-semibold leading-4 text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : null}
            </button>

            {bellOpen ? (
              <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Notifications
                  </span>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      className="text-xs font-medium text-brand-600 hover:text-brand-700"
                      onClick={() => {
                        void dispatch(markAllNotificationsRead());
                      }}
                    >
                      Mark all read
                    </button>
                  ) : null}
                </div>

                <div className="max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-2 py-6 text-center text-xs text-slate-500">
                      You are all caught up.
                    </p>
                  ) : (
                    notifications.slice(0, 20).map((notification) => (
                      <button
                        key={notification._id}
                        type="button"
                        onClick={() => handleNotificationClick(notification)}
                        className="flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition hover:bg-slate-50"
                      >
                        <span
                          aria-hidden="true"
                          className={
                            notification.read
                              ? 'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-transparent'
                              : 'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500'
                          }
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm text-slate-700">
                            {notification.payload.text ?? notification.type}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-slate-400">
                            {formatDistanceToNow(new Date(notification.createdAt), {
                              addSuffix: true,
                            })}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Avatar name={user.name} size="sm" />
                <span className="hidden text-sm text-slate-600 sm:inline">{user.name}</span>
              </>
            ) : null}
            <Button
              variant="ghost"
              className="px-2 py-1 text-xs"
              onClick={() => {
                void dispatch(logoutUser());
              }}
            >
              Sign out
            </Button>
          </div>
        </div>
      </div>

      <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} />
        ))}
      </div>
    </header>
  );
}
