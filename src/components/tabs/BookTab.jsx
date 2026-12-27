// ============================================================
//  BookTab — prayer / satsang / special-event booking forms
//  Receives all state + handlers from App via props.
// ============================================================
import React from 'react'
import { SLOT_STYLE, SLOTS } from '../../config/prayerTimes.js'
import { getPrayerTimes } from '../../config/prayerTimes.js'
import { getTodayStr, formatDateWithDay, cleanTime } from '../../utils/utils.js'
import { SkeletonCard }    from '../shared/SkeletonCard.jsx'
import { LocationPicker }  from '../shared/LocationPicker.jsx'
import { getBlockedDateInfo } from '../../config/sukConfig.js'
import state from '../../config/activeSuk.js'

export default function BookTab({
  feat, isConfigured, dataReady,
  // prayer
  form, setForm, error, shake, submitting,
  isSlotTaken, getSlotBooking, handleSlotSelect, handleBook,
  bookings,
  // satsang
  satsangBookings, bhadraBookings, matriBookings, savanBookings,
  satsangForm, setSatsangForm,
  satsangError, setSatsangError, satsangShake,
  satsangSubmitting,
  handleSatsangSubmit, handleSpecialSubmit,
  fetchSatsangBookings, fetchBhadraBookings, fetchMatriBookings, fetchSavanBookings,
  // booking mode
  bookMode, setBookMode,
}) {
  const blueText  = { color:'#78350f' }
  const mutedBlue = { color:'rgba(124,58,14,0.8)' }

  const prayerTimes = getPrayerTimes(form.date)

  // Booking type definitions
  const BOOKING_TYPES = [
    feat.prayerBooking  && { mode:'prayer',  icon:'🙏', label:'Prayer Booking',          color:'#92400e' },
    feat.satsangBooking && { mode:'satsang', icon:'🪔', label:'Satsang Booking',          color:'#d97706' },
    feat.bhadraBooking  && { mode:'bhadra',  icon:'🌸', label:'Bhadra Parikrama Satsang', color:'#7c3aed' },
    feat.matriBooking   && { mode:'matri',   icon:'🌺', label:'Matri-Sammelan',           color:'#db2777' },
    feat.savanBooking   && { mode:'savan',   icon:'🌿', label:'Savan Parikrama',          color:'#16a34a' },
  ].filter(Boolean)

  const active = BOOKING_TYPES.find(t => t.mode === bookMode) || BOOKING_TYPES[0]

  return (
    <div className="card">

      {/* ── Booking Type Selector ── */}
      <div style={{ marginBottom:20 }}>
        <label className="divine-label">📋 Booking Type</label>
        <div style={{ position:'relative' }}>
          <select
            value={bookMode}
            onChange={e => { setBookMode(e.target.value); setSatsangError('') }}
            style={{
              width:'100%', padding:'13px 44px 13px 16px',
              borderRadius:13, border:`2px solid ${active ? active.color+'44' : '#1d4ed844'}`,
              background: active ? `linear-gradient(135deg,${active.color}0d,${active.color}06)` : '#fef8e2',
              color: active ? active.color : '#92400e',
              fontFamily:"'Cinzel',serif", fontWeight:800, fontSize:14, cursor:'pointer',
              appearance:'none', WebkitAppearance:'none',
              boxShadow: active ? `0 3px 14px ${active.color}18` : 'none',
              outline:'none', transition:'all 0.25s',
            }}>
            {BOOKING_TYPES.map(t => (
              <option key={t.mode} value={t.mode}>{t.icon}  {t.label}</option>
            ))}
          </select>
          <div style={{ position:'absolute', right:14, top:'50%', transform:'translateY(-50%)',
            pointerEvents:'none', color: active ? active.color : '#92400e', fontSize:14, fontWeight:900 }}>▼</div>
        </div>
        <div style={{ height:3, borderRadius:2, marginTop:6,
          background: active ? `linear-gradient(90deg,${active.color},${active.color}44)` : 'transparent',
          transition:'background 0.3s' }}/>
      </div>

      {/* ── Skeleton while loading ── */}
      {isConfigured && !dataReady && (
        <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:8 }}>
          <SkeletonCard rows={3} /><SkeletonCard rows={2} />
        </div>
      )}

      {/* ══ PRAYER FORM ══ */}
      {dataReady && bookMode === 'prayer' && (
        <PrayerForm
          form={form} setForm={setForm}
          error={error} shake={shake}
          submitting={submitting}
          isSlotTaken={isSlotTaken} getSlotBooking={getSlotBooking}
          handleSlotSelect={handleSlotSelect} handleBook={handleBook}
          bookings={bookings} prayerTimes={prayerTimes}
          blueText={blueText} mutedBlue={mutedBlue}
        />
      )}

    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  BlockedDateBanner — shown the moment a locked date is picked
