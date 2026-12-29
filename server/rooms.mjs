import {
  need,
  str,
  save,
  remove,
  space,
  spaces,
  blocked,
  account,
  notify,
  token,
  sid,
  add,
  without,
  active,
} from './db.mjs'
export const scenes = ['rooftop', 'city', 'cozy', 'gaming', 'study', 'space']
const starterLounges = [
  ['arcade', 'Arcade Club', 'gaming'],
  ['racing', 'Pit Lane', 'city'],
  ['cafe', 'Study Café', 'study'],
]

// Each account gets its own rooms once. Leaving one won't recreate it.
export function ensureStarterLounges(a) {
  if (a.starterLoungesAdded) return
  const existing = new Set()
  for (const r of spaces.values()) {
    if ((r.kind === 'live' && r.members.includes(a.id)) || (r.kind === 'server' && role(r, a.id)))
      existing.add(r.name.toLowerCase())
  }
  for (const [starter, name, scene] of starterLounges) {
    if (existing.has(name.toLowerCase())) continue
    save({
      id: 'l' + sid(),
      kind: 'live',
      starter,
      name,
      scene,
      host: a.id,
      members: [a.id],
      users: [],
      invites: [],
      public: false,
      access: token(),
      watch: null,
      started: 0,
    })
  }
  a.starterLoungesAdded = true
  save(a)
}
export const members = (s) => s.roles.flatMap((r) => r.users)
export const role = (s, id) => s?.roles?.find((r) => r.users.includes(id))
export const canPost = (s, id, c) =>
  role(s, id)?.post && !s.muted.includes(id) && (c.kind !== 'Announcements' || role(s, id).manage)
export const inRoom = (r, id) => r?.kind === 'live' && r.users.includes(id)

function loungeChannels(starter) {
  const topic = {
    arcade: 'game-clips',
    racing: 'race-day',
    moon: 'late-night',
    orbit: 'stargazing',
    cafe: 'study-notes',
  }
  return [
    { id: 'chat', kind: 'Text', name: 'general' },
    { id: 'topic', kind: 'Text', name: topic[starter] || 'off-topic' },
    { id: 'news', kind: 'Announcements', name: 'announcements' },
    { id: 'board', kind: 'Forum', name: 'discussions' },
    { id: 'voice', kind: 'Voice', name: 'Hangout' },
  ]
}

// Channel permissions follow lasting membership, never the list of callers.
// The first member owns the lounge even when someone else hosts a call.
export function channelSpace(id) {
  const room = space(id)
  if (room?.kind === 'server') return room
  if (room?.kind !== 'live' || room.voice || !room.members.length) return
  const parent = room.server && space(room.server)
  if (room.server && parent?.kind !== 'server') return
  const [owner, ...others] = room.members
  return {
    id,
    kind: 'lounge',
    name: room.name,
    owner,
    access: room.access,
    icon: room.starter || 'custom',
    cover: room.scene,
    desc: '',
    emoji: '⚡',
    channels: room.channels || loungeChannels(room.starter),
    muted: parent ? parent.muted.filter((i) => room.members.includes(i)) : [],
    roles: [
      { name: 'Owner', users: [owner], manage: true, post: true },
      { name: 'Member', users: others, manage: false, post: true },
    ],
  }
}

