import { premiumThemes, standardThemes } from '../data/shock'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CircleUserRound,
  Palette,
  ShieldCheck,
  Ban,
  Bell,
  Paintbrush,
  Accessibility,
  Video,
  Headphones,
  Keyboard,
  Monitor,
  Camera,
  Languages,
  Database,
  LogOut,
  Eye,
  EyeOff,
  ArrowRight,
} from 'lucide-react'
import { useData, set, pref, pop, ui, user, block, logout, key, type Prefs } from '../data/store'
import { AccountLabel, Brand, Avatar, FormField, IconBtn, Switch, Empty, cls } from '../components/ui'
import { ChangePassword, ConnectedDevices } from '../components/AccountControls'
const sections = [
  'My account',
  'Profile',
  'Privacy and safety',
  'Blocked users',
  'Notifications',
  'Appearance',
  'Accessibility',
  'Voice and video',
  'Audio devices',
  'Keybinds',
  'Connected devices',
  'Language',
  'Data and storage',
]
const icons = [
  CircleUserRound,
  Palette,
  ShieldCheck,
  Ban,
  Bell,
  Paintbrush,
  Accessibility,
  Video,
  Headphones,
  Keyboard,
  Monitor,
  Languages,
  Database,
]
export function Settings() {
  const [i, choose] = useState(0),
    { me, prefs: p, guest, email, blocked, messages, reports } = useData(),
    nav = useNavigate()
  const shock = useData((s) => !!s.membership)
  const check = (name: keyof Prefs, label: string) => (
    <Switch label={label} on={!!p[name]} toggle={() => pref({ [name]: !p[name] })} />
  )
  const select = (name: keyof Prefs, label: string, values: string[]) => (
    <FormField label={label}>
      <select
        value={String(p[name])}
        className="field"
        onChange={(e) => pref({ [name]: e.target.value })}
      >
        {values.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </FormField>
  )
  return (
    <div className="settings page">
      <div className="settings-nav hide-scroll">
        {sections.map((s, n) => {
          const I = icons[n]
          return (
            <button className={cls('row', n === i && 'active')} key={s} onClick={() => choose(n)}>
              <I size={17} />
              {s}
            </button>
          )
        })}
        <button className="row danger" onClick={logout}>
          <LogOut size={17} />
          Log out
        </button>
      </div>
      <div className="settings-body">
        <h2>{sections[i]}</h2>
        <div className="panel form">
          {i < 2 && (
            <>
              <div className="row">
                <button
                  className="profile-photo-link"
                  aria-label="Edit profile picture"
                  title="Edit profile picture"
                  onClick={() => pop('edit')}
                >
                  <Avatar id={0} size={54} status />
                  <span className="profile-camera">
                    <Camera size={13} />
                  </span>
                </button>
                <AccountLabel />
              </div>
              {i === 0 ? (
                <>
                  {guest ? (
                    <>
                      <p>Guest account · Save it before signing out to keep access.</p>
                      <Link to="/register" className="btn">
                        Save guest account
                      </Link>
                      <Link to="/login" className="purple">
                        Sign in
                      </Link>
                    </>
                  ) : (
                    <small>Signed in as @{me.handle}</small>
                  )}
                </>
              ) : (
                <>
                  <p>{me.bio}</p>
                  <small>{me.status}</small>
                </>
              )}
              <button className="primary" onClick={() => pop('edit')}>
                Edit profile
              </button>
              <Link className="btn" to="/profile/0">
                View profile
              </Link>
              {i === 0 && !guest && <ChangePassword />}
              {i === 0 && (
                <button className="danger" onClick={logout}>
                  Log out
                </button>
              )}
            </>
          )}
          {i === 2 && (
            <>
              {select('requests', 'Who can send friend requests', [
                'Everyone',
                'Friends of friends',
                'Nobody',
              ])}
              {select('pictures', 'Who can see my profile images', [
                'Everyone on Surge',
                'Friends only',
                'Only me',
              ])}
              {check('activity', 'Show my online status')}
              {check('receipts', 'Show read receipts')}
              <small>
                {reports.length} reports submitted. Open someone’s profile to report or block them.
                Request restrictions apply to future requests.
              </small>
            </>
          )}
          {i === 3 &&
            (blocked.length ? (
              blocked.map((id) => (
                <div className="row" key={id}>
                  <Avatar id={id} />
                  <span>{user(id).name}</span>
                  <button className="btn ml-auto" onClick={() => block(id)}>
                    Unblock
                  </button>
                </div>
              ))
            ) : (
              <Empty icon={ShieldCheck}>No blocked users</Empty>
            ))}
          {i === 4 && (
            <>
              {check('notify', 'Notification badges')}
              {check('previews', 'Message previews')}
            </>
          )}
          {i === 5 && (
            <>
              {select(
                'theme',
                'Dark theme',
                shock ? [...standardThemes, ...premiumThemes] : standardThemes,
              )}
              {check('compact', 'Compact spacing')}
            </>
          )}
          {i === 6 && (
            <>
              {check('large', 'Larger text')}
              {check('contrast', 'High contrast')}
              {check('motion', 'Interface animations')}
            </>
          )}
          {i === 7 && (
            <>
              {check('mic', 'Microphone on')}
              {check('deaf', 'Deafen')}
              {check('noise', 'Noise suppression for voice notes')}
              {select('camera', 'Camera access', ['Default camera', 'Initials only'])}
              <small>You can change your microphone and camera during calls.</small>
            </>
          )}
          {i === 8 && (
            <>
              <FormField label={'Output volume · ' + p.volume + '%'}>
                <input
                  type="range"
                  value={p.volume}
                  onChange={(e) => pref({ volume: +e.target.value })}
                />
              </FormField>
              <small>Calls use your browser’s default microphone and speakers.</small>
            </>
          )}
          {i === 9 && (
            <>
              {select('searchKey', 'Search · Ctrl +', ['k', 'j', '/'])}
              {select('muteKey', 'Mute · Ctrl +', ['m', 'u', ';'])}
              <p>Esc · Close panel or minimise call</p>
              <p>Enter · Send message</p>
            </>
          )}
          {i === 10 && <ConnectedDevices />}
          {i === 11 && (
            <>
              {select('language', 'Message time locale', ['English', 'Español', 'हिन्दी'])}
              {check('clock24', '24-hour clock')}
              <small>The interface is in English.</small>
            </>
          )}
          {i === 12 && (
            <>
              <p>{Object.values(messages).flat().length} messages available</p>
              <small>
                Messages and preferences are stored on the Surge server. Export excludes media files.
              </small>
              <button
                className="btn"
                onClick={() => {
                  const a = document.createElement('a')
                  a.href = URL.createObjectURL(
                    new Blob(
                      [
                        JSON.stringify({
                          me,
                          messages,
                          preferences: p,
                          servers: useData.getState().servers,
                          chats: useData.getState().chats,
                        }),
                      ],
                      {
                        type: 'application/json',
                      },
                    ),
                  )
                  a.download = 'surge-data.json'
                  a.click()
                  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
                }}
              >
                Export my data
              </button>
              <ArchiveData />
            </>
          )}
        </div>
      </div>
    </div>
  )
}

import { api } from '../data/wire'
import { useMedia } from '../data/media'
import type { Message, Attachment } from '../data/messages'
function OldFile({ file }: { file: Attachment }) {
  const src = useMedia(file.src)
  return src.startsWith('blob:') ? (
    <a className="purple" href={src} download={file.name}>
      {file.name}
    </a>
  ) : (
    <small>{file.name}</small>
  )
}
function ArchiveData() {
  const [channel, choose] = useState('')
  // The earlier browser-only release used a different storage namespace.
  const raw = localStorage.getItem(key) || localStorage.getItem('ricochet.local.v1')
  if (!raw) return null
  let old
  try {
    old = JSON.parse(raw)
  } catch {
    return <small>Earlier records are unreadable.</small>
  }
  const messages: Record<string, Message[]> = old.messages || {}
  return (
    <details>
      <summary>Earlier local data · {old.me?.name}</summary>
      <p>This archive stays on this device. It is separate from online accounts.</p>
      <select
        className="field"
        aria-label="Archived conversation"
        value={channel}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="">Choose a conversation</option>
        {Object.keys(messages).map((k) => (
          <option key={k} value={k}>
            {old.chats?.find((c: { id: string }) => c.id === k)?.name || k}
          </option>
        ))}
      </select>
      {messages[channel]?.map((m) => (
        <p key={m.id}>
          <strong>{m.user ? 'Member ' + m.user : 'You'} </strong>
          {m.text} {m.media && <OldFile file={m.media} />}
        </p>
      ))}
      <button
        className="btn"
        onClick={() => {
          const a = document.createElement('a')
          a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
          a.download = 'surge-archive.json'
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 2000)
        }}
      >
        Export full archive
      </button>
    </details>
  )
}
export function Auth({ mode }: { mode: 'login' | 'register' | 'forgot' }) {
  const [username, setName] = useState(() => {
      const { me, guest } = useData.getState()
      return mode === 'register' && guest && !/^guest_[a-f0-9]{8}$/.test(me.handle) ? me.handle : ''
    }),
    [password, setPassword] = useState(''),
    [busy, pending] = useState(false),
    [err, error] = useState('')
  const signup = mode === 'register',
    guest = useData((s) => s.authed && s.guest)
  useEffect(() => {
    document.title = (signup ? 'Create account' : 'Sign in') + ' · Surge'
  }, [signup])
  async function submit(action: string) {
    pending(true)
    try {
      await api('auth', { action, username, password })
      localStorage.removeItem('surge.loggedOut')
      if (/^#\/(login|register|forgot)/.test(location.hash)) location.hash = '/live'
      location.reload()
    } catch (e) {
      error((e as Error).message)
      pending(false)
    }
  }
  return (
    <main className="auth">
      <div className="auth-brand">
        <Brand />
        <div>
          <h1>
            Your group chat,
            <br />
            turned up.
          </h1>
          <p>One place to call, watch and play.</p>
        </div>
      </div>
      <div className="auth-form">
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            submit(signup ? 'register' : 'login')
          }}
        >
          <Brand />
          <h2>
            {signup ? (guest ? 'Save your guest account' : 'Create an account') : 'Sign in to Surge'}
          </h2>
          {signup && guest && (
            <div className="row">
              <Avatar id={0} size={42} />
              <AccountLabel />
            </div>
          )}
          {guest && (
            <small>
              {signup
                ? 'Keep your chats, friends and settings across devices.'
                : 'Save your guest account first if you want to keep access to this session.'}
            </small>
          )}
          <FormField label="Username">
            <input
              className="field"
              required
              pattern="[A-Za-z0-9_]{2,24}"
              value={username}
              autoComplete="username"
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>
          <FormField label="Password">
            <input
              className="field"
              type="password"
              minLength={10}
              maxLength={128}
              placeholder="At least 10 characters"
              required
              autoComplete={signup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>
          {err && (
            <p role="alert" className="danger">
              {err}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
          </button>
          <Link className="purple" to={signup ? '/login' : '/register'}>
            {signup ? 'Sign in instead' : 'Create an account'}
          </Link>
          {guest ? (
            <Link to="/live" className="btn">
              Back to Surge
            </Link>
          ) : (
            <button className="btn" disabled={busy} type="button" onClick={() => submit('guest')}>
              Continue as guest
            </button>
          )}
        </form>
      </div>
    </main>
  )
}
