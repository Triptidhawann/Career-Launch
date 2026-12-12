import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Compass, LogOut, Menu, Settings, User, X } from 'lucide-react'

const DEFAULT_LINKS = [
  { to: '/dashboard', label: 'Dashboard', key: 'dashboard' },
  { to: '/interview-preparation', label: 'Learn', key: 'learn' },
  { to: '/practice', label: 'Practice', key: 'practice' },
  { to: '/interview-studio', label: 'Interview Studio', key: 'studio' },
  { to: '/history', label: 'History', key: 'history' },
]

/**
 * Shared CareerLaunch authenticated navigation bar:
 * Dashboard · Learn · Practice · Interview Studio · History + User Menu (Profile & Projects, Sign Out).
 */
export function BrandNavbar({
  activeKey = 'dashboard',
  displayName = 'Student',
  subtitle = 'Student',
  userInitials = 'S',
  userEmail = '',
  links = DEFAULT_LINKS,
  rightSlot = null,
  onSignOut,
}) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!userMenuOpen) return
    const onOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setUserMenuOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setUserMenuOpen(false)
    }
    window.addEventListener('mousedown', onOutside)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onOutside)
      window.removeEventListener('keydown', onKey)
    }
  }, [userMenuOpen])

  const isLinkActive = (key) => {
    if (activeKey === 'prep' && key === 'learn') return true
    return activeKey === key
  }

  return (
    <nav className="cl-ui-nav" aria-label="Primary CareerLaunch Navigation">
      <div className="cl-ui-nav__inner">
        <Link to="/dashboard" className="cl-ui-brand" aria-label="CareerLaunch Dashboard">
          <div className="cl-ui-brand__icon">
            <Compass size={18} strokeWidth={2.3} />
          </div>
          <span className="cl-ui-brand__word">
            Career<span>Launch</span>
          </span>
        </Link>

        <div className="cl-ui-nav__links">
          {links.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`cl-ui-nav__link ${isLinkActive(item.key) ? 'is-active' : ''}`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="cl-ui-nav__right">
          {rightSlot}
          <div style={{ position: 'relative' }} ref={menuRef}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              className="cl-ui-user-pill"
              style={{ cursor: 'pointer', fontFamily: 'inherit' }}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              title={userEmail || displayName}
            >
              <div className="cl-ui-avatar" aria-hidden="true">
                {userInitials}
              </div>
              <div className="cl-ui-user-meta" style={{ textAlign: 'left' }}>
                <span className="cl-ui-user-name">{displayName}</span>
                <span className="cl-ui-user-sub">{subtitle}</span>
              </div>
              <ChevronDown size={14} color="#777b75" />
            </button>

            {userMenuOpen && (
              <div
                role="menu"
                aria-label="Account menu"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  minWidth: 210,
                  background: '#ffffff',
                  border: '1px solid var(--cl-border)',
                  borderRadius: '12px',
                  boxShadow: 'var(--cl-shadow-lg)',
                  padding: '0.45rem',
                  zIndex: 90,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.2rem',
                }}
              >
                <div style={{ padding: '0.45rem 0.65rem', borderBottom: '1px solid var(--cl-border)', marginBottom: '0.2rem' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--cl-forest)' }}>
                    {displayName}
                  </div>
                  {userEmail && (
                    <div style={{ fontSize: '0.73rem', color: 'var(--cl-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {userEmail}
                    </div>
                  )}
                </div>

                <Link
                  to="/profile"
                  role="menuitem"
                  onClick={() => setUserMenuOpen(false)}
                  className="cl-ui-nav__link"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--cl-forest)' }}
                >
                  <User size={14} />
                  <span>Profile &amp; Projects</span>
                </Link>

                <Link
                  to="/overview"
                  role="menuitem"
                  onClick={() => setUserMenuOpen(false)}
                  className="cl-ui-nav__link"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--cl-body)' }}
                >
                  <Settings size={14} />
                  <span>Platform Overview</span>
                </Link>

                {onSignOut && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false)
                      onSignOut()
                    }}
                    className="cl-ui-nav__link"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      textAlign: 'left',
                      color: '#964f33',
                      width: '100%',
                    }}
                  >
                    <LogOut size={14} />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          className="cl-ui-mobile-btn"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      <div className={`cl-ui-mobile-drawer ${mobileOpen ? 'is-open' : ''}`}>
        <div className="cl-ui-mobile-links">
          {links.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`cl-ui-mobile-link ${isLinkActive(item.key) ? 'is-active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <Link
            to="/profile"
            className={`cl-ui-mobile-link ${activeKey === 'profile' ? 'is-active' : ''}`}
            onClick={() => setMobileOpen(false)}
          >
            Profile &amp; Projects
          </Link>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span className="cl-ui-user-sub">{userEmail || displayName}</span>
          {onSignOut && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false)
                onSignOut()
              }}
              className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  )
}
