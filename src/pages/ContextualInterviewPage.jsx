import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Code,
  Compass,
  CornerDownRight,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  StopCircle,
} from 'lucide-react'
import {
  beginInterviewSession,
  concludeInterview,
  fetchInterviewSession,
  requestInterviewHint,
  skipInterviewQuestion,
  submitInterviewAnswer,
} from '@/lib/api'
import '@/styles/interview-room.css'

export function ContextualInterviewPage() {
  const { interviewSessionId } = useParams()
  const navigate = useNavigate()

  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Composer state
  const [studentAnswer, setStudentAnswer] = useState('')
  const [studentCode, setStudentCode] = useState('')
  const [activeTab, setActiveTab] = useState('explanation') // 'explanation' | 'code'
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isRequestingHint, setIsRequestingHint] = useState(false)
  const [isConcluding, setIsConcluding] = useState(false)
  const [isBeginning, setIsBeginning] = useState(false)

  // Load session from backend
  const loadSession = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await fetchInterviewSession(interviewSessionId)
      if (data?.session) {
        setSession(data.session)
      } else {
        setError('Interview session data not found.')
      }
    } catch (err) {
      console.error('[ContextualInterviewPage] loadSession error:', err)
      setError(err.message || 'Failed to load interview session.')
    } finally {
      setLoading(false)
    }
  }, [interviewSessionId])

  useEffect(() => {
    loadSession()
  }, [loadSession])

  // Active question turn
  const turns = session?.turns || []
  const activeTurnIndex = session?.currentTurnIndex ?? 0
  const activeTurn = turns[activeTurnIndex]
  const isCompleted = session?.status === 'completed'

  // Begin interview from Preparation Screen
  const handleBeginInterview = async () => {
    if (isBeginning || !session) return
    try {
      setIsBeginning(true)
      const res = await beginInterviewSession(session.sessionId)
      if (res?.session) {
        setSession(res.session)
      }
    } catch (err) {
      console.error('[ContextualInterviewPage] beginInterview error:', err)
      alert(err.message || 'Failed to begin interview.')
    } finally {
      setIsBeginning(false)
    }
  }

  // Submit Answer
  const handleSubmitAnswer = async () => {
    if (isSubmitting || !session || isCompleted) return
    if (!studentAnswer.trim() && !studentCode.trim()) {
      alert('Please provide an answer explanation or code snippet before submitting.')
      return
    }

    try {
      setIsSubmitting(true)
      const res = await submitInterviewAnswer(session.sessionId, {
        studentAnswer: studentAnswer.trim(),
        studentCode: studentCode.trim(),
        turnIndex: activeTurnIndex,
      })

      if (res?.session) {
        setSession(res.session)
        setStudentAnswer('')
        setStudentCode('')
        setActiveTab('explanation')
      }
    } catch (err) {
      console.error('[ContextualInterviewPage] submitAnswer error:', err)
      alert(err.message || 'Failed to submit answer. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Request Hint
  const handleRequestHint = async () => {
    if (isRequestingHint || !session || isCompleted) return
    try {
      setIsRequestingHint(true)
      const res = await requestInterviewHint(session.sessionId)
      if (res?.hint) {
        // Optimistically update local active turn hints
        setSession((prev) => {
          if (!prev) return null
          const nextTurns = [...prev.turns]
          const cur = { ...nextTurns[activeTurnIndex] }
          cur.hintsGiven = [...(cur.hintsGiven || []), res.hint]
          cur.hintsCount = (cur.hintsCount || 0) + 1
          nextTurns[activeTurnIndex] = cur
          return { ...prev, turns: nextTurns }
        })
      }
    } catch (err) {
      console.error('[ContextualInterviewPage] requestHint error:', err)
      alert(err.message || 'Failed to request hint.')
    } finally {
      setIsRequestingHint(false)
    }
  }

  // Skip Question
  const handleSkipQuestion = async () => {
    if (isSubmitting || !session || isCompleted) return
    const confirmed = window.confirm(
      'Are you sure you want to skip this question? It will be recorded as skipped and the interviewer will pivot to a fresh topic.',
    )
    if (!confirmed) return

    try {
      setIsSubmitting(true)
      const res = await skipInterviewQuestion(session.sessionId)
      if (res?.session) {
        setSession(res.session)
        setStudentAnswer('')
        setStudentCode('')
        setActiveTab('explanation')
      }
    } catch (err) {
      console.error('[ContextualInterviewPage] skipQuestion error:', err)
      alert(err.message || 'Failed to skip question.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Conclude Interview Early
  const handleConcludeInterview = async () => {
    if (isConcluding || !session || isCompleted) return
    const confirmed = window.confirm(
      'Conclude this interview now? A comprehensive final performance report will be generated based on the questions evaluated so far.',
    )
    if (!confirmed) return

    try {
      setIsConcluding(true)
      const res = await concludeInterview(session.sessionId)
      if (res?.session) {
        setSession(res.session)
      }
    } catch (err) {
      console.error('[ContextualInterviewPage] conclude error:', err)
      alert(err.message || 'Failed to conclude interview.')
    } finally {
      setIsConcluding(false)
    }
  }

  // Return to source learning conversation
  const handleReturnToConversation = () => {
    if (session?.sourceConversationId) {
      navigate(
        `/interview-preparation/${session.roleId || 'frontend-developer'}/assistant/${session.sourceConversationId}`,
      )
    } else {
      navigate('/interview-preparation')
    }
  }

  // Loading State
  if (loading) {
    return (
      <div className="cl-interview-room cl-interview-room--loading">
        <div className="cl-interview-room__loading-box">
          <div className="cl-interview-room__spinner" />
          <h3 style={{ margin: '0 0 0.5rem', color: '#24372F' }}>
            Preparing Cross-Questioning Studio...
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#63665E' }}>
            Calibrating questions based on your learning conversation.
          </p>
        </div>
      </div>
    )
  }

  // Error State
  if (error || !session) {
    return (
      <div className="cl-interview-room cl-interview-room--error">
        <div className="cl-interview-room__error-box">
          <h3 style={{ margin: '0 0 0.5rem', color: '#C66A4A' }}>
            Unable to Load Interview
          </h3>
          <p style={{ margin: '0 0 1.25rem', fontSize: '0.9rem', color: '#63665E' }}>
            {error || 'Interview session not found.'}
          </p>
          <button
            type="button"
            className="cl-interview-btn-primary"
            onClick={handleReturnToConversation}
          >
            Return to Learning Assistant
          </button>
        </div>
      </div>
    )
  }

  // =========================================================================
  // VIEW: INSUFFICIENT CONTEXT SCREEN
  // =========================================================================
  if (session.status === 'insufficient_context') {
    const reason =
      session.conversationAnalysis?.insufficientContextReason ||
      'This conversation does not yet have enough technical discussions or questions to ground an adaptive cross-questioning interview.'

    return (
      <div className="cl-interview-room">
        <header className="cl-interview-header">
          <div className="cl-interview-header__left">
            <button
              type="button"
              className="cl-interview-header__exit-btn"
              onClick={handleReturnToConversation}
            >
              <ArrowLeft size={14} />
              <span>Return to Learning Chat</span>
            </button>
          </div>
        </header>

        <main className="cl-interview-main">
          <div className="cl-interview-insufficient">
            <div className="cl-interview-insufficient__icon">
              <AlertTriangle size={24} />
            </div>
            <h2
              style={{
                fontFamily: 'Newsreader, Georgia, serif',
                fontSize: '1.6rem',
                color: '#24372F',
                margin: '0 0 0.5rem',
              }}
            >
              More Conversation Depth Needed
            </h2>
            <p style={{ color: '#63665E', fontSize: '0.92rem', lineHeight: '1.55', margin: '0 0 1.25rem' }}>
              {reason}
            </p>

            <div
              style={{
                background: '#FAF8F4',
                border: '1px solid #E5DED2',
                borderRadius: '8px',
                padding: '1rem',
                marginBottom: '1.5rem',
              }}
            >
              <strong style={{ fontSize: '0.88rem', color: '#24372F', display: 'block', marginBottom: '0.4rem' }}>
                How to prepare for Cross-Questioning:
              </strong>
              <ul className="cl-interview-prep__list">
                <li>Ask your AI mentor specific technical questions about how a concept works.</li>
                <li>Discuss implementation details, code snippets, or architectural trade-offs.</li>
                <li>Explain your own understanding in the chat so the mentor can detect nuances.</li>
              </ul>
            </div>

            <button
              type="button"
              className="cl-interview-btn-primary"
              onClick={handleReturnToConversation}
            >
              <ArrowLeft size={14} />
              <span>Back to Learning Assistant</span>
            </button>
          </div>
        </main>
      </div>
    )
  }

  // =========================================================================
  // VIEW: CONTEXTUAL PREPARATION SCREEN (Grounded Analysis Review)
  // =========================================================================
  if (session.status === 'ready_to_start') {
    const analysis = session.conversationAnalysis || {}
    const topics = analysis.topicsDiscussed || session.targetTopics || []
    const conceptsExplained = analysis.conceptsExplainedByAI || []
    const unverified = analysis.unverifiedKnowledge || []
    const proposedFocus = analysis.proposedInterviewFocus || []

    return (
      <div className="cl-interview-room">
        {/* Header */}
        <header className="cl-interview-header">
          <div className="cl-interview-header__left">
            <button
              type="button"
              className="cl-interview-header__exit-btn"
              onClick={handleReturnToConversation}
            >
              <ArrowLeft size={14} />
              <span>Cancel</span>
            </button>
            <div className="cl-interview-header__meta">
              <span className="cl-interview-header__badge cl-interview-header__badge--role">
                {session.roleTitle}
              </span>
              <span className="cl-interview-header__badge cl-interview-header__badge--contextual">
                Contextual Interview Calibration
              </span>
            </div>
          </div>
        </header>

        {/* Main Preparation Screen Content */}
        <main className="cl-interview-prep">
          <div className="cl-interview-prep__hero">
            <span className="cl-interview-prep__badge">
              <Sparkles size={12} /> Grounded in Your Conversation
            </span>
            <h1 className="cl-interview-prep__title">
              Adaptive Cross-Questioning Studio
            </h1>
            <p className="cl-interview-prep__subtitle">
              Our interviewer analyzed your discussion in <strong>&ldquo;{session.sourceConversationTitle}&rdquo;</strong> and prepared an adaptive technical evaluation specifically targeting the concepts you explored.
            </p>
          </div>

          {/* Overview Grid */}
          <div className="cl-interview-prep__grid">
            {/* Card 1: Identified Topics */}
            <div className="cl-interview-prep__card">
              <div className="cl-interview-prep__card-header">
                <BookOpen size={16} color="#C66A4A" />
                <span>Discussed Concepts Identified</span>
              </div>
              {topics.length > 0 ? (
                <div className="cl-interview-prep__tag-list">
                  {topics.map((t, idx) => (
                    <span key={idx} className="cl-interview-prep__tag">
                      {t}
                    </span>
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#63665E' }}>
                  Technical concepts from your chat session.
                </p>
              )}
              {conceptsExplained.length > 0 && (
                <div style={{ marginTop: '0.5rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#63665E', display: 'block', marginBottom: '0.3rem' }}>
                    AI Explained (Exposure):
                  </span>
                  <ul className="cl-interview-prep__list">
                    {conceptsExplained.slice(0, 4).map((c, idx) => (
                      <li key={idx}>
                        <strong>{c.concept}</strong>: {c.summary}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Card 2: Targets for Verification */}
            <div className="cl-interview-prep__card">
              <div className="cl-interview-prep__card-header">
                <HelpCircle size={16} color="#24372F" />
                <span>Concepts Targeted for Verification</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.85rem', color: '#63665E' }}>
                Reading an explanation does not prove mastery. The interviewer will specifically test your depth on:
              </p>
              <ul className="cl-interview-prep__list">
                {unverified.length > 0 ? (
                  unverified.slice(0, 5).map((item, idx) => <li key={idx}>{item}</li>)
                ) : (
                  <>
                    <li>Mechanical execution and under-the-hood behavior</li>
                    <li>Architectural edge cases and trade-offs</li>
                    <li>Independent code formulation</li>
                  </>
                )}
              </ul>
            </div>
          </div>

          {/* Proposed Focus */}
          {proposedFocus.length > 0 && (
            <div className="cl-interview-prep__card">
              <div className="cl-interview-prep__card-header">
                <Compass size={16} color="#879477" />
                <span>Proposed Questioning Trajectory</span>
              </div>
              <div className="cl-interview-prep__tag-list">
                {proposedFocus.map((f, idx) => (
                  <span key={idx} className="cl-interview-prep__tag" style={{ background: '#FDFCF9', borderColor: '#D7CDC0' }}>
                    Step {idx + 1}: {f}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Grounding Explanation Callout */}
          <div className="cl-interview-prep__callout">
            <strong>How this evaluation works:</strong> You will be asked one question at a time. The interviewer will dynamically follow up on your actual explanations, identifying misconceptions and probing practical applications. Numeric scores are withheld until the final report.
          </div>

          {/* Actions */}
          <div className="cl-interview-prep__actions">
            <button
              type="button"
              className="cl-interview-btn-secondary"
              onClick={handleReturnToConversation}
              disabled={isBeginning}
            >
              <ArrowLeft size={14} />
              <span>Return to Chat</span>
            </button>
            <button
              type="button"
              className="cl-interview-btn-primary"
              onClick={handleBeginInterview}
              disabled={isBeginning}
            >
              {isBeginning ? (
                <span>Starting Interview Studio...</span>
              ) : (
                <>
                  <span>Begin Cross-Questioning</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </div>
        </main>
      </div>
    )
  }

  // =========================================================================
  // VIEW: FINAL PERFORMANCE REPORT (Deferred Evaluation Released)
  // =========================================================================
  if (isCompleted && session.finalReport) {
    const report = session.finalReport
    const dims = report.dimensionScores || {}

    return (
      <div className="cl-interview-room">
        {/* Header */}
        <header className="cl-interview-header">
          <div className="cl-interview-header__left">
            <button
              type="button"
              className="cl-interview-header__exit-btn"
              onClick={handleReturnToConversation}
            >
              <ArrowLeft size={14} />
              <span>{session.interviewType === 'standalone_studio' ? 'Return to Studio' : 'Back to Conversation'}</span>
            </button>
            <div className="cl-interview-header__meta">
              <span className="cl-interview-header__badge cl-interview-header__badge--role">
                {session.roleTitle}
              </span>
              <span className="cl-interview-header__badge cl-interview-header__badge--contextual">
                {session.interviewType === 'standalone_studio' ? 'Technical Evaluation Brief' : 'Cross-Questioning Report'}
              </span>
            </div>
          </div>
        </header>

        {/* Report Content */}
        <main className="cl-interview-report">
          {/* Hero Card */}
          <section className="cl-interview-report__hero">
            <div className="cl-interview-report__hero-header">
              <div>
                <span className="cl-interview-report__band">
                  {report.overallBand || 'Evaluated'}
                </span>
                <h1
                  style={{
                    fontFamily: 'Newsreader, Georgia, serif',
                    fontSize: '1.85rem',
                    margin: '0.5rem 0 0',
                    color: '#24372F',
                  }}
                >
                  Technical Evaluation Brief
                </h1>
                <p style={{ margin: '0.25rem 0 0', color: '#63665E', fontSize: '0.9rem' }}>
                  {session.sourceConversationTitle ? (
                    <>Based on conversation: <strong>{session.sourceConversationTitle}</strong></>
                  ) : (
                    <>Standalone technical evaluation for <strong>{session.roleTitle}</strong> ({session.interviewStyle} style, {session.experienceLevel} level)</>
                  )}
                </p>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span className="cl-interview-report__score-num">
                  {report.overallScore ?? '--'}
                </span>
                <span className="cl-interview-report__score-denom">/100</span>
              </div>
            </div>

            <p className="cl-interview-report__summary-text">
              {report.summary || 'Candidate demonstrated working familiarity with the discussed topics.'}
            </p>
          </section>

          {/* 5-Dimensional Breakdown */}
          <section className="cl-interview-report__dimensions">
            <h3
              style={{
                margin: '0 0 0.5rem',
                fontSize: '1rem',
                fontWeight: 600,
                color: '#24372F',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <Award size={16} color="#C66A4A" />
              <span>Multi-Dimensional Competency Analysis</span>
            </h3>

            <div className="cl-interview-report__dim-row">
              <span className="cl-interview-report__dim-label">Technical Accuracy (25%)</span>
              <div className="cl-interview-report__dim-bar-wrap">
                <div
                  className="cl-interview-report__dim-bar-fill"
                  style={{ width: `${((dims.technicalAccuracy || 3) / 5) * 100}%` }}
                />
              </div>
              <span className="cl-interview-report__dim-score">
                {(dims.technicalAccuracy || 3).toFixed(1)}/5
              </span>
            </div>

            <div className="cl-interview-report__dim-row">
              <span className="cl-interview-report__dim-label">Conceptual Depth (25%)</span>
              <div className="cl-interview-report__dim-bar-wrap">
                <div
                  className="cl-interview-report__dim-bar-fill"
                  style={{ width: `${((dims.conceptualUnderstanding || 3) / 5) * 100}%` }}
                />
              </div>
              <span className="cl-interview-report__dim-score">
                {(dims.conceptualUnderstanding || 3).toFixed(1)}/5
              </span>
            </div>

            <div className="cl-interview-report__dim-row">
              <span className="cl-interview-report__dim-label">Practical Application (20%)</span>
              <div className="cl-interview-report__dim-bar-wrap">
                <div
                  className="cl-interview-report__dim-bar-fill"
                  style={{ width: `${((dims.practicalApplication || 3) / 5) * 100}%` }}
                />
              </div>
              <span className="cl-interview-report__dim-score">
                {(dims.practicalApplication || 3).toFixed(1)}/5
              </span>
            </div>

            <div className="cl-interview-report__dim-row">
              <span className="cl-interview-report__dim-label">Problem-Solving & Edge Cases (15%)</span>
              <div className="cl-interview-report__dim-bar-wrap">
                <div
                  className="cl-interview-report__dim-bar-fill"
                  style={{ width: `${((dims.problemSolving || 3) / 5) * 100}%` }}
                />
              </div>
              <span className="cl-interview-report__dim-score">
                {(dims.problemSolving || 3).toFixed(1)}/5
              </span>
            </div>

            <div className="cl-interview-report__dim-row">
              <span className="cl-interview-report__dim-label">Communication & Clarity (15%)</span>
              <div className="cl-interview-report__dim-bar-wrap">
                <div
                  className="cl-interview-report__dim-bar-fill"
                  style={{ width: `${((dims.communication || 3) / 5) * 100}%` }}
                />
              </div>
              <span className="cl-interview-report__dim-score">
                {(dims.communication || 3).toFixed(1)}/5
              </span>
            </div>
          </section>

          {/* Strengths & Knowledge Gaps */}
          <div className="cl-interview-report__two-col">
            <div className="cl-interview-report__card">
              <span className="cl-interview-report__card-title cl-interview-report__card-title--strengths">
                <CheckCircle2 size={16} />
                <span>Demonstrated Strengths</span>
              </span>
              <ul className="cl-interview-report__list">
                {report.keyStrengths?.length ? (
                  report.keyStrengths.map((str, sIdx) => <li key={sIdx}>{str}</li>)
                ) : (
                  <li>Consistent baseline participation across tested questions.</li>
                )}
              </ul>
            </div>

            <div className="cl-interview-report__card">
              <span className="cl-interview-report__card-title cl-interview-report__card-title--weaknesses">
                <HelpCircle size={16} />
                <span>Areas for Revision & Refinement</span>
              </span>
              <ul className="cl-interview-report__list">
                {report.keyWeaknesses?.length ? (
                  report.keyWeaknesses.map((weak, wIdx) => <li key={wIdx}>{weak}</li>)
                ) : (
                  <li>Continue practicing practical implementation challenges.</li>
                )}
              </ul>
            </div>
          </div>

          {/* Chat vs Interview Evidence Comparison */}
          {report.conversationComparison && (
            <section className="cl-interview-report__card">
              <span className="cl-interview-report__card-title" style={{ color: '#24372F' }}>
                <Award size={16} color="#C66A4A" />
                <span>Conversation vs Interview Grounding Comparison</span>
              </span>
              <p style={{ margin: '0 0 0.5rem', fontSize: '0.86rem', color: '#63665E' }}>
                Comparing concepts discussed in chat against verified demonstration in this interview:
              </p>
              <div className="cl-interview-report__comparison-grid">
                <div className="cl-interview-report__comparison-box">
                  <div className="cl-interview-report__comparison-title">
                    <CheckCircle2 size={14} color="#2e5339" />
                    <span>Concepts Demonstrated in Interview</span>
                  </div>
                  <ul className="cl-interview-prep__list">
                    {report.conversationComparison.conceptsDemonstratedInInterview?.length ? (
                      report.conversationComparison.conceptsDemonstratedInInterview.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))
                    ) : (
                      <li>Basic conceptual awareness demonstrated.</li>
                    )}
                  </ul>
                </div>

                <div className="cl-interview-report__comparison-box">
                  <div className="cl-interview-report__comparison-title">
                    <HelpCircle size={14} color="#8c3b24" />
                    <span>Concepts Remaining Uncertain / Gaps</span>
                  </div>
                  <ul className="cl-interview-prep__list">
                    {report.conversationComparison.conceptsRemainingUncertain?.length ? (
                      report.conversationComparison.conceptsRemainingUncertain.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))
                    ) : (
                      <li>No major conceptual gaps identified during session.</li>
                    )}
                  </ul>
                </div>
              </div>

              {report.conversationComparison.practicalApplicationAbility && (
                <div
                  style={{
                    marginTop: '0.75rem',
                    background: '#F4EFE6',
                    padding: '0.75rem 1rem',
                    borderRadius: '6px',
                    fontSize: '0.85rem',
                    lineHeight: '1.45',
                  }}
                >
                  <strong>Practical Application Analysis: </strong>
                  <span>{report.conversationComparison.practicalApplicationAbility}</span>
                </div>
              )}
            </section>
          )}

          {/* Recommended Topics */}
          {Array.isArray(report.recommendedTopics) && report.recommendedTopics.length > 0 && (
            <section className="cl-interview-report__card">
              <span className="cl-interview-report__card-title" style={{ color: '#24372F' }}>
                <Sparkles size={16} color="#C66A4A" />
                <span>Recommended Next Practice Topics</span>
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {report.recommendedTopics.map((rec, rIdx) => (
                  <div
                    key={rIdx}
                    style={{
                      background: '#FDFCF9',
                      border: '1px solid #E5DED2',
                      padding: '0.65rem 0.9rem',
                      borderRadius: '6px',
                    }}
                  >
                    <strong style={{ fontSize: '0.92rem', color: '#24372F' }}>{rec.topic}</strong>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: '#63665E' }}>
                      {rec.reason}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Action Footer */}
          <div className="cl-interview-report__footer">
            <button
              type="button"
              className="cl-interview-btn-primary"
              onClick={handleReturnToConversation}
            >
              <ArrowLeft size={14} />
              <span>{session.interviewType === 'standalone_studio' ? 'Return to Interview Studio' : 'Return to Learning Conversation'}</span>
            </button>
          </div>
        </main>
      </div>
    )
  }

  // =========================================================================
  // VIEW: ACTIVE INTERVIEW ROOM (DEFERRED EVALUATION ENFORCED)
  // =========================================================================
  return (
    <div className="cl-interview-room">
      {/* Header Bar */}
      <header className="cl-interview-header">
        <div className="cl-interview-header__left">
          <button
            type="button"
            className="cl-interview-header__exit-btn"
            onClick={handleReturnToConversation}
            title={session.interviewType === 'standalone_studio' ? 'Leave interview and return to studio' : 'Leave interview and return to conversation'}
          >
            <ArrowLeft size={14} />
            <span>{session.interviewType === 'standalone_studio' ? 'Exit Studio' : 'Leave'}</span>
          </button>

          <div className="cl-interview-header__meta">
            <span className="cl-interview-header__badge cl-interview-header__badge--role">
              {session.roleTitle}
            </span>
            <span className="cl-interview-header__badge cl-interview-header__badge--contextual">
              {session.interviewType === 'standalone_studio' ? 'Standalone Interview' : 'Cross-Questioning'}
            </span>
            {session.sourceConversationTitle ? (
              <span className="cl-interview-header__source" title={session.sourceConversationTitle}>
                {session.sourceConversationTitle}
              </span>
            ) : (
              <span className="cl-interview-header__source">
                {session.interviewStyle} • {session.experienceLevel}
              </span>
            )}
          </div>
        </div>

        <div className="cl-interview-header__right">
          <button
            type="button"
            className="cl-interview-header__conclude-btn"
            onClick={handleConcludeInterview}
            disabled={isConcluding || isSubmitting}
            title="Conclude interview early and generate report"
          >
            <StopCircle size={14} style={{ display: 'inline', marginRight: '4px' }} />
            <span>Finish Interview</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="cl-interview-main">
        {/* Progress Tracker */}
        <div className="cl-interview-progress">
          <span>
            Question <strong>{activeTurnIndex + 1}</strong>
            {activeTurn?.isFollowUp && (
              <em style={{ marginLeft: '6px', color: '#C66A4A' }}>(Adaptive Follow-Up)</em>
            )}
          </span>

          <div className="cl-interview-progress__nodes">
            {turns.map((t, idx) => {
              const isPast = idx < activeTurnIndex
              const isCur = idx === activeTurnIndex
              return (
                <span
                  key={idx}
                  className={`cl-interview-progress__dot ${
                    isPast
                      ? 'cl-interview-progress__dot--completed'
                      : isCur
                        ? 'cl-interview-progress__dot--active'
                        : ''
                  }`}
                  title={`Question ${idx + 1}: ${t.topicName}`}
                />
              )
            })}
          </div>
        </div>

        {/* History Turns: Render past answered turns as context transcript */}
        {turns
          .filter((t) => t.turnIndex < activeTurnIndex)
          .map((pastTurn) => (
            <div key={pastTurn.turnIndex} className="cl-interview-turn cl-interview-turn--past">
              <div className="cl-interview-turn__header">
                <span className="cl-interview-turn__tag">
                  {pastTurn.isFollowUp ? 'Follow-Up' : 'Main Question'} • {pastTurn.topicName}
                </span>
                <span>Question {pastTurn.turnIndex + 1}</span>
              </div>

              <div className="cl-interview-turn__question">{pastTurn.questionText}</div>

              {pastTurn.studentAnswer && (
                <div className="cl-interview-turn__past-answer">
                  <strong>Your Answer:</strong> {pastTurn.studentAnswer}
                </div>
              )}

              {pastTurn.studentCode && (
                <pre className="cl-interview-turn__past-code">
                  <code>{pastTurn.studentCode}</code>
                </pre>
              )}

              {/* Natural conversational acknowledgement (No numeric scores!) */}
              {pastTurn.conversationalFeedback && (
                <div className="cl-interview-turn__ack">
                  <CornerDownRight size={14} style={{ display: 'inline', marginRight: '6px' }} />
                  <span>{pastTurn.conversationalFeedback}</span>
                </div>
              )}
            </div>
          ))}

        {/* Active Question Stage */}
        {activeTurn && (
          <section className="cl-interview-stage">
            <div className="cl-interview-stage__question-box">
              <div className="cl-interview-turn__header">
                <span
                  className={`cl-interview-turn__tag ${
                    activeTurn.isFollowUp ? 'cl-interview-turn__tag--followup' : ''
                  }`}
                >
                  {activeTurn.isFollowUp ? 'Adaptive Follow-Up' : 'Question'} • {activeTurn.topicName}
                </span>
                <span>Difficulty: {activeTurn.difficulty || 'Intermediate'}</span>
              </div>

              {/* Grounding Context Indicator */}
              {activeTurn.groundingEvidence && (
                <div className="cl-interview-grounding-badge">
                  <Sparkles size={14} color="#C66A4A" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Grounding:</strong> Testing <em>{activeTurn.groundingEvidence.relatedConcept || activeTurn.topicName}</em>.
                    {activeTurn.groundingEvidence.sourceMessageSnippet && (
                      <span className="cl-interview-grounding-snippet">
                        {' '}&ldquo;{activeTurn.groundingEvidence.sourceMessageSnippet}&rdquo;
                      </span>
                    )}
                  </div>
                </div>
              )}

              <h2 className="cl-interview-stage__qtitle">{activeTurn.questionText}</h2>
            </div>

            {/* Revealed Hints */}
            {Array.isArray(activeTurn.hintsGiven) && activeTurn.hintsGiven.length > 0 && (
              <div className="cl-interview-hints">
                {activeTurn.hintsGiven.map((h, hIdx) => (
                  <div key={hIdx} className="cl-interview-hint-pill">
                    <Lightbulb size={13} style={{ display: 'inline', marginRight: '6px' }} />
                    <span>
                      <strong>Hint {hIdx + 1}:</strong> {h}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Answer Composer */}
            <div className="cl-interview-composer">
              <div className="cl-interview-composer__tabs">
                <button
                  type="button"
                  className={`cl-interview-composer__tab ${
                    activeTab === 'explanation' ? 'cl-interview-composer__tab--active' : ''
                  }`}
                  onClick={() => setActiveTab('explanation')}
                >
                  <MessageSquare size={13} style={{ display: 'inline', marginRight: '4px' }} />
                  <span>Explanation</span>
                </button>

                <button
                  type="button"
                  className={`cl-interview-composer__tab ${
                    activeTab === 'code' ? 'cl-interview-composer__tab--active' : ''
                  }`}
                  onClick={() => setActiveTab('code')}
                >
                  <Code size={13} style={{ display: 'inline', marginRight: '4px' }} />
                  <span>Code Snippet (Optional)</span>
                </button>
              </div>

              {activeTab === 'explanation' ? (
                <textarea
                  className="cl-interview-textarea"
                  placeholder="Explain your reasoning, technical mechanics, edge cases, and architectural trade-offs..."
                  value={studentAnswer}
                  onChange={(e) => setStudentAnswer(e.target.value)}
                  disabled={isSubmitting}
                  autoFocus
                />
              ) : (
                <textarea
                  className="cl-interview-textarea cl-interview-codearea"
                  placeholder="// Paste or write your implementation or code snippet here..."
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  disabled={isSubmitting}
                />
              )}
            </div>

            {/* Action Bar */}
            <div className="cl-interview-actions">
              <div className="cl-interview-actions__left">
                <button
                  type="button"
                  className="cl-interview-btn-secondary"
                  onClick={handleRequestHint}
                  disabled={
                    isRequestingHint ||
                    isSubmitting ||
                    (activeTurn.hintsGiven?.length || 0) >= 2
                  }
                  title={
                    (activeTurn.hintsGiven?.length || 0) >= 2
                      ? 'Maximum hints (2) reached'
                      : 'Request a subtle hint'
                  }
                >
                  <Lightbulb size={13} />
                  <span>
                    Hint ({(activeTurn.hintsGiven?.length || 0)}/2)
                  </span>
                </button>

                <button
                  type="button"
                  className="cl-interview-btn-secondary"
                  onClick={handleSkipQuestion}
                  disabled={isSubmitting}
                  title="Skip this question and move to another topic"
                >
                  <SkipForward size={13} />
                  <span>Skip</span>
                </button>
              </div>

              <button
                type="button"
                className="cl-interview-btn-primary"
                onClick={handleSubmitAnswer}
                disabled={isSubmitting || (!studentAnswer.trim() && !studentCode.trim())}
              >
                {isSubmitting ? (
                  <span>Evaluating Response...</span>
                ) : (
                  <>
                    <span>Submit Answer</span>
                    <Send size={13} />
                  </>
                )}
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
