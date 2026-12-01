import { io, type Socket } from 'socket.io-client'
import { env } from '@/config/env'

/**
 * The panel's one Socket.IO connection to the realtime service.
 *
 * Kept behind this boundary so no component or hook touches the SDK: callers
 * `connectRealtime(token)` when a session exists, `disconnectRealtime()` when it
 * ends, and subscribe to events with `onRealtime`. The connection is shared — a
 * second `connectRealtime` with the same token reuses it, a different token
 * (a refresh, another user) replaces it.
 */

let socket: Socket | null = null
let socketToken: string | null = null

/** Whether this build has a realtime service configured at all. */
export const isRealtimeEnabled = Boolean(env.VITE_APP_REALTIME_URL)

export function connectRealtime(token: string): Socket | null {
  if (!isRealtimeEnabled) return null
  if (socket && socketToken === token) return socket

  // A rotated access token: hand the live socket the new one for its next
  // handshake rather than dropping a healthy connection.
  if (socket) {
    socketToken = token
    socket.auth = { token }
    return socket
  }

  socketToken = token
  socket = io(env.VITE_APP_REALTIME_URL, {
    path: env.VITE_APP_REALTIME_PATH,
    transports: ['websocket'],
    auth: { token },
    reconnection: true,
    reconnectionDelay: 2_000,
    reconnectionDelayMax: 30_000,
  })
  return socket
}

export function disconnectRealtime() {
  socket?.removeAllListeners()
  socket?.disconnect()
  socket = null
  socketToken = null
}

/**
 * Listen for one server event. Returns the unsubscribe — call it on unmount.
 * A no-op while there is no connection.
 */
export function onRealtime<T>(event: string, handler: (payload: T) => void): () => void {
  if (!socket) return () => {}
  const s = socket
  s.on(event, handler)
  return () => {
    s.off(event, handler)
  }
}

/**
 * Called after the socket comes back from a drop (not on the first connect) —
 * events sent while it was down are lost, so the caller re-reads what it shows.
 */
export function onRealtimeReconnect(handler: () => void): () => void {
  if (!socket) return () => {}
  const s = socket
  let connectedOnce = s.connected
  const onConnect = () => {
    if (connectedOnce) handler()
    connectedOnce = true
  }
  s.on('connect', onConnect)
  return () => {
    s.off('connect', onConnect)
  }
}
