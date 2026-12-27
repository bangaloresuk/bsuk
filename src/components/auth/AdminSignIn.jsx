import React from 'react'
import { authApi, setAdminToken } from '../../services/api.js'

export default function AdminSignIn({ onSignIn, onCancel }) {
  const [passcode, setPasscode] = React.useState('')
  const [message, setMessage] = React.useState('')
  const [busy, setBusy] = React.useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setMessage('')
    const result = await authApi.login(passcode)
    setBusy(false)
    if (!result.success) return setMessage(result.message || 'Sign in failed.')
    setAdminToken(result.token)
    onSignIn()
  }

  return (
    <div className="content">
      <form className="card" onSubmit={submit} style={{ display:'flex', flexDirection:'column', gap:14, marginTop:60 }}>
        <div style={{ fontFamily:"'Cinzel',serif", color:'#78350f', fontSize:18, fontWeight:800, textAlign:'center' }}>Admin Sign In</div>
        <label className="divine-label" htmlFor="passcode">Passcode</label>
        <input id="passcode" className="divine-input" type="password" autoComplete="current-password"
          value={passcode} onChange={e => setPasscode(e.target.value)} />
        {message && <div role="alert" style={{ color:'#b91c1c', fontSize:13, fontWeight:600 }}>{message}</div>}
        <button className="submit-btn" type="submit" disabled={busy || !passcode}>{busy ? 'Checking…' : 'Sign In'}</button>
        <button type="button" onClick={onCancel} style={{ background:'none', border:'none', color:'#78350f', fontWeight:700, cursor:'pointer' }}>‹ Back</button>
      </form>
    </div>
  )
}
