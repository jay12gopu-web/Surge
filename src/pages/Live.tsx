import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Radio,
  Compass,
  ArrowUpRight,
  Check,
  Globe2,
  Lock,
  LogOut,
  Plus,
  Link2,
  Users,
  ChevronRight,
  PhoneCall,
  Video,
  Gamepad2,
  MonitorPlay,
} from 'lucide-react'
import {
  startLive,
  enterLive,
  useData,
  user,
  flip,
  patchCall,
  pop,
  local,
  act,
  close,
  toast,
  ui,
  type Pop,
} from '../data/store'
import { scene, scenes, type Live } from '../data/network'
import { Avatar, Stack, Filter, Empty, FormField, Switch, cls, IconBtn } from '../components/ui'
export function ScenePicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  return (
    <div className="scene-picker" role="group" aria-label="Lounge atmosphere">
      {Object.entries(scenes).map(([key, title]) => (
        <button
          type="button"
          key={key}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          style={{ backgroundImage: scene(key) }}
        >
          {value === key && <Check size={17} />}
          <span>{title}</span>
        </button>
      ))}
    </div>
  )
}
export function NewLive({ dialog: p }: { dialog: Pop }) {
  const options = JSON.parse(p.link || '{}')
  const nav = useNavigate()
  const { users, servers } = useData()
  const [cover, choose] = useState<string>(
      options.cover || useData.getState().perks.background || 'rooftop',
    ),
    [name, rename] = useState(p.label || ''),
    [open, show] = useState(!!options.public),
    [voice, setVoice] = useState(!!options.voice),
    [video, cam] = useState(!!options.video),
    [ids, toggle] = useState<number[]>(options.invites || [])
  const server = servers.find((s) => s.id === p.id)
  const friends = users.filter((i) => !server || server.roles.some((r) => r.users.includes(i)))
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        const fields = {
          action: 'create',
          name: name.trim() || scenes[cover as keyof typeof scenes],
          scene: cover,
          server: server?.id,
          public: open,
          invites: ids,
        }
        act('lounge', { ...fields, textOnly: !voice }, (id) => {
          close()
          nav('/lounge/' + id + '/chat')
          if (voice) patchCall({ mini: false, video })
        })
      }}
    >
      <FormField label="Lounge name">
        <input
          autoFocus
          className="field"
          value={name}
          maxLength={48}
          placeholder={scenes[cover as keyof typeof scenes]}
          onChange={(e) => rename(e.target.value)}
        />
      </FormField>
      <ScenePicker value={cover} onChange={choose} />
      {server ? (
        <div className="row">
          <Lock size={16} />
          Only members of {server.name}
        </div>
      ) : (
        <Switch
          label={open ? 'Public · anyone on Surge can join' : 'Private · invite only'}
          on={open}
          toggle={() => show(!open)}
        />
      )}
      <Switch label="Start a voice call" on={voice} toggle={() => setVoice(!voice)} />
      {voice && <Switch label="Join with camera on" on={video} toggle={() => cam(!video)} />}
      {!!friends.length && (
        <div>
          <strong>Invite friends</strong>
          <div className="people-picker">
            {friends.map((i) => (
              <button
                type="button"
                key={i}
                onClick={() => toggle(flip(ids, i))}
                aria-pressed={ids.includes(i)}
              >
                <Avatar id={i} size={24} />
                {user(i).name}
                {ids.includes(i) && <Check size={13} />}
              </button>
            ))}
          </div>
        </div>
      )}
      <button className="primary">
        <Radio size={17} />
        Create lounge
      </button>
    </form>
  )
}
export function LoungeSettings({ room }: { room: Live }) {
  const [name, rename] = useState(room.name)
  const [scene, pick] = useState(room.scene)
  const [open, show] = useState(room.public)
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        act('lounge', { action: 'settings', id: room.id, name, scene, public: open }, close)
      }}
    >
      {room.community?.owner === 0 ? (
        <>
          <FormField label="Lounge name">
            <input
              className="field"
              required
              maxLength={48}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </FormField>
          <ScenePicker value={scene} onChange={pick} />
          {!room.server && (
            <Switch
              label={open ? 'Public · listed in Discover' : 'Private · invite only'}
              on={open}
              toggle={() => show(!open)}
            />
          )}
          <button className="primary" disabled={!name.trim()}>
            Save changes
          </button>
        </>
      ) : (
        <p>
          {room.name} · {room.public ? 'Public' : 'Private'}
        </p>
      )}
      <button
        type="button"
        className="btn danger"
        onClick={() => pop('leaveLive', room.id, { label: room.name })}
      >
        Leave lounge
      </button>
    </form>
  )
}
function useOpenLounge() {
  const nav = useNavigate()
  return (r: Live) => {
    if (r.voice) return r.inside ? patchCall({ mini: false }) : enterLive({ action: 'join', id: r.id })
    const open = () => nav('/lounge/' + r.id + '/chat')
    if (r.member) open()
    else act('lounge', { action: 'join', id: r.id, textOnly: true }, open)
  }
}
export function JoinServer() {
  const { id, access } = useParams(),
    nav = useNavigate()
  return (
    <div className="page">
      <div className="panel form centered">
        <Users />
        <h2>Server invitation</h2>
        <p>Join to see members, channels and messages.</p>
        <button
          className="primary"
          onClick={() =>
            act('server', { action: 'join', id, access }, (key) =>
              nav('/lounge/' + key + '/chat', { replace: true }),
            )
          }
        >
          Accept invitation
        </button>
        <Link to="/live">Back to lounges</Link>
      </div>
    </div>
  )
}
export function RoomList({ rooms }: { rooms: Live[] }) {
  const openRoom = useOpenLounge()
  return (
    <div className="room-list">
      {rooms.map((r) => (
        <div key={r.id} className="lounge-row">
          <button className="live-line" onClick={() => openRoom(r)}>
            <span style={{ backgroundImage: scene(r.scene) }} />
            <div className="ellipsis">
              <strong>{r.name}</strong>
              <small className="row">
                {r.public ? <Globe2 size={13} /> : <Lock size={13} />}{' '}
                {r.server ? 'Server' : r.public ? 'Public' : 'Private'} ·{' '}
                {r.users.length ? r.users.length + ' connected' : 'No active call'}
              </small>
            </div>
            <Stack ids={r.users.map(local)} size={30} />
            <b className="purple">
              {r.voice ? (r.inside ? 'Return' : 'Join voice') : r.member ? 'Open' : 'Join'}
            </b>
            <ChevronRight size={16} />
          </button>
          {r.member && !r.inside && (
            <IconBtn
              icon={LogOut}
              label={'Leave ' + r.name}
              onClick={() => pop('leaveLive', r.id, { label: r.name })}
            />
          )}
        </div>
      ))}
    </div>
  )
}
export function Lounges() {
  const { live, id: me, guest } = useData(),
    { id, access } = useParams(),
    nav = useNavigate()
  const [key, select] = useState('rooftop'),
    [link, input] = useState(''),
    [join, show] = useState(false)
  const room = live.find((x) => x.id === id)
  const active = live.filter((r) => r.users.length > 0)
  const idle = live.filter((r) => r.member && !r.users.length)
  if (id)
    return (
      <section className="page hub">
        <div className="invite-stage" style={{ backgroundImage: scene(room?.scene || 'rooftop') }}>
          <div>
            <small>LOUNGE INVITE</small>
            <h1>{room?.name || 'Join a private lounge'}</h1>
            <p>
              {room?.voice
                ? 'Join this voice chat with other members.'
                : 'Join to read messages and take part in the channels. Voice is optional.'}
            </p>
            <button
              className="primary"
              onClick={() => {
                const target = room?.voice ? room.server : id
                act('lounge', { action: 'join', id, access, textOnly: !room?.voice }, () => {
                  if (room?.voice) patchCall({ mini: false })
                  nav('/lounge/' + target + '/chat', { replace: true })
                })
              }}
            >
              {room?.voice ? 'Join voice' : 'Join lounge'}
            </button>{' '}
            <Link to="/live" className="btn">
              Back
            </Link>
          </div>
        </div>
      </section>
    )
  const create = () => ui({ pop: { kind: 'newLive', link: JSON.stringify({ cover: key }) } })
  return (
    <section className="page hub live-page">
      <div className="lounge-hero" style={{ backgroundImage: scene(key) }}>
        <div className="hero-copy">
          <div className="eyebrow">
            <Radio size={17} /> LIVE LOUNGES
          </div>
          <h1>
            Your group chat,
            <br />
            turned up.
          </h1>
          <div className="row">
            <button className="primary" onClick={create}>
              <Plus size={18} />
              Create lounge
            </button>
            <button className="btn shade" onClick={() => show(!join)}>
              <Link2 size={17} />
              Join by link
            </button>
          </div>
        </div>
        <span className="location-label">{scenes[key as keyof typeof scenes]}</span>
      </div>
      {join && (
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault()
            const path = link.trim().split('#').at(-1)!
            if (!/^\/live\/[a-z0-9]+(\/[a-z0-9]+)?$/.test(path))
              return toast('Paste a Surge lounge invitation.')
            nav(path)
          }}
        >
          <input
            className="field"
            aria-label="Lounge link"
            placeholder="Paste an invitation link"
            autoFocus
            required
            value={link}
            onChange={(e) => input(e.target.value)}
          />
          <button className="primary">Continue</button>
        </form>
      )}
      <div className="section-line">
        <h2>Choose a backdrop</h2>
        <small>For your next lounge</small>
      </div>
      <ScenePicker value={key} onChange={select} />
      <div className="section-line">
        <h2>Live now {active.length > 0 && <em>{active.length}</em>}</h2>
        <Link to="/friends" className="row purple">
          Friends <ArrowUpRight size={16} />
        </Link>
      </div>
      {active.length ? (
        <RoomList rooms={active} />
      ) : (
        <div className="live-empty">
          <div className="orb">
            <PhoneCall />
          </div>
          <div>
            <h3>No active lounges yet</h3>
            <small>Start one with friends or open it to everyone.</small>
          </div>
          <button className="btn" onClick={create}>
            Start one
          </button>
        </div>
      )}
      {idle.length > 0 && (
        <>
          <div className="section-line">
            <h2>Your lounges</h2>
          </div>
          <RoomList rooms={idle} />
        </>
      )}
      <div className="quickways">
        <Link to="/watch">
          <MonitorPlay />
          Watch Together <ChevronRight />
        </Link>
        <Link to="/games">
          <Gamepad2 />
          Find a game <ChevronRight />
        </Link>
      </div>
      {guest && (
        <p className="guest-hint">
          Your guest session is tied to this browser.{' '}
          <Link className="purple" to="/register">
            Save your account
          </Link>
        </p>
      )}
    </section>
  )
}

