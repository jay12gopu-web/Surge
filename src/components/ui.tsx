import { type ReactNode, type CSSProperties, type ButtonHTMLAttributes, useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Car,
  Castle,
  Check,
  ChevronRight,
  CircleHelp,
  CodeXml,
  Flag,
  Gamepad2,
  Layers,
  LetterText,
  MessageCircle,
  Moon,
  MoonStar,
  Coffee,
  Music2,
  Palmtree,
  PenLine,
  Phone,
  Search,
  UserCheck,
  UserPlus,
  X,
  Grid3X3,
  Grid2X2,
  Mountain,
  Sunset,
  Orbit,
  GraduationCap,
  Film,
  type LucideIcon,
} from 'lucide-react'
import { initials, covers, type Server } from '../data/catalog'
import {
  pop,
  useData,
  user,
  openChat,
  phone,
  friendship,
  close,
  set,
  ui,
  block,
  act,
} from '../data/store'
export const cls = (...a: (string | false | undefined | null | 0)[]) => a.filter(Boolean).join(' ')
export function IconBtn({
  icon: I,
  label,
  size = 19,
  children,
  className = '',
  ...props
}: { icon: LucideIcon; label: string; size?: number } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={'icon-btn ' + className} aria-label={label} title={label} {...props}>
      <I size={size} />
      {children}
    </button>
  )
}
export const logo = './surge.png'
export function Brand() {
  return (
    <Link to="/" className="brand flex items-center gap-2">
      <img src={logo} alt="" />
      Surge
    </Link>
  )
}
export const color = (i: number) => user(i).accent
export function AccountLabel({ showStatus = false }: { showStatus?: boolean }) {
  const me = useData((s) => s.me)
  return (
    <span className="ellipsis account-label" title={me.name + ' · @' + me.handle}>
      <strong className={me.styled ? 'shock-name' : undefined}>{me.name}</strong>
      <small>{(showStatus && me.status) || '@' + me.handle}</small>
    </span>
  )
}
export function Avatar({
  id,
  size = 38,
  status = false,
  className = '',
  action = false,
}: {
  id: number
  size?: number
  status?: boolean
  className?: string
  action?: boolean
}) {
  useData((s) => s.me)
  const visible = useData((s) => s.prefs.activity)
  const ring = useData((s) => !!s.membership && s.perks.ring)
  const [broken, markBroken] = useState<string>()
  const who = user(id)
  const item = (
    <span
      className={cls('avatar', className, (who.ring || (ring && id === 0)) && size >= 32 && 'shock-ring')}
      style={{ width: size, height: size, '--tone': color(id), fontSize: size * 0.355 } as CSSProperties}
      aria-label={who.name}
    >
      {who.photo && who.photo !== broken ? (
        <img
          key={who.photo}
          src={who.photo}
          alt=""
          draggable={false}
          onError={() => markBroken(who.photo)}
        />
      ) : (
        initials(who.name)
      )}
      {status && (
        <i className={who.online && (id !== 0 || visible) ? who.presence || 'online' : 'offline'} />
      )}
    </span>
  )
  return action ? (
    <button className="flex shrink-0" title={who.name} onClick={(e) => profileAt(e, id)}>
      {item}
    </button>
  ) : (
    item
  )
}
export function profileAt(e: React.MouseEvent, id: number) {
  e.preventDefault()
  e.stopPropagation()
  const r = e.currentTarget.getBoundingClientRect()
  pop('user', id, { x: r.left, y: r.bottom + 6 })
}
export function Stack({ ids, size = 29, max = 4 }: { ids: number[]; size?: number; max?: number }) {
  const blocked = useData((s) => s.blocked)
  const visible = ids.filter((i) => !blocked.includes(i))
  return (
    <span className="stack">
      {visible.slice(0, max).map((i) => (
        <Avatar id={i} key={i} size={size} />
      ))}
      {visible.length > max && (
        <span className="extra" style={{ width: size, height: size, fontSize: size * 0.38 }}>
          +{visible.length - max}
        </span>
      )}
    </span>
  )
}
export function Wave({ bars = 5 }: { bars?: number }) {
  return (
    <span className="wave" aria-hidden>
      {Array.from({ length: bars }, (_, i) => (
        <i key={i} style={{ height: 32 + ((i * 59) % 66) + '%', animationDelay: -i * 0.17 + 's' }} />
      ))}
    </span>
  )
}
export function Section({
  title,
  icon: I,
  to,
  action,
  children,
}: {
  title: string
  icon?: LucideIcon
  to?: string
  action?: string
  children?: ReactNode
}) {
  return (
    <div className="section">
      <h2>
        {I && <I />}
        {title}
      </h2>
      {to ? (
        <Link to={to}>
          {action || 'View all'} <ChevronRight size={16} />
        </Link>
      ) : (
        children
      )}
    </div>
  )
}
export function Filter({
  value,
  onChange,
  placeholder = 'Search',
}: {
  value: string
  onChange: (s: string) => void
  placeholder?: string
}) {
  return (
    <div className="field search-field">
      <Search size={17} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && <IconBtn label="Clear search" icon={X} size={15} onClick={() => onChange('')} />}
    </div>
  )
}
export function Tabs({
  options,
  value,
  onChange,
}: {
  options: string[]
  value: string
  onChange: (s: string) => void
}) {
  return (
    <div className="tabs hide-scroll">
      {options.map((c) => (
        <button key={c} type="button" aria-pressed={value === c} onClick={() => onChange(c)}>
          {c}
        </button>
      ))}
    </div>
  )
}
export function Empty({ children, icon: I = Search }: { children: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="empty">
      <I size={30} />
      <span>{children}</span>
    </div>
  )
}
export function Switch({ label, on, toggle }: { label: string; on: boolean; toggle: () => void }) {
  return (
    <button className="switch-row" type="button" role="switch" aria-checked={on} onClick={toggle}>
      <span>{label}</span>
      <b />
    </button>
  )
}
export function FormField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="form-field">
      {label}
      {children}
    </label>
  )
}
export const roomIcons = [Sunset, Moon, Flag, Palmtree, BookOpen, Mountain, Music2, CodeXml]
const gameIcons = [Castle, Grid3X3, PenLine, CircleHelp, LetterText, Grid2X2, Layers, Car]
export const themes = [
  '#905dfa',
  '#b95bf6',
  '#f04b5b',
  '#19c5ac',
  '#fcab52',
  '#588cfa',
  '#ee58a1',
  '#3facf7',
]
export const tileStyle = (cover: string) =>
  ({
    '--tone': cover.startsWith('game')
      ? ['#975aff', '#427dfb', '#f38932', '#14bc9c', '#55bc74', '#f65966', '#b563ec', '#fa8956'][
          Number(cover.slice(4))
        ]
      : themes[covers.indexOf(cover)] || themes[0],
  }) as CSSProperties
