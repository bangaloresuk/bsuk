// Prayer bookings. Mobile numbers and addresses are only sent to the person who booked, or an admin.
import { json, fail, readBody, todayIST, isAdmin, tooMany } from '../../_shared.js'
import { PRAYER_TIMES } from '../../../src/config/prayerTimes.js'

const SCHEMA = `CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, mobile TEXT NOT NULL, place TEXT NOT NULL, maps_link TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL, time TEXT NOT NULL CHECK (time IN ('Morning','Evening')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (date, time))`

const dayName = (date) => new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
const publicView = (b) => ({ id: String(b.id), date: b.date, day: dayName(b.date), time: b.time, name: b.name,
  prayerTime: PRAYER_TIMES[Number(b.date.slice(5, 7))]?.[b.time] || '' })
const fullView = (b) => ({ ...publicView(b), mobile: b.mobile, place: b.place, mapsLink: b.maps_link })
const text = (value, max) => String(value || '').trim().slice(0, max)
const escape = (s) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// Optional email to the admins (needs BREVO_API_KEY, SENDER_EMAIL, ADMIN_EMAILS).
async function notify(env, title, b) {
  if (!env.BREVO_API_KEY || !env.SENDER_EMAIL || !env.ADMIN_EMAILS) return
  const rows = [['Name', b.name], ['Mobile', b.mobile], ['Prayer', b.time], ['Date', b.date], ['Address', b.place], ['Map', b.maps_link]]
  await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { email: env.SENDER_EMAIL, name: 'Satsang Vihar Bengaluru' },
      to: env.ADMIN_EMAILS.split(',').map(email => ({ email: email.trim() })),
      subject: `Jayguru — ${title}: ${b.name} — ${b.time} on ${b.date}`,
      htmlContent: `<h2>${title}</h2>` + rows.filter(r => r[1]).map(([k, v]) => `<p><b>${k}:</b> ${escape(String(v))}</p>`).join(''),
    }),
  }).catch(() => {})
}

export async function onRequest({ request, env, params, waitUntil }) {
  const [resource, id] = params.path || []
  const method = request.method
  await env.DB.prepare(SCHEMA).run()
  const admin = await isAdmin(request, env)

  if (resource === 'bookings' && !id && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT * FROM bookings ORDER BY date, time DESC').all()
    return json({ success: true, data: results.map(admin ? fullView : publicView) })
  }

  if (resource === 'lookup' && method === 'POST') {
    if (await tooMany(env, request, 'lookup', 30, 15)) return fail('Too many searches. Please wait a few minutes.', 429)
    const { mobile = '' } = await readBody(request)
    if (!/^\d{10}$/.test(mobile)) return fail('Please enter a valid 10-digit mobile number.')
    const { results } = await env.DB.prepare('SELECT * FROM bookings WHERE mobile = ? ORDER BY date').bind(mobile).all()
    return json({ success: true, data: results.map(fullView) })
  }

  if (resource === 'bookings' && !id && method === 'POST') {
    const body = await readBody(request)
    const b = { name: text(body.name, 120), mobile: text(body.mobile, 10), place: text(body.place, 500),
      maps_link: text(body.mapsLink, 1000), date: text(body.date, 10), time: text(body.time, 7) }
    if (!b.name || !b.place) return fail('Please fill in the name and address.')
    if (!/^\d{10}$/.test(b.mobile)) return fail('Please enter a valid 10-digit mobile number.')
    const day = new Date(b.date + 'T00:00:00Z')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date) || isNaN(day) || day.toISOString().slice(0, 10) !== b.date || b.date < todayIST())
      return fail('Please select today or a future date.')
    if (!['Morning', 'Evening'].includes(b.time)) return fail('Please select Morning or Evening.')
    if (b.maps_link && !/^https?:\/\//i.test(b.maps_link)) return fail('The maps link must start with https://')
    if (await tooMany(env, request, 'book', 10, 60)) return fail('Too many bookings from this connection. Try again later.', 429)
    try {
      const done = await env.DB.prepare('INSERT INTO bookings (name, mobile, place, maps_link, date, time) VALUES (?,?,?,?,?,?)')
        .bind(b.name, b.mobile, b.place, b.maps_link, b.date, b.time).run()
      waitUntil(notify(env, 'New prayer booking', b))
      return json({ success: true, id: String(done.meta.last_row_id), message: 'Booking confirmed!' })
    } catch (e) {
      if (String(e).includes('UNIQUE')) return fail(`Slot already booked. ${b.time} Prayer on ${b.date} is reserved.`)
      throw e
    }
  }

  if (resource === 'bookings' && id && (method === 'DELETE' || method === 'PATCH')) {
    if (await tooMany(env, request, 'change', 20, 15)) return fail('Too many changes. Please wait a few minutes.', 429)
    const body = await readBody(request)
    const b = await env.DB.prepare('SELECT * FROM bookings WHERE id = ?').bind(Number(id)).first()
    if (!b || (!admin && body.mobile !== b.mobile)) return fail('Booking not found for this mobile number.')
    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM bookings WHERE id = ?').bind(b.id).run()
      waitUntil(notify(env, 'Booking cancelled', b))
      return json({ success: true, message: 'Cancelled successfully.' })
    }
    const place = text(body.place, 1500)
    if (!place) return fail('Please enter the address.')
    await env.DB.prepare('UPDATE bookings SET place = ? WHERE id = ?').bind(place, b.id).run()
    return json({ success: true, message: 'Address updated.' })
  }

  return fail('Not found.', 404)
}