//  (shared by Prayer / Satsang / Bhadra / Matri / Savan forms;
//  whether it actually shows depends on the two toggles in
//  sukConfig.js — see comments there)
// ─────────────────────────────────────────────────────────────
function BlockedDateBanner({ blockedInfo }) {
  if (!blockedInfo) return null
  return (
    <div className="fade-in" style={{ padding:'12px 14px', borderRadius:10,
      fontSize:13, fontWeight:600, lineHeight:1.5,
      background:'#f3f4f6', border:'1.5px solid #9ca3af', color:'#374151' }}>
      🔒 <strong>Bookings are closed on this date.</strong><br/>{blockedInfo.reason}
      <div style={{ marginTop:4, fontWeight:500, color:'#6b7280' }}>Please choose a different date.</div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  PrayerForm
// ─────────────────────────────────────────────────────────────
function PrayerForm({ form, setForm, error, shake, submitting, isSlotTaken, getSlotBooking, handleSlotSelect, handleBook, bookings, prayerTimes, blueText, mutedBlue }) {
  const today = new Date(); today.setHours(0,0,0,0)
  const blockedInfo = getBlockedDateInfo(state.ACTIVE_SUK, form.date, 'prayer')

  // Build prayer date chips (availability-aware)
  const chips = []
  for (let i = 0; i < 14; i++) {
    const d  = new Date(today); d.setDate(today.getDate() + i)
    const y  = d.getFullYear()
    const m  = String(d.getMonth() + 1).padStart(2,'0')
    const dd = String(d.getDate()).padStart(2,'0')
    const dateStr  = `${y}-${m}-${dd}`
    const mTaken   = isSlotTaken(dateStr, 'Morning')
    const eTaken   = isSlotTaken(dateStr, 'Evening')
    const bothTaken= mTaken && eTaken
    const sel      = form.date === dateStr
    const blocked  = getBlockedDateInfo(state.ACTIVE_SUK, dateStr, 'prayer')
    chips.push(
      <button key={dateStr} type="button"
        title={blocked ? blocked.reason : undefined}
        onClick={() => setForm(f => ({ ...f, date:dateStr, time:'' }))}
        style={{
          display:'flex', flexDirection:'column', alignItems:'center',
          padding:'8px 6px', borderRadius:12, flexShrink:0,
          border:`2px solid ${blocked?(sel?'#9ca3af':'#d1d5db'):sel?'#92400e':bothTaken?'#fca5a5':mTaken||eTaken?'#fcd34d':'rgba(217,119,6,0.18)'}`,
          background:blocked?(sel?'#e5e7eb':'#f3f4f6'):sel?'#92400e':bothTaken?'#fee2e2':mTaken||eTaken?'#fef3c7':'#fef8e2',
          cursor:'pointer', minWidth:48,
          opacity:blocked?0.8:bothTaken?0.85:1, transition:'all 0.15s',
          boxShadow:sel&&!blocked?'0 3px 12px rgba(146,64,14,0.35)':'none',
        }}>
        <div style={{ fontSize:9, fontWeight:700, textTransform:'uppercase',
          color:blocked?'#9ca3af':sel?'rgba(255,255,255,0.8)':'#6b7280', letterSpacing:'0.5px' }}>
          {i===0?'Today':['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()]}
        </div>
        <div style={{ fontSize:16, fontWeight:900, marginTop:2, color:blocked?'#9ca3af':sel?'#fff':'#78350f' }}>{dd}</div>
        <div style={{ fontSize:8, marginTop:3, fontWeight:800,
          color:blocked?'#6b7280':sel?'rgba(255,255,255,0.9)':bothTaken?'#dc2626':mTaken||eTaken?'#d97706':'#16a34a' }}>
          {blocked?'🔒 CLOSED':bothTaken?'FULL':mTaken||eTaken?'1 LEFT':'FREE'}
        </div>
        <div style={{ display:'flex', gap:2, marginTop:4 }}>
          <div style={{ width:5, height:5, borderRadius:'50%', background:blocked?'#9ca3af':mTaken?'#ef4444':'#22c55e' }}/>
          <div style={{ width:5, height:5, borderRadius:'50%', background:blocked?'#9ca3af':eTaken?'#ef4444':'#22c55e' }}/>
        </div>
      </button>
    )
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:18 }}>
      <div style={{ textAlign:'center', marginBottom:4 }}>
        <div style={{ fontFamily:"'Cinzel',serif", ...blueText, fontSize:16, fontWeight:700 }}>Reserve a Prayer Slot</div>
        <div className="blue-line" style={{ marginTop:10 }}/>
      </div>

      <div>
        <label className="divine-label">👤 Person's Name</label>
        <input className="divine-input" placeholder="Enter full name"
          value={form.name}
          onChange={e => { setForm({...form, name:e.target.value}) }}/>
      </div>

      <div>
        <label className="divine-label">📱 Mobile Number</label>
        <input className="divine-input" placeholder="Enter 10-digit mobile number"
          type="tel" maxLength="10"
          value={form.mobile}
          onChange={e => { setForm({...form, mobile:e.target.value.replace(/[^0-9]/g,'')}) }}/>
      </div>

      <div>
        <label className="divine-label">🌐 Find My Location</label>
        <LocationPicker color="#92400e"
          placeholder="Search your area, landmark, address…"
          onPick={({ address, mapsLink }) => setForm(prev => ({
            ...prev,
            place:    address  || prev.place,
            mapsLink: mapsLink || prev.mapsLink,
          }))}/>
      </div>

      <div>
        <label className="divine-label">📍 Address</label>
        <textarea className="divine-input"
          placeholder="Type location name  OR  paste Google Maps link"
          value={form.place}
          rows={2}
          style={{ resize:'none', fontFamily:'inherit', lineHeight:1.4 }}
          onChange={e => {
            const v = e.target.value
            const isLink = v.startsWith('http') || v.includes('maps.google') || v.includes('goo.gl') || v.includes('maps.app')
            setForm({...form, place:v, mapsLink: isLink ? v : form.mapsLink})
          }}/>
      </div>

      <div>
        <label className="divine-label" style={{ display:'flex', alignItems:'center', gap:6 }}>
          <span style={{ fontSize:10, fontWeight:700, letterSpacing:'1.2px', color:'rgba(124,58,14,0.8)' }}>
            🚀 GOOGLE MAPS LINK (OPTIONAL)
          </span>
        </label>
        <input className="divine-input" placeholder="Paste Google Maps link"
          value={form.mapsLink || ''}
          onChange={e => { setForm({...form, mapsLink: e.target.value}) }}/>
      </div>

      <div>
        <label className="divine-label">🗓️ Date (optional — or pick below)</label>
        <input type="date" className="divine-input" value={form.date} min={getTodayStr()}
          style={{ fontSize:13, width:'100%', cursor:'pointer' }}
          onChange={e => { setForm({...form, date:e.target.value, time:''}) }}/>
        <div style={{ fontSize:10, color:'rgba(124,58,14,0.8)', marginTop:5, paddingLeft:2 }}>
          ☝️ Tap a chip below for quick pick, or use the calendar for any future date
        </div>
        {blockedInfo && <div style={{ marginTop:8 }}><BlockedDateBanner blockedInfo={blockedInfo} /></div>}
      </div>

      {/* Date chips */}
      <div style={{ display:'flex', alignItems:'center', gap:6 }}>
        <button type="button"
          onClick={() => { const el=document.getElementById('dateChipScroll'); if(el) el.scrollBy({left:-160,behavior:'smooth'}) }}
          style={{ flexShrink:0, width:32, height:32, borderRadius:'50%', border:'none',
            background:'linear-gradient(135deg,#92400e,#d97706)', color:'#fff',
            fontSize:18, cursor:'pointer', fontWeight:900, lineHeight:1 }}>‹</button>
        <div id="dateChipScroll" style={{ display:'flex', gap:6, overflowX:'auto', flex:1,
          paddingBottom:6, scrollbarWidth:'none' }}>{chips}</div>
        <button type="button"
          onClick={() => { const el=document.getElementById('dateChipScroll'); if(el) el.scrollBy({left:160,behavior:'smooth'}) }}
          style={{ flexShrink:0, width:32, height:32, borderRadius:'50%', border:'none',
            background:'linear-gradient(135deg,#92400e,#d97706)', color:'#fff',
            fontSize:18, cursor:'pointer', fontWeight:900, lineHeight:1 }}>›</button>
      </div>

      {/* Slot selector */}
      {form.date ? (
        <div className="fade-in">
          <label className="divine-label">🌅 Prayer Slot</label>
          <div style={{ display:'flex', gap:12 }}>
            {['Morning','Evening'].map(t => {
              const c      = SLOT_STYLE[t]
              const taken  = isSlotTaken(form.date, t)
              const sel    = form.time === t
              const booker = taken ? getSlotBooking(form.date, t) : null
              const pt     = getPrayerTimes(form.date)
              return (
                <button key={t} className="slot-btn"
                  onClick={() => handleSlotSelect(t)}
                  disabled={taken}
                  style={{
                    borderColor: taken?'#fca5a5':sel?c.color:'rgba(217,119,6,0.25)',
                    background:  taken?'#fee2e2':sel?c.bg:'rgba(254,245,216,0.5)',
                    color: taken?'#dc2626':sel?c.color:'#374151',
                    opacity: taken?0.7:1 }}>
                  {sel && !taken && (
                    <div style={{ position:'absolute', top:8, right:8, width:20, height:20,
                      borderRadius:'50%', background:c.color, display:'flex',
                      alignItems:'center', justifyContent:'center', fontSize:11,
                      fontWeight:900, color:'#fff' }}>✓</div>
                  )}
                  <div style={{ fontSize:28, marginBottom:8 }}>{c.icon}</div>
                  <div style={{ fontFamily:"'Cinzel',serif", fontWeight:700, fontSize:13 }}>{t} Prayer</div>
                  {pt && !taken && (
                    <div style={{ fontSize:12, marginTop:6, fontWeight:700, color:c.color }}>{pt[t]}</div>
                  )}
                  {taken && booker && (
                    <div style={{ fontSize:10, marginTop:6, color:'#dc2626', fontWeight:600 }}>
                      🚫 Booked by {booker.name}
                    </div>
                  )}
                  <div style={{ fontSize:11, marginTop:8, fontWeight:600,
                    color:taken?'#dc2626':sel?'#16a34a':'rgba(124,55,15,0.4)' }}>
                    {taken?'🚫 Already Booked':sel?'✓ Selected':'Tap to select'}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div style={{ textAlign:'center', padding:'12px 0', ...mutedBlue, fontSize:13 }}>
          ☝️ Select a date to continue
        </div>
      )}

      {/* Prayer time info */}
      {form.date && prayerTimes && form.time && (
        <div className="fade-in" style={{ background:'rgba(254,245,216,0.9)',
          border:'1px solid rgba(217,119,6,0.25)', borderRadius:14, padding:'14px 16px' }}>
          <div style={{ fontFamily:"'Cinzel',serif", ...blueText, fontSize:13, fontWeight:700, marginBottom:10 }}>
            🕐 Prayer Times for {form.date}
          </div>
          <div style={{ display:'flex', gap:12 }}>
            {['Morning','Evening'].map(t => {
              const c = SLOT_STYLE[t]
              return (
                <div key={t} style={{ flex:1, borderRadius:10, padding:'12px',
                  background:c.bg, border:`1px solid ${c.border}`, textAlign:'center' }}>
                  <div style={{ fontSize:20, marginBottom:4 }}>{c.icon}</div>
                  <div style={{ fontSize:11, color:c.color, fontWeight:700 }}>{t}</div>
                  <div style={{ fontSize:14, fontWeight:900, color:c.color, marginTop:4 }}>{prayerTimes[t]}</div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {error && (
        <div className={`fade-in ${shake?'shake':''}`}
          style={{ padding:'14px 18px', borderRadius:12, fontSize:13, lineHeight:1.7,
            whiteSpace:'pre-line', background:'#fee2e2', border:'1.5px solid #fca5a5', color:'#b91c1c' }}>
          {error}
        </div>
      )}

      <div style={{ marginTop:8 }}>
        <button className="submit-btn" onClick={handleBook} disabled={submitting || !!blockedInfo}>
          {submitting ? '⏳ Saving...' : blockedInfo ? '🔒 Bookings Closed On This Date' : '🙏  Confirm Booking'}
        </button>
      </div>
    </div>
  )
}
