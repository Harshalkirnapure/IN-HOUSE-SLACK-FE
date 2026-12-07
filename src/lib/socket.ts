import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;
let tokenGetter: () => string | null = () => null;

/** Wired from app/store.ts so this module never imports the store (cycle). */
export function bindSocketToken(getter: () => string | null): void {
  tokenGetter = getter;
}

/**
 * Socket.IO reads any path in the connection URL as a namespace, so a value like
 * `https://api.example.com/socket` would wait forever on the `/socket` namespace.
 * The app only uses the default namespace and the server's default `/socket.io`
 * path, so whatever is configured is reduced to its origin.
 */
function toOrigin(value: string | undefined): string | undefined {
  if (!value) return value;

  try {
    return new URL(value.trim()).origin;
  } catch {
    return value.trim();
  }
}

export function getSocket(): Socket {
  if (!socket) {
    socket = io(toOrigin(import.meta.env.VITE_SOCKET_URL), {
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
