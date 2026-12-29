import { limits } from '../data/shock'
import { useEffect, useState, useRef, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Archive,
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronLeft,
  Download,
  Ellipsis,
  FileText,
  FolderOpen,
  Hash,
  Megaphone,
  Maximize2,
  MessageCircle,
  MessagesSquare,
  Mic,
  Minimize2,
  Paperclip,
  Pencil,
  Phone,
  Pin,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  Square,
  Trash2,
  Users,
  Video,
  X,
  Flag,
  ArrowUpRight,
} from 'lucide-react'
import { first, matches, type Server } from '../data/catalog'
import { useData, user, pop, patchChat, send, updateMessage, flip, toast, startLive } from '../data/store'
import { type Message, type Attachment } from '../data/messages'
import { attach, useMedia } from '../data/media'
import { Avatar, Empty, Filter, IconBtn, Tabs, cls, profileAt, CountUp, Wave } from './ui'
import { ChatRow } from './Shell'
export function ConversationList({ mobile = false }: { mobile?: boolean }) {
  const { chats, blocked, messages } = useData(),
    [q, change] = useState(''),
    [archive, show] = useState(false),
    [expanded, setExpanded] = useState(false)
  const archived = chats.filter((c) => c.archive).length
  const filtered = chats.filter(
    (c) =>
      !!c.archive === archive &&
      !(c.users.length === 1 && blocked.includes(c.users[0])) &&
      (matches(c.name, q) || messages[c.id]?.some((m) => matches(m.text, q))),
  )
  return (
    <div className={cls('conversations', mobile && 'mobile-list', expanded && 'expanded-chats')}>
      <div className="row">
        <h2 className="flex-1">Chats</h2>
        {!mobile && (
          <IconBtn
            icon={expanded ? Minimize2 : Maximize2}
            label={expanded ? 'Restore navigation' : 'Expand chats'}
            size={16}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          />
        )}
        <IconBtn icon={Users} label="New group" onClick={() => pop('group')} />
        <IconBtn icon={Plus} label="New message" onClick={() => pop('contact')} />
      </div>
      <Filter placeholder="Search conversations" value={q} onChange={change} />
      {(archive || archived > 0) && (
        <button className="row archive" onClick={() => show(!archive)}>
          {archive ? <ChevronLeft size={16} /> : <Archive size={16} />}
          {archive ? 'Back to chats' : 'Archived'}
          <span className="ml-auto">{archived}</span>
        </button>
      )}
      <div className="side-list">
        {[true, false].map((flag) => {
          const items = filtered.filter((c) => !!c.pin === flag)
          return items.length ? (
            <div key={String(flag)}>
              <div className="kicker">
                {flag ? 'Pinned' : archive ? 'Archived chats' : 'Conversations'}
                <span>{items.length}</span>
              </div>
              {items.map((c) => (
                <ChatRow key={c.id} id={c.id} more />
              ))}
            </div>
          ) : null
        })}
        {!filtered.length && <Empty>No conversations found.</Empty>}
      </div>
    </div>
  )
}
export function Messages() {
  const { id } = useParams(),
    { chats, blocked } = useData()
  const c = id
    ? chats.find((c) => c.id === id)
    : chats.find((c) => !c.archive && !blocked.includes(c.users[0]))
  function call(video?: boolean) {
    if (c) startLive(c.name, c.users, undefined, video)
  }
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width:760px)').matches)
  useEffect(() => {
    const m = window.matchMedia('(max-width:760px)')
    const resize = () => setMobile(m.matches)
    m.addEventListener('change', resize)
    return () => m.removeEventListener('change', resize)
  }, [])
  const peer = c?.users.length === 1 ? user(c.users[0]) : null
  return (
    <div className="dm-page">
      {!id && <ConversationList mobile />}
      {c && (id || !mobile) ? (
        <div className="direct-chat">
          <div className="chat-head row">
            <Link to="/messages" className="back-chat icon-btn" title="All conversations">
              <ChevronLeft />
            </Link>
            <button
              className="row min-w-0 flex-1 text-left"
              onClick={(e) => (peer ? profileAt(e, peer.id) : pop('editGroup', c.id))}
            >
              {peer ? (
                <Avatar id={peer.id} size={39} status />
              ) : (
                <span className="group-icon">
                  <Users size={19} />
                </span>
              )}
              <div className="ellipsis">
                <h3>{c.name}</h3>
                <small className={peer?.online ? 'positive' : ''}>
                  {peer
                    ? peer.online
                      ? peer.presence || 'Online'
                      : 'Offline'
                    : c.users.length + 1 + ' members'}
                </small>
              </div>
            </button>
            {c.users.length > 1 && (
              <button className="btn start-chat-live" aria-label="Create lounge" onClick={() => call()}>
                <Users size={16} /> <span>Start lounge</span>
              </button>
            )}
            <IconBtn icon={Phone} label="Voice call" onClick={() => call(false)} />
            <IconBtn icon={Video} label="Video call" onClick={() => call(true)} />
            <IconBtn icon={Ellipsis} label="Chat options" onClick={() => pop('editGroup', c.id)} />
          </div>
          <Chat key={c.id} channel={c.id} title={c.name} dm />
        </div>
      ) : mobile && !id ? null : (
        <Empty icon={MessageCircle}>
          <button className="primary" onClick={() => pop('contact')}>
            New conversation
          </button>
        </Empty>
      )}
    </div>
  )
}
function Media({ file }: { file: Attachment }) {
  const src = useMedia(file.src)
  if (!src) return <span className="muted">Local attachment</span>
  if (file.type.startsWith('image/'))
    return (
      <a href={src} download={file.name}>
        <img className="chat-picture" alt={file.name} src={src} />
      </a>
    )
  if (file.type.startsWith('video/')) return <video controls preload="metadata" src={src} />
  if (file.type.startsWith('audio/')) return <audio controls preload="metadata" src={src} />
  return (
    <a className="file-link row" href={src} download={file.name}>
      <FileText size={20} />
      <span className="truncate">{file.name}</span>
      <Download size={15} />
    </a>
  )
}
const emoji = ['💜', '😂', '🔥', '👍', '🙌', '🎉', '😎', '💯', '👋', '😭', '✨', '⚡']
const premiumStickers = ['(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧', '✧٩(ˊωˋ*)و✧', '⚡(•̀ᴗ•́)⚡', 'ヽ(♡‿♡)ノ']
const stickers = ['( •̀ᴗ•́ )و', 'ʕ•ᴥ•ʔ', '(◕‿◕)', '(╯°□°)╯', '♡‿♡', 'ᕕ( ᐛ )ᕗ']
const loops = ['WOW', 'GG!', 'LOL', 'HI!', 'YES!', 'BRB']
function MessageBody({ m }: { m: Message }) {
  return (
    <>
      {m.quote && <blockquote>{m.quote}</blockquote>}
      {m.media && <Media file={m.media} />}
      {loops.includes(m.text.slice(5)) && m.text.startsWith('loop:') ? (
        <span className="loop">{m.text.slice(5)}</span>
      ) : [...stickers, ...premiumStickers].includes(m.text) ? (
        <span className="sticker">{m.text}</span>
      ) : m.link ? (
        <Link to={m.link} className="row purple">
          {m.text}
          <ArrowUpRight size={16} />
        </Link>
      ) : (
        <span>
          {m.text.split(/(@[\w.]+)/g).map((s, i) =>
            s.startsWith('@') ? (
              <b className="purple" key={i}>
                {s}
              </b>
            ) : (
              s
            ),
          )}
        </span>
      )}
    </>
  )
}
type ChatProps = {
  channel: string
  title: string
  dm?: boolean
  small?: boolean
  server?: Server
  forum?: boolean
  locked?: boolean
}
export function Chat(props: ChatProps) {
  return <ChatBody {...props} key={props.channel} />
}
function ChatBody({ channel, title, dm, small, server, forum, locked }: ChatProps) {
  const { messages, blocked, prefs, chats, membership, perks, servers, joined } = useData()
  const premium = !!membership
  const cap = limits(premium, !!server?.boosted)
  const custom = premium
    ? servers.filter((v) => joined.includes(v.id)).map((v) => v.emoji)
    : server
      ? [server.emoji]
      : []
  const emojis = Array.from(new Set([...emoji, ...custom]))
  const alias = premium && server && perks.nicknames[server.id]?.trim()
  const displayName = (id: number) => (id === 0 && alias) || user(id).name
  const fileLimit = cap.fileMB === 1024 ? '1 GB' : cap.fileMB + ' MB'
  const [q, search] = useState(''),
    [mode, filter] = useState(''),
    [text, change] = useState(''),
    [pick, select] = useState(''),
    [menu, options] = useState(''),
    [reaction, react] = useState(''),
    [reply, quote] = useState<Message>(),
    [edit, modify] = useState<Message>(),
    [thread, openThread] = useState<Message>(),
    [file, hold] = useState<File>(),
    [drag, over] = useState(false),
    [typing, isTyping] = useState(false),
    [recording, record] = useState(0),
    [busy, wait] = useState(false)
  const rec = useRef<MediaRecorder | null>(null),
    input = useRef<HTMLInputElement>(null),
    upload = useRef<HTMLInputElement>(null),
    list = useRef<HTMLDivElement>(null),
    timer = useRef(0)
  const key = thread ? channel + ':thread:' + thread.id : channel
  const all = (messages[key] || []).filter((m) => !blocked.includes(m.user))
  const topics = forum && !thread
  const info = server?.channels.find((c) => c.id === channel.split(':')[2])
  const ChannelSymbol = topics ? MessagesSquare : info?.kind === 'Announcements' ? Megaphone : Hash
  const visible = all.filter((m) =>
    mode === 'media'
      ? m.media
      : mode === 'pins'
        ? m.pinned
        : mode === 'search'
          ? matches(m.text + ' ' + (m.media?.name || ''), q)
          : true,
  )
  const person = chats.find((c) => c.id === channel)
  const root = thread && messages[channel]?.find((m) => m.id === thread.id)
  useEffect(() => {
    if (thread && !root) {
      openThread(undefined)
      reset()
    }
  }, [thread, root])
  const unavailable = person?.users.length === 1 && blocked.includes(person.users[0])
  useEffect(() => {
    if (dm && person?.unread) patchChat(channel, { unread: 0 })
    return () => {
      clearTimeout(timer.current)
      if (rec.current) {
        rec.current.onstop = null
        rec.current.stream.getTracks().forEach((t) => t.stop())
      }
    }
  }, [channel, person?.unread])
  useEffect(() => {
    const n = list.current
    if (n) n.scrollTop = topics ? 0 : n.scrollHeight
  }, [key, all.length, mode, typing])
  function dismiss() {
    select('')
    options('')
    react('')
  }
  function reset() {
    quote(undefined)
    modify(undefined)
    change('')
    hold(undefined)
    dismiss()
  }
  function toggle(m: string) {
    filter(mode === m ? '' : m)
    search('')
    dismiss()
  }
  function addReaction(m: Message, s: string) {
    const mine = m.mine || [],
      n = (m.react?.[s] || 0) + (mine.includes(s) ? -1 : 1)
    updateMessage(key, m.id, { react: { ...m.react, [s]: n }, mine: flip(mine, s) })
    dismiss()
  }
  async function submit(e?: FormEvent, special?: string) {
    e?.preventDefault()
    if (busy || unavailable || locked) return
    const value = special ?? text.trim()
    if (!value && !file) return
    if (value.length > cap.characters) return toast('Message limit is ' + cap.characters + ' characters.')
    wait(true)
    try {
      if (edit) updateMessage(key, edit.id, { edited: true, text: value })
      else {
        const media = file ? await attach(file, file.name, cap.fileMB, key) : undefined
        await send(key, value, {
          media,
          quote: reply ? user(reply.user).name + ' · ' + (reply.text || reply.media?.name) : undefined,
        })
      }
      reset()
      filter('')
      input.current?.focus()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save the file.')
    } finally {
      wait(false)
    }
  }
  function addFile(f?: File) {
    if (!f) return
    if (f.size > cap.fileMB * 1024 * 1024) return toast('Maximum file size is ' + fileLimit + '.')
    hold(f)
    modify(undefined)
  }
  async function mic() {
    if (rec.current?.state === 'recording') {
      rec.current.stop()
      return
    }
    try {
      if (!window.MediaRecorder) throw Error()
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { noiseSuppression: prefs.noise },
      })
      if (!input.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const r = new MediaRecorder(stream),
        chunks: Blob[] = []
      rec.current = r
      r.ondataavailable = (e) => chunks.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        record(0)
        addFile(
          new File(chunks, 'Voice note.' + (r.mimeType.includes('mp4') ? 'mp4' : 'webm'), {
            type: r.mimeType,
          }),
        )
      }
      r.start()
      record(Date.now())
    } catch {
      toast('Voice notes need microphone access on localhost or HTTPS.')
    }
  }
  const addText = (s: string) => {
    change(text + s)
    select('')
    input.current?.focus()
  }
  return (
    <section
      className={cls('chat', small && 'chat-small', drag && 'dragging', topics && 'forum-feed')}
      onDragOver={(e) => {
        e.preventDefault()
        over(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) over(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        over(false)
        addFile(e.dataTransfer.files[0])
      }}
    >
      <div className="chat-tools row">
        {thread ? (
          <button
            className="row flex-1"
            onClick={() => {
              openThread(undefined)
              reset()
            }}
          >
            <ArrowLeft size={16} />
            {forum ? 'Back to forum' : 'Back to channel'}
          </button>
        ) : (
          <span className="flex-1 truncate">
            {mode === 'pins'
              ? 'Pinned messages'
              : mode === 'media'
                ? 'Shared files'
                : dm
                  ? 'Today'
                  : topics
                    ? all.length + (all.length === 1 ? ' post' : ' posts')
                    : server?.lounge
                      ? all.length
                        ? all.length + (all.length === 1 ? ' message' : ' messages')
                        : 'Channel history'
                      : title}
          </span>
        )}
        {topics && !locked && (
          <button
            className="btn new-topic"
            onClick={() => {
              filter('')
              if (edit) reset()
              else dismiss()
              input.current?.focus()
            }}
          >
            <Plus size={15} />
            New post
          </button>
        )}
        <IconBtn
          icon={Search}
          size={16}
          label="Search messages"
          className={mode === 'search' ? 'purple' : ''}
          onClick={() => toggle('search')}
        />
        <IconBtn
          icon={Pin}
          size={16}
          label="Pinned messages"
          className={mode === 'pins' ? 'purple' : ''}
          onClick={() => toggle('pins')}
        />
        <IconBtn
          icon={FolderOpen}
          size={16}
          label="Shared files"
          className={mode === 'media' ? 'purple' : ''}
          onClick={() => toggle('media')}
        />
      </div>
      {mode === 'search' && <Filter value={q} onChange={search} placeholder="Search messages" />}
      {root && (
        <div className="thread-root">
          <button type="button" className="row thread-author" onClick={(e) => profileAt(e, root.user)}>
            <Avatar id={root.user} size={26} />
            <strong className="truncate">{displayName(root.user)}</strong>
          </button>
          <MessageBody m={root} />
        </div>
      )}
      <div className="chat-list hide-scroll" ref={list} onClick={dismiss}>
        {!visible.length && !thread && !mode && server?.lounge && (
          <div className="channel-welcome">
            <span>
              <ChannelSymbol size={26} />
            </span>
            <h2>{topics ? title : 'Welcome to #' + title}</h2>
            <p>
              {topics
                ? 'Start a discussion. Each post has its own replies.'
                : info?.kind === 'Announcements'
                  ? 'Updates from the lounge owner appear here.'
                  : 'Start a conversation with everyone in ' + server.name + '.'}
            </p>
          </div>
        )}
        {!visible.length && (!server?.lounge || thread || mode) && (
          <Empty icon={MessagesSquare}>
            {mode
              ? 'Nothing matched this filter.'
              : thread
                ? 'Start the thread.'
                : forum
                  ? 'Post the first topic.'
                  : 'Start the conversation.'}
          </Empty>
        )}
        {(topics ? [...visible].reverse() : visible).map((m, i) => {
          const own = m.user === 0,
            who = user(m.user),
            prev = visible[i - 1],
            start = !prev || prev.user !== m.user || m.at - prev.at > 180000
          const replies = messages[channel + ':thread:' + m.id]?.length || 0
          const openPost = () => {
            openThread(m)
            reset()
            filter('')
          }
          return (
            <div
              key={m.id}
              className={cls('message', own && 'outgoing', start && 'start', menu === m.id && 'selected')}
              onContextMenu={(e) => {
                e.preventDefault()
                options(m.id)
              }}
            >
              <div className="by">
                {(topics || start) && <Avatar id={m.user} size={small ? 25 : 32} action />}
              </div>
              <div className="message-col">
                {(topics || start) && (
                  <button
                    type="button"
                    className={cls('sender truncate', who.styled && 'shock-name')}
                    title={'@' + who.handle}
                    onClick={(e) => profileAt(e, m.user)}
                  >
                    {displayName(m.user)}
                  </button>
                )}
                <div className="bubble">
                  {topics && !m.media && !m.link ? (
                    <button type="button" className="topic-title" onClick={openPost}>
                      <MessageBody m={m} />
                    </button>
                  ) : (
                    <MessageBody m={m} />
                  )}
                  <span className="timestamp">
                    {m.pinned && <Pin size={12} />}
                    {m.edited && 'edited · '}
                    {new Date(m.at).toLocaleTimeString(
                      prefs.language === 'English' ? 'en' : prefs.language === 'Español' ? 'es' : 'hi',
                      { hour: '2-digit', minute: '2-digit', hour12: !prefs.clock24 },
                    )}
                    {own &&
                      dm &&
                      (prefs.receipts && m.read ? <CheckCheck size={15} /> : <Check size={14} />)}
                  </span>
                </div>
                <div className="row reaction-list">
                  {Object.entries(m.react || {})
                    .filter(([, n]) => n > 0)
                    .map(([s, n]) => (
                      <button
                        key={s}
                        aria-pressed={m.mine?.includes(s)}
                        disabled={locked}
                        className={premium && m.mine?.includes(s) ? 'shock-reaction' : ''}
                        onClick={() => addReaction(m, s)}
                      >
                        {s} {n}
                      </button>
                    ))}
                  {server && !thread && (forum || replies > 0) && (
                    <button onClick={openPost}>
                      <MessagesSquare size={14} />{' '}
                      {replies ? replies + (replies === 1 ? ' reply' : ' replies') : 'Reply'}
                    </button>
                  )}
                </div>
              </div>
              <IconBtn
                className="message-more"
                label="Message actions"
                icon={Ellipsis}
                size={16}
                onClick={(e) => {
                  e.stopPropagation()
                  dismiss()
                  options(menu === m.id ? '' : m.id)
                }}
              />
              {menu === m.id && (
                <div
                  className={cls('message-menu popup-menu', i < 2 && visible.length > 3 && 'down')}
                  onClick={(e) => e.stopPropagation()}
                >
                  {reaction === m.id ? (
                    <div className="emoji-grid">
                      {emojis.map((s) => (
                        <button key={s} onClick={() => addReaction(m, s)}>
                          {s}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <>
                      <button disabled={locked} onClick={() => react(m.id)}>
                        <Smile />
                        React
                      </button>
                      <button
                        disabled={locked}
                        onClick={() => {
                          if (topics) openPost()
                          else {
                            reset()
                            quote(m)
                          }
                          input.current?.focus()
                        }}
                      >
                        <Reply />
                        Reply
                      </button>
                      <button
                        disabled={locked}
                        onClick={() => {
                          updateMessage(key, m.id, { pinned: !m.pinned })
                          dismiss()
                        }}
                      >
                        <Pin />
                        {m.pinned ? 'Unpin' : 'Pin'}
                      </button>
                      {server && !thread && !topics && !locked && (
                        <button
                          onClick={() => {
                            reset()
                            openThread(m)
                          }}
                        >
                          <MessagesSquare />
                          Thread
                        </button>
                      )}
                      {own && m.text && !locked && (
                        <button
                          onClick={() => {
                            reset()
                            modify(m)
                            change(m.text)
                            input.current?.focus()
                          }}
                        >
                          <Pencil />
                          Edit
                        </button>
                      )}
                      {!own && (
                        <button
                          onClick={() => {
                            dismiss()
                            pop('report', m.user, { label: m.text })
                          }}
                        >
                          <Flag />
                          Report
                        </button>
                      )}
                      {(own || server?.roles.some((r) => r.manage && r.users.includes(0))) && (
                        <button
                          className="danger"
                          onClick={() => {
                            updateMessage(key, m.id)
                            reset()
                          }}
                        >
                          <Trash2 />
                          Delete
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {typing && (
          <div className="typing">
            {first(user(person?.users[0] || 1).name)} is typing <Wave />
          </div>
        )}
      </div>
      {unavailable || locked ? (
        <div className="muted p-4 text-center">
          {unavailable
            ? 'Unblock this person to continue.'
            : 'You don’t have permission to post in this channel.'}
        </div>
      ) : (
        <div className="compose-wrap">
          {(reply || edit || file) && (
            <div className="row composing">
              <span className="truncate">
                {file
                  ? 'Attach ' + file.name
                  : edit
                    ? 'Editing message'
                    : 'Replying to ' + (reply?.text || reply?.media?.name)}
              </span>
              <IconBtn label="Cancel" icon={X} size={15} onClick={reset} />
            </div>
          )}
          {pick && (
            <div className="picker">
              <Tabs
                options={['Emoji', 'Stickers', 'Loops', ...(server ? ['Mentions'] : [])]}
                value={pick}
                onChange={select}
              />
              <div className="emoji-grid">
                {pick === 'Mentions'
                  ? server?.roles
                      .flatMap((r) => r.users)
                      .filter((id) => id !== 0)
                      .map((id) => (
                        <button
                          key={id}
                          onClick={() => addText((text.endsWith('@') ? '' : '@') + user(id).handle + ' ')}
                        >
                          <Avatar id={id} size={22} /> @{user(id).handle}
                        </button>
                      ))
                  : (pick === 'Emoji'
                      ? emojis
                      : pick === 'Loops'
                        ? loops
                        : premium
                          ? [...stickers, ...premiumStickers]
                          : stickers
                    ).map((s, i) => (
                      <button
                        key={s + i}
                        className={pick === 'Loops' ? 'loop' : ''}
                        onClick={() =>
                          pick === 'Emoji'
                            ? addText(s)
                            : submit(undefined, pick === 'Loops' ? 'loop:' + s : s)
                        }
                      >
                        {s}
                      </button>
                    ))}
              </div>
            </div>
          )}
          <form className="composer row" onSubmit={(e) => submit(e)}>
            <input
              type="file"
              hidden
              ref={upload}
              onChange={(e) => {
                addFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <IconBtn
              icon={Paperclip}
              label="Attach file"
              title={'Attach a file up to ' + fileLimit}
              disabled={!!recording}
              onClick={() => upload.current?.click()}
            />
            <input
              ref={input}
              aria-label="Message"
              placeholder={
                recording
                  ? 'Recording…'
                  : thread
                    ? 'Write a reply'
                    : topics
                      ? 'Start a topic'
                      : 'Message ' + (server ? '#' : '') + title
              }
              value={text}
              maxLength={cap.characters}
              disabled={!!recording}
              onChange={(e) => {
                change(e.target.value)
                if (server && e.target.value.endsWith('@')) select('Mentions')
                else if (pick === 'Mentions') select('')
              }}
            />
            {text.length > cap.characters - 150 && <small>{cap.characters - text.length}</small>}
            {recording > 0 && <CountUp from={recording} />}
            {!recording && (
              <IconBtn
                icon={Smile}
                label="Emoji and stickers"
                onClick={() => select(pick ? '' : 'Emoji')}
              />
            )}
            {text.trim() || file ? (
              <button disabled={busy} aria-label="Send message" className="send-btn">
                <Send size={17} />
              </button>
            ) : (
              <IconBtn
                icon={recording ? Square : Mic}
                className={recording ? 'danger' : ''}
                label={recording ? 'Stop recording' : 'Record voice note'}
                onClick={mic}
              />
            )}
          </form>
        </div>
      )}
      {drag && <div className="drop">Drop a file to attach</div>}
    </section>
  )
}
