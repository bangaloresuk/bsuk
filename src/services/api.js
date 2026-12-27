// All calls to the server. The server functions live in /functions/api.
const BASE = import.meta.env.VITE_API_URL || '/api'

// Mobile number typed in Cancel / Retrieve. The server asks for it before changing a booking.
let lookupMobile = ''

export function getAdminToken() {
  try { return sessionStorage.getItem('adminToken') || '' } catch (e) { return '' }
}
export function setAdminToken(token) {
  try { token ? sessionStorage.setItem('adminToken', token) : sessionStorage.removeItem('adminToken') } catch (e) {}
}

async function call(method, path, body) {
  const headers = { 'Content-Type': 'application/json' }
  if (getAdminToken()) headers.Authorization = `Bearer ${getAdminToken()}`
  try {
    const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined })
    return await res.json()
  } catch (e) {
    return { success: false, message: 'Server error. Please try again.' }
  }
}

export const api = {
  getAll:           () => call('GET', '/booking/bookings'),
  getCachedInstant: () => null,
  lookup:           (mobile) => { lookupMobile = mobile; return call('POST', '/booking/lookup', { mobile }) },
  post:             (data) => call('POST', '/booking/bookings', data),
  delete:           (id) => call('DELETE', `/booking/bookings/${id}`, { mobile: lookupMobile }),
  update:           (id, place) => call('PATCH', `/booking/bookings/${id}`, { place, mobile: lookupMobile }),
}

// Small copy of a photo for the grid, so the list loads quickly.
function makeThumb(base64) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, 400 / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.75).split(',')[1])
    }
    img.onerror = reject
    img.src = 'data:image/jpeg;base64,' + base64
  })
}

export const photoApi = {
  getAll: () => call('GET', '/gallery/photos'),
  upload: async (base64, filename, caption, uploader) =>
    call('POST', '/gallery/photos', { base64, thumb: await makeThumb(base64), caption, uploader }),
  delete: (id) => call('DELETE', `/gallery/photos/${id}`),
}

export const locationApi = {
  search:  (q) => call('GET', `/location/search?q=${encodeURIComponent(q)}`),
  place:   (id) => call('GET', `/location/place/${encodeURIComponent(id)}`),
  reverse: (lat, lon) => call('POST', '/location/reverse', { lat, lon }),
}

export const authApi = {
  login: (passcode) => call('POST', '/auth/login', { passcode }),
}
