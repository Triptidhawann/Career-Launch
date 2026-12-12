import { memo } from 'react'
import { ArrowRight, ChevronDown, ChevronRight, MapPin } from 'lucide-react'

/**
 * Interactive 8-stage editorial roadmap card rendered inline in the conversation thread.
 */
export const RoadmapGuide = memo(function RoadmapGuide({
  roadmap,
  expandedMilestones,
  toggleMilestone,
  onTeachTopic,
}) {
  if (!roadmap) return null

  return (
    <section className="cl-roadmap" aria-label="Learning Roadmap">
      <div className="cl-roadmap__header">
        <div className="cl-roadmap__eyebrow">
          <MapPin size={12} />
          <span>Structured Learning Path</span>
        </div>
        <h3 className="cl-roadmap__title">{roadmap.title}</h3>
        <p className="cl-roadmap__objective">{roadmap.objective}</p>
        <div className="cl-roadmap__stats">
          <span>{roadmap.milestones?.length || 0} Stages</span>
          <span>•</span>
          <span>~{roadmap.estimatedWeeks || 6} Weeks</span>
          <span>•</span>
          <span>{roadmap.targetSkill}</span>
        </div>
      </div>

      <div className="cl-roadmap__milestones">
        {(roadmap.milestones || []).map((milestone, mIdx) => {
          const isOpen = expandedMilestones.has(mIdx)
          return (
            <div key={milestone.milestoneId || mIdx} className="cl-milestone">
              <button
                type="button"
                className="cl-milestone__trigger"
                onClick={() => toggleMilestone(mIdx)}
                aria-expanded={isOpen}
              >
                <div className="cl-milestone__trigger-left">
                  <span className="cl-milestone__num">{mIdx + 1}</span>
                  <div className="cl-milestone__info">
                    <span className="cl-milestone__name">{milestone.title}</span>
                    <span className="cl-milestone__meta">
                      {milestone.topics?.length || 0} topics • ~{milestone.estimatedHours || 6} hrs
                    </span>
                  </div>
                </div>
                {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </button>

              {isOpen && (
                <div className="cl-milestone__body">
                  {Array.isArray(milestone.topics) && milestone.topics.length > 0 && (
                    <div className="cl-milestone__topics">
                      {milestone.topics.map((topic, tIdx) => (
                        <div key={topic.topicId || tIdx} className="cl-topic-row">
                          <div className="cl-topic-row__main">
                            <div className="cl-topic-row__title">{topic.title}</div>
                            {topic.description && (
                              <p className="cl-topic-row__desc">{topic.description}</p>
                            )}

                            {Array.isArray(topic.subtopics) && topic.subtopics.length > 0 && (
                              <div className="cl-topic-row__subtopics">
                                <span className="cl-topic-row__label">Concepts:</span>
                                <span>{topic.subtopics.join(', ')}</span>
                              </div>
                            )}

                            {Array.isArray(topic.interviewCheckpoints) &&
                              topic.interviewCheckpoints.length > 0 && (
                                <div className="cl-topic-row__interview">
                                  <span className="cl-topic-row__label cl-topic-row__label--interview">
                                    Interview focus:
                                  </span>
                                  <span>{topic.interviewCheckpoints.join(' • ')}</span>
                                </div>
                              )}
                          </div>

                          <button
                            type="button"
                            className="cl-topic-row__teach-btn"
                            onClick={() => onTeachTopic(topic.title)}
                            title={`Teach ${topic.title}`}
                          >
                            <span>Teach this</span>
                            <ArrowRight size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {milestone.practicalExercise && (
                    <div className="cl-milestone__exercise">
                      <div className="cl-milestone__exercise-tag">Hands-on Challenge</div>
                      <p className="cl-milestone__exercise-text">{milestone.practicalExercise}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
})
