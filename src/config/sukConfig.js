// The one centre this app serves.
export const SUK_CONFIG = {
  'satsang-vihar': {
    key: 'satsang-vihar', name: 'Satsang Vihar Bengaluru', shortName: 'Satsang Vihar Bengaluru',
    emoji: '🪷', location: '', scriptUrl: import.meta.env.VITE_API_URL || '/api', apiKey: 'satsang-vihar', configured: true,
  },
}
export const DEFAULT_FEATURES = {
  prayerBooking: true, satsangBooking: false, bhadraBooking: false, matriBooking: false, savanBooking: false,
  cancelBooking: true, retrieveBooking: true, allBookings: true, prayerTimes: true, messages: false, photoGallery: true,
}
export function sukLabel(suk) { return suk ? (suk.shortName || suk.name || '') : '' }
export function getBlockedDateInfo() { return null }
