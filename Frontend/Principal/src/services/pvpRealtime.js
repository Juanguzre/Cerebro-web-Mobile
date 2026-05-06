import { io } from 'socket.io-client'
import { resolveConfig } from '../config.js'

export const PVP_REALTIME_EVENTS = Object.freeze({
  MATCH_STARTED: 'match.started',
  PLAYER_FINISHED: 'player.finished',
  MATCH_FINISHED: 'match.finished',
  PLAYER_FORFEIT: 'player.forfeit',
  MATCH_FORFEIT: 'match.forfeit',
})

function resolveSocketEndpoint(socketUrl) {
  const fallbackOrigin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'http://localhost'
  const endpoint = new URL(socketUrl, fallbackOrigin)

  return {
    origin: endpoint.origin,
    path: endpoint.pathname.replace(/\/+$/, '') || '/socket.io',
  }
}

export function createPvpRealtimeClient(accessToken) {
  const config = resolveConfig()
  const { origin, path } = resolveSocketEndpoint(config.PVP_WEBSOCKET_URL)

  return io(origin, {
    autoConnect: false,
    auth: {
      token: accessToken,
    },
    path,
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 2000,
    timeout: 8000,
    transports: ['websocket'],
  })
}
