import type { Server } from './catalog'
export type Watch = {
  provider: string
  url: string
  video?: string
  position: number
  playing: boolean
  at: number
}
export type Live = {
  id: string
  name: string
  starter?: 'arcade' | 'racing' | 'moon' | 'orbit' | 'cafe'
  community?: Server
  listed?: boolean
  users: number[]
  inside: boolean
  member: boolean
  host: number
  scene: string
  public: boolean
  access?: string
  started: number
  server?: string
  voice?: string
  watch?: Watch
  share?: number
}
export type LibraryGame = { title: string; platform: string; cross: boolean; played: number }
export type Party = {
  id: string
  mode: string
  title: string
  host: number
  players: number[]
  phase: string
  deadline: number
  round: number
  turn?: number
  top?: string
  result: string
  alive?: number[]
  device?: string
  cross?: boolean
  ready: number[]
  voted: number[]
  role?: string
  hand?: string[]
  counts?: Record<number, number>
}
export type Network = {
  id: number
  guest: boolean
  sent: number[]
  live: Live[]
  rooms: Party[]
  library: LibraryGame[]
  libraries: Record<number, LibraryGame[]>
  billing?: string
  steam?: boolean
  integrations: { billing: boolean; steam: boolean; preview: boolean; cloud: boolean }
  ice: RTCIceServer[]
  scores: { title: string; won: boolean; at: number }[]
}
export const network: Network = {
  id: 0,
  guest: true,
  sent: [],
  live: [],
  rooms: [],
  library: [],
  libraries: {},
  integrations: { billing: false, steam: false, preview: false, cloud: false },
  ice: [],
  scores: [],
}
export const scenes = {
  rooftop: 'The Rooftop',
  city: 'Midnight City',
  cozy: 'Cozy Bedroom',
  gaming: 'Gaming Room',
  study: 'Study Café',
  space: 'Space Station',
}
export const scene = (s: string) =>
  'url("./scenes/' + (Object.hasOwn(scenes, s) ? s : 'rooftop') + '.jpg")'
