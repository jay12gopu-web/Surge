export type Attachment = { name: string; type: string; src: string }
export type Message = {
  id: string
  user: number
  text: string
  at: number
  media?: Attachment
  quote?: string
  read?: boolean
  edited?: boolean
  pinned?: boolean
  react?: Record<string, number>
  mine?: string[]
  link?: string
}
export type Chat = {
  id: string
  name: string
  users: number[]
  unread: number
  pin?: boolean
  archive?: boolean
}
