import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronDown,
  Compass,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  PanelLeftOpen,
  Plus,
  SlidersHorizontal,
  Sparkles,
  User,
} from 'lucide-react'
import { LEARNING_MODES } from './learningModes'

/**
 * Responsive workspace top navigation bar displaying target role, selected skills,
 * learning mode selector, Cross-Questioning CTA, Change Skills, New Chat, and User Menu.
 */
export function AssistantTopbar({
  roleId,
  roleTitle,
  activeSkills,
  learningMode,
  onSelectMode,
  sidebarCollapsed,
  onToggleSidebar,
  hasMessages,
  isStartingInterview,
  onStartCrossQuestioning,
  hasRoadmap = false,
  roadmapOpen = false,
  roadmapProgress = 0,
  onToggleRoadmap,
  onNewChat,
  userDisplayName,
  userEmail,
  userInitials,
  onSignOut,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleEsc)
    return () => {
      window.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [menuOpen])

  const visibleSkills = activeSkills.slice(0, 3)
  const overflowCount = Math.max(0, activeSkills.length - 3)

  return (
    <header className="cl-topbar">
      <div className="cl-topbar__left">
        <button
          type="button"
          className="cl-topbar__toggle-btn"
          onClick={onToggleSidebar}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Toggle sidebar'}
          aria-label="Toggle sidebar"
        >
          {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <Menu size={18} />}
        </button>

        <div className="cl-topbar__role-badge" title={`Target Role: ${roleTitle}`}>
          <Sparkles size={12} />
          <span>{roleTitle}</span>
        </div>

        {activeSkills.length > 0 && (
          <div className="cl-topbar__skills" aria-label="Selected skills">
            {visibleSkills.map((s) => (
              <span key={s.skillId || s.name} className="cl-topbar__skill-pill">
                {s.name}
              </span>
            ))}
            {overflowCount > 0 && (
              <span
                className="cl-topbar__skill-pill cl-topbar__skill-pill--more"
                title={activeSkills.slice(3).map((s) => s.name).join(', ')}
              >
                +{overflowCount}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Center Learning Mode Selector */}
      <div className="cl-topbar__modes" role="tablist" aria-label="Learning mode">
        {LEARNING_MODES.map((mode) => {
          const isActive = learningMode === mode.id
          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              title={mode.shortDesc}
              className={`cl-mode-tab ${isActive ? 'cl-mode-tab--active' : ''}`}
              onClick={() => onSelectMode(mode.id)}
            >
              {mode.label}
            </button>
          )
        })}
      </div>

      <div className="cl-topbar__right">
        {hasRoadmap && onToggleRoadmap && (
          <button
            type="button"
            className={`cl-topbar__roadmap-btn ${roadmapOpen ? 'cl-topbar__roadmap-btn--active' : ''}`}
            onClick={onToggleRoadmap}
            title="Toggle personalized roadmap panel"
            aria-expanded={roadmapOpen}
          >
            <Map size={13} />
            <span>Roadmap ({roadmapProgress}%)</span>
          </button>
        )}

        {hasMessages && (
          <button
            type="button"
            className="cl-topbar__cross-exam-btn"
            onClick={onStartCrossQuestioning}
            disabled={isStartingInterview}
            title="Start an AI cross-questioning interview based on this conversation"
          >
            <Sparkles size={13} />
            <span>{isStartingInterview ? 'Starting...' : 'Cross-Questioning'}</span>
          </button>
        )}

        <Link
          to={`/interview-preparation/${roleId}/skills`}
          className="cl-topbar__change-skills-btn"
          title="Update target skills"
        >
          <SlidersHorizontal size={13} />
          <span>Change Skills</span>
        </Link>

        <button
          type="button"
          className="cl-topbar__new-chat-btn"
          onClick={onNewChat}
          title="Start a new conversation"
        >
          <Plus size={14} />
          <span>New Chat</span>
        </button>

        {/* User Avatar & Profile Menu */}
        <div className="cl-profile-menu" ref={menuRef}>
          <button
            type="button"
            className="cl-topbar__avatar-btn"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            title={userDisplayName}
          >
            <span className="cl-topbar__avatar">{userInitials}</span>
            <ChevronDown size={13} className="cl-topbar__avatar-caret" />
          </button>

          {menuOpen && (
            <div className="cl-profile-dropdown" role="menu">
              <div className="cl-profile-dropdown__header">
                <div className="cl-profile-dropdown__name">{userDisplayName}</div>
                {userEmail && <div className="cl-profile-dropdown__email">{userEmail}</div>}
              </div>

              <div className="cl-profile-dropdown__divider" />

              <Link
                to="/dashboard"
                className="cl-profile-dropdown__item"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                <LayoutDashboard size={14} />
                <span>Student Dashboard</span>
              </Link>
              <Link
                to={`/interview-preparation/${roleId}`}
                className="cl-profile-dropdown__item"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                <Compass size={14} />
                <span>{roleTitle} Prep Hub</span>
              </Link>
              <Link
                to="/interview-studio"
                className="cl-profile-dropdown__item"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                <MessageSquare size={14} />
                <span>Interview Studio</span>
              </Link>
              <Link
                to={`/interview-preparation/${roleId}/skills`}
                className="cl-profile-dropdown__item"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                <User size={14} />
                <span>Manage Target Skills</span>
              </Link>

              <div className="cl-profile-dropdown__divider" />

              <button
                type="button"
                className="cl-profile-dropdown__item cl-profile-dropdown__item--danger"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  onSignOut()
                }}
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
