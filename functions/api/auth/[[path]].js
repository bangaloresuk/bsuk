import { json, fail, readBody, adminReady, checkPasscode, makeToken, tooMany } from '../../_shared.js'

export async function onRequestPost({ request, env }) {
  if (!adminReady(env)) return fail('Admin sign-in is not set up yet.')
  if (await tooMany(env, request, 'login', 8, 15)) return fail('Too many attempts. Try again in 15 minutes.', 429)
  const { passcode = '' } = await readBody(request)
  if (!(await checkPasscode(env, String(passcode)))) return fail('Wrong passcode.', 401)
  return json({ success: true, token: await makeToken(env) })
}
