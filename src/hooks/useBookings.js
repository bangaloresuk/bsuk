// ============================================================
//  useBookings — owns all booking data + cancel/update logic
//  for prayer, satsang, bhadra, matri, savan
// ============================================================
import React from 'react'
import { api } from '../services/api.js'

export function useBookings({ isConfigured, feat }) {
  // ── Raw data ─────────────────────────────────────────────
  const [bookings,       setBookings]       = React.useState([])
  const satsangBookings = [], bhadraBookings = [], matriBookings = [], savanBookings = []

  // ── Loading flags ─────────────────────────────────────────
  const [bookingsReady,  setBookingsReady]  = React.useState(false)
  // ── Error flags — true only when a fetch genuinely failed ──
  // (a successful fetch that returns zero rows is NOT an error)
  const [bookingsError,  setBookingsError]  = React.useState(false)
  const dataReady = !isConfigured || bookingsReady
  const dataError = isConfigured && dataReady && bookingsError
  const satsangReady = true

  // ── Cancel / share UI state ───────────────────────────────
  const [cancelling,      setCancelling]      = React.useState(null)
  const [cancelMobile,    setCancelMobile]    = React.useState('')
  const [cancelResults,   setCancelResults]   = React.useState(null)
  const [cancelMsg,       setCancelMsg]       = React.useState('')
  const [showCancelPast,  setShowCancelPast]  = React.useState(false)

  const [shareMobile,        setShareMobile]        = React.useState('')
  const [shareResults,       setShareResults]        = React.useState(null)
  const [shareMsg,           setShareMsg]            = React.useState('')
  const [retrieveTypeFilter, setRetrieveTypeFilter]  = React.useState('prayer')
  const [showRetrievePast,   setShowRetrievePast]    = React.useState(false)

  // Same class of bug as bookMode in App.jsx: retrieveTypeFilter defaults
  // to 'prayer', which returns zero results forever on any SUK where
  // prayerBooking is disabled. Reset it to the first genuinely available
  // type whenever the current filter isn't valid for this SUK's features.
  React.useEffect(() => {
    const available = [
      feat.prayerBooking  && 'prayer',
      feat.satsangBooking && 'satsang',
      feat.bhadraBooking  && 'bhadra',
      feat.matriBooking   && 'matri',
      feat.savanBooking   && 'savan',
      'all',
    ].filter(Boolean)
    if (available.length > 0 && !available.includes(retrieveTypeFilter)) {
      setRetrieveTypeFilter(available[0])
    }
  }, [feat, retrieveTypeFilter])

  // ── Address edit state ────────────────────────────────────
  const [editingAddress, setEditingAddress] = React.useState(null)
  const [editAddressVal, setEditAddressVal] = React.useState('')
  const [editMapsVal,    setEditMapsVal]    = React.useState('')
  const [savingAddress,  setSavingAddress]  = React.useState(false)
  const [addressMsg,     setAddressMsg]     = React.useState({})

  // ── Fetchers ──────────────────────────────────────────────
  // Each one: if a valid (≤5min old) cached response exists, paint it
  // immediately and mark ready right away — no blocking wait, no blank
  // loading screen on repeat visits. It then still fetches live in the
  // background to stay fresh. On a fresh cache miss (first visit, or
  // cache expired), it behaves exactly as before: full blocking wait,
  // with the loading overlay up until the real result lands.
  const fetchBookings = React.useCallback(async () => {
    if (!isConfigured) { setBookingsReady(true); return }

    const cached = api.getCachedInstant()
    const hadCache = !!(cached && cached.success && Array.isArray(cached.data))
    if (hadCache) {
      setBookings(cached.data); setBookingsError(false); setBookingsReady(true)
    } else {
      setBookingsReady(false)
    }

    try {
      const d = await api.getAll()
      if (d.success && Array.isArray(d.data))     { setBookings(d.data); setBookingsError(false) }
      else if (Array.isArray(d))                   { setBookings(d);      setBookingsError(false) }
      else if (!hadCache)                           { setBookingsError(true) }
      else console.warn('fetchBookings: background refresh malformed, keeping cached data')
    } catch (e) {
      console.error('fetchBookings error:', e)
      if (!hadCache) setBookingsError(true) // only block the page if we had nothing to show at all
    }
    setBookingsReady(true)
  }, [isConfigured])

  const retryAllData = fetchBookings

  React.useEffect(() => { fetchBookings() }, [fetchBookings])

  // ── Cancel prayer booking ─────────────────────────────────
  const handleCancelBooking = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return
    setCancelling(id)
    try {
      const result = await api.delete(id)
      if (result.success) {
        setCancelResults(prev => Array.isArray(prev) ? prev.filter(b => b.id !== id) : prev)
        setShareResults(prev => Array.isArray(prev) ? prev.filter(b => b.id !== id) : prev)
        setBookings(prev => prev.filter(b => b.id !== id))
        setBookingsReady(false)
        const msg = '✅ Booking cancelled successfully.'
        setCancelMsg(msg); setShareMsg(msg)
        await fetchBookings()
      } else {
        const msg = '❌ Could not cancel. Please try again.'
        setCancelMsg(msg); setShareMsg(msg)
      }
    } catch (e) {
      const msg = '❌ Could not cancel: ' + (e?.message || 'Please try again.')
      setCancelMsg(msg); setShareMsg(msg)
    }
    setCancelling(null)
  }

  const handleCancelSatsang = () => {}
  const handleCancelSpecial = () => {}

  // The server returns only the bookings made with this mobile number.
  const findByMobile = async (mobile, setMsg, setResults) => {
    setMsg(''); setResults(null)
    if (!/^[0-9]{10}$/.test(mobile.trim())) return setMsg('⚠️ Please enter a valid 10-digit mobile number.')
    const res = await api.lookup(mobile.trim())
    if (!res.success) return setMsg('❌ ' + (res.message || 'Please try again.'))
    const found = res.data.map(b => ({ ...b, _type:'prayer' })).sort((a, b) => a.date.localeCompare(b.date))
    if (!found.length) setMsg('❌ No bookings found for this mobile number.')
    setResults(found)
  }
  const handleCancelLookup = () => findByMobile(cancelMobile, setCancelMsg, setCancelResults)
  const handleShareLookup  = () => findByMobile(shareMobile, setShareMsg, setShareResults)

  // ── Update address ────────────────────────────────────────
  const handleUpdateAddress = async (bookingId, newAddress, newMapsLink) => {
    setSavingAddress(true)
    try {
      const parts = [newAddress.trim(), (newMapsLink || '').trim()].filter(Boolean)
      const combined = parts.join('  ')
      const result = await api.update(bookingId, combined)
      if (result.success) {
        setShareResults(prev => prev.map(b => b.id === bookingId ? { ...b, place: combined } : b))
        setAddressMsg(prev => ({ ...prev, [bookingId]: 'Address updated!' }))
        setEditingAddress(null); setEditAddressVal(''); setEditMapsVal('')
        fetchBookings()
        setTimeout(() => setAddressMsg(prev => { const n = { ...prev }; delete n[bookingId]; return n }), 3000)
      } else {
        setAddressMsg(prev => ({ ...prev, [bookingId]: 'Error: ' + (result.message || 'Update failed') }))
      }
    } catch (e) {
      setAddressMsg(prev => ({ ...prev, [bookingId]: 'Network error. Please try again.' }))
    }
    setSavingAddress(false)
  }

  return {
    // data
    bookings, satsangBookings, bhadraBookings, matriBookings, savanBookings,
    // loading
    dataReady, dataError, bookingsReady, satsangReady, retryAllData,
    // cancel
    cancelling, cancelMobile, setCancelMobile,
    cancelResults, setCancelResults,
    cancelMsg, setCancelMsg,
    showCancelPast, setShowCancelPast,
    handleCancelLookup, handleCancelBooking, handleCancelSatsang, handleCancelSpecial,
    // retrieve/share
    shareMobile, setShareMobile,
    shareResults, setShareResults,
    shareMsg, setShareMsg,
    retrieveTypeFilter, setRetrieveTypeFilter,
    showRetrievePast, setShowRetrievePast,
    handleShareLookup,
    // address edit
    editingAddress, setEditingAddress,
    editAddressVal, setEditAddressVal,
    editMapsVal, setEditMapsVal,
    savingAddress, addressMsg,
    handleUpdateAddress,
    // fetchers (exported so tabs can trigger refresh)
    fetchBookings,
  }
}