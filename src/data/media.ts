import { useEffect, useState } from 'react'
// Storage compatibility for attachments created before the product rename.
const legacyFiles = 'ricochet-files'
import type { Attachment } from './messages'

// Binary files live outside the small localStorage quota. Chat records only store keys.
function db() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(legacyFiles, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('media')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export async function attach(
  file: Blob,
  name: string,
  limitMB: number,
  key: string,
): Promise<Attachment> {
  if (file.size > limitMB * 1048576) throw Error('File exceeds the upload limit.')
  const res = await fetch('/api/file', {
    method: 'POST',
    body: file,
    headers: {
      'X-Surge': '1',
      'X-Surge-Channel': key,
      'X-File-Name': encodeURIComponent(name),
      'X-File-Type': file.type.split(';')[0],
      'Content-Type': 'application/octet-stream',
    },
  })
  if (!res.ok) throw Error('Upload failed. Check the file size or your connection.')
  return res.json()
}
export function useMedia(src: string) {
  const [local, setLocal] = useState('')
  useEffect(() => {
    if (!src.startsWith('file:')) return
    let active = true,
      url = ''
    setLocal('')
    db()
      .then((store) => {
        const r = store.transaction('media').objectStore('media').get(src)
        r.onsuccess = () => {
          if (active && r.result) {
            url = URL.createObjectURL(r.result)
            setLocal(url)
          }
          store.close()
        }
      })
      .catch(() => {})
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [src])
  return src.startsWith('file:') ? local : src
}
