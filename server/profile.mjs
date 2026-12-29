import sharp from 'sharp'
import { account, active, blocked, db, get, handle, need, Rule, run, sid, str } from './db.mjs'

export const audiences = ['Everyone on Surge', 'Friends only', 'Only me']

export function profileFields(a, p) {
  const h = handle(p.handle)
  need(!get('select id from accounts where handle=? and id<>?', h, a.id), 'That username is taken.')
  need(/^#[0-9a-f]{6}$/i.test(p.accent))
  need(['online', 'offline', 'idle', 'busy'].includes(p.presence))
  return {
    name: str(p.name, 32, 1),
    handle: h,
    bio: str(p.bio, 160),
    status: str(p.status, 50),
    accent: p.accent,
    interests: str(p.interests, 70),
    banner: str(p.banner, 36),
    presence: p.presence,
  }
}

function canView(viewer, owner) {
  if (!owner || blocked(viewer.id, owner.id)) return false
  if (viewer.id === owner.id) return true
  const scope = owner.prefs.pictures ?? 'Friends only'
  return scope === 'Everyone on Surge' || (scope === 'Friends only' && owner.friends.includes(viewer.id))
}

export function pictureLinks(viewer, owner) {
  if (!owner.pictures || !canView(viewer, owner)) return {}
  const { avatar, cover } = owner.pictures
  return {
    photo: avatar ? '/api/profile-images/' + avatar : undefined,
    coverImage: cover && active(owner) ? '/api/profile-images/' + cover : undefined,
    inactiveCover: viewer.id === owner.id && cover && !active(owner) ? true : undefined,
  }
}

export function readPicture(viewer, version) {
  const record = get('select owner,kind from profile_images where version=?', version)
  if (!record) return
  const owner = account(record.owner)
  if (!canView(viewer, owner) || (record.kind === 'cover' && !active(owner))) return
  return Buffer.from(get('select bytes from profile_images where version=?', version).bytes)
}

async function pictureBytes(data, kind) {
  const match = typeof data === 'string' && /^data:image\/(png|jpeg|webp);base64,/.exec(data)
  need(match, 'Choose a JPG, PNG or WebP image.')
  const input = Buffer.from(data.slice(match[0].length), 'base64')
  const [width, height] = kind === 'avatar' ? [384, 384] : [1200, 400]
  try {
    const image = sharp(input, { limitInputPixels: 4000000, failOn: 'warning' })
    const meta = await image.metadata()
    if (meta.format !== match[1] || (meta.pages || 1) !== 1) throw Error()
    // Only the decoded, resized pixels are kept. Never serve the original file or its metadata.
    return await image.rotate().resize(width, height, { fit: 'cover' }).webp({ quality: 90 }).toBuffer()
  } catch {
    throw new Rule('This image could not be read. Choose another JPG, PNG or WebP.')
  }
}

export async function preparePictures(images = {}) {
  need(images && typeof images === 'object' && !Array.isArray(images))
  const changes = []
  for (const [kind, data] of Object.entries(images)) {
    need(kind === 'avatar' || kind === 'cover')
    changes.push({ kind, bytes: data === null ? null : await pictureBytes(data, kind) })
  }
  return changes
}

// Keep profile fields, visibility and image changes together, even on a failed save.
export function saveProfile(a, p, changes, visibility) {
  const fields = profileFields(a, p)
  if (visibility !== undefined) need(audiences.includes(visibility))
  const pictures = { ...a.pictures }
  const next = { ...a, ...fields, pictures }
  if (visibility !== undefined) next.prefs = { ...a.prefs, pictures: visibility }
  if (p.useTheme === true || changes.some(({ kind }) => kind === 'cover'))
    next.perks = { ...a.perks, banner: '' }
  db.exec('BEGIN IMMEDIATE')
  try {
    for (const { kind, bytes } of changes) {
      if (bytes === null) {
        run('delete from profile_images where owner=? and kind=?', a.id, kind)
        delete pictures[kind]
      } else {
        if (kind === 'cover') need(active(a), 'A custom banner requires Surge Shock.')
        const version = sid()
        run(
          'insert into profile_images(owner,kind,version,bytes) values(?,?,?,?) on conflict(owner,kind) do update set version=excluded.version,bytes=excluded.bytes',
          a.id,
          kind,
          version,
          bytes,
        )
        pictures[kind] = version
      }
    }
    run('update accounts set handle=?,details=? where id=?', next.handle, JSON.stringify(next), a.id)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  // Existing socket sessions keep a reference to the same account object.
  Object.assign(a, next)
}
