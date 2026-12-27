// Place search and "My location". Works once MAPS_API_KEY is set; without it people type the address.
import { json, fail, readBody, tooMany } from '../../_shared.js'

export async function onRequest({ request, env, params }) {
  const [action, id] = params.path || []
  const key = env.MAPS_API_KEY
  if (!key) return fail('Location lookup is not set up yet. Please type the address.')
  if (await tooMany(env, request, 'maps', 60, 15)) return fail('Please wait a few minutes.', 429)

  if (action === 'search') {
    const q = (new URL(request.url).searchParams.get('q') || '').trim().slice(0, 100)
    if (q.length < 3) return json({ success: true, data: [] })
    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key },
      body: JSON.stringify({ input: q, includedRegionCodes: ['in'], languageCode: 'en' }) })
    if (!res.ok) return fail('Location search failed.')
    const data = await res.json()
    return json({ success: true, data: (data.suggestions || []).filter(s => s.placePrediction).map(s => ({
      placeId: s.placePrediction.placeId, display_name: s.placePrediction.text?.text || '' })) })
  }

  if (action === 'place' && /^[\w-]+$/.test(id || '')) {
    const res = await fetch(`https://places.googleapis.com/v1/places/${id}`, {
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'location,formattedAddress' } })
    if (!res.ok) return fail('Could not fetch that place.')
    const data = await res.json()
    return json({ success: true, data: { address: data.formattedAddress || '', lat: data.location?.latitude, lon: data.location?.longitude } })
  }

  if (action === 'reverse' && request.method === 'POST') {
    const { lat, lon } = await readBody(request)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return fail('Invalid location.')
    const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&key=${key}&region=in&language=en`)
    if (!res.ok) return fail('Could not look up that location.')
    const data = await res.json()
    return json({ success: true, data: { address: data.results?.[0]?.formatted_address || '' } })
  }

  return fail('Not found.', 404)
}
