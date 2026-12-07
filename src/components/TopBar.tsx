import { formatDistanceToNow } from 'date-fns';
import clsx from 'clsx';
import {
  Bell,
  CheckCheck,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';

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

const NAV_ITEMS = [
  { to: '/', label: 'Projects', icon: FolderKanban, end: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: false },
];

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  clsx(
    'flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-sm font-medium transition-all duration-200 md:min-h-[36px]',
    isActive
      ? 'bg-brand-50 text-brand-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  );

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
      className="pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-card-hover transition-all duration-200 hover:border-brand-300 animate-slide-up"
    >
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Sparkles className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 text-sm text-slate-800">{toast.text}</span>
      {toast.count > 1 ? (
        <span className="shrink-0 rounded-full bg-brand-50 px-1.5 py-0.5 text-[11px] font-semibold text-brand-700">
          ×{toast.count}
        </span>
      ) : null}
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
  const [menuOpen, setMenuOpen] = useState(false);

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
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 md:px-6 2xl:max-w-screen-2xl 2xl:px-10">
          <div className="flex min-w-0 items-center gap-2 md:gap-4">
            <Link
              to="/"
              className="flex min-w-0 items-center gap-2 rounded-xl py-1 pr-1 transition-opacity duration-200 hover:opacity-80"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white shadow-sm">
                T
              </span>
              <span className="truncate text-sm font-semibold tracking-tight text-slate-900">
                TeamFlow
              </span>
            </Link>

            <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={navLinkClass}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {project && online.length > 0 ? (
              <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white/70 py-1 pl-3 pr-1.5 lg:flex">
                <span className="text-xs font-medium text-slate-500">{online.length} online</span>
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
                className="relative flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-all duration-200 hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200"
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span className="absolute right-1.5 top-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold leading-[18px] text-white ring-2 ring-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                ) : null}
              </button>

              {bellOpen ? (
                <div className="absolute right-0 z-40 mt-2 w-[min(20rem,calc(100vw-2rem))] origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card-hover animate-slide-up">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Notifications
                    </span>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-brand-600 transition-colors duration-200 hover:bg-brand-50 hover:text-brand-700"
                        onClick={() => {
                          void dispatch(markAllNotificationsRead());
                        }}
                      >
                        <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark all read
                      </button>
                    ) : null}
                  </div>

                  <div className="scroll-slim max-h-80 overflow-y-auto p-1.5">
                    {notifications.length === 0 ? (
                      <div className="px-3 py-8 text-center">
                        <p className="text-sm font-medium text-slate-700">You are all caught up.</p>
                        <p className="mt-0.5 text-xs text-slate-500">New activity shows up here.</p>
                      </div>
                    ) : (
                      notifications.slice(0, 20).map((notification) => (
                        <button
                          key={notification._id}
                          type="button"
                          onClick={() => handleNotificationClick(notification)}
                          className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition-all duration-200 hover:bg-slate-50"
                        >
                          <span
                            aria-hidden="true"
                            className={clsx(
                              'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                              notification.read ? 'bg-transparent' : 'bg-brand-500',
                            )}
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

            <div className="hidden items-center gap-2 border-l border-slate-200 pl-3 md:flex">
              {user ? (
                <>
                  <Avatar name={user.name} size="sm" />
                  <span className="max-w-[10rem] truncate text-sm font-medium text-slate-700">
                    {user.name}
                  </span>
                </>
              ) : null}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void dispatch(logoutUser());
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden lg:inline">Sign out</span>
              </Button>
            </div>

            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-700 transition-all duration-200 hover:bg-slate-100 active:bg-slate-200 md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer and toasts live outside the blurred header: a backdrop-filter
          ancestor would otherwise become their containing block and squash them. */}
      {menuOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 h-full w-full bg-slate-900/40 backdrop-blur-sm animate-fade-in"
          />
          <aside className="absolute right-0 top-0 flex h-full w-[min(20rem,85vw)] flex-col gap-6 bg-white p-5 shadow-2xl animate-slide-in-right">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white">
                  T
                </span>
                <span className="text-sm font-semibold tracking-tight">TeamFlow</span>
              </span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMenuOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition-all duration-200 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMenuOpen(false)}
                  className={navLinkClass}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
            </nav>

            <div className="mt-auto space-y-4 border-t border-slate-200 pt-4">
              {user ? (
                <div className="flex items-center gap-3">
                  <Avatar name={user.name} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>
                </div>
              ) : null}
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  setMenuOpen(false);
                  void dispatch(logoutUser());
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </aside>
        </div>
      ) : null}

      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(20rem,calc(100vw-2rem))] flex-col gap-2 md:bottom-6 md:right-6">
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} />
        ))}
      </div>
    </>
  );
}
