import { useEffect, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Zap,
  Gamepad2,
  Compass,
  MonitorPlay,
  BookOpen,
  Cable,
  Bell,
  ChevronDown,
  Headphones,
  HeadphoneOff,
  Inbox,
  Menu,
  MessageCircle,
  Mic,
  MicOff,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Radio,
  Search,
  Settings,
  Users,
  Star,
  Hash,
  UserRound,
} from 'lucide-react'
import { scene, type Live } from '../data/network'
import { alerts, initials, type Server } from '../data/catalog'
import { useData, useUI, ui, pop, user, deafen, toggleMic } from '../data/store'
import {
  AccountLabel,
  Avatar,
  IconBtn,
  ServerMark,
  cls,
  logo,
  profileAt,
  useDM,
  starterIcons,
} from './ui'
import { ChannelList, Members } from '../pages/Servers'
import { ConversationList } from './Chat'
const links = [
  { name: 'Friends', to: '/friends', icon: Users },
  { name: 'Direct Messages', to: '/messages', icon: MessageCircle },
  { name: 'Live Lounges', to: '/live', icon: Radio, rail: true },
  { name: 'Watch Together', to: '/watch', icon: MonitorPlay },
  { name: 'Games', to: '/games', icon: Gamepad2, rail: true },
  { name: 'Surge Shock', to: '/shock', icon: Zap },
  { name: 'Study Hub', to: '/study', icon: BookOpen, soon: true },
  { name: 'Surge Connect', to: '/connect', icon: Cable, soon: true },
]
const sidebarLinks = links.filter((link) => !link.rail)

