import { hasLoungeSpace } from '../data/store'
import { Rocket } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useNavigate, useParams, Navigate } from 'react-router-dom'
import {
  ChevronDown,
  ChevronRight,
  Hash,
  MessagesSquare,
  Megaphone,
  Volume2,
  Headphones,
  Lock,
  Globe2,
  Settings,
  Users,
  Plus,
  UserPlus,
  Trash2,
} from 'lucide-react'
import { channels, roles, uid, type Server, type Kind } from '../data/catalog'
import {
  useData,
  pop,
  act,
  startLive,
  enterLive,
  patchServer,
  close,
  patchCall,
  local,
  toast,
  user,
  flip,
} from '../data/store'
import {
  Avatar,
  IconBtn,
  FormField,
  ThemePicker,
  Tabs,
  Switch,
  Stack,
  tileStyle,
  ServerMark,
  profileAt,
} from '../components/ui'
import { Chat } from '../components/Chat'
import { scene } from '../data/network'
import { Collapse } from '../components/Shell'
export const route = (s: Server, id = 'chat') => '/lounge/' + s.id + '/' + id
const icons = { Text: Hash, Announcements: Megaphone, Forum: MessagesSquare, Voice: Volume2 }
const channelGroups = [
  { title: 'Text channels', kind: 'Text', icon: Hash },
  { title: 'Forums', kind: 'Forum', icon: MessagesSquare },
  { title: 'Voice chats', kind: 'Voice', icon: Volume2 },
] as const
const invite = (s: Server) =>
  pop('invite', s.name, { link: (s.lounge ? '/live/' : '/invite/') + s.id + '/' + s.access })
