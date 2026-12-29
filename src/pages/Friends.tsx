import { Radio } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Ellipsis, MessageCircle, Phone, Plus, UserPlus, Users, X } from 'lucide-react'
import { matches, people } from '../data/catalog'
import { useData, set, friendship, phone, act, startLive } from '../data/store'
import { Avatar, Empty, Filter, IconBtn, profileAt, useDM } from '../components/ui'

const views = ['Online', 'All friends', 'Requests', 'Add friend'] as const
export function Friends() {
  const [params, changeView] = useSearchParams()
  const tab = Math.max(
    0,
    views.findIndex((label) => label === params.get('view')),
  )
  const { users, blocked, requests, sent, me } = useData()
  const [query, search] = useState('')
  const dm = useDM()
  const available = people.slice(1).filter((p) => !blocked.includes(p.id))
  const pending = available.filter((p) => requests.includes(p.id))
  const friends = users.map((id) => people[id]).filter((p) => p && !blocked.includes(p.id))
  const online = friends.filter((p) => p.online)
  const filtered = [online, friends, pending, available.filter((p) => !users.includes(p.id))][tab].filter(
    (p) => matches(p.name + ' @' + p.handle, query),
  )
  function select(i: number) {
    search('')
    changeView(i === 0 ? {} : { view: views[i] })
  }
  return (
    <section className="page friends-page" aria-label="Friends">
      <div className="split friend-intro">
        <div>
          <h2>Friends</h2>
          <small>Your username is @{me.handle}</small>
        </div>
        <button className="btn" onClick={() => startLive()}>
          <Radio size={16} />
          Start lounge
        </button>
      </div>
      <div className="friend-toolbar">
        <div className="friend-views" role="group" aria-label="Friend lists">
          {views.slice(0, 3).map((name, i) => (
            <button key={name} aria-pressed={i === tab} onClick={() => select(i)}>
              {name}
              {i === 0 && <span className="online-count">{online.length}</span>}
              {i === 2 && pending.length > 0 && <span className="pending-count">{pending.length}</span>}
            </button>
          ))}
        </div>
        <button
          className="primary add-person"
          aria-label="Add friend"
          aria-pressed={tab === 3}
          onClick={() => select(tab === 3 ? 0 : 3)}
        >
          {tab === 3 ? <X size={16} /> : <UserPlus size={16} />}
          <span>{tab === 3 ? 'Close' : 'Add friend'}</span>
        </button>
      </div>
      {tab !== 0 && (
        <Filter
          value={query}
          onChange={search}
          placeholder={tab === 3 ? 'Find people by name or username' : 'Filter by name or username'}
        />
      )}
      <div className="directory" aria-label={views[tab]}>
        {filtered.map((p) => {
          const id = p.id
          const member = users.includes(id)
          return (
            <div key={id} className="directory-row" onContextMenu={(e) => profileAt(e, id)}>
              <button className="directory-person" onClick={(e) => profileAt(e, id)}>
                <Avatar id={id} size={43} status />
                <div className="ellipsis">
                  <strong>{p.name}</strong>
                  <small>
                    @{p.handle}
                    {member ? ' · ' + (p.online ? p.status || p.presence : 'Offline') : ''}
                  </small>
                </div>
              </button>
              <div className="directory-actions">
                {member ? (
                  <>
                    <IconBtn
                      label={'Message ' + p.name}
                      icon={MessageCircle}
                      size={17}
                      onClick={() => dm(id)}
                    />
                    <IconBtn label={'Call ' + p.name} icon={Phone} size={17} onClick={() => phone(id)} />
                    <IconBtn
                      label={'More about ' + p.name}
                      icon={Ellipsis}
                      size={19}
                      onClick={(e) => profileAt(e, id)}
                    />
                  </>
                ) : requests.includes(id) ? (
                  <>
                    <button className="btn" onClick={() => friendship(id, true)}>
                      <Check size={15} />
                      Accept
                    </button>
                    <IconBtn
                      label={'Decline ' + p.name}
                      icon={X}
                      onClick={() => act('relation', { action: 'decline', to: id })}
                    />
                  </>
                ) : sent.includes(id) ? (
                  <button className="btn" onClick={() => act('relation', { action: 'cancel', to: id })}>
                    Cancel request
                  </button>
                ) : (
                  <button className="btn" onClick={() => friendship(id, true)}>
                    <Plus size={15} />
                    Add
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {!filtered.length && (
          <Empty icon={Users}>
            {query
              ? 'No matching people.'
              : tab === 0
                ? 'No friends online right now.'
                : tab === 2
                  ? 'No pending requests.'
                  : tab === 3
                    ? 'No new people here yet. Share your username with a friend.'
                    : 'Your friends list is empty.'}
          </Empty>
        )}
      </div>
    </section>
  )
}