function loungeShortcut(room: Live, path: string) {
  const base = '/lounge/' + room.id + '/'
  const Icon = room.starter && starterIcons[room.starter]
  return (
    <Link
      key={room.id}
      to={base + 'chat'}
      className={cls(
        'rail-btn rail-room',
        Icon && 'rail-starter',
        path.startsWith(base) && 'selected',
        room.users.length > 0 && 'active-now',
        room.inside && 'connected',
      )}
      data-starter={room.starter}
      title={room.name}
      aria-label={room.name}
      onContextMenu={(e) => {
        if (!room.member || room.inside) return
        e.preventDefault()
        pop('leaveLive', room.id, { label: room.name })
      }}
      style={Icon ? undefined : { backgroundImage: scene(room.scene) }}
    >
      {Icon ? <Icon size={23} strokeWidth={2.15} /> : <span>{initials(room.name)}</span>}
    </Link>
  )
}
function Rail() {
  const { servers, live } = useData()
  const path = useLocation().pathname
  const rooms = live.filter((r) => r.member)
  function server(s: Server) {
    return (
      <Link
        key={s.id}
        to={'/lounge/' + s.id + '/chat'}
        aria-label={s.name}
        title={s.name}
        data-tip={s.name}
        className={cls('rail-btn rail-server', path.startsWith('/lounge/' + s.id + '/') && 'selected')}
        onContextMenu={(e) => {
          e.preventDefault()
          if (s.roles.some((r) => r.users.includes(0) && r.manage)) pop('manage', s.id)
          else pop('invite', s.name, { link: '/invite/' + s.id + '/' + s.access })
        }}
      >
        <ServerMark s={s} />
      </Link>
    )
  }
  return (
    <aside className="rail hide-scroll">
      <div className="rail-scroll hide-scroll">
        <Link
          to="/friends"
          className={cls(
            'rail-btn rail-brand',
            ['/friends', '/messages', '/profile', '/settings'].some((route) => path.startsWith(route)) &&
              'selected',
          )}
          title="Surge"
          aria-label="Surge"
        >
          <img src={logo} alt="Surge" />
        </Link>
        {!rooms.length && !servers.length && (
          <NavLink
            to="/live"
            aria-label="Live Lounges"
            title="Live Lounges"
            data-tip="Live Lounges"
            className={({ isActive }) => cls('rail-btn rail-lounges', isActive && 'selected')}
          >
            <Radio size={23} />
            <span>Lounges</span>
          </NavLink>
        )}
        {rooms.filter((r) => !r.starter).map((r) => loungeShortcut(r, path))}
        {servers.map(server)}
        {rooms.filter((r) => r.starter).map((r) => loungeShortcut(r, path))}
        <button
          className="rail-btn add"
          title="Add server"
          aria-label="Add server"
          onClick={() => pop('addServer')}
        >
          <Plus />
        </button>
        <hr />
        <NavLink
          to="/games"
          title="Games"
          data-tip="Games"
          aria-label="Games"
          className={({ isActive }) => cls('rail-btn rail-games', isActive && 'selected')}
        >
          <Gamepad2 size={24} />
        </NavLink>
        <NavLink
          to="/discover"
          title="Discover"
          data-tip="Discover"
          aria-label="Discover"
          className={({ isActive }) => cls('rail-btn rail-discover', isActive && 'selected')}
        >
          <Compass size={24} />
        </NavLink>
      </div>
    </aside>
  )
}
function Self() {
  const { prefs: p } = useData()
  return (
    <div className="self row">
      <button className="row min-w-0 flex-1 text-left" onClick={(e) => profileAt(e, 0)}>
        <Avatar id={0} size={35} status />
        <AccountLabel showStatus />
      </button>
      <IconBtn
        icon={p.mic && !p.deaf ? Mic : MicOff}
        label={p.mic && !p.deaf ? 'Mute' : 'Unmute'}
        className={!p.mic || p.deaf ? 'danger' : ''}
        onClick={toggleMic}
        size={17}
      />
      <IconBtn
        icon={p.deaf ? HeadphoneOff : Headphones}
        label={p.deaf ? 'Undeafen' : 'Deafen'}
        className={p.deaf ? 'danger' : ''}
        onClick={deafen}
        size={17}
      />
      <Link title="Settings" className="icon-btn" to="/settings">
        <Settings size={17} />
      </Link>
    </div>
  )
}
export function ChatRow({ id, more = false }: { id: string; more?: boolean }) {
  const { chats, messages, prefs } = useData(),
    c = chats.find((c) => c.id === id)!
  const m = messages[id]?.at(-1)
  return (
    <NavLink
      to={'/messages/' + id}
      className="row chat-row"
      onContextMenu={(e) => {
        e.preventDefault()
        pop('editGroup', id, { x: e.clientX, y: e.clientY })
      }}
    >
      {c.users.length === 1 ? (
        <Avatar id={c.users[0]} size={more ? 40 : 35} status />
      ) : (
        <span className="group-icon">
          <Users size={19} />
        </span>
      )}
      <div className="ellipsis">
        <strong>{c.name}</strong>
        <small>
          {prefs.previews
            ? m
              ? (m.user === 0 || c.users.length > 1 ? user(m.user).name + ' · ' : '') +
                (m.text || m.media?.name || 'Attachment')
              : 'Start chatting'
            : 'Private conversation'}
        </small>
      </div>
      {c.unread > 0 ? (
        <b className="badge ml-auto">{c.unread}</b>
      ) : more && c.pin ? (
        <Star size={14} className="ml-auto purple shrink-0" />
      ) : null}
    </NavLink>
  )
}
function FriendsNav({ messages }: { messages: boolean }) {
  const { chats, blocked, favorites } = useData(),
    dm = useDM()
  const recents = chats.filter((c) => !c.archive && (c.users.length > 1 || !blocked.includes(c.users[0])))
  const count = recents.reduce((a, c) => a + c.unread, 0)
  return (
    <>
      <Link className="wordmark" to="/live" title="Open Live Lounges">
        Surge
      </Link>
      <div className={messages ? 'dm-navigation' : 'side-list hide-scroll'}>
        <nav className="nav-links">
          {sidebarLinks.map(({ name, to, icon: I, soon }) => (
            <NavLink
              to={to}
              end={to === '/friends'}
              key={to}
              className={to === '/shock' ? 'shock-link' : ''}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="side-selected"
                      transition={{ type: 'spring', bounce: 0, duration: 0.23 }}
                    />
                  )}
                  <I size={19} />
                  {name}
                  {soon && <small className="soon">Soon</small>}
                  {to === '/messages' && count > 0 && <b className="badge ml-auto">{count}</b>}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <hr />
        {!messages && (
          <>
            <div className="kicker">
              Favourites{' '}
              <IconBtn icon={Plus} size={16} label="Edit favourites" onClick={() => pop('favorites')} />
            </div>
            {favorites.map((id) => (
              <button
                key={id}
                className="row fav"
                onClick={() => dm(id)}
                onContextMenu={(e) => profileAt(e, id)}
              >
                <Avatar id={id} status size={32} />
                <span className="truncate">{user(id).name}</span>
              </button>
            ))}
            {!favorites.length && (
              <button className="muted text-sm" onClick={() => pop('favorites')}>
                Choose your favourites
              </button>
            )}
            {recents.length > 0 && (
              <>
                <div className="kicker">Recent conversations</div>
                {recents.slice(0, 4).map((c) => (
                  <ChatRow key={c.id} id={c.id} />
                ))}
              </>
            )}
          </>
        )}
      </div>
      {messages && <ConversationList />}
    </>
  )
}
function Secondary({ server, messages }: { server?: Server; messages: boolean }) {
  return (
    <aside className="secondary">
      {server ? <ChannelList key={server.id} server={server} /> : <FriendsNav messages={messages} />}
      <Self />
    </aside>
  )
}
function Top({ server, hasRight }: { server?: Server; hasRight: boolean }) {
  const { read, prefs, blocked, me } = useData(),
    { pathname } = useLocation(),
    { right, mobileActivity } = useUI()
  const page = server?.lounge
    ? { name: server.name, icon: Users }
    : pathname === '/discover'
      ? { name: 'Discover', icon: Compass }
      : links.find((l) => (l.to === '/' ? pathname === '/' : pathname.startsWith(l.to)))
  const title =
    page?.name ||
    (server
      ? server.channels.find((c) => pathname.endsWith('/' + c.id))?.name
      : pathname.startsWith('/profile')
        ? 'Profile'
        : pathname.startsWith('/settings')
          ? 'Settings'
          : pathname.startsWith('/games/')
            ? 'Play'
            : 'Surge')
  const I =
    page?.icon ||
    (server
      ? Hash
      : pathname.startsWith('/profile')
        ? UserRound
        : pathname.startsWith('/settings')
          ? Settings
          : Radio)
  useEffect(() => {
    document.title = title + ' · Surge'
  }, [title])
  const toggle = () =>
    window.innerWidth <= 1180 ? ui({ mobileActivity: !mobileActivity }) : ui({ right: !right })
  return (
    <header className="top">
      <IconBtn
        label="Open navigation"
        className="mobile-menu"
        icon={Menu}
        onClick={() => ui({ drawer: true })}
      />
      <h1 className="row">
        {pathname === '/friends' && <img className="mobile-only" src={logo} alt="Surge" />}
        <I size={21} />
        <span className="truncate">{title}</span>
      </h1>
      <button className="global-search row" onClick={() => pop('search')}>
        <Search size={17} />
        <span>Search Surge</span>
        <kbd>Ctrl {prefs.searchKey.toUpperCase()}</kbd>
      </button>
      <div className="tools row">
        <IconBtn label="Inbox" icon={Inbox} className="wide-tool" onClick={() => pop('inbox')} />
        <IconBtn label="Notifications" icon={Bell} onClick={() => pop('alerts')}>
          {prefs.notify && alerts.some((a) => !read.includes(a.id) && !blocked.includes(a.user)) && (
            <i className="notif-dot" />
          )}
        </IconBtn>
        {hasRight && (
          <IconBtn
            className="small-activity"
            label="Show server members"
            icon={PanelRightOpen}
            onClick={toggle}
          />
        )}
        <button
          className="profile-trigger row"
          aria-label="Account menu"
          title={me.name + ' · @' + me.handle}
          onClick={() => pop('menu')}
        >
          <Avatar id={0} size={34} status />
          <AccountLabel />
          <ChevronDown size={15} />
        </button>
        {hasRight && !right && (
          <IconBtn
            className="wide-activity"
            icon={PanelRightOpen}
            label="Show lounge members"
            onClick={toggle}
          />
        )}
      </div>
    </header>
  )
}
export function Collapse() {
  return (
    <IconBtn
      label="Hide server members"
      icon={PanelRightClose}
      size={18}
      onClick={() => (window.innerWidth <= 1180 ? ui({ mobileActivity: false }) : ui({ right: false }))}
    />
  )
}
export function Shell({ children }: { children: ReactNode }) {
  const { pathname, key: locationKey } = useLocation(),
    { communities } = useData(),
    { drawer, right, mobileActivity } = useUI()
  const server = communities.find((s) => pathname.startsWith('/lounge/' + s.id + '/')),
    messages = pathname.startsWith('/messages')
  const hasRight = Boolean(server)
  const chat = messages && pathname !== '/messages'
  useEffect(() => {
    ui({ drawer: false, mobileActivity: false, pop: undefined })
    document.querySelector('.content')?.scrollTo({ top: 0, behavior: 'instant' })
  }, [locationKey])
  return (
    <div
      className={cls(
        'app',
        messages && 'messages-app',
        chat && 'in-message',
        drawer && 'drawer-open',
        server && 'in-server',
      )}
    >
      {(drawer || mobileActivity) && (
        <button
          className="mobile-shade"
          aria-label="Close sidebar"
          onClick={() => ui({ drawer: false, mobileActivity: false })}
        />
      )}
      <div className="navigation">
        <Rail />
        <Secondary server={server} messages={messages} />
      </div>
      <div className="workspace">
        <Top server={server} hasRight={hasRight} />
        <div className="workbody">
          <main className="content hide-scroll">{children}</main>
          {hasRight && (right || mobileActivity) && (
            <aside className={cls('activity', mobileActivity && 'mobile-open')}>
              {server && <Members server={server} />}
            </aside>
          )}
        </div>
      </div>
      <nav className="bottom-nav">
        {[0, 1, 2, 3, 4].map((i) => {
          const { to, icon: I, name } = links[i]
          return (
            <NavLink key={i} to={to}>
              <I size={21} />
              {['Friends', 'Chats', 'Live', 'Watch', 'Games'][i]}
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