export function ThemeIcon({ cover, size = 32 }: { cover: string; size?: number }) {
  const I =
    (cover.startsWith('game') ? gameIcons[Number(cover.slice(4))] : roomIcons[covers.indexOf(cover)]) ||
    Orbit
  return <I size={size} className="theme-icon" />
}
export function ThemePicker({ value, change }: { value: string; change: (s: string) => void }) {
  return (
    <div className="theme-picker">
      {covers.map((c, i) => (
        <button
          key={c}
          aria-label={c}
          title={c}
          type="button"
          aria-pressed={c === value}
          style={tileStyle(c)}
          onClick={() => change(c)}
        >
          <ThemeIcon cover={c} size={22} />
        </button>
      ))}
    </div>
  )
}
export const starterIcons = { arcade: Gamepad2, racing: Flag, moon: MoonStar, orbit: Orbit, cafe: Coffee }
export function ServerMark({ s }: { s: Server }) {
  const boosted = useData((d) => !!s.boosted)
  const I: LucideIcon = (
    {
      ...starterIcons,
      grid: Flag,
      after: Moon,
      code: CodeXml,
      school: GraduationCap,
      sound: Music2,
      scene: Film,
      outside: Mountain,
      cloud: Orbit,
    } as Record<string, LucideIcon>
  )[s.icon]
  return (
    <span className={cls('mark', s.icon, boosted && 'boosted')} style={tileStyle(s.cover)}>
      {I ? <I size={24} strokeWidth={2.3} /> : initials(s.name)}
    </span>
  )
}
export function useDM() {
  const nav = useNavigate()
  return (id: number) => {
    if (id)
      openChat(id, () => {
        close()
        ui({ drawer: false, mobileActivity: false })
        nav('/messages/' + id)
      })
    else {
      close()
      nav('/profile/0')
    }
  }
}
export function FriendRow({
  id,
  mode = 'message',
  label,
  children,
}: {
  id: number
  mode?: 'message' | 'manage' | 'request' | 'add' | 'none'
  label?: string
  children?: ReactNode
}) {
  const { users, blocked } = useData(),
    person = user(id),
    dm = useDM(),
    added = users.includes(id)
  return (
    <div className="person row">
      <button
        className="row flex-1 min-w-0 text-left"
        onClick={(e) => profileAt(e, id)}
        onContextMenu={(e) => profileAt(e, id)}
      >
        <Avatar id={id} size={40} status />
        <div className="ellipsis">
          <strong>{person.name}</strong>
          <small>{label ?? (person.online ? person.status : 'Offline • @' + person.handle)}</small>
        </div>
      </button>
      {mode === 'request' ? (
        <>
          <IconBtn
            icon={Check}
            label="Accept"
            className="positive"
            onClick={() => friendship(id, true)}
          />
          <IconBtn
            icon={X}
            label="Decline"
            onClick={() => act('relation', { action: 'decline', to: id })}
          />
        </>
      ) : mode !== 'none' && !blocked.includes(id) ? (
        <>
          <IconBtn icon={MessageCircle} label="Message" onClick={() => dm(id)} />
          {added && mode !== 'add' && <IconBtn icon={Phone} label="Call" onClick={() => phone(id)} />}
          {mode !== 'message' && (
            <IconBtn
              icon={added ? UserCheck : UserPlus}
              label={added ? 'Remove friend' : 'Add friend'}
              onClick={() => friendship(id, !added)}
            />
          )}
        </>
      ) : blocked.includes(id) ? (
        <button className="btn" onClick={() => block(id)}>
          Unblock
        </button>
      ) : null}
      {children}
    </div>
  )
}
export function CountUp({ from }: { from: number }) {
  const [t, setT] = useState(Date.now())
  useEffect(() => {
    const x = setInterval(() => setT(Date.now()), 1000)
    return () => clearInterval(x)
  }, [])
  const secs = Math.max(0, Math.floor((t - from) / 1000))
  return (
    <span className="tabular-nums">
      {String(Math.floor(secs / 60)).padStart(2, '0')}:{String(secs % 60).padStart(2, '0')}
    </span>
  )
}
export function ChatTitle({ id }: { id: string }) {
  const s = useData()
  return s.chats.find((c) => c.id === id)?.name || 'Chat'
}
