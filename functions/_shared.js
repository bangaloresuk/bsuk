// Helpers used by every server function.
export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } })
export const fail = (message, status = 200) => json({ success: false, message }, status)

export const readBody = async (request) => { try { return (await request.json()) || {} } catch { return {} } }

// Today's date in India, as YYYY-MM-DD.
export const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)

const encoder = new TextEncoder()
async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(text))
  return [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('')
}
const same = (a, b) => {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// Admin sign-in is off until ADMIN_PASSCODE (8 characters or more) is set in Cloudflare.
export const adminReady = (env) => (env.ADMIN_PASSCODE || '').length >= 8
export const checkPasscode = async (env, passcode) => same(await sign('check', passcode), await sign('check', env.ADMIN_PASSCODE))
export async function makeToken(env) {
  const expires = String(Date.now() + 8 * 3600e3)
  return `${expires}.${await sign(env.ADMIN_PASSCODE, expires)}`
}
export async function isAdmin(request, env) {
  if (!adminReady(env)) return false
  const [expires, mac] = (request.headers.get('Authorization') || '').replace('Bearer ', '').split('.')
  return !!mac && Number(expires) > Date.now() && same(mac, await sign(env.ADMIN_PASSCODE, expires))
}

// Counts an action per visitor and says whether they are over the limit.
export async function tooMany(env, request, action, limit, minutes) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS hits (who TEXT, at INTEGER)').run()
  const who = `${action}:${request.headers.get('CF-Connecting-IP') || 'local'}`
  const since = Date.now() - minutes * 60e3
  await env.DB.prepare('DELETE FROM hits WHERE at < ?').bind(Date.now() - 86400e3).run()
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM hits WHERE who = ? AND at > ?').bind(who, since).first()
  if (row.n >= limit) return true
  await env.DB.prepare('INSERT INTO hits (who, at) VALUES (?, ?)').bind(who, Date.now()).run()
  return false
}