const settings = (s: Server) => pop(s.lounge ? 'loungeSettings' : 'manage', s.id)
export function ChannelList({ server: s }: { server: Server }) {
  const [fold, collapse] = useState<string[]>([])
  const boosted = useData((d) => !!s.boosted)
  const live = useData((x) => x.live)
  const room = live.find((r) => r.id === s.id)
  const manage = s.roles.some((r) => r.users.includes(0) && r.manage) && !s.muted.includes(0)
  return (
    <>
      {room ? (
        <div className="lounge-banner" style={{ backgroundImage: scene(room.scene) }}>
          <div className="split">
            <span className="row">
              {room.public ? <Globe2 size={14} /> : <Lock size={14} />}{' '}
              {room.public ? 'Public' : 'Private'}
            </span>
            <IconBtn icon={Settings} label="Lounge settings" onClick={() => settings(s)} />
          </div>
          <h2 className="truncate">{s.name}</h2>
          <small>
            {s.size} {s.size === '1' ? 'member' : 'members'}
          </small>
        </div>
      ) : (
        <div className="server-top theme-tile" style={tileStyle(s.cover)}>
          <div className="row justify-between">
            <ServerMark s={s} />
            {manage && (
              <IconBtn icon={Settings} label="Server settings" onClick={() => pop('manage', s.id)} />
            )}
          </div>
          <h2>{s.name}</h2>
          {boosted && (
            <span className="boost-badge">
              <Rocket size={13} />
              Boosted
            </span>
          )}
          <p>{s.desc}</p>
        </div>
      )}
      <div className="side-list hide-scroll">
        <button className="btn w-full" onClick={() => invite(s)}>
          <UserPlus size={16} />
          Invite friends
        </button>
        {!room && (
          <button className="btn w-full mt-2" onClick={() => startLive(s.name, [], s.id)}>
            Create lounge
          </button>
        )}
        {channelGroups.map(({ title, kind, icon: GroupIcon }) => (
          <div className="channel-group" key={title}>
            <div className="kicker">
              <button
                className="row"
                aria-expanded={!fold.includes(title)}
                onClick={() => collapse(flip(fold, title))}
              >
                <GroupIcon size={16} />
                {title}
                {fold.includes(title) ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
              </button>
              {manage && (
                <IconBtn
                  label={
                    s.lounge
                      ? kind === 'Forum'
                        ? 'Create forum'
                        : kind === 'Voice'
                          ? 'Create voice chat'
                          : 'Create text channel'
                      : 'Create channel'
                  }
                  icon={Plus}
                  size={15}
                  onClick={() => pop('channel', s.id, { label: kind })}
                />
              )}
            </div>
            {!fold.includes(title) &&
              s.channels
                .filter((c) => c.kind === kind || (kind === 'Text' && c.kind === 'Announcements'))
                .map((c) => {
                  const I = icons[c.kind]
                  const call =
                    room && c.id === 'voice'
                      ? room
                      : live.find((r) => r.server === s.id && r.voice === c.id)
                  const ids = call?.users.map(local) || []
                  return c.kind === 'Voice' ? (
                    <button
                      className={call?.inside ? 'channel voice positive' : 'channel voice'}
                      disabled={s.muted.includes(0)}
                      key={c.id}
                      onClick={() =>
                        call?.inside
                          ? patchCall({ mini: false })
                          : call
                            ? enterLive({ action: 'join', id: call.id })
                            : enterLive({
                                action: 'create',
                                server: s.id,
                                voice: c.id,
                                name: c.name,
                                scene: room?.scene || 'gaming',
                              })
                      }
                    >
                      <span className="row">
                        <I size={17} />
                        {c.name}
                      </span>
                      {ids.length > 0 && <Stack ids={ids} size={23} />}
                    </button>
                  ) : (
                    <NavLink key={c.id} className="channel row" to={route(s, c.id)}>
                      <I size={17} />
                      {c.name}
                    </NavLink>
                  )
                })}
          </div>
        ))}
      </div>
    </>
  )
}
export function Members({ server: s }: { server: Server }) {
  const blocked = useData((d) => d.blocked)
  const nickname = useData((d) => d.membership && d.perks.nicknames[s.id]?.trim())
  return (
    <>
      <div className="panel-heading row">
        <h2 className="row">
          <Users size={18} />
          Members
        </h2>
        <Collapse />
      </div>
      <div className="panel-scroll hide-scroll">
        {s.roles
          .filter((r) => r.users.length)
          .map((r) => (
            <div key={r.name}>
              <div className="kicker mt-4">
                {r.name} · {r.users.length}
              </div>
              {r.users
                .filter((id) => !blocked.includes(id))
                .map((id) => (
                  <button
                    key={id}
                    className="row person text-left w-full"
                    onClick={(e) => profileAt(e, id)}
                    onContextMenu={(e) => profileAt(e, id)}
                  >
                    <Avatar id={id} size={35} status />
                    <span className="ellipsis">
                      <strong>{(id === 0 && nickname) || user(id).name}</strong>
                      <small>
                        {s.muted.includes(id) ? 'Muted' : user(id).status || '@' + user(id).handle}
                      </small>
                    </span>
                  </button>
                ))}
            </div>
          ))}
      </div>
    </>
  )
}
export function ServerPage() {
  const { id, channel } = useParams(),
    { communities, live } = useData(),
    s = communities.find((v) => v.id === id),
    room = live.find((r) => r.id === id),
    c = s?.channels.find((v) => v.id === channel)
  if (!s) return <Navigate to="/friends" replace />
  if (!c || c.kind === 'Voice') return <Navigate to={route(s)} replace />
  const role = s.roles.find((r) => r.users.includes(0))
  const locked = s.muted.includes(0) || !role?.post || (c.kind === 'Announcements' && !role.manage)
  const ChannelIcon = icons[c.kind]
  return (
    <div className={room ? 'server-page lounge-page' : 'server-page'}>
      <div className="row chat-head">
        {room ? (
          <span className="channel-symbol">
            <ChannelIcon size={21} />
          </span>
        ) : (
          <ServerMark s={s} />
        )}
        <div className="flex-1 ellipsis">
          <h3 className="truncate">{room ? c.name : s.name}</h3>
          <small>{room ? (c.kind === 'Text' ? 'Text channel' : c.kind) : c.kind + ' · ' + c.name}</small>
        </div>
        {room && (
          <button
            className="btn lounge-voice"
            disabled={s.muted.includes(0)}
            aria-label={room.inside ? 'Return to voice' : 'Join voice'}
            onClick={() =>
              room.inside ? patchCall({ mini: false }) : enterLive({ action: 'join', id: room.id })
            }
          >
            <Headphones size={17} />
            <span>{room.inside ? 'Return to voice' : 'Join voice'}</span>
          </button>
        )}
        <IconBtn icon={UserPlus} label="Invite friends" onClick={() => invite(s)} />
        {!room && <IconBtn icon={Settings} label="Server settings" onClick={() => settings(s)} />}
      </div>
      <Chat
        channel={'server:' + s.id + ':' + c.id}
        title={c.name}
        server={s}
        forum={c.kind === 'Forum'}
        locked={locked}
      />
    </div>
  )
}
export function AddServer() {
  const [name, change] = useState(''),
    [desc, describe] = useState(''),
    [cover, pick] = useState('rooftop'),
    nav = useNavigate()
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        if (!hasLoungeSpace()) return
        const s: Server = {
          id: uid(),
          name: name.trim(),
          desc: desc.trim() || 'Welcome to our server.',
          cover,
          category: 'Social',
          size: '1',
          channels: channels(),
          icon: 'custom',
          roles: roles().map((r, i) => ({ ...r, users: i ? [] : [0] })),
          emoji: '⚡',
          muted: [],
        }
        act('server', { action: 'create', server: s }, (id) => {
          nav('/lounge/' + id + '/chat')
          close()
          toast('Server created')
        })
      }}
    >
      <FormField label="Server name">
        <input
          required
          className="field"
          autoFocus
          placeholder="My community"
          value={name}
          maxLength={32}
          onChange={(e) => change(e.target.value)}
        />
      </FormField>
      <FormField label="Description">
        <textarea
          className="field"
          maxLength={125}
          value={desc}
          onChange={(e) => describe(e.target.value)}
        />
      </FormField>
      <ThemePicker value={cover} change={pick} />
      <button className="primary" disabled={!name.trim()}>
        Create server
      </button>
      <button type="button" className="btn" onClick={() => pop('joinServer')}>
        Join with an invite link
      </button>
    </form>
  )
}
export function AddChannel({ s, label }: { s: Server; label?: string }) {
  const [kind, choose] = useState((label as Kind) || 'Text'),
    [name, change] = useState(''),
    nav = useNavigate()
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        if (s.channels.some((c) => c.name.toLowerCase() === name.trim().toLowerCase()))
          return toast('That channel already exists.')
        const id = uid()
        const channel = { id, name: name.trim(), kind }
        act(
          s.lounge ? 'lounge' : 'server',
          s.lounge
            ? { id: s.id, action: 'channel', channel }
            : {
                id: s.id,
                action: 'patch',
                patch: { channels: [...s.channels, channel] },
              },
          () => {
            close()
            if (kind !== 'Voice') nav(route(s, id))
            toast('Channel created')
          },
        )
      }}
    >
      <FormField label="Channel type">
        <select className="field" value={kind} onChange={(e) => choose(e.target.value as Kind)}>
          {Object.keys(icons).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </FormField>
      <FormField label="Channel name">
        <input
          autoFocus
          className="field"
          value={name}
          onChange={(e) => change(e.target.value)}
          required
          maxLength={32}
        />
      </FormField>
      <button className="primary" disabled={!name.trim()}>
        Create channel
      </button>
    </form>
  )
}
export function Manage({ s }: { s: Server }) {
  const [tab, choose] = useState('General'),
    [name, change] = useState(s.name),
    [desc, describe] = useState(s.desc),
    [role, add] = useState(''),
    [emoji, custom] = useState(s.emoji),
    [cover, pick] = useState(s.cover)
  const { joined, users } = useData(),
    nav = useNavigate()
  const owner = s.owner === 0,
    canManage = s.roles.some((r) => r.manage && r.users.includes(0))
  if (!canManage)
    return (
      <div className="form">
        <p>Member of {s.name}</p>
        <button
          className="btn danger"
          onClick={() =>
            act('server', { id: s.id, action: 'leave' }, () => {
              close()
              nav('/')
            })
          }
        >
          Leave server
        </button>
      </div>
    )
  const roster = s.roles.flatMap((r) => r.users)
  function move(id: number, to: string) {
    patchServer(s.id, {
      roles: s.roles.map((r) => ({
        ...r,
        users: r.name === to ? [...r.users.filter((u) => u !== id), id] : r.users.filter((u) => u !== id),
      })),
    })
  }
  return (
    <div className="form">
      <Tabs
        value={tab}
        options={owner ? ['General', 'Roles', 'Moderation'] : ['General', 'Moderation']}
        onChange={choose}
      />
      {tab === 'General' ? (
        <>
          <FormField label="Server name">
            <input
              className="field"
              value={name}
              maxLength={32}
              onChange={(e) => change(e.target.value)}
            />
          </FormField>
          <FormField label="Description">
            <textarea
              className="field"
              value={desc}
              maxLength={125}
              onChange={(e) => describe(e.target.value)}
            />
          </FormField>
          <FormField label="Custom chat emoji">
            <input
              className="field"
              maxLength={8}
              value={emoji}
              onChange={(e) => custom(e.target.value)}
            />
          </FormField>
          <ThemePicker value={cover} change={pick} />
          <button
            className="primary"
            disabled={!name.trim()}
            onClick={() => {
              patchServer(s.id, { name: name.trim(), desc, cover, emoji: emoji || '⚡' })
              close()
              toast('Server updated')
            }}
          >
            Save changes
          </button>
          <button className="btn" onClick={() => pop('channel', s.id)}>
            Create channel
          </button>
          {!owner && joined.includes(s.id) && (
            <button
              className="danger"
              onClick={() => {
                act('server', { id: s.id, action: 'leave' }, () => {
                  close()
                  nav('/')
                })
              }}
            >
              Leave server
            </button>
          )}
        </>
      ) : tab === 'Roles' ? (
        <>
          {s.roles.map((r, i) => (
            <div className="panel" key={r.name}>
              <strong>
                {r.name} · {r.users.length}
              </strong>
              {i === 0 ? (
                <small>Owner permissions</small>
              ) : (
                <>
                  <Switch
                    label="Send messages"
                    on={r.post}
                    toggle={() =>
                      patchServer(s.id, {
                        roles: s.roles.map((v) => (v === r ? { ...r, post: !r.post } : v)),
                      })
                    }
                  />
                  <Switch
                    label="Manage channels"
                    on={r.manage}
                    toggle={() =>
                      patchServer(s.id, {
                        roles: s.roles.map((v) => (v === r ? { ...r, manage: !r.manage } : v)),
                      })
                    }
                  />
                </>
              )}
            </div>
          ))}
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              if (role.trim() && !s.roles.some((v) => v.name === role.trim())) {
                patchServer(s.id, {
                  roles: [...s.roles, { name: role.trim(), users: [], post: true, manage: false }],
                })
                add('')
              } else toast('Pick a unique role name')
            }}
          >
            <input
              value={role}
              className="field"
              placeholder="Role name"
              onChange={(e) => add(e.target.value)}
              maxLength={20}
            />
            <button className="btn">Add role</button>
          </form>
        </>
      ) : (
        <>
          <small>Role assignments, mute and removal apply to this server.</small>
          {roster
            .filter((id) => id !== 0)
            .map((id) => (
              <div className="row" key={id}>
                <Avatar id={id} size={28} />
                <span className="flex-1 truncate">{user(id).name}</span>
                <select
                  disabled={!owner || id === s.owner}
                  aria-label="Member role"
                  className="compact-select"
                  value={s.roles.find((r) => r.users.includes(id))?.name}
                  onChange={(e) => move(id, e.target.value)}
                >
                  {s.roles.map((r) => (
                    <option key={r.name}>{r.name}</option>
                  ))}
                </select>
                <button
                  className="purple"
                  onClick={() => patchServer(s.id, { muted: flip(s.muted, id) })}
                >
                  {s.muted.includes(id) ? 'Unmute' : 'Mute'}
                </button>
                <IconBtn
                  disabled={!owner || id === s.owner}
                  label="Remove member"
                  icon={Trash2}
                  size={15}
                  onClick={() => move(id, '')}
                />
              </div>
            ))}
          <button
            className="btn"
            onClick={() => pop('invite', s.name, { link: '/invite/' + s.id + '/' + s.access })}
          >
            Invite members
          </button>
        </>
      )}
    </div>
  )
}
