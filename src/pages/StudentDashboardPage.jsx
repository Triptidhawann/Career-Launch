import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArchiveRestore,
  ArrowRight,
  Award,
  Compass,
  FolderGit2,
  MessageSquare,
  Mic,
  Play,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import {
  fetchJourneysOverview,
  fetchProfile,
  fetchUnifiedHistory,
  resumeLearningJourney,
} from '@/lib/api'
import { BrandNavbar } from '@/components/ui/BrandNavbar'
import {
  BrandEmptyState,
  BrandErrorBanner,
  BrandLoadingState,
} from '@/components/ui/StateFeedback'
import '@/styles/dashboard-command.css'

function formatRelativeDate(iso) {
  if (!iso) return 'Recently'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Recently'
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/**
 * Simplified Personal Learning Workspace (/dashboard).
 * Focuses on: Welcome, Active Learning Journeys, Recent Practice & Interview Activity,
 * and immediate Next Action — without metric clutter or repeated profile boxes.
 */
export function StudentDashboardPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const [profile, setProfile] = useState(null)
  const [overview, setOverview] = useState({
    activeJourneys: [],
    archivedJourneys: [],
    recentSessions: [],
  })
  const [recentActivity, setRecentActivity] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState(null)
  const [busyJourneyId, setBusyJourneyId] = useState(null)

  const loadWorkspace = useCallback(async () => {
    try {
      setLoading(true)
      setErrorMessage(null)

      const [profRes, jRes, histRes] = await Promise.all([
        fetchProfile().catch(() => ({ profile: null })),
        fetchJourneysOverview().catch(() => ({
          activeJourneys: [],
          archivedJourneys: [],
          recentSessions: [],
        })),
        fetchUnifiedHistory({ limit: 5 }).catch(() => ({ items: [] })),
      ])

      if (profRes?.profile) setProfile(profRes.profile)
      setOverview({
        activeJourneys: jRes?.activeJourneys || [],
        archivedJourneys: jRes?.archivedJourneys || [],
        recentSessions: jRes?.recentSessions || [],
      })
      setRecentActivity(histRes?.items || [])
    } catch (err) {
      setErrorMessage(err.message || 'Could not load your workspace.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadWorkspace()
  }, [loadWorkspace])

  const handleResumeJourney = async (journey) => {
    if (!journey?.journeyId || busyJourneyId) return
    try {
      setBusyJourneyId(journey.journeyId)
      const res = await resumeLearningJourney(journey.journeyId)
      if (res?.hasRoadmap && res?.roadmap?.roadmapId) {
        navigate(`/interview-preparation/${journey.roleId}/roadmap/${res.roadmap.roadmapId}`)
      } else {
        navigate(`/interview-preparation/${journey.roleId}/assessment/${journey.skillId}`)
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not open learning journey.')
    } finally {
      setBusyJourneyId(null)
    }
  }

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/')
    } catch {
      navigate('/login')
    }
  }

  const displayName =
    profile?.fullName || user?.displayName || user?.email?.split('@')[0] || 'Student'
  const userInitials = displayName.slice(0, 2).toUpperCase()

  const activeJourneys = overview.activeJourneys || []
  const archivedJourneys = overview.archivedJourneys || []
  const primaryJourney = activeJourneys.find((j) => j.activeRoadmapId) || activeJourneys[0] || null

  const recentPractice = recentActivity.filter((i) => i.kind !== 'interview').slice(0, 3)
  const recentInterviews = recentActivity.filter((i) => i.kind === 'interview').slice(0, 3)

  return (
    <div className="cl-ui-shell">
      <BrandNavbar
        activeKey="dashboard"
        displayName={displayName}
        subtitle="Dashboard"
        userInitials={userInitials}
        userEmail={profile?.email || user?.email || ''}
        onSignOut={handleSignOut}
      />

      <main className="cl-ui-container">
        <section className="cl-dash-hero" aria-label="Workspace Header">
          <div>
            <h1 className="cl-dash-hero__title">
              Welcome back, <em>{displayName}.</em>
            </h1>
            <p className="cl-dash-hero__sub">
              {primaryJourney
                ? `Active track: ${primaryJourney.skillName} (${primaryJourney.roleTitle}). Continue your roadmap or practise concepts.`
                : 'Choose a career track to start learning, or jump directly into practice and mock interviews.'}
            </p>
          </div>

          <div className="cl-dash-shortcuts">
            {primaryJourney ? (
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--primary"
                onClick={() => handleResumeJourney(primaryJourney)}
                disabled={busyJourneyId === primaryJourney.journeyId}
              >
                <Play size={14} />
                <span>
                  {busyJourneyId === primaryJourney.journeyId
                    ? 'Opening...'
                    : `Continue ${primaryJourney.skillName}`}
                </span>
              </button>
            ) : (
              <Link to="/interview-preparation" className="cl-ui-btn cl-ui-btn--primary">
                <Compass size={15} />
                <span>Choose Target Role</span>
              </Link>
            )}
            <Link to="/practice" className="cl-ui-btn cl-ui-btn--secondary">
              <Award size={15} />
              <span>Practice</span>
            </Link>
            <Link to="/interview-studio" className="cl-ui-btn cl-ui-btn--secondary">
              <Mic size={15} />
              <span>Mock Interview</span>
            </Link>
          </div>
        </section>

        <BrandErrorBanner message={errorMessage} onRetry={loadWorkspace} />

        {loading ? (
          <BrandLoadingState label="Loading your learning workspace..." />
        ) : (
          <div className="cl-dash-grid">
            {/* Left Column: Active Learning Journeys + Archived History */}
            <div>
              <section className="cl-dash-section" aria-label="Active Learning Journeys">
                <div className="cl-dash-section__head">
                  <h2 className="cl-dash-section__title">Active Learning Journeys</h2>
                  <Link to="/interview-preparation" className="cl-dash-section__link">
                    <span>Browse Roles</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                {activeJourneys.length === 0 ? (
                  <BrandEmptyState
                    icon={Compass}
                    title="No active learning journey yet"
                    description="Pick a role and technology to create a personalized study roadmap."
                    action={
                      <Link to="/interview-preparation" className="cl-ui-btn cl-ui-btn--primary">
                        <span>Start Learning</span>
                        <ArrowRight size={14} />
                      </Link>
                    }
                  />
                ) : (
                  <div className="cl-dash-journeys">
                    {activeJourneys.map((journey) => {
                      const pct = journey.metrics?.progressPercent || 0
                      const doneCount = journey.metrics?.completedTopicsCount || 0
                      const totalCount = journey.metrics?.totalTopics || 0
                      const isBusy = busyJourneyId === journey.journeyId

                      return (
                        <article key={journey.journeyId} className="cl-journey-card">
                          <div className="cl-journey-card__top">
                            <div>
                              <div className="cl-journey-card__badges">
                                <span className="cl-ui-badge">{journey.roleTitle}</span>
                                <span className="cl-ui-badge cl-ui-badge--neutral">
                                  v{journey.roadmapVersion}
                                </span>
                              </div>
                              <h3 className="cl-journey-card__title">
                                {journey.roadmap?.title || `${journey.skillName} Learning Journey`}
                              </h3>
                              <p className="cl-journey-card__meta">
                                {journey.currentTopicTitle
                                  ? `Next Topic: ${journey.currentTopicTitle}`
                                  : journey.status === 'onboarding_in_progress'
                                    ? 'Finish onboarding preferences to generate roadmap'
                                    : 'Ready to begin'}
                                {' · '}
                                {formatRelativeDate(journey.lastAccessedAt)}
                              </p>
                            </div>
                          </div>

                          {journey.activeRoadmapId && (
                            <div className="cl-journey-card__progress-row">
                              <div className="cl-ui-progress-track">
                                <div className="cl-ui-progress-fill" style={{ width: `${pct}%` }} />
                              </div>
                              <span className="cl-journey-card__pct">
                                {doneCount}/{totalCount} topics
                              </span>
                            </div>
                          )}

                          <div className="cl-journey-card__actions">
                            <button
                              type="button"
                              className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm"
                              onClick={() => handleResumeJourney(journey)}
                              disabled={isBusy}
                            >
                              <Play size={13} />
                              <span>
                                {isBusy
                                  ? 'Opening...'
                                  : journey.activeRoadmapId
                                    ? 'Continue Learning'
                                    : 'Complete Setup'}
                              </span>
                            </button>

                            <Link
                              to={`/interview-preparation/${journey.roleId}/assessment/${journey.skillId}`}
                              className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                            >
                              <span>Preferences</span>
                            </Link>

                            {journey.activeSessionId && (
                              <Link
                                to={`/interview-preparation/${journey.roleId}/assistant/${journey.activeSessionId}`}
                                className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                              >
                                <MessageSquare size={13} />
                                <span>Mentor Chat</span>
                              </Link>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>

              {archivedJourneys.length > 0 && (
                <section className="cl-dash-section" aria-label="Previous Journeys">
                  <div className="cl-dash-section__head">
                    <h2 className="cl-dash-section__title">Previous Journeys</h2>
                  </div>
                  <div className="cl-activity-list">
                    {archivedJourneys.slice(0, 3).map((arch) => (
                      <div key={arch.journeyId} className="cl-activity-item">
                        <div>
                          <div className="cl-activity-item__title">
                            {arch.skillName} · {arch.roleTitle}
                          </div>
                          <div className="cl-activity-item__sub">
                            {arch.metrics?.completedTopicsCount || 0}/{arch.metrics?.totalTopics || 0} completed
                          </div>
                        </div>
                        <button
                          type="button"
                          className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                          onClick={() => handleResumeJourney(arch)}
                          disabled={busyJourneyId === arch.journeyId}
                        >
                          <ArchiveRestore size={13} />
                          <span>Restore</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Right Column: Recent Practice, Recent Interviews & Projects Shortcut */}
            <div>
              <section className="cl-dash-section" aria-label="Recent Practice">
                <div className="cl-dash-section__head">
                  <h2 className="cl-dash-section__title">Recent Practice</h2>
                  <Link to="/practice" className="cl-dash-section__link">
                    <span>Start Practice</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                {recentPractice.length === 0 ? (
                  <div className="cl-ui-card">
                    <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--cl-muted)' }}>
                      No practice sessions yet. Try a quick concept check or challenge when ready.
                    </p>
                  </div>
                ) : (
                  <div className="cl-activity-list">
                    {recentPractice.map((item) => (
                      <Link key={item.id} to={item.reportPath} className="cl-activity-item">
                        <div>
                          <div className="cl-activity-item__title">{item.title}</div>
                          <div className="cl-activity-item__sub">
                            {item.categoryLabel}
                            {typeof item.score === 'number' ? ` · ${item.score}%` : ''}
                            {' · '}
                            {formatRelativeDate(item.date)}
                          </div>
                        </div>
                        <ArrowRight size={14} color="#777B75" />
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              <section className="cl-dash-section" aria-label="Recent Interviews">
                <div className="cl-dash-section__head">
                  <h2 className="cl-dash-section__title">Recent Interviews</h2>
                  <Link to="/interview-studio" className="cl-dash-section__link">
                    <span>New Session</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                {recentInterviews.length === 0 ? (
                  <div className="cl-ui-card">
                    <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--cl-muted)' }}>
                      No mock interviews yet. Launch a Technical, Project Defence, HR, or Mixed round.
                    </p>
                  </div>
                ) : (
                  <div className="cl-activity-list">
                    {recentInterviews.map((iv) => (
                      <Link key={iv.id} to={iv.reportPath} className="cl-activity-item">
                        <div>
                          <div className="cl-activity-item__title">{iv.title}</div>
                          <div className="cl-activity-item__sub">
                            {iv.categoryLabel}
                            {typeof iv.score === 'number' ? ` · ${iv.score}%` : ` · ${iv.status}`}
                            {' · '}
                            {formatRelativeDate(iv.date)}
                          </div>
                        </div>
                        <ArrowRight size={14} color="#777B75" />
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              <section className="cl-dash-section" aria-label="Projects & History">
                <div className="cl-ui-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <FolderGit2 size={17} color="#C77D5D" />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--cl-forest)' }}>
                        Profile &amp; Saved Projects
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--cl-muted)' }}>
                        {profile?.projects?.length || 0} project(s) · {profile?.skills?.length || 0} skill(s) saved
                      </div>
                    </div>
                  </div>
                  <Link to="/profile" className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm">
                    <span>Manage</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default StudentDashboardPage
