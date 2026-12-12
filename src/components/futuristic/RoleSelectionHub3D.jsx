import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, GraduationCap, Target } from 'lucide-react'
import { INTERVIEW_ROLES } from '@/data/interviewRoles'
import { fetchRoleRoadmaps } from '@/lib/api'
import { BrandNavbar } from '@/components/ui/BrandNavbar'

/**
 * Clean, Scannable Target Role Selection Page.
 * Uses the unified BrandNavbar, removes oversized hero/metric clutter,
 * highlights active preparation track and profile-matched roles clearly.
 */
export function RoleSelectionHub3D({
  displayName,
  userEmail,
  userInitials,
  loadingProfile,
  sessionRoleId,
  studentTargetRoles,
  checkRoleMatch,
  onSelectRole,
  onClearRole,
  onSignOut,
}) {
  const [activeRoadmaps, setActiveRoadmaps] = useState([])

  useEffect(() => {
    let active = true
    if (!sessionRoleId) {
      return () => {
        active = false
      }
    }

    const apiRoleId = sessionRoleId === 'fullstack-developer' ? 'full-stack-developer' : sessionRoleId
    fetchRoleRoadmaps(apiRoleId)
      .then((res) => {
        if (active && Array.isArray(res?.roadmaps)) {
          setActiveRoadmaps(res.roadmaps)
        }
      })
      .catch(() => {
        if (active) setActiveRoadmaps([])
      })

    return () => {
      active = false
    }
  }, [sessionRoleId])

  const activeRoleMeta = useMemo(
    () => (sessionRoleId ? INTERVIEW_ROLES.find((r) => r.id === sessionRoleId) || null : null),
    [sessionRoleId],
  )

  const latestActiveRoadmap = sessionRoleId ? activeRoadmaps[0] || null : null
  const activeTrackRoleApiId =
    sessionRoleId === 'fullstack-developer' ? 'full-stack-developer' : sessionRoleId

  return (
    <div className="cl-ui-shell">
      <BrandNavbar
        activeKey="learn"
        displayName={displayName}
        subtitle="Learning Paths"
        userInitials={userInitials}
        userEmail={userEmail}
        onSignOut={onSignOut}
      />

      <main className="cl-ui-container">
        <header style={{ marginBottom: '1.5rem' }}>
          <h1 className="sa-heading" style={{ fontSize: 'clamp(1.65rem, 3vw, 2.25rem)', marginBottom: '0.35rem' }}>
            Choose your target role
          </h1>
          <p className="sa-subheading" style={{ maxWidth: 640 }}>
            Select an engineering path to configure your technologies and study roadmap.
          </p>
        </header>

        {sessionRoleId && (
          <section className="cl-prep-active-panel" aria-label="Active Preparation Track">
            <div className="cl-prep-active-panel__left">
              <div className="cl-prep-active-panel__icon">
                <GraduationCap size={20} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="cl-prep-active-panel__kicker">Current Track</div>
                <h2 className="cl-prep-active-panel__title">
                  {activeRoleMeta?.title || sessionRoleId}
                </h2>
                {latestActiveRoadmap ? (
                  <div className="cl-prep-active-panel__progress">
                    <div className="cl-prep-active-panel__bar" aria-hidden="true">
                      <div
                        className="cl-prep-active-panel__bar-fill"
                        style={{ width: `${latestActiveRoadmap.progressPercent || 0}%` }}
                      />
                    </div>
                    <span className="cl-prep-active-panel__sub">
                      {latestActiveRoadmap.skillName} · {latestActiveRoadmap.progressPercent || 0}% completed
                    </span>
                  </div>
                ) : (
                  <div className="cl-prep-active-panel__progress">
                    <span className="cl-prep-active-panel__sub">
                      {activeRoleMeta?.subtitle || 'Selected career track'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="cl-prep-active-panel__actions">
              <Link
                to={
                  latestActiveRoadmap?.roadmapId
                    ? `/interview-preparation/${activeTrackRoleApiId}/roadmap/${latestActiveRoadmap.roadmapId}`
                    : `/interview-preparation/${sessionRoleId}`
                }
                className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm"
              >
                <span>Continue</span>
                <ArrowRight size={14} />
              </Link>
              <Link
                to={`/interview-preparation/${sessionRoleId}/skills`}
                className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
              >
                <span>Skills</span>
              </Link>
              <button type="button" onClick={onClearRole} className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm">
                Clear
              </button>
            </div>
          </section>
        )}

        {!loadingProfile && studentTargetRoles.length > 0 && (
          <div className="cl-prep-profile-callout" role="status">
            <div className="cl-prep-profile-callout__icon">
              <Target size={15} />
            </div>
            <div>
              Matched to your target roles (<strong>{studentTargetRoles.join(', ')}</strong>).
            </div>
          </div>
        )}

        <section aria-label="Available engineering roles">
          <div className="cl-prep-roles-grid">
            {INTERVIEW_ROLES.map((role) => {
              const RoleIcon = role.icon
              const isMatched = checkRoleMatch(role)
              const isCurrentActive = sessionRoleId === role.id

              return (
                <article
                  key={role.id}
                  className={`cl-prep-role-card ${isCurrentActive ? 'cl-prep-role-card--active' : ''}`}
                  onClick={() => onSelectRole(role)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelectRole(role)
                    }
                  }}
                  aria-label={role.title}
                >
                  <div className="cl-prep-role-card__top">
                    <div className="cl-prep-role-card__icon">
                      <RoleIcon size={19} strokeWidth={2} />
                    </div>
                    {isCurrentActive ? (
                      <span className="cl-prep-badge-active">Active</span>
                    ) : isMatched ? (
                      <span className="cl-prep-badge-rec">Profile Match</span>
                    ) : null}
                  </div>

                  <h2 className="cl-prep-role-card__title">{role.title}</h2>
                  <div className="cl-prep-role-card__sub">{role.subtitle}</div>
                  <p className="cl-prep-role-card__desc">{role.description}</p>

                  <div className="cl-prep-role-card__footer">
                    <span>{isCurrentActive ? 'Configure Skills' : 'Select Role'}</span>
                    <span className="cl-prep-role-card__cta">
                      <ArrowRight size={14} />
                    </span>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}
