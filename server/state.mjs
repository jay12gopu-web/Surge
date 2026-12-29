import {
  account,
  accounts,
  spaces,
  space,
  save,
  need,
  str,
  get,
  run,
  blocked,
  notify,
  add,
  without,
  active,
} from './db.mjs'
import {
  leaveAll,
  role,
  members,
  canJoin,
  channelSpace,
  lounge,
  group,
  serverAction,
  exitRoom,
} from './rooms.mjs'
import { viewGame, leaveGame, library, gameAction } from './games.mjs'
import { history, message, openChat } from './chat.mjs'
import { audiences, pictureLinks, profileFields } from './profile.mjs'
export const online = new Set()
export const integrations = {
  steam: !!(process.env.STEAM_API_KEY && process.env.SURGE_ORIGIN),
  billing: !!(
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET &&
    process.env.RAZORPAY_PLAN_ID
  ),
  preview:
    process.env.SURGE_PREVIEW === '1' ||
    (process.argv.includes('--dev') && process.env.SURGE_PREVIEW !== '0'),
  cloud: !!(process.env.SURGE_BACKUP_URL?.startsWith('https://') && process.env.SURGE_BACKUP_TOKEN),
}
export function boosted(server) {
  return (
    server?.kind === 'server' &&
    members(server).some((i) => active(account(i)) && account(i).perks.boosts?.includes(server.id))
  )
}
function person(a, u) {
  const { name, handle, id, bio, status, accent, interests, banner, perks } = u
  const hidden = blocked(id, a.id)
  const visible = a.id === id || (!hidden && u.prefs.activity !== false && a.friends.includes(id))
  const presence = visible && online.has(id) ? u.presence : 'offline'
  return {
    id: a.id === id ? 0 : id,
    name,
    handle,
    ...pictureLinks(a, u),
    bio: hidden ? '' : bio,
    status: visible ? status : '',
    accent,
    interests: hidden ? '' : interests,
    banner,
    presence,
    online: presence !== 'offline',
    game: 0,
    ring: active(u) && perks.ring,
    styled: active(u) && perks.styledName,
    custom: !hidden && active(u) ? perks.banner : null,
    mutual: a.friends.filter((x) => !hidden && u.friends.includes(x)),
  }
}
// Locally added DM contacts have no login and belong to one person's address book.
function visibleContact(viewer, other) {
  return other && other.id !== viewer.id &&
    (other.localContactFor == null || other.localContactFor === viewer.id)
}
export function view(a) {
  const id = a.id,
    local = (x) => (x === id ? 0 : x)
  function community(s) {
    const { name, desc, emoji, channels, icon, cover, category } = s
    return {
      id: s.id,
      lounge: s.kind === 'lounge',
      boosted: boosted(s),
      name,
      desc,
      emoji,
      channels,
      icon,
      cover,
      category,
      access: s.access,
      owner: local(s.owner),
      size: String(members(s).length),
      roles: s.roles.map((x) => ({ ...x, users: x.users.map(local) })),
      muted: s.muted.map(local),
    }
  }
  const servers = [],
    live = [],
    rooms = [],
    groups = []
  for (const r of spaces.values()) {
    if (r.kind === 'server' && role(r, id)) servers.push(community(r))
    if (r.kind === 'group' && r.players.includes(id)) groups.push(r)
    if (r.kind === 'game' && r.players.includes(id)) rooms.push(viewGame(r, id))
    if (r.kind === 'live' && (r.members.includes(id) || canJoin(r, id))) {
      const { access, invites, watch, members: joined, channels, ...meta } = r
      const member = joined.includes(id)
      live.push({
        ...meta,
        member,
        community: member ? community(channelSpace(r.id)) : undefined,
        inside: r.users.includes(id),
        access: r.users.includes(id) && !r.server ? access : undefined,
        watch: r.users.includes(id) ? watch : undefined,
      })
    }
  }
  const chats = Object.entries(a.chats)
    .flatMap(([key, c]) => {
      const g = groups.find((x) => x.id === key)
      if (!g && !channelAllowed(a, Number(key))) return []
      return [
        {
          id: key,
          name: g?.name || account(+key).name,
          users: g ? without(g.players, id) : [+key],
          unread: 0,
          ...c,
        },
      ]
    })
    .sort((x, y) => y.at - x.at)
  const premium = active(a)
  const sub = get('select status,ending from subscriptions where account=?', id)
  const ice = []
  if (process.env.STUN_URL) ice.push({ urls: process.env.STUN_URL })
  if (process.env.TURN_SECRET && process.env.TURN_URL) {
    const username = Math.floor(Date.now() / 1000 + 3600) + ':' + id
    ice.push({ urls: process.env.TURN_URL, username, credential: turnCredential(username) })
  }
  return {
    id,
    guest: a.guest,
    me: person(a, a),
    people: [...accounts.values()].filter((x) => visibleContact(a, x)).map((x) => person(a, x)),
    prefs: a.prefs,
    favorites: a.favorites,
    blocked: a.blocked,
    requests: a.requests,
    sent: [...accounts.values()].filter((x) => x.requests.includes(id)).map((x) => x.id),
    users: a.friends,
    alerts: a.alerts.filter((x) => !blocked(id, x.user)),
    read: a.read || [],
    reports: allReports(id),
    servers,
    joined: servers.map((x) => x.id),
    live,
    rooms,
    chats,
    messages: history(a),
    library: a.library,
    libraries: Object.fromEntries(a.friends.map((x) => [x, account(x).library])),
    membership: premium
      ? {
          started: a.started,
          periodEnd: a.until,
          cycle: 'monthly',
          renewal: !!sub && !sub.ending,
          preview: a.preview,
        }
      : null,
    perks: premium ? a.perks : {},
    billing: sub?.status,
    steam: !!a.steam,
    integrations,
    ice,
    scores: a.scores,
    now: Date.now(),
  }
}
import { createHmac } from 'node:crypto'
const turnCredential = (name) => createHmac('sha1', process.env.TURN_SECRET).update(name).digest('base64')
const allReports = (id) =>
  Array(get('select count(*) as n from reports where reporter=?', id).n).fill('Submitted')
