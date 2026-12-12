import { useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Mic,
  RotateCcw,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react'

const CONCEPT_STATUS_LABELS = {
  strong: 'Strong',
  moderate: 'Moderate',
  needs_improvement: 'Needs Revision',
  needs_revision: 'Needs Revision',
  weak: 'Needs Revision',
  not_assessed: 'Not Assessed',
}

/**
 * Unified Practice Performance Report:
 * Handles both new /api/practice PracticeSession reports AND legacy SkillAssessment reports.
 * Shows attempted/correct/incorrect counts, actual score, topic understanding,
 * revision concepts, recommended next practice, and Retry Incorrect Questions action.
 */
export function AssessmentResultsView({
  assessment,
  onRetry,
  onRetryIncorrect = null,
  onLaunchRecommended = null,
  onStartMockInterview = null,
  onOpenMentor = null,
}) {
  const [filterMode, setFilterMode] = useState('all') // 'all' | 'incorrect'
  const questions = assessment?.questions || []

  // Support both PracticeSession.results and legacy SkillAssessment.skillProfile
  const results = assessment?.results || null
  const legacyProfile = assessment?.skillProfile || {}

  const overallScore = results?.actualScore ?? legacyProfile.overallScore ?? null
  const overallLevel =
    typeof overallScore === 'number'
      ? overallScore >= 80
        ? 'Proficient'
        : overallScore >= 55
          ? 'Developing'
          : 'Foundational'
      : legacyProfile.overallLevel || 'Evaluated'
  const summaryText = results?.summary || legacyProfile.summary || ''
  const topicBreakdown = results?.topicUnderstanding || legacyProfile.conceptResults || []
  const strongAreas = results?.strongConcepts || legacyProfile.strongAreas || []
  const revisionConcepts = results?.conceptsRequiringRevision || legacyProfile.weakAreas || []
  const recommendedNext = results?.recommendedNextPractice || null

  const correctCount = results?.correctCount ?? questions.filter((q) => q.isCorrect).length
  const incorrectCount = results?.incorrectCount ?? questions.length - correctCount
  const attemptedCount =
    results?.attemptedCount ??
    questions.filter((q) => q.studentAnswer !== null && q.studentAnswer !== undefined && q.studentAnswer !== '').length

  const filteredQuestions =
    filterMode === 'incorrect' ? questions.filter((q) => !q.isCorrect) : questions

  return (
    <section className="cl-res-stack" aria-label="Practice Performance Report">
      <div className="cl-ui-card">
        <div className="cl-rm-hero__top">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="sa-badge-row" style={{ marginBottom: '0.65rem' }}>
              <span className="cl-ui-badge">
                <Sparkles size={12} />
                <span>
                  {assessment?.mode === 'practical_challenge'
                    ? 'Practical Challenge Report'
                    : `${assessment?.skillName || 'Skill'} Practice Report`}
                </span>
              </span>
              <span className="cl-ui-badge cl-ui-badge--neutral">
                {attemptedCount}/{questions.length} Attempted · {correctCount} Correct · {incorrectCount} Incorrect
              </span>
              {assessment?.isSimulated && (
                <span className="cl-ui-badge cl-ui-badge--terracotta">Simulated Offline Evaluation</span>
              )}
            </div>

            <h1 className="sa-heading">
              {assessment?.topicTitle
                ? `${assessment.skillName}: ${assessment.topicTitle}`
                : `${assessment?.skillName || 'Skill'} Performance Summary`}
            </h1>
            <p className="sa-subheading">{summaryText}</p>
          </div>

          <div className="cl-rm-progress-box">
            <div className="cl-rm-progress-pct">
              {overallScore !== null && overallScore !== undefined ? `${overallScore}%` : 'N/A'}
            </div>
            <div className="cl-rm-progress-sub" style={{ textTransform: 'capitalize' }}>
              {overallLevel}
            </div>
          </div>
        </div>

        <div className="cl-rj-stats-grid" style={{ marginTop: '1.25rem', marginBottom: '1rem' }}>
          <div className="cl-rj-stat" style={{ backgroundColor: '#f3f7f3', borderColor: 'var(--cl-sage-border)' }}>
            <span className="cl-rj-stat__label" style={{ color: 'var(--cl-forest)' }}>
              <CheckCircle2 size={14} />
              <span>Strong Concepts</span>
            </span>
            {strongAreas.length > 0 ? (
              <ul style={{ margin: '0.35rem 0 0 1.1rem', fontSize: '0.86rem' }}>
                {strongAreas.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <span style={{ fontSize: '0.84rem', color: 'var(--cl-muted)' }}>
                Build mastery by practicing these concepts again.
              </span>
            )}
          </div>

          <div className="cl-rj-stat" style={{ backgroundColor: '#fdf6f3', borderColor: 'rgba(199,125,93,0.35)' }}>
            <span className="cl-rj-stat__label" style={{ color: '#964f33' }}>
              <AlertTriangle size={14} />
              <span>Concepts Requiring Revision</span>
            </span>
            {revisionConcepts.length > 0 ? (
              <ul style={{ margin: '0.35rem 0 0 1.1rem', fontSize: '0.86rem' }}>
                {revisionConcepts.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <span style={{ fontSize: '0.84rem', color: 'var(--cl-muted)' }}>
                No critical weak concepts flagged in this attempt.
              </span>
            )}
          </div>
        </div>

        {recommendedNext && (
          <div
            style={{
              marginBottom: '1.1rem',
              padding: '0.9rem 1.05rem',
              borderRadius: '10px',
              background: '#f8faf8',
              border: '1px solid var(--cl-sage-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '1rem',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', fontWeight: 700, color: '#964f33', textTransform: 'uppercase' }}>
                <Compass size={13} />
                <span>Recommended Next Step</span>
              </div>
              <div style={{ fontWeight: 700, color: 'var(--cl-forest)', marginTop: '0.15rem' }}>
                {recommendedNext.title}
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--cl-muted)', marginTop: '0.15rem' }}>
                {recommendedNext.reason}
              </div>
            </div>
            {onLaunchRecommended && (
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--terracotta cl-ui-btn--sm"
                onClick={() => onLaunchRecommended(recommendedNext)}
              >
                <span>Start Recommended</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        )}

        <div className="cl-rm-actions">
          {onRetryIncorrect && incorrectCount > 0 && (
            <button type="button" className="cl-ui-btn cl-ui-btn--terracotta" onClick={onRetryIncorrect}>
              <RotateCcw size={14} />
              <span>Retry Incorrect Questions ({incorrectCount})</span>
            </button>
          )}
          {onRetry && (
            <button type="button" className="cl-ui-btn cl-ui-btn--primary" onClick={onRetry}>
              <RotateCcw size={14} />
              <span>New Practice Set</span>
            </button>
          )}
          {onStartMockInterview && (
            <button type="button" className="cl-ui-btn cl-ui-btn--secondary" onClick={onStartMockInterview}>
              <Mic size={14} />
              <span>Take Topic Mock Interview</span>
              <ArrowRight size={14} />
            </button>
          )}
          {onOpenMentor && (
            <button type="button" className="cl-ui-btn cl-ui-btn--secondary" onClick={onOpenMentor}>
              <Sparkles size={14} />
              <span>Revise with AI Mentor</span>
            </button>
          )}
        </div>
      </div>

      {topicBreakdown.length > 0 && (
        <div className="cl-ui-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.9rem' }}>
            <Target size={16} color="#C77D5D" />
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
              Topic-Wise Performance
            </h2>
          </div>

          <div className="cl-res-concepts">
            {topicBreakdown.map((c) => {
              const pct = c.accuracyPercent ?? c.scorePercent ?? null
              return (
                <div key={c.concept} className="cl-res-concept-row">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--cl-forest)' }}>
                      {c.concept}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--cl-muted)' }}>{c.notes}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {pct !== null && (
                      <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>{pct}%</span>
                    )}
                    <span
                      className={`cl-ui-badge ${
                        c.status === 'weak' || c.status === 'needs_improvement' || c.status === 'needs_revision'
                          ? 'cl-ui-badge--terracotta'
                          : c.status === 'strong'
                            ? ''
                            : 'cl-ui-badge--neutral'
                      }`}
                    >
                      {CONCEPT_STATUS_LABELS[c.status] || c.status}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="cl-ui-card">
        <div className="cl-dash-section__head" style={{ marginBottom: '1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
            Question Review &amp; Explanations
          </h2>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button
              type="button"
              className={`cl-ui-btn cl-ui-btn--sm ${
                filterMode === 'all' ? 'cl-ui-btn--primary' : 'cl-ui-btn--secondary'
              }`}
              onClick={() => setFilterMode('all')}
            >
              All ({questions.length})
            </button>
            <button
              type="button"
              className={`cl-ui-btn cl-ui-btn--sm ${
                filterMode === 'incorrect' ? 'cl-ui-btn--primary' : 'cl-ui-btn--secondary'
              }`}
              onClick={() => setFilterMode('incorrect')}
            >
              Incorrect Only ({incorrectCount})
            </button>
          </div>
        </div>

        {filteredQuestions.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--cl-muted)' }}>
            Great job — no incorrect answers in this practice session.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {filteredQuestions.map((q, idx) => {
              const hasOpts = Array.isArray(q.options) && q.options.length > 0
              const studentDisplay = (() => {
                if (Array.isArray(q.studentAnswer)) {
                  return q.studentAnswer.map((i) => q.options?.[i] ?? i).join(', ') || 'Not answered'
                }
                if (q.studentAnswer !== null && q.studentAnswer !== undefined && q.studentAnswer !== '') {
                  return hasOpts ? (q.options[Number(q.studentAnswer)] ?? String(q.studentAnswer)) : String(q.studentAnswer)
                }
                if (q.studentCode) return '[Submitted Code]'
                return 'Not answered'
              })()

              const expectedDisplay = Array.isArray(q.correctOptionIndices) && q.correctOptionIndices.length > 0
                ? q.correctOptionIndices.map((i) => q.options?.[i] ?? i).join(', ')
                : hasOpts && q.correctOptionIndex !== null && q.correctOptionIndex !== undefined
                  ? q.options[Number(q.correctOptionIndex)]
                  : q.expectedAnswer

              return (
                <div
                  key={q.questionId}
                  className="cl-res-qa-item"
                  style={{
                    borderColor: q.isCorrect ? 'var(--cl-sage-border)' : 'rgba(199,125,93,0.45)',
                    backgroundColor: q.isCorrect ? '#f7faf7' : '#fdf8f5',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem', marginBottom: '0.4rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--cl-forest)' }}>
                      Q{idx + 1} · {q.concept}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', fontSize: '0.8rem', fontWeight: 600 }}>
                      {q.isCorrect ? (
                        <>
                          <CheckCircle2 size={14} color="#20382D" />
                          <span>Correct</span>
                        </>
                      ) : (
                        <>
                          <XCircle size={14} color="#C77D5D" />
                          <span>Needs Revision</span>
                        </>
                      )}
                    </span>
                  </div>

                  <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem', fontWeight: 600 }}>{q.prompt}</p>
                  <div style={{ fontSize: '0.83rem', color: 'var(--cl-body)', marginBottom: '0.25rem' }}>
                    <strong>Your Answer:</strong> {studentDisplay}
                  </div>
                  {q.studentCode && (
                    <pre style={{ margin: '0.35rem 0', padding: '0.6rem', borderRadius: '6px', background: '#f2eee4', fontSize: '0.8rem', overflowX: 'auto' }}>
                      <code>{q.studentCode}</code>
                    </pre>
                  )}
                  <div style={{ fontSize: '0.83rem', color: 'var(--cl-forest)', marginBottom: '0.35rem' }}>
                    <strong>Expected Reference:</strong> {expectedDisplay}
                  </div>
                  {(q.evaluationFeedback || q.explanation) && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--cl-muted)', lineHeight: 1.5 }}>
                      <strong>Feedback &amp; Explanation:</strong> {q.evaluationFeedback && q.evaluationFeedback !== 'Correct answer.' ? `${q.evaluationFeedback} — ` : ''}{q.explanation}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
