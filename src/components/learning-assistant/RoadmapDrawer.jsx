import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FolderGit2,
  Map,
  Play,
  SlidersHorizontal,
  X,
} from 'lucide-react'

/**
 * Collapsible right-side Roadmap Drawer inside the AI Learning Assistant workspace.
 * Keeps the chat conversation clean while letting students track progress, jump topics,
 * and mark completed topics without cluttering the chat stream.
 */
export function RoadmapDrawer({
  open,
  onClose,
  roleId,
  roadmap,
  busyTopicId,
  onTeachTopic,
  onUpdateTopicStatus,
}) {
  const [confirmTopicId, setConfirmTopicId] = useState(null)

  if (!open || !roadmap) return null

  return (
    <aside className="cl-roadmap-drawer" aria-label="Personalized Learning Roadmap">
      <div className="cl-roadmap-drawer__header">
        <div className="cl-roadmap-drawer__title-row">
          <Map size={16} color="var(--color-terracotta)" />
          <div>
            <h2 className="cl-roadmap-drawer__title">{roadmap.skillName} Roadmap</h2>
            <p className="cl-roadmap-drawer__meta">
              {roadmap.targetExperienceLevel ? `${roadmap.targetExperienceLevel} · ` : ''}
              {roadmap.progressPercent || 0}% complete
              {roadmap.estimatedTotalHours ? ` · ~${roadmap.estimatedTotalHours}h` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="cl-roadmap-drawer__close"
          onClick={onClose}
          aria-label="Close roadmap panel"
          title="Close roadmap panel"
        >
          <X size={16} />
        </button>
      </div>

      <div className="cl-roadmap-drawer__progress">
        <div className="cl-roadmap-drawer__progress-track">
          <div
            className="cl-roadmap-drawer__progress-fill"
            style={{ width: `${roadmap.progressPercent || 0}%` }}
          />
        </div>
      </div>

      <div className="cl-roadmap-drawer__body">
        {roadmap.summary && <p className="cl-roadmap-drawer__summary">{roadmap.summary}</p>}

        {(roadmap.stages || []).map((stage) => (
          <div key={stage.stageId} className="cl-roadmap-drawer__stage">
            <div className="cl-roadmap-drawer__stage-head">
              <span className="cl-roadmap-drawer__stage-num">Stage {stage.stageNumber}</span>
              {stage.difficulty && (
                <span className="cl-roadmap-drawer__stage-diff">{stage.difficulty}</span>
              )}
            </div>
            <h3 className="cl-roadmap-drawer__stage-title">{stage.title}</h3>
            {stage.practicalMilestone && (
              <p className="cl-roadmap-drawer__milestone">
                <strong>Milestone:</strong> {stage.practicalMilestone}
              </p>
            )}

            <div className="cl-roadmap-drawer__topics">
              {(stage.topics || []).map((topic) => {
                const isDone = topic.status === 'completed'
                const isInProgress = topic.status === 'in_progress'
                const isRecommended = roadmap.recommendedTopicId === topic.topicId
                const isBusy = busyTopicId === topic.topicId

                return (
                  <div
                    key={topic.topicId}
                    className={`cl-roadmap-drawer__topic ${
                      isRecommended && !isDone ? 'cl-roadmap-drawer__topic--next' : ''
                    } ${isDone ? 'cl-roadmap-drawer__topic--done' : ''}`}
                  >
                    <div className="cl-roadmap-drawer__topic-top">
                      <span className="cl-roadmap-drawer__topic-title">{topic.title}</span>
                      <span className="cl-roadmap-drawer__topic-time">
                        <Clock size={11} />
                        {topic.estimatedMinutes || 30}m
                      </span>
                    </div>

                    {topic.description && (
                      <p className="cl-roadmap-drawer__topic-desc">{topic.description}</p>
                    )}

                    <div className="cl-roadmap-drawer__topic-actions">
                      <button
                        type="button"
                        className="cl-roadmap-drawer__btn-teach"
                        onClick={() => onTeachTopic(topic)}
                        disabled={isBusy}
                      >
                        <Play size={11} />
                        <span>{isInProgress ? 'Continue' : 'Learn Topic'}</span>
                      </button>

                      {isDone ? (
                        <button
                          type="button"
                          className="cl-roadmap-drawer__btn-status cl-roadmap-drawer__btn-status--done"
                          onClick={() => onUpdateTopicStatus(topic.topicId, 'in_progress', true)}
                          disabled={isBusy}
                          title="Completed — click to reopen"
                        >
                          <CheckCircle2 size={12} />
                          <span>Completed</span>
                        </button>
                      ) : isInProgress ? (
                        <button
                          type="button"
                          className="cl-roadmap-drawer__btn-status"
                          onClick={() => onUpdateTopicStatus(topic.topicId, 'completed', true)}
                          disabled={isBusy}
                        >
                          <Circle size={12} />
                          <span>Mark Done</span>
                        </button>
                      ) : confirmTopicId === topic.topicId ? (
                        <button
                          type="button"
                          className="cl-roadmap-drawer__btn-status cl-roadmap-drawer__btn-status--confirm"
                          onClick={() => {
                            setConfirmTopicId(null)
                            onUpdateTopicStatus(topic.topicId, 'completed', true)
                          }}
                          disabled={isBusy}
                        >
                          <CheckCircle2 size={12} />
                          <span>Confirm Done</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="cl-roadmap-drawer__btn-status"
                          onClick={() => setConfirmTopicId(topic.topicId)}
                          disabled={isBusy}
                        >
                          <Circle size={12} />
                          <span>Mark Done</span>
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}

        {Array.isArray(roadmap.recommendedProjects) && roadmap.recommendedProjects.length > 0 && (
          <div className="cl-roadmap-drawer__projects">
            <div className="cl-roadmap-drawer__projects-title">
              <FolderGit2 size={13} />
              <span>Recommended Projects</span>
            </div>
            <ul>
              {roadmap.recommendedProjects.map((proj, idx) => (
                <li key={idx}>{proj}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="cl-roadmap-drawer__footer">
        <Link
          to={`/interview-preparation/${roleId}/roadmap/${roadmap.roadmapId}`}
          className="cl-roadmap-drawer__footer-link"
        >
          <ExternalLink size={13} />
          <span>Full Roadmap View</span>
        </Link>
        <Link
          to={`/interview-preparation/${roleId}/assessment`}
          className="cl-roadmap-drawer__footer-link"
        >
          <SlidersHorizontal size={13} />
          <span>Preferences</span>
        </Link>
      </div>
    </aside>
  )
}