function channelAllowed(a, id) {
  return a.friends.includes(id) && !blocked(a.id, id)
}
function relations(a, p) {
  const b = account(p.to),
    id = a.id
  need(visibleContact(a, b))
  if (p.action === 'block' || p.action === 'remove') {
    if (p.action === 'block') {
      a.blocked = add(a.blocked, b.id)
      for (const r of spaces.values()) {
        if (r.kind === 'live' && r.users.includes(id) && r.users.includes(b.id)) exitRoom(r, id)
        if (r.kind === 'game' && r.players.includes(id) && r.players.includes(b.id)) leaveGame(r, id)
      }
    }
    for (const [u, i] of [
      [a, b.id],
      [b, id],
    ]) {
      for (const key of ['friends', 'favorites', 'requests']) u[key] = without(u[key], i)
      save(u)
    }
    return
  }
  if (p.action === 'unblock') {
    a.blocked = without(a.blocked, b.id)
    save(a)
    return
  }
  need(!blocked(b.id, id), 'This user is unavailable.')
  if (p.action === 'decline') a.requests = without(a.requests, b.id)
  else if (p.action === 'cancel') b.requests = without(b.requests, id)
  else if (a.requests.includes(b.id)) {
    a.requests = without(a.requests, b.id)
    b.requests = without(b.requests, id)
    a.friends = add(a.friends, b.id)
    b.friends = add(b.friends, id)
    notify(b.id, id, 'accepted your friend request', '/friends')
  } else {
    need(
      b.prefs.requests !== 'Nobody' &&
        (b.prefs.requests !== 'Friends of friends' || a.friends.some((i) => b.friends.includes(i))),
      'Friend requests are restricted by this user.',
    )
    need(!a.friends.includes(b.id) && !b.requests.includes(id), 'Request already sent.')
    b.requests.push(id)
    notify(b.id, id, 'sent a friend request', '/friends?view=Requests')
  }
  save(a)
  save(b)
}
export function perform(a, op, p) {
  const id = a.id
  switch (op) {
    case 'relation':
      return relations(a, p)
    case 'profile':
      Object.assign(a, profileFields(a, p))
      break
    case 'prefs':
      need(JSON.stringify(p).length < 4000)
      if (p.pictures !== undefined) need(audiences.includes(p.pictures))
      for (const [key, v] of Object.entries(p))
        if (/^[a-zA-Z]{2,16}$/.test(key) && typeof v !== 'object') a.prefs[key] = v
      break
    case 'favorites':
      a.favorites = [...new Set(p.ids)].filter((i) => a.friends.includes(i))
      break
    case 'read':
      a.read = a.alerts.map((x) => x.id).filter((i) => p.ids.includes(i))
      break
    case 'report':
      need(account(p.to) && id !== p.to)
      run(
        'insert into reports(reporter,subject,reason,note,created) values(?,?,?,?,?)',
        id,
        p.to,
        str(p.reason, 60, 1),
        str(p.note, 1200),
        Date.now(),
      )
      break
    case 'chat':
      return openChat(a, p)
    case 'message':
      return message(a, p)
    case 'group':
      return group(a, p)
    case 'server':
      return serverAction(a, p)
    case 'lounge':
      return lounge(a, p)
    case 'library':
      return library(a, p)
    case 'game':
      return gameAction(a, p)
    case 'preview':
      need(integrations.preview && !integrations.billing && (!active(a) || a.preview))
      a.preview = !!p.start
      a.started = Date.now()
      a.until = p.start ? Date.now() + 30 * 86400000 : 0
      break
    case 'perks':
      need(active(a) && JSON.stringify(p).length < 16000)
      if (p.banner) need(['cozy', 'city', 'gaming', 'rooftop', 'space', 'study'].includes(p.banner))
      if (p.boosts)
        need(Array.isArray(p.boosts) && p.boosts.length <= 2 && p.boosts.every((x) => role(space(x), id)))
      a.perks = { ...a.perks, ...p }
      break
    default:
      need(false, 'Unknown action.')
  }
  save(a)
}