function canEnterChannel(parent, id) {
  return !!role(parent, id) && !parent.muted.includes(id)
}
export function canJoin(r, id) {
  return (
    r?.kind === 'live' &&
    (r.users.length > 0 || (r.public && r.listed) || r.members.includes(id) || r.invites.includes(id)) &&
    !blocked(r.host, id) &&
    (!r.members.length || !blocked(r.members[0], id)) &&
    !r.users.some((x) => blocked(x, id)) &&
    (r.server
      ? canEnterChannel(channelSpace(r.server), id)
      : r.public || r.invites.includes(id) || r.members.includes(id))
  )
}
// Membership survives switching calls and restarting Surge. Voice channels
// already belong to a server and only need a room while people are connected.
function settleRoom(r) {
  if (!r.users.length) {
    if (!r.members.length) return remove(r)
    r.host = r.members[0]
    r.watch = null
  } else if (!r.users.includes(r.host)) r.host = r.users[0]
  if (!r.users.includes(r.share)) r.share = null
  save(r)
}
function updateChildCalls(id) {
  const parent = channelSpace(id)
  for (const r of spaces.values()) {
    if (r.kind !== 'live' || r.server !== id) continue
    r.members = r.members.filter((i) => role(parent, i))
    r.invites = r.invites.filter((i) => role(parent, i))
    r.users = r.users.filter((i) => canEnterChannel(parent, i))
    settleRoom(r)
    if (!r.voice) updateChildCalls(r.id)
  }
}
export function restoreLounges() {
  for (const r of spaces.values()) {
    if (r.kind !== 'live') continue
    if (r.members?.length && !r.users.length && !r.share && !r.watch) continue
    r.members ??= r.voice ? [] : [...r.users]
    r.users = []
    settleRoom(r)
  }
}
export function exitRoom(r, id) {
  r.users = without(r.users, id)
  settleRoom(r)
}
export function leaveAll(id, except) {
  for (const r of spaces.values()) if (r.id !== except && inRoom(r, id)) exitRoom(r, id)
}
function urlFor(provider, raw) {
  let u
  try {
    u = new URL(raw)
  } catch {
    need(false, 'Paste a valid HTTPS video link.')
  }
  const site = u.hostname.replace(/^www\./, '')
  need(u.protocol === 'https:' && !u.username && !u.password && !u.port, 'Use a secure video link.')
  if (provider === 'YouTube') {
    need(['youtube.com', 'm.youtube.com', 'youtu.be'].includes(site), 'Paste a YouTube video URL.')
    const video =
      site === 'youtu.be'
        ? u.pathname.slice(1)
        : u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/)?.[1]
    need(/^[\w-]{11}$/.test(video || ''), 'Check the YouTube video ID.')
    return { provider, url: 'https://www.youtube.com/watch?v=' + video, video }
  }
  need(
    (provider === 'Netflix' && site === 'netflix.com') ||
      (provider === 'FanCode' && site === 'fancode.com'),
    'Choose the service that matches this link.',
  )
  return { provider, url: u.href }
}
export function lounge(a, p) {
  const id = a.id
  let r = space(p.id)
  if (p.action === 'create') {
    const server = p.server ? channelSpace(p.server) : null
    const textOnly = p.textOnly === true
    if (p.server) need(canEnterChannel(server, id) && (server.kind === 'server' || p.voice))
    if (textOnly) need(!p.voice && !p.service)
    if (p.voice) {
      need(server?.channels.some((c) => c.kind === 'Voice' && c.id === p.voice))
      if (server.kind === 'lounge' && p.voice === 'voice')
        return lounge(a, { action: 'join', id: server.id })
      const existing = [...spaces.values()].find(
        (x) => x.kind === 'live' && x.server === p.server && x.voice === p.voice,
      )
      if (existing) return lounge(a, { action: 'join', id: existing.id })
    }
    const invites = [...new Set(p.invites || [])]
      .filter((i) => a.friends.includes(i) && !blocked(id, i))
      .slice(0, 25)
    if (server)
      need(
        invites.every((i) => role(server, i)),
        'Only members can enter a server call.',
      )
    const watch = p.service
      ? { ...urlFor(p.service, str(p.url, 1500, 1)), playing: false, position: 0, at: Date.now() }
      : null
    r = {
      id: 'l' + sid(),
      kind: 'live',
      host: id,
      users: textOnly ? [] : [id],
      members: p.voice ? [] : [id],
      name: str(p.name, 48, 1),
      scene: scenes.includes(p.scene) ? p.scene : 'rooftop',
      public: !server && p.public === true,
      listed: !server && p.public === true && textOnly,
      server: server?.id,
      voice: p.voice,
      invites,
      watch,
      started: textOnly ? 0 : Date.now(),
      access: token(),
    }
    if (!textOnly) leaveAll(id)
    invites.forEach((i) => notify(i, id, 'invited you to ' + r.name, '/live/' + r.id))
  } else {
    need(r?.kind === 'live', 'That lounge has ended.')
    if (p.action === 'leave') {
      need(r.members.includes(id) || inRoom(r, id))
      r.members = without(r.members, id)
      r.invites = without(r.invites, id)
      exitRoom(r, id)
      if (!r.voice) updateChildCalls(r.id)
      return
    }
    if (p.action === 'channel' || p.action === 'settings') {
      const s = channelSpace(r.id)
      need(s?.owner === id && canEnterChannel(s, id), 'Only the lounge owner can do that.')
      if (p.action === 'channel') {
        const channels = validateChannels([...s.channels, p.channel])
        const newName = channels.at(-1).name.toLowerCase()
        need(!s.channels.some((c) => c.name.toLowerCase() === newName), 'That channel already exists.')
        r.channels = channels
      } else {
        need(scenes.includes(p.scene))
        r.name = str(p.name, 48, 1)
        r.scene = p.scene
        r.public = r.listed = !r.server && p.public === true
      }
    } else if (p.action === 'join') {
      const link = !!r.access && p.access === r.access
      const entry = link ? { ...r, invites: add(r.invites, id) } : r
      need(canJoin(entry, id), 'This is a private lounge. Ask the host for an invite.')
      if (p.textOnly === true) {
        need(!r.voice, 'Open the parent lounge for text channels.')
        r.members = add(r.members, id)
        save(r)
        return r.id
      }
      need(r.users.length < 10 || r.users.includes(id), 'This lounge is full.')
      leaveAll(id, r.id)
      if (!r.users.length) {
        r.host = id
        r.started = Date.now()
      }
      if (!r.voice) r.members = add(r.members, id)
      r.users = add(r.users, id)
    } else {
      need(inRoom(r, id))
      if (p.action === 'disconnect') return exitRoom(r, id)
      if (p.action === 'invite') {
        need(
          a.friends.includes(p.to) &&
            !blocked(id, p.to) &&
            (!r.server || canEnterChannel(channelSpace(r.server), p.to)),
          'Invite a friend who can access this room.',
        )
        r.invites = add(r.invites, p.to)
        notify(p.to, id, 'invited you to ' + r.name, '/live/' + r.id)
      } else if (p.action === 'share') {
        need(!r.share || r.share === id, 'Someone else is sharing.')
        r.share = p.on ? id : null
      } else {
        need(r.host === id, 'Only the host can do that.')
        switch (p.action) {
          case 'scene':
            need(scenes.includes(p.scene))
            r.scene = p.scene
            break
          case 'rename':
            need(r.voice || r.members[0] === id, 'Only the lounge owner can change its visibility.')
            r.name = str(p.name, 48, 1)
            r.public = !r.server && !!p.public
            if (!r.public) r.listed = false
            break
          case 'watch':
            r.watch = {
              ...urlFor(p.service, str(p.url, 1500, 1)),
              position: 0,
              playing: false,
              at: Date.now(),
            }
            break
          case 'sync':
            need(r.watch?.video && Number.isFinite(p.position) && p.position >= 0 && p.position < 604800)
            Object.assign(r.watch, { position: p.position, playing: !!p.playing, at: Date.now() })
            break
          case 'stop':
            r.watch = null
            break
          case 'end':
            r.users = []
            settleRoom(r)
            return
          default:
            need(false)
        }
      }
    }
  }
  save(r)
  return r.id
}
function validateChannels(list) {
  need(
    Array.isArray(list) && list.length <= 80 && list.some((c) => c?.id === 'chat' && c.kind === 'Text'),
  )
  need(new Set(list.map((x) => x?.id)).size === list.length)
  return list.map((c) => {
    need(
      typeof c?.id === 'string' &&
        /^[a-z0-9_-]{1,64}$/i.test(c.id) &&
        ['Text', 'Voice', 'Announcements', 'Forum'].includes(c.kind),
    )
    return { id: c.id, kind: c.kind, name: str(c.name, 40, 1) }
  })
}
const settings = (p) => ({
  name: str(p.name, 48, 1),
  desc: str(p.desc, 160),
  cover: str(p.cover, 25),
  emoji: str(p.emoji, 12),
})
export function serverAction(a, p) {
  const id = a.id
  if (p.action === 'create') {
    const s = {
      id: 's' + sid(),
      kind: 'server',
      owner: id,
      ...settings(p.server),
      icon: 'custom',
      category: 'Community',
      channels: validateChannels(p.server.channels),
      roles: [
        { name: 'Admin', post: true, manage: true, users: [id] },
        { name: 'Moderator', post: true, manage: true, users: [] },
        { name: 'Member', post: true, manage: false, users: [] },
      ],
      muted: [],
      access: token(),
    }
    save(s)
    return s.id
  }
  const s = space(p.id)
  need(s?.kind === 'server', 'This server could not be found.')
  if (p.action === 'join') {
    if (role(s, id)) return s.id
    need(!blocked(id, s.owner) && p.access === s.access, 'Invalid invite. Ask a member for a new link.')
    s.roles.find((x) => x.name === 'Member').users.push(id)
  } else if (p.action === 'leave') {
    need(role(s, id) && s.owner !== id, 'Owners must stay in their server.')
    for (const x of s.roles) x.users = without(x.users, id)
  } else {
    need(role(s, id)?.manage, 'Only administrators can change server settings.')
    const patch = p.patch
    if (patch.roles) {
      need(id === s.owner, 'Only the server owner can change permissions or roles.')
      const all = members(s)
      const roles = patch.roles.map((x) => ({
        name: str(x.name, 24, 1),
        manage: !!x.manage,
        post: !!x.post,
        users: x.users.map((u) => u || id),
      }))
      const users = roles.flatMap((x) => x.users)
      need(
        roles.length <= 32 &&
          new Set(roles.map((x) => x.name)).size === roles.length &&
          roles.some((x) => x.name === 'Member' && !x.manage) &&
          roles[0].manage &&
          roles[0].users.includes(id),
        'Keep the owner and the base Member role.',
      )
      need(
        new Set(users).size === users.length && users.every((i) => all.includes(i)),
        'New members must accept an invitation.',
      )
      if (users.length < all.length) s.access = token()
      s.roles = roles
    } else if (patch.channels) {
      const channels = validateChannels(patch.channels)
      need(s.channels.every((c, i) => channels[i]?.id === c.id && channels[i].kind === c.kind))
      s.channels = channels
    } else if (patch.muted) {
      const mute = patch.muted.map((i) => i || id)
      need(
        mute.every((i) => role(s, i) && i !== s.owner && (id === s.owner || !role(s, i).manage)),
        'Cannot mute that administrator.',
      )
      s.muted = mute
    } else Object.assign(s, settings(patch))
  }
  s.muted = s.muted.filter((i) => role(s, i))
  save(s)
  updateChildCalls(s.id)
  return s.id
}
export function group(a, p) {
  const users = [...new Set(p.users)]
  need(
    users.length >= 2 &&
      users.length < (active(a) ? 25 : 10) &&
      users.every(
        (i) => a.friends.includes(i) && !blocked(i, a.id) && users.every((j) => !blocked(i, j)),
      ),
    'Choose at least two friends who can chat together.',
  )
  const g = { id: 'g' + sid(), kind: 'group', name: str(p.name, 36, 1), players: [a.id, ...users] }
  save(g)
  for (const i of g.players) {
    const u = account(i)
    u.chats[g.id] = { at: Date.now() }
    save(u)
    notify(i, a.id, 'added you to ' + g.name, '/messages/' + g.id)
  }
  return g.id
}
