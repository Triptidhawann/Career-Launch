import { Link } from 'react-router-dom'
import { useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  FolderGit2,
  History,
  MessageSquare,
  Play,
  PlusCircle,
  SlidersHorizontal,
} from 'lucide-react'

const STAGE_PRIORITY_LABEL = {
  priority: 'Priority',
  core: 'Core Stage',
  revision: 'Quick Review',
  optional: 'Optional',
}

/**
 * Structured Personalized Learning Roadmap Timeline Dashboard.
 * Features collapsible stages, highlighted current stage, concise topic rows,
 * reconciliation summary when preferences are updated, Update Preferences,
 * and Start New Journey controls.
 */
export function PersonalizedRoadmapView({
  roadmap,
  journey = null,
  interpretedProfile = null,
  reconciliation = null,
  busyTopicId = null,
  enteringAssistant = false,
  onEnterAssistant,
  onStartLearning,
  onUpdateTopicStatus,
  onEditOnboarding,
  onStartNewJourney,
}) {
  const [confirmTopicId, setConfirmTopicId] = useState(null)
  const [showVersionHistory, setShowVersionHistory] = useState(false)

  // Expand the current stage (or stage 1) by default
  const [expandedStageIds, setExpandedStageIds] = useState(() => {
    const initial = new Set()
    if (roadmap?.currentStageId) initial.add(roadmap.currentStageId)
    else if (roadmap?.stages?.[0]?.stageId) initial.add(roadmap.stages[0].stageId)
    return initial
  })

  if (!roadmap) return null

  const toggleStage = (stageId) => {
    setExpandedStageIds((prev) => {
      const next = new Set(prev)
      if (next.has(stageId)) next.delete(stageId)
      else next.add(stageId)
      return next
    })
  }

  const allTopics = (roadmap.stages || []).flatMap((st) => st.topics || [])
  const completedCount = allTopics.filter((t) => t.status === 'completed').length
  const totalCount = allTopics.length

  let recommendedTopicObj = null
  for (const st of roadmap.stages || []) {
    const match = (st.topics || []).find((t) => t.topicId === roadmap.recommendedTopicId)
    if (match) {
      recommendedTopicObj = match
      break
    }
  }

  const activeReconciliation = reconciliation || journey?.lastReconciliation || null
  const hasSessionLinked = Boolean(journey?.activeSessionId)

  return (
    <section className="cl-rm-wrap" aria-label="Personalized Learning Roadmap">
      {/* Structured Roadmap Header Card */}
      <div className="cl-ui-card cl-rm-hero">
        <div className="cl-rm-hero__top">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="sa-badge-row" style={{ marginBottom: '0.5rem' }}>
              <span className="cl-ui-badge">{roadmap.skillName}</span>
              {journey?.journeyNumber && (
                <span className="cl-ui-badge cl-ui-badge--neutral">
                  Journey #{journey.journeyNumber} · v{roadmap.roadmapVersion || journey.roadmapVersion || 1}
                </span>
              )}
              {roadmap.estimatedTotalHours && (
                <span className="cl-ui-badge cl-ui-badge--neutral">
                  ~{roadmap.estimatedTotalHours}h total
                </span>
              )}
            </div>

            <h1 className="sa-heading">{roadmap.title}</h1>
            <p className="sa-subheading">{roadmap.summary}</p>
          </div>

          <div className="cl-rm-progress-box">
            <div className="cl-rm-progress-pct">{roadmap.progressPercent || 0}%</div>
            <div className="cl-rm-progress-sub">
              {completedCount} of {totalCount} topics
            </div>
          </div>
        </div>

        <div className="cl-ui-progress-track" style={{ margin: '1rem 0' }}>
          <div className="cl-ui-progress-fill" style={{ width: `${roadmap.progressPercent || 0}%` }} />
        </div>

        {/* Recommended Next Topic Callout */}
        {recommendedTopicObj && (
          <div className="cl-rm-next-bar">
            <div>
              <span className="cl-rm-next-bar__kicker">Recommended Next Topic</span>
              <div className="cl-rm-next-bar__title">{recommendedTopicObj.title}</div>
            </div>
            <button
              type="button"
              className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm"
              onClick={() => onStartLearning(recommendedTopicObj.topicId)}
              disabled={busyTopicId === recommendedTopicObj.topicId}
            >
              <Play size={13} />
              <span>
                {busyTopicId === recommendedTopicObj.topicId
                  ? 'Opening...'
                  : recommendedTopicObj.status === 'in_progress'
                    ? 'Continue Topic'
                    : 'Start Topic'}
              </span>
            </button>
          </div>
        )}

        {/* Reconciliation Summary (Shown after Updating Preferences) */}
        {activeReconciliation && (
          <div className="cl-rm-reconcile" role="status">
            <strong>Roadmap Updated (Preferences Reconciled):</strong>{' '}
            <span>{activeReconciliation.preservedCompletedCount || 0} completed topic(s) preserved</span>
            {activeReconciliation.addedTopics?.length > 0 && (
              <span> · +{activeReconciliation.addedTopics.length} new topic(s) added</span>
            )}
            {activeReconciliation.removedTopics?.length > 0 && (
              <span> · {activeReconciliation.removedTopics.length} retired</span>
            )}
            {activeReconciliation.reorderedTopics?.length > 0 && (
              <span> · {activeReconciliation.reorderedTopics.length} reordered</span>
            )}
          </div>
        )}

        {/* Primary Roadmap Controls */}
        <div className="cl-rm-actions">
          {onEnterAssistant && (
            <button
              type="button"
              className="cl-ui-btn cl-ui-btn--primary"
              onClick={onEnterAssistant}
              disabled={enteringAssistant || Boolean(busyTopicId)}
            >
              <MessageSquare size={15} />
              <span>
                {enteringAssistant
                  ? 'Opening AI Mentor...'
                  : hasSessionLinked
                    ? 'Continue with AI Mentor'
                    : 'Start Learning with AI Mentor'}
              </span>
              <ArrowRight size={15} />
            </button>
          )}
          {onEditOnboarding && (
            <button
              type="button"
              className="cl-ui-btn cl-ui-btn--secondary"
              onClick={onEditOnboarding}
            >
              <SlidersHorizontal size={14} />
              <span>Update Preferences</span>
            </button>
          )}
          {onStartNewJourney && (
            <button
              type="button"
              className="cl-ui-btn cl-ui-btn--secondary"
              onClick={onStartNewJourney}
            >
              <PlusCircle size={14} />
              <span>Start New Journey</span>
            </button>
          )}
          {journey?.roadmapHistory?.length > 0 && (
            <button
              type="button"
              className="cl-ui-btn cl-ui-btn--secondary"
              onClick={() => setShowVersionHistory((v) => !v)}
            >
              <History size={14} />
              <span>History ({journey.roadmapHistory.length})</span>
            </button>
          )}
        </div>

        {showVersionHistory && journey?.roadmapHistory?.length > 0 && (
          <div className="cl-rm-history-box">
            <strong>Previous Roadmap Versions:</strong>
            <ul>
              {journey.roadmapHistory.map((h, idx) => (
                <li key={idx}>
                  Version {h.version}: {h.title} ({h.reconciliationSummary?.preservedCompletedCount || 0} completed topics carried forward)
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Collapsible Vertical Roadmap Timeline */}
      <div className="cl-rm-timeline" role="region" aria-label="Learning Stages Timeline">
        {(roadmap.stages || []).map((stage) => {
          const isCurrentStage = roadmap.currentStageId === stage.stageId
          const isExpanded = expandedStageIds.has(stage.stageId)
          const stageTopics = stage.topics || []
          const stageDone = stageTopics.filter((t) => t.status === 'completed').length
          const isStageFinished = stageTopics.length > 0 && stageDone === stageTopics.length

          return (
            <div
              key={stage.stageId}
              className={`cl-rm-stage ${isCurrentStage ? 'cl-rm-stage--current' : ''} ${
                isStageFinished ? 'cl-rm-stage--done' : ''
              }`}
            >
              <button
                type="button"
                className="cl-rm-stage__header"
                onClick={() => toggleStage(stage.stageId)}
                aria-expanded={isExpanded}
              >
                <div className="cl-rm-stage__left">
                  <span className="cl-rm-stage__node" aria-hidden="true">
                    {isStageFinished ? <CheckCircle2 size={16} /> : stage.stageNumber}
                  </span>
                  <div style={{ textAlign: 'left' }}>
                    <div className="cl-rm-stage__meta">
                      <span>Stage {stage.stageNumber}</span>
                      {stage.difficulty && (
                        <span style={{ textTransform: 'capitalize' }}>· {stage.difficulty}</span>
                      )}
                      <span>
                        · {stageDone}/{stageTopics.length} completed
                      </span>
                      {isCurrentStage && <span className="cl-rm-current-tag">Current Stage</span>}
                    </div>
                    <h2 className="cl-rm-stage__title">{stage.title}</h2>
                  </div>
                </div>

                <div className="cl-rm-stage__right">
                  <span className="cl-ui-badge cl-ui-badge--neutral">
                    {STAGE_PRIORITY_LABEL[stage.priority] || 'Core Stage'}
                  </span>
                  {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </div>
              </button>

              {isExpanded && (
                <div className="cl-rm-stage__body">
                  {stage.rationale && <p className="cl-rm-stage__rationale">{stage.rationale}</p>}

                  {stage.practicalMilestone && (
                    <div className="cl-rm-stage__milestone">
                      <strong>Stage Milestone:</strong> {stage.practicalMilestone}
                    </div>
                  )}

                  <div className="cl-rm-topics">
                    {stageTopics.map((topic) => {
                      const isDone = topic.status === 'completed'
                      const isInProgress = topic.status === 'in_progress'
                      const isRecommended = roadmap.recommendedTopicId === topic.topicId
                      const isBusy = busyTopicId === topic.topicId

                      return (
                        <div
                          key={topic.topicId}
                          className={`cl-rm-topic ${isRecommended && !isDone ? 'cl-rm-topic--next' : ''} ${
                            isDone ? 'cl-rm-topic--done' : ''
                          }`}
                        >
                          <div className="cl-rm-topic__main">
                            <div className="cl-rm-topic__title-row">
                              <h3 className="cl-rm-topic__title">{topic.title}</h3>
                              <span className="cl-rm-topic__time">
                                <Clock size={12} />
                                <span>~{topic.estimatedMinutes || 30}m</span>
                              </span>
                            </div>
                            {topic.description && (
                              <p className="cl-rm-topic__obj">{topic.description}</p>
                            )}
                            <div className="cl-rm-topic__tags">
                              <span className="cl-ui-badge cl-ui-badge--neutral">
                                {isDone ? 'Completed' : isInProgress ? 'In Progress' : 'Upcoming'}
                              </span>
                              {topic.priority && (
                                <span className="cl-ui-badge cl-ui-badge--neutral" style={{ textTransform: 'capitalize' }}>
                                  {topic.priority} priority
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="cl-rm-topic__actions">
                            <button
                              type="button"
                              className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm"
                              onClick={() => onStartLearning(topic.topicId)}
                              disabled={isBusy}
                            >
                              <Play size={12} />
                              <span>
                                {isBusy
                                  ? 'Opening...'
                                  : isInProgress
                                    ? 'Continue'
                                    : 'Start Learning'}
                              </span>
                            </button>

                            {(isDone || isInProgress) && (
                              <Link
                                to={`/practice/${roadmap.roleId}?mode=quick_practice&skillId=${encodeURIComponent(roadmap.skillId)}&topicTitle=${encodeURIComponent(topic.title)}&topicId=${encodeURIComponent(topic.topicId)}&roadmapId=${encodeURIComponent(roadmap.roadmapId)}`}
                                className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                              >
                                Practice
                              </Link>
                            )}

                            {isDone ? (
                              <button
                                type="button"
                                className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                                onClick={() => onUpdateTopicStatus(topic.topicId, 'in_progress', true)}
                                disabled={isBusy}
                              >
                                <CheckCircle2 size={13} color="#20382D" />
                                <span>Done</span>
                              </button>
                            ) : isInProgress ? (
                              <button
                                type="button"
                                className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                                onClick={() => onUpdateTopicStatus(topic.topicId, 'completed', true)}
                                disabled={isBusy}
                              >
                                <Circle size={13} />
                                <span>Mark Completed</span>
                              </button>
                            ) : confirmTopicId === topic.topicId ? (
                              <button
                                type="button"
                                className="cl-ui-btn cl-ui-btn--terracotta cl-ui-btn--sm"
                                onClick={() => {
                                  setConfirmTopicId(null)
                                  onUpdateTopicStatus(topic.topicId, 'completed', true)
                                }}
                                disabled={isBusy}
                              >
                                <CheckCircle2 size={13} />
                                <span>Confirm Practiced</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                                onClick={() => setConfirmTopicId(topic.topicId)}
                                disabled={isBusy}
                              >
                                <Circle size={13} />
                                <span>Mark Completed</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Recommended Projects Footer Card */}
      {Array.isArray(roadmap.recommendedProjects) && roadmap.recommendedProjects.length > 0 && (
        <div className="cl-ui-card" style={{ marginTop: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, marginBottom: '0.5rem' }}>
            <FolderGit2 size={16} color="#C77D5D" />
            <span>Applied Milestone Projects</span>
          </div>
          <ul style={{ margin: '0.25rem 0 0 1.2rem', color: 'var(--cl-body)', fontSize: '0.88rem', lineHeight: 1.55 }}>
            {roadmap.recommendedProjects.map((p, idx) => (
              <li key={idx}>{p}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
