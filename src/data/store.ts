import { type Membership, type Perks, defaultPerks } from './shock'
import { create } from 'zustand'
import { people, alerts, type Person, type Server, type VoiceRoom } from './catalog'
import { type Chat, type Message } from './messages'
import { api, request, socket } from './wire'
export type Prefs = {
  pictures: string
  theme: string
  compact: boolean
  contrast: boolean
  motion: boolean
  large: boolean
  requests: string
  activity: boolean
  notify: boolean
  previews: boolean
  receipts: boolean
  mic: boolean
  deaf: boolean
  volume: number
  input: string
  output: string
  camera: string
  language: string
  clock24: boolean
  searchKey: string
  muteKey: string
  autoplay: boolean
  noise: boolean
}
export type GameRoom = { code: string; game: number; users: number[] }
interface Data {
  me: Person
  authed: boolean
  email: string
  prefs: Prefs
  users: number[]
  requests: number[]
  blocked: number[]
  favorites: number[]
  chats: Chat[]
  messages: Record<string, Message[]>
  servers: Server[]
  communities: Server[]
  joined: string[]
  membership: Membership | null
  perks: Perks
  read: string[]
  reports: string[]
  played: number[]
  matches: GameRoom[]
  best: number
}
const defaults: Data = {
  me: people[0],
  authed: false,
  email: '',
  prefs: {
    pictures: 'Friends only',
    theme: 'Midnight',
    compact: false,
    contrast: false,
    motion: true,
    large: false,
    requests: 'Everyone',
    activity: true,
    notify: true,
    previews: true,
    receipts: true,
    mic: false,
    deaf: false,
    volume: 80,
    input: 'Default microphone',
    output: 'Default speakers',
    camera: 'Default camera',
    language: 'English',
    clock24: false,
    searchKey: 'k',
    muteKey: 'm',
    autoplay: true,
    noise: true,
  },
  users: [],
  requests: [],
  blocked: [],
  favorites: [],
  chats: [],
  messages: {},
  servers: [],
  communities: [],
  joined: [],
  membership: null,
  perks: defaultPerks,
  read: [],
  reports: [],
  played: [],
  matches: [],
  best: 0,
}
export type PopName =
  | 'newLive'
  | 'leaveLive'
  | 'loungeSettings'
  | 'search'
  | 'user'
  | 'menu'
  | 'inbox'
  | 'alerts'
  | 'requests'
  | 'addServer'
  | 'channel'
  | 'manage'
  | 'invite'
  | 'edit'
  | 'report'
  | 'contact'
  | 'group'
  | 'createGame'
  | 'joinGame'
  | 'confirm'
  | 'favorites'
  | 'editGroup'
  | 'joinServer'
export interface Pop {
  kind: PopName
  id?: string
  label?: string
  x?: number
  y?: number
  link?: string
}
export interface Call extends VoiceRoom {
  video?: boolean
  dm?: string
  started: number
  mini?: boolean
}
interface UI {
  pop?: Pop
  toast?: string
  drawer: boolean
  right: boolean
  call?: Call
  mobileActivity: boolean
}
export const useUI = create<UI>(() => ({ drawer: false, right: true, mobileActivity: false }))
export const ui = useUI.setState
export const pop = (kind: PopName, id?: string | number, extra: Partial<Pop> = {}) =>
  ui({
    pop: { kind, id: id === undefined ? undefined : String(id), ...extra },
    drawer: false,
    mobileActivity: false,
  })
export const close = () => ui({ pop: undefined })
let timer = 0
export function toast(message: string) {
  window.clearTimeout(timer)
  ui({ toast: message })
  timer = window.setTimeout(() => ui({ toast: undefined }), 3200)
}

