import { useEffect, useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Archive,
  Check,
  ChevronRight,
  Copy,
  LogOut,
  Mail,
  MessageCircle,
  Pin,
  Plus,
  Settings,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { alerts, games, people, uid, matches } from '../data/catalog'
import {
  useData,
  useUI,
  pop,
  close,
  ui,
  set,
  user,
  copy,
  flip,
  toast,
  key,
  markAll,
  patchChat,
  send,
  openChat,
  act,
  logout,
  favorite,
  patchCall,
  type Pop,
} from '../data/store'
import { AccountLabel, Avatar, Empty, Filter, FriendRow, IconBtn, cls, useDM } from './ui'
import { EditProfile, Profile } from '../pages/Social'
import { hasLoungeSpace } from '../data/store'
import { limits } from '../data/shock'
import { AddServer, AddChannel, Manage, route } from '../pages/Servers'

import { NewLive, LoungeSettings } from '../pages/Live'
import { ChatRow } from './Shell'
const titles: Record<string, string> = {
  newLive: 'Create lounge',
  loungeSettings: 'Lounge settings',
  leaveLive: 'Leave lounge?',
  search: 'Search Surge',
  alerts: 'Notifications',
  requests: 'Friend requests',
  inbox: 'Inbox',
  addServer: 'Create a server',
  joinServer: 'Join a server',
  channel: 'Create channel',
  manage: 'Server settings',
  invite: 'Invite friends',
  edit: 'Edit profile',
  report: 'Report user',
  contact: 'New message',
  group: 'New group',
  createGame: 'Private game',
  joinGame: 'Join a room',
  confirm: 'Reset local data?',
  favorites: 'Favourites',
  editGroup: 'Chat options',
}
function SearchAll() {
  const [q, change] = useState(''),
    s = useData(),
    dm = useDM()
  const items = people
    .slice(1)
    .filter((p) => !s.blocked.includes(p.id) && matches(p.name + ' @' + p.handle, q))
    .slice(0, 4)
  const links = [
    ...s.communities.map((v) => ({
      title: v.name,
      kind: v.lounge ? 'Lounge' : 'Server',
      to: route(v),
      icon: Users,
    })),
    ...s.chats
      .filter((c) => !s.blocked.includes(c.users[0]))
      .map((c) => ({ title: c.name, kind: 'Chat', to: '/messages/' + c.id, icon: MessageCircle })),
  ]
    .filter((v) => matches(v.title + ' ' + v.kind, q))
    .slice(0, 12)
  return (
    <div
      className="form"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement)
          e.currentTarget.querySelector<HTMLElement>('.results a, .results button')?.click()
      }}
    >
      <input
        className="field"
        autoFocus
        placeholder="Friends, chats and lounges…"
        aria-label="Search Surge"
        value={q}
        onChange={(e) => change(e.target.value)}
      />
      <div className="results">
        {items.map((p) => (
          <button
            key={p.id}
            className="row"
            onClick={() => (s.users.includes(p.id) ? dm(p.id) : pop('user', p.id))}
          >
            <Avatar id={p.id} size={30} />
            {p.name}
            <small>@{p.handle}</small>
          </button>
        ))}
        {links.map(({ title, to, kind, icon: I }) => (
          <Link key={to} className="row" to={to} onClick={close}>
            <I size={19} />
            {title}
            <small>{kind}</small>
          </Link>
        ))}
        {!items.length && !links.length && <Empty>No matches</Empty>}
      </div>
    </div>
  )
}
function Invite({ p }: { p: Pop }) {
  const { users, favorites, membership, live, servers } = useData(),
    [q, change] = useState(''),
    [ids, toggle] = useState<number[]>([]),
    [name, rename] = useState(''),
    nav = useNavigate(),
    dm = useDM(),
    { call } = useUI()
  const group = p.kind === 'group',
    fav = p.kind === 'favorites',
    game = p.kind === 'createGame',
    contact = p.kind === 'contact'
  const link = location.href.split('#')[0] + '#' + p.link
  const lounge = p.link?.startsWith('/live/')
    ? live.find((r) => r.id === p.link?.split('/')[2])
    : undefined
  const parent = servers.find((s) => s.id === lounge?.server)
  const candidates = users.filter(
    (i) => matches(user(i).name, q) && (!parent || parent.roles.some((r) => r.users.includes(i))),
  )
  async function submit() {
    if (group) {
      const cap = limits(!!membership).group
      if (ids.length >= cap) return toast('Your plan supports ' + cap + ' people including you.')
      act('group', { name, users: ids }, (id) => {
        nav('/messages/' + id)
        close()
      })
    } else if (p.link) {
      try {
        await Promise.all(ids.map((i) => send(String(i), 'Join me · ' + p.id, { link: p.link })))
        toast('Invitations sent')
        close()
      } catch {
        toast('Unable to send invitation.')
      }
    }
  }
  return (
    <div className="form">
      {group && (
        <input
          className="field"
          value={name}
          onChange={(e) => rename(e.target.value)}
          placeholder="Group name"
          maxLength={35}
        />
      )}
      {p.link && (
        <div className="field row">
          <input
            value={link}
            readOnly
            aria-label="Invite link"
            onClick={(e) => e.currentTarget.select()}
          />
          <IconBtn icon={Copy} label="Copy invite link" onClick={() => copy(link)} />
        </div>
      )}
      {game && <strong>{games[Number(p.id)].name}</strong>}
      {p.link && (
        <small>
          {parent
            ? 'Only members of ' + parent.name + ' can use this link.'
            : 'Anyone with this link can join. Share it privately.'}
        </small>
      )}
      <Filter value={q} onChange={change} placeholder="Search friends" />
      <div className="results select-friends">
        {candidates.map((i) => {
          const selected = (fav ? favorites : ids).includes(i)
          return (
            <button
              key={i}
              className="row"
              aria-pressed={selected}
              onClick={() => (contact ? dm(i) : fav ? favorite(i) : toggle(flip(ids, i)))}
            >
              <Avatar id={i} size={32} status />
              {user(i).name}
              <span className="ml-auto">
                {contact ? (
                  <ChevronRight size={15} />
                ) : selected ? (
                  <Check size={18} />
                ) : (
                  <Plus size={16} />
                )}
              </span>
            </button>
          )
        })}
        {!candidates.length && (
          <Empty>
            No friends found.
            <Link to="/friends?view=Add%20friend" className="purple" onClick={close}>
              {' '}
              Find people
            </Link>
          </Empty>
        )}
      </div>
      {!contact && !fav && (
        <button
          className="primary"
          onClick={submit}
          disabled={!game && (!ids.length || (group && (ids.length < 2 || !name.trim())))}
        >
          {game ? 'Create room' : group ? 'Create group · Pick at least two' : 'Send invites'}{' '}
          {ids.length || ''}
        </button>
      )}
    </div>
  )
}
function JoinCode({ game }: { game: boolean }) {
  const [code, change] = useState(''),
    { servers, matches, joined } = useData(),
    nav = useNavigate()
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        const path = code.trim().split('#').at(-1)!
        const parts = path
          .split(/^\/(?:live|invite)\//)
          .at(-1)!
          .split('/')
        if (parts.length !== 2) return toast('Paste a valid invite link.')
        act(
          path.startsWith('/live/') ? 'lounge' : 'server',
          { action: 'join', textOnly: true, id: parts[0], access: parts[1] },
          (id) => {
            close()
            nav('/lounge/' + id + '/chat')
          },
        )
      }}
    >
      <input
        className="field"
        required
        autoFocus
        placeholder="Lounge or server invite link"
        value={code}
        onChange={(e) => change(e.target.value)}
      />
      <button className="primary">Join</button>
    </form>
  )
}
function Report({ p }: { p: Pop }) {
  const [reason, change] = useState('Harassment'),
    [note, edit] = useState('')
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        act('report', { to: Number(p.id), reason, note }, () => {
          toast('Report submitted')
          close()
        })
      }}
    >
      <strong>{user(Number(p.id)).name}</strong>
      <select className="field" value={reason} onChange={(e) => change(e.target.value)}>
        {['Harassment', 'Spam', 'Inappropriate content', 'Impersonation', 'Other'].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <textarea
        className="field"
        placeholder="Additional context"
        value={note}
        onChange={(e) => edit(e.target.value)}
      />
      <small>Reports are private and stored for review by the site operator.</small>
      <button className="primary">Submit report</button>
    </form>
  )
}
function Contents({ p }: { p: Pop }) {
  const { requests, chats, read, communities, live, blocked } = useData(),
    nav = useNavigate(),
    s = communities.find((v) => v.id === p.id),
    chat = chats.find((c) => c.id === p.id)
  switch (p.kind) {
    case 'newLive':
      return <NewLive dialog={p} />
    case 'loungeSettings': {
      const room = live.find((r) => r.id === p.id && r.member)
      return room && <LoungeSettings room={room} />
    }
    case 'leaveLive':
      return (
        <div className="form">
          <p>
            <strong>{p.label}</strong> will disappear from your sidebar. You may need another invite to
            rejoin.
          </p>
          <div className="row">
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button
              className="danger"
              onClick={() => act('lounge', { action: 'leave', id: p.id }, close)}
            >
              Leave lounge
            </button>
          </div>
        </div>
      )
    case 'search':
      return <SearchAll />
    case 'user':
      return <Profile compact person={Number(p.id)} />
    case 'menu':
      return (
        <div className="popup-menu">
          <Link to="/profile/0" onClick={close}>
            <Avatar id={0} size={36} status />
            <AccountLabel />
          </Link>
          <hr />
          {useData.getState().guest && (
            <>
              <Link to="/register">Save guest account</Link>
              <Link to="/login">Sign in</Link>
            </>
          )}
          <button onClick={() => pop('edit')}>
            <User />
            Edit profile
          </button>
          <button onClick={() => pop('requests')}>
            <UserPlus />
            Friend requests{requests.length > 0 && <b className="badge">{requests.length}</b>}
          </button>
          <button onClick={() => pop('inbox')}>
            <Mail />
            Inbox
          </button>
          <Link to="/settings" onClick={close}>
            <Settings />
            Settings
          </Link>
          <button
            className="danger"
            onClick={() => {
              logout()
            }}
          >
            <LogOut />
            Log out
          </button>
        </div>
      )
    case 'alerts':
      return (
        <>
          <div className="split mb-3">
            <button className="purple" onClick={markAll}>
              Mark all read
            </button>
            <Link
              to="/settings"
              onClick={close}
              className="icon-btn"
              aria-label="Notification preferences"
            >
              <Settings size={17} />
            </Link>
          </div>
          {!alerts.length && <Empty>No notifications yet.</Empty>}
          {alerts
            .filter((a) => !blocked.includes(a.user))
            .map((a) => (
              <Link
                key={a.id}
                className="notification row"
                to={a.url}
                onClick={() => {
                  if (!read.includes(a.id)) act('read', { ids: [...read, a.id] })
                  close()
                }}
              >
                <Avatar id={a.user} size={36} />
                <span className="flex-1">
                  <strong>{user(a.user).name}</strong> {a.text}
                </span>
                <small>{a.time}</small>
                {!read.includes(a.id) && <i />}
              </Link>
            ))}
        </>
      )
    case 'inbox':
      return (
        <>
          {chats
            .filter((c) => c.unread && !blocked.includes(c.users[0]))
            .map((c) => (
              <div key={c.id} onClick={close}>
                <ChatRow id={c.id} />
              </div>
            ))}
          {!chats.some((c) => c.unread && !blocked.includes(c.users[0])) && (
            <Empty icon={Check}>All caught up</Empty>
          )}
          <Link to="/messages" onClick={close} className="btn w-full mt-3">
            All messages
          </Link>
        </>
      )
    case 'requests':
      return (
        <>
          {requests.map((id) => (
            <FriendRow key={id} mode="request" id={id} />
          ))}
          {!requests.length && <Empty icon={Check}>No pending requests</Empty>}
          <Link to="/friends" className="btn w-full mt-3" onClick={close}>
            Manage friends
          </Link>
        </>
      )
    case 'editGroup':
      return chat ? (
        <div className="popup-menu">
          <strong>{chat.name}</strong>
          <hr />
          <button
            onClick={() => {
              patchChat(chat.id, { pin: !chat.pin })
              close()
            }}
          >
            <Pin />
            {chat.pin ? 'Unpin' : 'Pin'} chat
          </button>
          <button
            onClick={() => {
              patchChat(chat.id, { archive: !chat.archive })
              nav('/messages')
              close()
            }}
          >
            <Archive />
            {chat.archive ? 'Unarchive' : 'Archive'} chat
          </button>
          {(chat.users.length > 1 ? [0, ...chat.users] : chat.users).map((i) => (
            <button key={i} onClick={() => pop('user', i)}>
              <Avatar id={i} size={28} />
              <span className="ellipsis">
                <strong>{user(i).name}</strong>
                <small>@{user(i).handle}</small>
              </span>
            </button>
          ))}
        </div>
      ) : null
    case 'manage':
      return s && <Manage s={s} />
    case 'channel':
      return s && <AddChannel s={s} label={p.label} />
    case 'addServer':
      return <AddServer />
    case 'edit':
      return <EditProfile />
    case 'report':
      return <Report p={p} />
    case 'joinGame':
    case 'joinServer':
      return <JoinCode game={p.kind === 'joinGame'} />
    default:
      return <Invite p={p} />
  }
}
export function Dialogs() {
  const { pop: p, toast: message } = useUI()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!p) return
    const before = document.activeElement as HTMLElement | null
    if (!box.current?.contains(document.activeElement)) box.current?.focus()
    function trap(e: KeyboardEvent) {
      if (e.key !== 'Tab' || !box.current) return
      const list = Array.from(
        box.current.querySelectorAll<HTMLElement>(
          'input:enabled,select:enabled,textarea:enabled,button:enabled,a[href]',
        ),
      ).filter((n) => n.offsetParent)
      const first = list[0],
        last = list.at(-1)
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', trap)
    return () => {
      document.removeEventListener('keydown', trap)
      before?.focus?.({ preventScroll: true })
    }
  }, [p])
  const floating = p && ['menu', 'alerts', 'inbox', 'requests'].includes(p.kind),
    point = p?.x !== undefined && window.innerWidth > 760
  return (
    <>
      <AnimatePresence>
        {p && (
          <motion.div
            className={cls('overlay', (floating || point) && 'transparent')}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) close()
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={titles[p.kind] || p.kind}
              ref={box}
              tabIndex={-1}
              key={p.kind + p.id}
              className={cls('dialog hide-scroll', floating && 'top-pop', 'dialog-' + p.kind)}
              style={
                point
                  ? {
                      position: 'fixed',
                      left: Math.max(10, Math.min(innerWidth - 365, p.x!)),
                      top: Math.max(10, Math.min(innerHeight - 480, p.y!)),
                      width: 350,
                      maxHeight: 'calc(100dvh - 20px)',
                    }
                  : undefined
              }
              initial={{ opacity: 0, y: 6, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.18 }}
            >
              {titles[p.kind] && (
                <div className="dialog-head row">
                  <h2>{titles[p.kind]}</h2>
                  <IconBtn icon={X} label="Close" onClick={close} />
                </div>
              )}
              <Contents p={p} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {message && (
          <motion.div
            role="status"
            className="toast"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {message}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
