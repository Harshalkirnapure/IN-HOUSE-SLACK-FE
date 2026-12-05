import type {
  Activity,
  Comment,
  Notification,
  PresencePayload,
  ProjectMembersPayload,
  Task,
  TypingPayload,
} from '@teamflow/shared';
import type { Middleware } from '@reduxjs/toolkit';
import type { Socket } from 'socket.io-client';

import type { RootState } from '../app/store';
import { activityPrepended } from '../features/activity/activitySlice';
import { commentAdded, typingChanged } from '../features/comments/commentsSlice';
import { notificationReceived } from '../features/notifications/notificationsSlice';
import {
  fetchBoard,
  membersChanged,
  presenceChanged,
  taskCreated,
  taskDeleted,
  taskMoved,
  taskUpdated,
} from '../features/board/boardSlice';

interface OriginPayload {
  originSocketId?: string;
}

export function createSocketMiddleware(socket: Socket): Middleware {
  return (store) => {
    const handle = <T>(event: string, toAction: (payload: T) => unknown): void => {
      socket.on(event, (payload: T) => {
        // Ignore the echo of our own REST mutation (not every event carries it).
        const origin = (payload as Partial<OriginPayload> | null)?.originSocketId;
        if (origin && origin === socket.id) return;
        store.dispatch(toAction(payload) as never);
      });
    };

    handle<{ task: Task } & OriginPayload>('task:created', (payload) => taskCreated(payload.task));
    handle<{ task: Task } & OriginPayload>('task:updated', (payload) => taskUpdated(payload.task));
    handle<{ task: Task } & OriginPayload>('task:moved', (payload) => taskMoved(payload.task));
    handle<{ taskId: string } & OriginPayload>('task:deleted', (payload) =>
      taskDeleted(payload.taskId),
    );
    handle<{ comment: Comment } & OriginPayload>('comment:new', (payload) =>
      commentAdded(payload.comment),
    );
    handle<{ activity: Activity }>('activity:new', (payload) =>
      activityPrepended(payload.activity),
    );
    handle<{ notification: Notification }>('notification:new', (payload) =>
      notificationReceived(payload.notification),
    );
    handle<TypingPayload>('typing:update', (payload) => typingChanged(payload));
    handle<PresencePayload>('presence:update', (payload) => presenceChanged(payload));

    // Membership is revalidated live: the list updates everywhere, and a tab
    // whose own user was removed leaves for the project list before its socket
    // is evicted from the room.
    socket.on('project:members', (payload: ProjectMembersPayload) => {
      store.dispatch(membersChanged(payload.project) as never);

      const { auth } = store.getState() as RootState;
      if (payload.removedUserId && payload.removedUserId === auth.user?._id) {
        window.location.assign('/');
      }
    });

    socket.on('connect', () => {
      const { board } = store.getState() as RootState;
      if (board.projectId) {
        socket.emit('project:join', board.projectId);
        void store.dispatch(fetchBoard(board.projectId) as never);
      }
    });

    return (next) => (action) => next(action);
  };
}