export function Discover() {
  const { live, users } = useData()
  const openRoom = useOpenLounge()
  const [query, search] = useState(''),
    [filter, pick] = useState('All lounges')
  const publicRooms = live.filter((r) => r.public && !r.server && (r.listed || r.users.length > 0))
  const results = publicRooms.filter(
    (r) =>
      (filter === 'All lounges' ||
        (filter === 'With friends' ? r.users.some((i) => users.includes(i)) : r.scene === filter)) &&
      [r.name, scenes[r.scene as keyof typeof scenes], user(r.host).name]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const create = () =>
    ui({
      pop: {
        kind: 'newLive',
        link: JSON.stringify({ public: true, cover: filter in scenes ? filter : 'city' }),
      },
    })
  return (
    <section className="page hub discover-page">
      <div className="lounge-hero discover-hero" style={{ backgroundImage: scene('city') }}>
        <div className="hero-copy">
          <div className="eyebrow">
            <Compass size={17} />
            DISCOVER
          </div>
          <h1>Find a lounge</h1>
          <Filter value={query} onChange={search} placeholder="Search public lounges or hosts" />
        </div>
      </div>
      <div className="discover-filter">
        {['All lounges', 'With friends', ...Object.keys(scenes)].map((v) => (
          <button key={v} aria-pressed={filter === v} onClick={() => pick(v)}>
            {scenes[v as keyof typeof scenes] || v}
          </button>
        ))}
      </div>
      <div className="section-line">
        <h2>
          Public lounges <em>{results.length}</em>
        </h2>
        <button className="btn" onClick={create}>
          <Plus size={16} />
          Start public lounge
        </button>
      </div>
      {results.length ? (
        <div className="discover-grid">
          {results.map((r) => (
            <article key={r.id}>
              <div className="public-cover" style={{ backgroundImage: scene(r.scene) }}>
                <span>
                  <Radio size={14} />
                  {r.users.length ? r.users.length + ' in voice' : 'Text chat'}
                </span>
              </div>
              <h3>{r.name}</h3>
              <small className="row">
                <Avatar id={local(r.host)} size={21} />
                <span className="truncate">Hosted by {user(r.host).name}</span>
              </small>
              <div className="split">
                <Stack ids={r.users.map(local)} size={27} />
                <button className="primary" onClick={() => openRoom(r)}>
                  {r.member ? 'Open lounge' : 'Join lounge'}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="live-empty">
          <div className="orb">
            <Compass />
          </div>
          <div>
            <h3>{publicRooms.length ? 'No matching lounges' : 'No public lounges live right now'}</h3>
            <small>
              {publicRooms.length
                ? 'Try a different name or backdrop.'
                : 'Start a public lounge and others can find it here.'}
            </small>
          </div>
          {publicRooms.length > 0 && (
            <button
              className="btn"
              onClick={() => {
                search('')
                pick('All lounges')
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </section>
  )
}
