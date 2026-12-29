export const covers = ['rooftop', 'midnight', 'race', 'island', 'study', 'summit', 'sound', 'pixel']
export type Person = {
  id: number
  name: string
  handle: string
  bio: string
  status: string
  banner: string
  accent: string
  photo?: string
  coverImage?: string
  inactiveCover?: boolean
  interests: string
  online: boolean
  presence?: string
  mutual?: number[]
  custom?: string
  styled?: boolean
  ring?: boolean
  game: number
}
export const people: Person[] = [
  {
    id: 0,
    name: 'You',
    handle: '',
    online: true,
    presence: 'online',
    status: '',
    accent: '#9565f0',
    bio: '',
    interests: '',
    game: 0,
    banner: 'rooftop',
  },
]
export type VoiceRoom = {
  id: string
  name: string
  cover: string
  users: number[]
  topic: string
  loungeId?: string
}
export const games = [
  {
    name: 'Chess',
    category: 'Strategy',
    desc: 'Outsmart your opponent in a classic duel.',
    players: '2 players',
    friend: 4,
  },
  {
    name: 'Tic-Tac-Toe',
    category: 'Quick play',
    desc: 'Line up three marks in a row.',
    players: '2 players',
    friend: 1,
  },
  {
    name: 'Draw & Guess',
    category: 'Party',
    desc: 'Draw the secret word and let a friend guess.',
    players: '2+ players',
    friend: 12,
  },
  {
    name: 'Trivia Rush',
    category: 'Party',
    desc: 'Answer five quick questions together.',
    players: '1+ players',
    friend: 7,
  },
  {
    name: 'Word Shuffle',
    category: 'Puzzle',
    desc: 'Unscramble the letters before giving up.',
    players: '1+ players',
    friend: 15,
  },
  {
    name: 'Connect Four',
    category: 'Strategy',
    desc: 'Drop a piece to connect four in any direction.',
    players: '2 players',
    friend: 9,
  },
  {
    name: 'Memory Match',
    category: 'Puzzle',
    desc: 'Find every matching pair in as few turns as possible.',
    players: '1 player',
    friend: 3,
  },
  {
    name: 'Turbo Drift',
    category: 'Quick play',
    desc: 'Dodge traffic to set a personal best.',
    players: '1 player',
    friend: 2,
  },
]
export type Kind = 'Text' | 'Voice' | 'Forum' | 'Announcements'
export type Channel = { id: string; name: string; kind: Kind }
export type Role = { name: string; post: boolean; manage: boolean; users: number[] }
export type Server = {
  id: string
  lounge?: boolean
  name: string
  desc: string
  cover: string
  icon: string
  category: string
  size: string
  channels: Channel[]
  roles: Role[]
  muted: number[]
  owner?: number
  boosted?: boolean
  access?: string
  emoji: string
}
export const channels = (topic = 'off-topic', voice = 'Hangout'): Channel[] => [
  { id: 'news', kind: 'Announcements', name: 'announcements' },
  { id: 'chat', kind: 'Text', name: 'general' },
  { id: 'topic', kind: 'Text', name: topic },
  { id: 'board', kind: 'Forum', name: 'discussions' },
  { id: 'lounge', kind: 'Voice', name: voice },
  { id: 'lounge2', kind: 'Voice', name: 'Just chatting' },
]
export const roles = (): Role[] => [
  { name: 'Admin', post: true, manage: true, users: [0, 1] },
  { name: 'Moderator', post: true, manage: true, users: [2, 6] },
  { name: 'Member', post: true, manage: false, users: [3, 4, 5, 7, 8, 9, 10, 11, 12] },
]
export const alerts: { id: string; user: number; text: string; time: string; url: string }[] = []
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const first = (name: string) => name.split(' ')[0]
export const matches = (s: string, q: string) => s.toLowerCase().includes(q.toLowerCase().trim())
export const time = (n: number) =>
  new Date(n).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
