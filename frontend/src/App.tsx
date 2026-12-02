import { useState } from 'react'
import { logout, validateSession } from './auth/session'
import { DashboardScreen } from './components/DashboardScreen'
import { LoginScreen } from './components/LoginScreen'
import type { UserSession } from './types/finance'

export function App() {
  const [session, setSession] = useState<UserSession | null>(() =>
    validateSession(),
  )

  function handleLogout() {
    logout()
    setSession(null)
  }

  if (!session) {
    return <LoginScreen onLoginSuccess={setSession} />
  }

  return <DashboardScreen session={session} onLogout={handleLogout} />
}

export default App
