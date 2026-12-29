import { all, get, run, need, account, space, sid, save, notify, blocked, active, str } from './db.mjs'
import { channelSpace, members, role, canPost, inRoom } from './rooms.mjs'
const pair = (id, to) => 'dm:' + Math.min(id, to) + ':' + Math.max(id, to)
export function channel(id, key) {
  const [kind, uid, c, t, msg, ...extra] = key.split(':')
  if (kind === 'server') {
    const s = channelSpace(uid),
      ch = s?.channels?.find((x) => x.id === c && x.kind !== 'Voice')
    if (
      !ch ||
      !role(s, id) ||
      extra.length ||
      ![3, 5].includes(key.split(':').length) ||
      (t !== undefined &&
        (t !== 'thread' ||
          !get('select id from messages where id=? and channel=?', msg, 'server:' + uid + ':' + c)))
    )
      return
    return {
      users: members(s),
      post: canPost(s, id, ch),
      mod: role(s, id).manage,
      key,
      local: key,
      url: '/lounge/' + uid + '/' + c,
    }
  }
  if (kind === 'room' && inRoom(space(uid), id)) {
    // The lounge persists, but messages and files stay scoped to this call.
    const room = space(uid),
      local = 'room:' + uid,
      session = local + ':' + room.started
    if (key === local || key === session) return { users: room.users, post: true, key: session, local }
  }
  const g = space(key)
  if (g?.kind === 'group' && g.players.includes(id))
    return { users: g.players, post: true, key, local: key, url: '/messages/' + key }
  if (kind === 'dm' && [+uid, +c].includes(id)) key = String(+uid === id ? c : uid)
  const to = Number(key)
  if (
    !Number.isSafeInteger(to) ||
    to < 1 ||
    String(to) !== key ||
    to === id ||
    blocked(to, id) ||
    !account(id).friends.includes(to)
  )
    return
  return { users: [id, to], post: true, key: pair(id, to), local: key, url: '/messages/' + id, dm: true }
}
export function history(a) {
  const result = Object.create(null),
    seen = new Map()
  for (const row of all('select id,channel,author,sent,details from messages order by sent,rowid')) {
    if (!seen.has(row.channel)) seen.set(row.channel, channel(a.id, row.channel))
    const info = seen.get(row.channel)
    if (!info || info.key !== row.channel || blocked(a.id, row.author)) continue
    const { reactions = {}, ...m } = JSON.parse(row.details)
    const mine = [],
      react = Object.create(null)
    for (const [emoji, people] of Object.entries(reactions)) {
      const count = people.filter((i) => !blocked(a.id, i)).length
      if (count) react[emoji] = count
      if (people.includes(a.id)) mine.push(emoji)
    }
    const read =
      info.dm &&
      a.id === row.author &&
      account(+info.local).prefs.receipts !== false &&
      account(+info.local).chats[a.id]?.seen >= row.sent
    ;(result[info.local] ??= []).push({
      ...m,
      id: row.id,
      at: row.sent,
      user: row.author === a.id ? 0 : row.author,
      react,
      mine,
      read,
    })
  }
  return result
}
export function openChat(a, p) {
  const key = str(p.key, 64, 1)
  const info = channel(a.id, key)
  need(info && info.local === key && !key.includes(':'), 'Add each other as friends to start a chat.')
  const c = (a.chats[key] ??= { at: Date.now() })
  if (p.read) {
    c.seen = Date.now()
    c.unread = 0
  }
  if (typeof p.archive === 'boolean') c.archive = p.archive
  if (typeof p.pin === 'boolean') c.pin = p.pin
  save(a)
}
export function message(a, p) {
  const key = str(p.key, 160, 1),
    info = channel(a.id, key)
  need(info?.local === key, 'You can no longer access this conversation.')
  const max = active(a) ? 4000 : 2000
  if (p.id) {
    const row = get('select * from messages where id=? and channel=?', p.id, info.key)
    need(row, 'Message no longer exists.')
    const m = JSON.parse(row.details)
    if (p.action === 'delete') {
      need(row.author === a.id || info.mod)
      run('delete from messages where id=? or channel=?', p.id, info.key + ':thread:' + p.id)
      return
    }
    need(info.post)
    if (p.action === 'edit') {
      need(row.author === a.id)
      m.text = str(p.text, max, 1)
      m.edited = true
    } else if (p.action === 'pin') m.pinned = !!p.pinned
    else if (p.action === 'react') {
      const icon = str(p.emoji, 24, 1)
      need(!Object.hasOwn(Object.prototype, icon))
      const map = (m.reactions ??= {}),
        ids = map[icon] || []
      if (!map[icon]) need(Object.keys(map).length < 50)
      map[icon] = ids.includes(a.id) ? ids.filter((x) => x !== a.id) : [...ids, a.id]
    } else need(false)
    run('update messages set details=? where id=?', JSON.stringify(m), p.id)
    return
  }
  need(info.post)
  const m = { text: str(p.text, max) },
    id = sid(),
    at = Date.now()
  if (p.file) {
    const f = get('select name,type from files where id=? and owner=? and message is null', p.file, a.id)
    need(f, 'File unavailable. Try uploading again.')
    m.media = { ...f, src: '/api/file/' + p.file }
  }
  need(m.text || m.media, 'Enter a message or attach a file.')
  if (p.quote) m.quote = str(p.quote, 4200)
  if (p.link) {
    need(/^\/(invite|games|live|friends)\/[a-z0-9/_-]+$/i.test(p.link))
    m.link = p.link
  }
  run('insert into messages values(?,?,?,?,?)', id, info.key, a.id, at, JSON.stringify(m))
  if (p.file) run('update files set message=? where id=?', id, p.file)
  for (const i of info.users) {
    if (blocked(i, a.id)) continue
    if (!key.includes(':')) {
      const u = account(i),
        k = info.dm && i !== a.id ? String(a.id) : key
      const c = (u.chats[k] ??= {})
      c.archive = false
      c.at = at
      c.unread = i === a.id ? 0 : (c.unread || 0) + 1
      save(u)
    }
    if (info.url)
      notify(
        i,
        a.id,
        'sent a message' + (key.startsWith('server:') ? ' in ' + space(key.split(':')[1]).name : ''),
        info.url,
      )
  }
}
export function download(a, key) {
  const f = get(
    'select name,type,channel,author from files f join messages m on f.message=m.id where f.id=?',
    key,
  )
  need(f && channel(a.id, f.channel)?.key === f.channel && !blocked(a.id, f.author))
  return { ...f, bytes: Buffer.from(get('select bytes from files where id=?', key).bytes) }
}
