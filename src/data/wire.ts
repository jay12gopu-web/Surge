import { io } from 'socket.io-client'
export const socket = io({ autoConnect: false, transports: ['websocket', 'polling'] })
export async function api(path: string, body?: unknown) {
  const res = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    credentials: 'same-origin',
    headers: body ? { 'X-Surge': '1', 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({ error: 'Cannot reach Surge. Check your connection.' }))
  if (!res.ok || data.error) throw Error(data.error || 'Unable to complete request.')
  return data
}
export async function request(op: string, fields: object = {}) {
  if (!socket.connected) throw Error('Reconnecting. Please try again in a moment.')
  const result = await socket.timeout(12000).emitWithAck('act', op, fields)
  if (result.error) throw Error(result.error)
  return result.result
}
