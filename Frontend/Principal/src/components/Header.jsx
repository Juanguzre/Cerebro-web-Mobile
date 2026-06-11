import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { applyTheme, getNextTheme, getStoredTheme, getThemeLabel } from '../lib/theme.js'
import { canManageTournament, isAvailableOfficialTournament } from '../lib/tournaments.js'
import { apiClient } from '../services/apiClient.js'
import logoCerebroDark from '../assets/logo-cerebro.png'
import logoCerebroLight from '../assets/logo-cerebro-light.png'

const TOURNAMENTS_UPDATED_EVENT = 'cerebro:tournaments-updated'

function UserCircleIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c1.8-4 4.6-6 8-6s6.2 2 8 6" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M20.5 14.7A8.5 8.5 0 0 1 9.3 3.5 7.2 7.2 0 1 0 20.5 14.7Z" />
    </svg>
  )
}

function getHeaderUserLabel(user) {
  const name = String(user?.name || '').trim()
  if (name) return name
  const email = String(user?.email || '').trim()
  if (email) return email.split('@')[0]
  return 'Mi perfil'
}

function Header() {
  const navigate = useNavigate()
  const { accessToken, isAuthenticated, isLoading, user } = useAuth()
  const [theme, setTheme] = useState(() => getStoredTheme())
  const [hasAvailableOfficialTournament, setHasAvailableOfficialTournament] = useState(false)
  const logoCerebro = theme === 'dark' ? logoCerebroDark : logoCerebroLight
  const userLabel = getHeaderUserLabel(user)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    let mounted = true

    async function loadTournamentSignal() {
      if (isLoading) return
      if (!accessToken) {
        if (mounted) {
          setHasAvailableOfficialTournament(false)
        }
        return
      }

      try {
        const payload = await apiClient.getTournaments(accessToken)
        const nextHasAvailableOfficialTournament = (payload || []).some(
          (tournament) =>
            isAvailableOfficialTournament(tournament) &&
            tournament?.inscrito !== true &&
            !canManageTournament(tournament, user),
        )

        if (mounted) {
          setHasAvailableOfficialTournament(nextHasAvailableOfficialTournament)
        }
      } catch {
        if (mounted) {
          setHasAvailableOfficialTournament(false)
        }
      }
    }

    function handleTournamentSignalRefresh() {
      loadTournamentSignal()
    }

    loadTournamentSignal()
    window.addEventListener(TOURNAMENTS_UPDATED_EVENT, handleTournamentSignalRefresh)

    return () => {
      mounted = false
      window.removeEventListener(TOURNAMENTS_UPDATED_EVENT, handleTournamentSignalRefresh)
    }
  }, [accessToken, isLoading, user?.id, user?.sub])

  function handleLoginAction() {
    navigate('/login')
  }

  return (
    <>
      <header className="topbar">
        <NavLink className="logo" to="/">
          <img className="logo-mark" src={logoCerebro} alt="" />
          <span className="logo-word">
            Cere<span>bro</span>
          </span>
        </NavLink>
        <button
          className="mobile-menu-btn"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Open menu"
        >
          ☰
        </button>
        <nav className={mobileMenuOpen ? 'mobile-open' : ''}>
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-btn${isActive ? ' active' : ''}`}
          >
            Jugar Sudoku
          </NavLink>
          <NavLink
            to="/simulacion"
            className={({ isActive }) => `nav-btn${isActive ? ' active' : ''}`}
          >
            PvP
          </NavLink>
          <NavLink
            to="/torneos"
            className={({ isActive }) =>
              `nav-btn${isActive ? ' active' : ''}${hasAvailableOfficialTournament ? ' nav-btn--tournament-signal' : ''
              }`
            }
          >
            Torneos
          </NavLink>
        </nav>
        <div className="session-actions">
          {isAuthenticated ? (
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `nav-btn session-btn user-profile-link${isActive ? ' active' : ''}`
              }
            >
              <UserCircleIcon />
              <span>{userLabel}</span>
            </NavLink>
          ) : (
            <button
              className="btn ghost theme-toggle-btn session-btn"
              onClick={handleLoginAction}
              type="button"
            >
              Iniciar sesion
            </button>
          )}
        </div>
      </header>
      <button
        id="theme-toggle"
        className="theme-fab"
        type="button"
        onClick={() => setTheme((currentTheme) => getNextTheme(currentTheme))}
        aria-label={`Tema actual: ${getThemeLabel(theme)}. Cambiar tema`}
        title={`Tema: ${getThemeLabel(theme)}`}
      >
        {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
      </button>
    </>
  )
}

export default Header
