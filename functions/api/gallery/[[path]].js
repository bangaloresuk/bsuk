// Photos are kept in their own database (PHOTOS_DB) so they can never block bookings.
import { json, fail, readBody, isAdmin, tooMany } from '../../_shared.js'

const MAX_PHOTOS = 1200
const SCHEMA = `CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  caption TEXT NOT NULL DEFAULT '', uploader TEXT NOT NULL,
  image BLOB NOT NULL, thumb BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now', '+330 minutes')))`

// Returns the bytes only if the text really is a JPEG within the size limit.
function jpeg(base64, maxBytes) {
  if (typeof base64 !== 'string' || base64.length > maxBytes * 1.37) return null
  try {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
    return bytes.length <= maxBytes && bytes[0] === 0xff && bytes[1] === 0xd8 ? bytes : null
  } catch { return null }
}

export async function onRequest({ request, env, params }) {
  const [resource, id, size] = params.path || []
  const method = request.method
  if (resource !== 'photos') return fail('Not found.', 404)
  await env.PHOTOS_DB.prepare(SCHEMA).run()

  if (!id && method === 'GET') {
    const { results } = await env.PHOTOS_DB.prepare('SELECT id, caption, uploader, created_at FROM photos ORDER BY id DESC').all()
    return json({ success: true, data: results.map(p => ({
      id: String(p.id), url: `/api/gallery/photos/${p.id}/image`, thumbUrl: `/api/gallery/photos/${p.id}/thumb`,
      caption: p.caption, uploader: p.uploader, date: p.created_at.slice(0, 10).split('-').reverse().join('/') })) })
  }

  if (id && method === 'GET' && (size === 'image' || size === 'thumb')) {
    const column = size === 'thumb' ? 'thumb' : 'image'
    const row = await env.PHOTOS_DB.prepare(`SELECT ${column} AS data FROM photos WHERE id = ?`).bind(Number(id)).first()
    if (!row) return fail('Not found.', 404)
    return new Response(new Uint8Array(row.data), { headers: {
      'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' } })
  }

  if (!id && method === 'POST') {
    const body = await readBody(request)
    const image = jpeg(body.base64, 600 * 1024), thumb = jpeg(body.thumb, 100 * 1024)
    const uploader = String(body.uploader || '').trim().slice(0, 120)
    if (!image || !thumb) return fail('This photo could not be saved. Please try another.')
    if (!uploader) return fail('Please enter your name.')
    if (await tooMany(env, request, 'upload', 20, 60)) return fail('Too many uploads. Try again in an hour.', 429)
    const { n } = await env.PHOTOS_DB.prepare('SELECT COUNT(*) AS n FROM photos').first()
    if (n >= MAX_PHOTOS) return fail('The gallery is full. Please ask an admin to remove old photos.')
    await env.PHOTOS_DB.prepare('INSERT INTO photos (caption, uploader, image, thumb) VALUES (?,?,?,?)')
      .bind(String(body.caption || '').trim().slice(0, 500), uploader, image, thumb).run()
    return json({ success: true, message: 'Photo uploaded!' })
  }

  if (id && method === 'DELETE') {
    if (!(await isAdmin(request, env))) return fail('Please sign in as admin.', 401)
    await env.PHOTOS_DB.prepare('DELETE FROM photos WHERE id = ?').bind(Number(id)).run()
    return json({ success: true, message: 'Photo deleted.' })
  }

  return fail('Not found.', 404)
}