import { network, type Network, type Live } from './network'
export const useData = create<Data & Network & { connection: string }>(() => ({
  ...defaults,
  ...network,
  connection: 'Starting Surge…',
}))
export const data = useData.getState
export const set = useData.setState
export const flip = <T>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((i) => i !== v) : [...arr, v])
export const user = (id: number) => (id && id !== data().id ? people[id] || people[0] : data().me)
export const local = (id: number) => (id === data().id ? 0 : id)
export const key = 'surge.local.v1'
export async function act(op: string, fields: object = {}, done?: (result: any) => void) {
  try {
    const v = await request(op, fields)
    done?.(v)
    return v
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Unable to complete request.')
  }
}
let first = true
export let offset = 0
socket.on('state', (s) => {
  const { people: list, alerts: notifications, ...snapshot } = s
  const old = alerts[0]?.id
  alerts.splice(
    0,
    alerts.length,
    ...notifications.map((n: any) => ({
      ...n,
      time: new Date(n.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    })),
  )
  people.length = 1
  people[0] = s.me
  for (const p of list) people[p.id] = p
  const prefs = { ...defaults.prefs, ...s.prefs }
  if (!s.membership && ['Eclipse', 'Dusk', 'Aurora'].includes(prefs.theme)) prefs.theme = 'Midnight'
  offset = s.now - Date.now()
  const communities = [...s.servers, ...s.live.flatMap((r: Live) => (r.community ? [r.community] : []))]
  set({
    ...snapshot,
    communities,
    authed: true,
    connection: '',
    prefs,
    perks: { ...defaultPerks, ...s.perks },
  })
  const room = s.live.find((r: Live) => r.inside)
  const current = useUI.getState().call
  if (!room && current) ui({ call: undefined })
  if (room) {
    const same = room.id === current?.id
    ui({
      call: {
        id: room.id,
        name: room.name,
        users: room.users.map(local).filter(Boolean),
        cover: room.scene,
        topic: room.public ? 'Public' : 'Private',
        started: room.started,
        mini: same ? current?.mini : false,
        video: same ? current?.video : false,
      },
    })
  }
  if (
    !first &&
    prefs.notify &&
    s.me.presence !== 'busy' &&
    alerts[0] &&
    old !== alerts[0].id &&
    !s.read.includes(alerts[0].id)
  )
    toast(user(alerts[0].user).name + ' ' + alerts[0].text)
  first = false
})
socket.on('disconnect', (why) => {
  if (why === 'io server disconnect') {
    set({ authed: false, connection: '' })
    ui({ call: undefined })
  } else set({ connection: 'Reconnecting…' })
})
socket.on('connect_error', (e) =>
  set({
    connection: e.message === 'Sign in again.' ? 'Your session ended. Sign in again.' : 'Reconnecting…',
  }),
)
export async function boot() {
  try {
    let session = await api('session')
    const auth = /^#\/(login|register|forgot)/.test(location.hash)
    if (!session.id && !auth && !localStorage.getItem('surge.loggedOut'))
      session = await api('auth', { action: 'guest' })
    if (!session.id) {
      set({ connection: '' })
      return
    }
    socket.connect()
  } catch (e) {
    set({ connection: 'Surge could not connect. Please retry.' })
  }
}
export async function logout() {
  try {
    await api('auth', { action: 'logout' })
    localStorage.setItem('surge.loggedOut', '1')
    location.replace('#/login')
    location.reload()
  } catch {
    toast('Log out failed. Please reconnect.')
  }
}
export const updatePerks = (p: Partial<Perks>) => act('perks', p)
export function pref(p: Partial<Prefs>) {
  set((s) => ({ prefs: { ...s.prefs, ...p } }))
  void act('prefs', p)
}
export function patchServer(id: string, patch: Partial<Server>) {
  return act('server', { id, action: 'patch', patch })
}
export function patchChat(id: string, p: Partial<Chat>) {
  return act('chat', { key: id, ...p, read: p.unread === 0 })
}
export function openChat(id: number, done?: () => void) {
  if (!data().users.includes(id)) return toast('Add each other as friends to send messages.')
  return act('chat', { key: String(id), archive: false }, done)
}
export const send = (key: string, text: string, extra: Partial<Message> = {}) =>
  request('message', {
    key,
    text,
    quote: extra.quote,
    file: extra.media?.src.split('/').pop(),
    link: extra.link,
  })
export function updateMessage(key: string, id: string, p?: Partial<Message>) {
  const old = data().messages[key]?.find((x) => x.id === id)
  const emoji = Object.keys(p?.react || {}).find((x) => p?.react?.[x] !== old?.react?.[x])
  const action = !p ? 'delete' : p.edited ? 'edit' : p.react ? 'react' : 'pin'
  return act('message', { key, id, action, text: p?.text, pinned: p?.pinned, emoji })
}
export function friendship(to: number, accept: boolean) {
  return act('relation', { to, action: accept ? 'request' : 'remove' })
}
export function block(to: number) {
  return act('relation', { to, action: data().blocked.includes(to) ? 'unblock' : 'block' }, close)
}
export function startLive(name = '', invites: number[] = [], server?: string, video?: boolean) {
  ui({
    pop: {
      kind: 'newLive',
      label: name,
      id: server,
      link: JSON.stringify({ invites, video, voice: video !== undefined }),
    },
    drawer: false,
  })
}
export function enterLive(fields: object, video = false) {
  return act('lounge', fields, () => {
    close()
    ui({ drawer: false })
    patchCall({ mini: false, video })
  })
}
export function phone(id: number, video = false) {
  if (!data().users.includes(id)) return toast('Add each other as friends to call.')
  startLive('Call with ' + user(id).name, [id], undefined, video)
}
export function patchCall(changes: Partial<Call>) {
  const c = useUI.getState().call
  if (c) ui({ call: { ...c, ...changes } })
}
export function toggleMic() {
  pref({ mic: !data().prefs.mic, deaf: false })
}
export function deafen() {
  pref({ deaf: !data().prefs.deaf })
}
export function markAll() {
  return act('read', { ids: alerts.map((a) => a.id) })
}
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast('Copied to clipboard')
  } catch {
    window.prompt('Copy this link or code', text)
  }
}
export function favorite(id: number) {
  return act('favorites', { ids: flip(data().favorites, id) })
}
export const hasLoungeSpace = () => true
