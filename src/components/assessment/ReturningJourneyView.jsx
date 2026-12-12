import {
  ArchiveRestore,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Layers,
  MessageSquare,
  Play,
  PlusCircle,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'

function formatActivityDate(iso) {
  if (!iso) return 'Recently'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Recently'
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Returning User Decision Interface.
 * Displayed when a student opens a technology that already has a persisted LearningJourney,
 * offering 3 explicit paths: Resume Learning, Update Preferences, or Start New Journey.
 */
export function ReturningJourneyView({
  journey,
  archivedJourneys = [],
  busyAction = null,
  onContinueLearning,
  onContinueMentorChat,
  onUpdatePreferences,
  onStartNewJourney,
  onRestoreArchivedJourney,
}) {
  if (!journey) return null

  const metrics = journey.metrics || {}
  const pct = metrics.progressPercent || 0
  const doneTopics = metrics.completedTopicsCount || 0
  const totalTopics = metrics.totalTopics || 0
  const remainingTopics = metrics.remainingTopicsCount ?? Math.max(0, totalTopics - doneTopics)
  const completedStages = metrics.completedStages || 0
  const totalStages = metrics.totalStages || 0

  return (
    <section className="cl-rj-wrap" aria-label="Returning Learning Journey Options">
      <div className="cl-ui-card cl-rj-hero">
        <div className="cl-rj-hero__badges">
          <span className="cl-ui-badge">
            <Sparkles size={12} />
            <span>{journey.roleTitle}</span>
          </span>
          <span className="cl-ui-badge cl-ui-badge--terracotta">
            Journey #{journey.journeyNumber || 1} · Roadmap v{journey.roadmapVersion || 1}
          </span>
        </div>

        <h1 className="cl-rj-title">Welcome back to your {journey.skillName} journey.</h1>
        <p className="cl-rj-subtitle">
          {journey.roadmap?.title || `${journey.skillName} Personalized Learning Roadmap`}
          {journey.interpretedProfile?.summary ? ` — ${journey.interpretedProfile.summary}` : ''}
        </p>

        {/* Genuine Journey State Summary */}
        <div className="cl-rj-stats-grid">
          <div className="cl-rj-stat">
            <span className="cl-rj-stat__label">
              <Layers size={13} />
              <span>Last Active Topic</span>
            </span>
            <strong className="cl-rj-stat__value">
              {journey.currentTopicTitle || metrics.activeTopic?.title || 'Ready for Topic 1'}
            </strong>
          </div>

          <div className="cl-rj-stat">
            <span className="cl-rj-stat__label">
              <CheckCircle2 size={13} />
              <span>Stages &amp; Progress</span>
            </span>
            <strong className="cl-rj-stat__value">
              {completedStages}/{totalStages} stages · {pct}%
            </strong>
          </div>

          <div className="cl-rj-stat">
            <span className="cl-rj-stat__label">
              <Sparkles size={13} />
              <span>Remaining Topics</span>
            </span>
            <strong className="cl-rj-stat__value">
              {remainingTopics} remaining ({doneTopics}/{totalTopics} done)
            </strong>
          </div>

          <div className="cl-rj-stat">
            <span className="cl-rj-stat__label">
              <CalendarClock size={13} />
              <span>Last Activity</span>
            </span>
            <strong className="cl-rj-stat__value">
              {formatActivityDate(journey.lastAccessedAt)}
            </strong>
          </div>
        </div>

        <div className="cl-ui-progress-track" style={{ marginBottom: '1.35rem' }}>
          <div className="cl-ui-progress-fill" style={{ width: `${pct}%` }} />
        </div>

        {/* Three Explicit Returning Actions */}
        <div className="cl-rj-actions">
          <button
            type="button"
            className="cl-ui-btn cl-ui-btn--primary"
            onClick={onContinueLearning}
            disabled={Boolean(busyAction)}
          >
            <Play size={15} />
            <span>{busyAction === 'resume' ? 'Opening Roadmap...' : 'Continue Learning'}</span>
            <ArrowRight size={15} />
          </button>

          {journey.activeSessionId && onContinueMentorChat && (
            <button
              type="button"
              className="cl-ui-btn cl-ui-btn--secondary"
              onClick={onContinueMentorChat}
              disabled={Boolean(busyAction)}
            >
              <MessageSquare size={15} />
              <span>Resume AI Mentor Chat</span>
            </button>
          )}

          <button
            type="button"
            className="cl-ui-btn cl-ui-btn--secondary"
            onClick={onUpdatePreferences}
            disabled={Boolean(busyAction)}
          >
            <SlidersHorizontal size={15} />
            <span>Update Preferences</span>
          </button>

          <button
            type="button"
            className="cl-ui-btn cl-ui-btn--secondary"
            onClick={onStartNewJourney}
            disabled={Boolean(busyAction)}
          >
            <PlusCircle size={15} />
            <span>{busyAction === 'start_new' ? 'Starting New...' : 'Start New Journey'}</span>
          </button>
        </div>
      </div>

      {/* Previous / Archived Journeys History */}
      {archivedJourneys.length > 0 && (
        <div className="cl-ui-card" style={{ marginTop: '1.25rem' }}>
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1rem', fontWeight: 700, color: 'var(--cl-forest)' }}>
            Previous {journey.skillName} Journeys ({archivedJourneys.length})
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {archivedJourneys.map((arch) => (
              <div
                key={arch.journeyId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                  padding: '0.75rem 0.9rem',
                  borderRadius: '10px',
                  backgroundColor: 'var(--cl-ivory)',
                  border: '1px solid var(--cl-border)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--cl-forest)' }}>
                    Journey #{arch.journeyNumber || 1} — {arch.roadmap?.title || arch.skillName}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--cl-muted)' }}>
                    {arch.metrics?.completedTopicsCount || 0}/{arch.metrics?.totalTopics || 0} topics completed · Last active{' '}
                    {formatActivityDate(arch.lastAccessedAt)}
                  </div>
                </div>

                <button
                  type="button"
                  className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                  onClick={() => onRestoreArchivedJourney(arch.journeyId)}
                  disabled={Boolean(busyAction)}
                >
                  <ArchiveRestore size={13} />
                  <span>Restore Journey</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
