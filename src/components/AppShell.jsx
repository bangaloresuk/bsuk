import React from 'react'
import { SUK_CONFIG } from '../config/sukConfig.js'
import state from '../config/activeSuk.js'
import { getAdminToken, setAdminToken } from '../services/api.js'
import App from './App.jsx'
import AdminSignIn from './auth/AdminSignIn.jsx'

const centre = SUK_CONFIG['satsang-vihar']
state.SCRIPT_URL = centre.scriptUrl
state.API_KEY = centre.apiKey
state.ACTIVE_SUK = centre

export default function AppShell() {
  const deepLink = React.useMemo(() => {
    const p = new URLSearchParams(window.location.search)
    return { open: p.get('open'), type: p.get('type') }
  }, [])
  const [isAdmin, setIsAdmin] = React.useState(() => !!getAdminToken())
  const [showSignIn, setShowSignIn] = React.useState(false)

  if (showSignIn) {
    return <AdminSignIn onSignIn={() => { setIsAdmin(true); setShowSignIn(false) }} onCancel={() => setShowSignIn(false)} />
  }
  return (
    <App
      key={String(isAdmin)}
      deepLink={deepLink}
      currentUser={isAdmin ? { name:'Admin', email:'signed in' } : null}
      onSignOut={() => { setAdminToken(''); setIsAdmin(false) }}
      onRequestSignIn={() => setShowSignIn(true)}
    />
  )
}
