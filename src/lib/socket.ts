import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;
let tokenGetter: () => string | null = () => null;

/** Wired from app/store.ts so this module never imports the store (cycle). */
export function bindSocketToken(getter: () => string | null): void {
  tokenGetter = getter;
}

export function getSocket(): Socket {
  if (!socket) {
    socket = io(import.meta.env.VITE_SOCKET_URL, {
      autoConnect: false,
      withCredentials: true,
      // Re-read on every (re)connect so a rotated access token is used.
      auth: (cb) => cb({ token: tokenGetter() ?? '' }),
    });
  }

  return socket;
}

export function connectSocket(): void {
  const instance = getSocket();
  if (!instance.connected) instance.connect();
}

export function disconnectSocket(): void {
  if (socket?.connected) socket.disconnect();
}
