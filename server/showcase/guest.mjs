import { readFileSync } from 'node:fs'
import { createAccount, get, save, showcase, sid } from '../db.mjs'
import { saveProfile } from '../profile.mjs'

if (!showcase) throw Error('Sample contacts require an isolated preview.')
const picture = (name) => ({
  kind: 'avatar',
  bytes: readFileSync(new URL('./' + name + '.webp', import.meta.url)),
})
const mine = picture('mrjaguar')
const contacts = [
  { handle: 'sideeye', name: 'SideEye.exe', image: picture('sideeye') },
  { handle: 'labrat404', name: 'LabRat_404', image: picture('labrat404') },
  { handle: 'lagspike', name: 'LagSpike', image: picture('lagspike') },
  { handle: 'darkpassenger', name: 'DarkPassenger', image: picture('darkpassenger') },
  { handle: 'yojit595', name: 'Yojit595', image: picture('yojit595') },
  { handle: 'smaer2585', name: 'SMAER2585', image: picture('smaer2585') },
  { handle: 'builtdifferent', name: 'Built Different', image: picture('builtdifferent') },
  { handle: 'stain', name: 'Stain', image: picture('stain') },
  { handle: 'd77', name: '<D77>', image: picture('d77') },
]

function guest(handle, name, image) {
  // A second browser gets its own session and conversation, never another guest's chat.
  if (get('select id from accounts where handle=?', handle)) handle += '_' + sid().slice(-6)
  const user = createAccount(handle)
  saveProfile(user, { ...user, name }, [image], 'Friends only')
  return user
}

export function createGuest() {
  const owner = guest('mrjaguar0330', 'MrJaguar', mine)
  const now = Date.now()
  for (const [index, { handle, name, image }] of contacts.entries()) {
    const peer = guest(handle, name, image)
    peer.localContactFor = owner.id
    peer.presence = 'offline'
    Object.assign(peer.prefs, { requests: 'Nobody', activity: false, receipts: false })
    peer.friends.push(owner.id)
    save(peer)
    owner.friends.push(peer.id)
    owner.chats[peer.id] = { at: now - index, archive: false }
  }
  save(owner)
  return owner
}
