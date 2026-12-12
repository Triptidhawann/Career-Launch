import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  Clock,
  Code2,
  Compass,
  History,
  Play,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { ALL_ROLES_TAXONOMY } from '@/data/roleSkillTaxonomy'
import { INTERVIEW_ROLES } from '@/data/interviewRoles'
import {
  fetchPracticeAdaptiveContext,
  fetchPracticeHistory,
  fetchPracticeSessionById,
  retryIncorrectAdaptivePractice,
  saveAdaptivePracticeAnswer,
  startAdaptivePractice,
  submitAdaptivePractice,
} from '@/lib/api'
import { BrandNavbar } from '@/components/ui/BrandNavbar'
import { BrandEmptyState, BrandErrorBanner, BrandLoadingState } from '@/components/ui/StateFeedback'
import { DiagnosticQuizView } from '@/components/assessment/DiagnosticQuizView'
import { AssessmentResultsView } from '@/components/assessment/AssessmentResultsView'
import '@/styles/skill-assessment.css'

/**
 * Interactive Skill Practice & Practical Challenge Studio (/practice).
 * Connects cleanly to post-lesson completion, Personalized Roadmaps, Practice History,
 * and Topic-Specific Mock Interviews while remaining strictly optional during learning.
 */
export function PracticeQuizPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { roleId: routeRoleId = 'frontend-developer' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()

  const normalizedRole =
    routeRoleId === 'fullstack-developer' ? 'full-stack-developer' : routeRoleId

  const queryMode = searchParams.get('mode') === 'practical_challenge' ? 'practical_challenge' : 'quick_practice'
  const querySkill = searchParams.get('skillId') || ''
  const queryTopicTitle = searchParams.get('topicTitle') || ''
  const queryTopicId = searchParams.get('topicId') || ''
  const queryRoadmapId = searchParams.get('roadmapId') || ''
  const queryJourneyId = searchParams.get('journeyId') || ''
  const queryLearningSessionId = searchParams.get('learningSessionId') || ''
  const queryAttemptId = searchParams.get('attemptId') || ''

  const [selectedRoleId, setSelectedRoleId] = useState(
    ALL_ROLES_TAXONOMY[normalizedRole] ? normalizedRole : 'frontend-developer',
  )
  const roleCatalog = useMemo(
    () => ALL_ROLES_TAXONOMY[selectedRoleId] || ALL_ROLES_TAXONOMY['frontend-developer'],
    [selectedRoleId],
  )

  const [selectedSkillId, setSelectedSkillId] = useState(() => {
    const skills = ALL_ROLES_TAXONOMY[normalizedRole]?.skills || ALL_ROLES_TAXONOMY['frontend-developer'].skills
    if (querySkill && skills.some((s) => s.id === querySkill)) return querySkill
    return skills.find((s) => s.id === 'react')?.id || skills[0]?.id || 'react'
  })

  const [practiceMode, setPracticeMode] = useState(queryMode)
  const [topicFocus, setTopicFocus] = useState(queryTopicTitle)
  const [difficultyLevel, setDifficultyLevel] = useState('') // '' = Adaptive Auto | beginner | intermediate | advanced
  const [adaptiveProfile, setAdaptiveProfile] = useState(null)

  // View state: 'setup' | 'active' | 'results' | 'history'
  const [stage, setStage] = useState(queryAttemptId ? 'results' : 'setup')
  const [practiceSession, setPracticeSession] = useState(null)
  const [answers, setAnswers] = useState({})
  const [codeAnswers, setCodeAnswers] = useState({})
  const [currentIndex, setCurrentIndex] = useState(0)

  const [historyList, setHistoryList] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [starting, setStarting] = useState(false)
  const [savingAnswer, setSavingAnswer] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)

  useEffect(() => {
    const exists = (roleCatalog.skills || []).some((s) => s.id === selectedSkillId)
    if (!exists && roleCatalog.skills?.[0]) {
      setSelectedSkillId(roleCatalog.skills[0].id)
    }
  }, [roleCatalog, selectedSkillId])

  const selectedSkillObj =
    (roleCatalog.skills || []).find((s) => s.id === selectedSkillId) || roleCatalog.skills?.[0]

  const syncAnswersFromSession = useCallback((doc) => {
    const nextAns = {}
    const nextCode = {}
    for (const q of doc?.questions || []) {
      if (q.studentAnswer !== null && q.studentAnswer !== undefined) {
        nextAns[q.questionId] = q.studentAnswer
      }
      if (q.studentCode !== null && q.studentCode !== undefined) {
        nextCode[q.questionId] = q.studentCode
      }
    }
    setAnswers(nextAns)
    setCodeAnswers(nextCode)
    setCurrentIndex(doc?.currentQuestionIndex || 0)
  }, [])

  // Load existing attempt if ?attemptId=... is present
  useEffect(() => {
    if (!queryAttemptId) return
    let active = true
    ;(async () => {
      try {
        setStarting(true)
        setErrorMessage(null)
        const res = await fetchPracticeSessionById(queryAttemptId)
        if (!active) return
        if (res?.session) {
          setPracticeSession(res.session)
          syncAnswersFromSession(res.session)
          setStage(res.session.status === 'completed' ? 'results' : 'active')
        }
      } catch (err) {
        if (active) setErrorMessage(err.message || 'Could not load requested practice session.')
      } finally {
        if (active) setStarting(false)
      }
    })()
    return () => {
      active = false
    }
  }, [queryAttemptId, syncAnswersFromSession])

  // Load adaptive profile preview on Setup screen
  useEffect(() => {
    if (stage !== 'setup' || !selectedSkillObj) return
    let active = true
    ;(async () => {
      try {
        const res = await fetchPracticeAdaptiveContext({
          roleId: selectedRoleId,
          skillId: selectedSkillObj.id,
          skillName: selectedSkillObj.name,
          topicTitle: topicFocus || null,
          difficulty: difficultyLevel || null,
        })
        if (active && res?.knowledgeProfile) {
          setAdaptiveProfile(res.knowledgeProfile)
        }
      } catch {
        // non-blocking calibration fetch
      }
    })()
    return () => {
      active = false
    }
  }, [stage, selectedRoleId, selectedSkillObj, topicFocus, difficultyLevel])

  const loadHistory = useCallback(async () => {
    try {
      setLoadingHistory(true)
      const res = await fetchPracticeHistory({ limit: 40 })
      setHistoryList(res?.sessions || [])
    } catch (err) {
      setErrorMessage(err.message || 'Could not load practice history.')
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    if (stage === 'history') loadHistory()
  }, [stage, loadHistory])

  const handleStartPractice = async (overrideParams = null) => {
    if (!selectedSkillObj || starting) return
    try {
      setStarting(true)
      setErrorMessage(null)

      const modeToUse = overrideParams?.mode || practiceMode
      const topicToUse = overrideParams?.topicTitle !== undefined ? overrideParams.topicTitle : topicFocus
      const diffToUse = overrideParams?.difficulty !== undefined ? overrideParams.difficulty : (difficultyLevel || null)

      const res = await startAdaptivePractice({
        mode: modeToUse,
        roleId: selectedRoleId,
        skillId: overrideParams?.skillId || selectedSkillObj.id,
        skillName: overrideParams?.skillName || selectedSkillObj.name,
        topicId: queryTopicId || null,
        topicTitle: topicToUse?.trim() || null,
        roadmapId: queryRoadmapId || null,
        journeyId: queryJourneyId || null,
        learningSessionId: queryLearningSessionId || null,
        difficulty: diffToUse,
        count: modeToUse === 'practical_challenge' ? 3 : 5,
      })

      setPracticeSession(res.session)
      syncAnswersFromSession(res.session)
      setStage('active')
    } catch (err) {
      setErrorMessage(err.message || 'Could not generate adaptive practice session. Please retry.')
    } finally {
      setStarting(false)
    }
  }

  const handleAnswerChange = async (questionId, value) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }))
    if (!practiceSession?.practiceSessionId) return
    try {
      setSavingAnswer(true)
      await saveAdaptivePracticeAnswer(practiceSession.practiceSessionId, {
        questionId,
        studentAnswer: value,
        currentQuestionIndex: currentIndex,
      })
    } catch {
      // non-blocking autosave
    } finally {
      setSavingAnswer(false)
    }
  }

  const handleCodeChange = async (questionId, codeText) => {
    setCodeAnswers((prev) => ({ ...prev, [questionId]: codeText }))
    if (!practiceSession?.practiceSessionId) return
    try {
      setSavingAnswer(true)
      await saveAdaptivePracticeAnswer(practiceSession.practiceSessionId, {
        questionId,
        studentCode: codeText,
        currentQuestionIndex: currentIndex,
      })
    } catch {
      // non-blocking autosave
    } finally {
      setSavingAnswer(false)
    }
  }

  const handleNavigate = async (nextIdx) => {
    setCurrentIndex(nextIdx)
    if (!practiceSession?.practiceSessionId) return
    try {
      await saveAdaptivePracticeAnswer(practiceSession.practiceSessionId, {
        currentQuestionIndex: nextIdx,
      })
    } catch {
      // ignore
    }
  }

  const handleSubmitPractice = async () => {
    if (!practiceSession?.practiceSessionId || submitting) return
    try {
      setSubmitting(true)
      setErrorMessage(null)
      const res = await submitAdaptivePractice(practiceSession.practiceSessionId, {
        answers,
        codeAnswers,
      })
      setPracticeSession(res.session)
      syncAnswersFromSession(res.session)
      setStage('results')
    } catch (err) {
      setErrorMessage(err.message || 'Could not evaluate your practice submission.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRetryIncorrect = async () => {
    if (!practiceSession?.practiceSessionId || starting) return
    try {
      setStarting(true)
      setErrorMessage(null)
      const res = await retryIncorrectAdaptivePractice(practiceSession.practiceSessionId)
      setPracticeSession(res.session)
      syncAnswersFromSession(res.session)
      setStage('active')
    } catch (err) {
      setErrorMessage(err.message || 'Could not prepare retry set.')
    } finally {
      setStarting(false)
    }
  }

  const handleLaunchRecommended = (rec) => {
    if (!rec) return
    if (rec.mode === 'topic_interview') {
      const qs = new URLSearchParams({
        category: 'topic_specific',
        roleId: selectedRoleId,
        skillId: practiceSession?.skillId || selectedSkillId,
        skillName: practiceSession?.skillName || selectedSkillObj?.name || '',
        topic: rec.topicTitle || practiceSession?.topicTitle || '',
      })
      navigate(`/interview-studio?${qs.toString()}`)
      return
    }
    handleStartPractice({
      mode: rec.mode === 'practical_challenge' ? 'practical_challenge' : 'quick_practice',
      topicTitle: rec.topicTitle,
      difficulty: rec.difficulty,
    })
  }

  const handleStartTopicInterview = () => {
    const skName = practiceSession?.skillName || selectedSkillObj?.name || ''
    const skId = practiceSession?.skillId || selectedSkillObj?.id || ''
    const top = practiceSession?.topicTitle || topicFocus || skName
    const qs = new URLSearchParams({
      category: 'topic_specific',
      roleId: selectedRoleId,
      skillId: skId,
      skillName: skName,
      topic: top,
    })
    navigate(`/interview-studio?${qs.toString()}`)
  }

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/login')
    } catch {
      navigate('/login')
    }
  }

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Student'
  const userInitials = displayName.slice(0, 2).toUpperCase()
  const cal = adaptiveProfile?.calibration || null
  const weakAreas = adaptiveProfile?.demonstratedKnowledge?.weakConcepts || []

  return (
    <div className="cl-ui-shell">
      <BrandNavbar
        activeKey="practice"
        displayName={displayName}
        subtitle="Practice"
        userInitials={userInitials}
        userEmail={user?.email || ''}
        onSignOut={handleSignOut}
      />

      <main className="cl-ui-container">
        <BrandErrorBanner message={errorMessage} />

        {starting ? (
          <BrandLoadingState label={`Preparing your adaptive ${selectedSkillObj?.name || ''} practice set...`} />
        ) : stage === 'active' && practiceSession ? (
          <DiagnosticQuizView
            assessment={practiceSession}
            answers={answers}
            codeAnswers={codeAnswers}
            onAnswerChange={handleAnswerChange}
            onCodeChange={handleCodeChange}
            currentIndex={currentIndex}
            onNavigate={handleNavigate}
            savingAnswer={savingAnswer}
            submitting={submitting}
            onSubmitAssessment={handleSubmitPractice}
            onPostpone={() => setStage('setup')}
          />
        ) : stage === 'results' && practiceSession ? (
          <AssessmentResultsView
            assessment={practiceSession}
            onRetry={() => setStage('setup')}
            onRetryIncorrect={handleRetryIncorrect}
            onLaunchRecommended={handleLaunchRecommended}
            onStartMockInterview={handleStartTopicInterview}
            onOpenMentor={() => navigate(`/interview-preparation/${selectedRoleId}/assistant`)}
          />
        ) : stage === 'history' ? (
          <section style={{ maxWidth: 900, margin: '0 auto' }}>
            <div className="cl-ui-card">
              <div className="cl-dash-section__head" style={{ marginBottom: '1rem' }}>
                <h1 className="sa-heading" style={{ fontSize: '1.5rem', margin: 0 }}>
                  Skill Practice &amp; Challenge History
                </h1>
                <button
                  type="button"
                  className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                  onClick={loadHistory}
                  disabled={loadingHistory}
                >
                  <RotateCcw size={13} />
                  <span>Refresh</span>
                </button>
              </div>

              {loadingHistory ? (
                <BrandLoadingState label="Loading your past practice attempts..." />
              ) : historyList.length === 0 ? (
                <BrandEmptyState
                  title="No Practice Attempts Yet"
                  description="Start a Quick Practice or Practical Challenge to build your skill evidence profile."
                  action={
                    <button
                      type="button"
                      className="cl-ui-btn cl-ui-btn--primary"
                      onClick={() => setStage('setup')}
                    >
                      Start First Practice
                    </button>
                  }
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {historyList.map((item) => (
                    <div
                      key={item.practiceSessionId}
                      style={{
                        padding: '0.9rem 1.05rem',
                        borderRadius: '10px',
                        border: '1px solid var(--cl-border)',
                        background: '#fcfaf5',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '1rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <strong style={{ color: 'var(--cl-forest)' }}>
                            {item.skillName}
                            {item.topicTitle ? ` · ${item.topicTitle}` : ''}
                          </strong>
                          <span className="cl-ui-badge cl-ui-badge--neutral">
                            {item.mode === 'practical_challenge' ? 'Practical Challenge' : 'Quick Practice'}
                          </span>
                          <span className="cl-ui-badge cl-ui-badge--neutral" style={{ textTransform: 'capitalize' }}>
                            {item.adaptiveDifficulty}
                          </span>
                          {item.retryNumber > 0 && (
                            <span className="cl-ui-badge cl-ui-badge--terracotta">
                              Retry #{item.retryNumber}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--cl-muted)', marginTop: '0.25rem' }}>
                          {item.roleTitle} · {item.questionCount} questions · {new Date(item.completedAt || item.createdAt).toLocaleDateString()}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        {item.status === 'completed' && typeof item.actualScore === 'number' && (
                          <strong style={{ fontSize: '1.05rem', color: 'var(--cl-forest)' }}>
                            {item.actualScore}%
                          </strong>
                        )}
                        <button
                          type="button"
                          className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm"
                          onClick={async () => {
                            const r = await fetchPracticeSessionById(item.practiceSessionId)
                            if (r?.session) {
                              setPracticeSession(r.session)
                              syncAnswersFromSession(r.session)
                              setStage(r.session.status === 'completed' ? 'results' : 'active')
                            }
                          }}
                        >
                          <span>{item.status === 'completed' ? 'View Report' : 'Resume'}</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="cl-onb-wrap">
            <div className="cl-ui-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.15rem' }}>
                <div>
                  <h1 className="sa-heading" style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)', marginBottom: '0.25rem' }}>
                    Skill Practice
                  </h1>
                  <p className="sa-subheading">
                    Practise concepts grounded in your technology stack and recent lessons.
                  </p>
                </div>
                <button
                  type="button"
                  className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                  onClick={() => setStage('history')}
                >
                  <History size={13} />
                  <span>Past Attempts</span>
                </button>
              </div>

              {/* Practice Mode Switcher */}
              <div className="cl-rj-stats-grid" style={{ marginBottom: '1.25rem' }}>
                <button
                  type="button"
                  onClick={() => setPracticeMode('quick_practice')}
                  className="cl-rj-stat"
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    borderColor: practiceMode === 'quick_practice' ? 'var(--cl-forest)' : 'var(--cl-border)',
                    background: practiceMode === 'quick_practice' ? '#eef4ee' : '#fff',
                  }}
                >
                  <span className="cl-rj-stat__label">
                    <BookOpen size={14} />
                    <span>Quick Practice</span>
                  </span>
                  <strong className="cl-rj-stat__value" style={{ fontSize: '0.9rem' }}>
                    Questions, output checks &amp; explanations
                  </strong>
                </button>

                <button
                  type="button"
                  onClick={() => setPracticeMode('practical_challenge')}
                  className="cl-rj-stat"
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    borderColor: practiceMode === 'practical_challenge' ? 'var(--cl-forest)' : 'var(--cl-border)',
                    background: practiceMode === 'practical_challenge' ? '#eef4ee' : '#fff',
                  }}
                >
                  <span className="cl-rj-stat__label">
                    <Code2 size={14} />
                    <span>Practical Challenge</span>
                  </span>
                  <strong className="cl-rj-stat__value" style={{ fontSize: '0.9rem' }}>
                    Fix bugs, complete code &amp; scenario review
                  </strong>
                </button>
              </div>

              {/* Adaptive Calibration Box */}
              {cal && (
                <div
                  style={{
                    marginBottom: '1.35rem',
                    padding: '0.85rem 1rem',
                    borderRadius: '10px',
                    background: '#f8faf8',
                    border: '1px solid var(--cl-sage-border)',
                    fontSize: '0.85rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: 'var(--cl-forest)' }}>
                    <Sparkles size={14} color="#C77D5D" />
                    <span>Adaptive Calibration: {cal.recommendedDifficulty.toUpperCase()}</span>
                  </div>
                  <p style={{ margin: '0.25rem 0 0', color: 'var(--cl-body)' }}>{cal.reason}</p>
                  {weakAreas.length > 0 && (
                    <div style={{ marginTop: '0.35rem', color: '#964f33', fontSize: '0.8rem' }}>
                      Revision focus detected: {weakAreas.slice(0, 4).join(', ')}
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: 700, marginBottom: '0.45rem' }}>
                    1. Career Role
                  </label>
                  <select
                    className="cl-ui-input"
                    value={selectedRoleId}
                    onChange={(e) => setSelectedRoleId(e.target.value)}
                    aria-label="Select role for practice"
                  >
                    {INTERVIEW_ROLES.map((r) => {
                      const val = r.id === 'fullstack-developer' ? 'full-stack-developer' : r.id
                      return (
                        <option key={val} value={val}>
                          {r.title}
                        </option>
                      )
                    })}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: 700, marginBottom: '0.45rem' }}>
                    2. Technology / Skill
                  </label>
                  <select
                    className="cl-ui-input"
                    value={selectedSkillId}
                    onChange={(e) => setSelectedSkillId(e.target.value)}
                    aria-label="Select topic for practice"
                  >
                    {(roleCatalog.skills || []).map((sk) => (
                      <option key={sk.id} value={sk.id}>
                        {sk.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: 700, marginBottom: '0.45rem' }}>
                    3. Specific Lesson / Topic Focus (Optional)
                  </label>
                  <input
                    type="text"
                    className="cl-ui-input"
                    placeholder={`e.g., ${selectedSkillObj?.name === 'React' ? 'React Hooks — useState & re-renders' : `${selectedSkillObj?.name || 'Core'} fundamentals`}`}
                    value={topicFocus}
                    onChange={(e) => setTopicFocus(e.target.value)}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: 700, marginBottom: '0.45rem' }}>
                    4. Difficulty Override (Optional — Adaptive Auto adjusts using your history)
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {[
                      { id: '', label: 'Adaptive Auto (Recommended)' },
                      { id: 'beginner', label: 'Beginner' },
                      { id: 'intermediate', label: 'Intermediate' },
                      { id: 'advanced', label: 'Advanced' },
                    ].map((d) => (
                      <button
                        key={d.id || 'auto'}
                        type="button"
                        className={`cl-ui-btn cl-ui-btn--sm ${
                          difficultyLevel === d.id ? 'cl-ui-btn--primary' : 'cl-ui-btn--secondary'
                        }`}
                        onClick={() => setDifficultyLevel(d.id)}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="cl-onb-footer">
                <Link to="/interview-preparation" className="cl-ui-btn cl-ui-btn--secondary">
                  <Compass size={15} />
                  <span>Browse Roadmaps</span>
                </Link>
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="cl-ui-btn cl-ui-btn--secondary"
                    onClick={handleStartTopicInterview}
                  >
                    <Target size={15} />
                    <span>Topic Mock Interview</span>
                  </button>
                  <button
                    type="button"
                    className="cl-ui-btn cl-ui-btn--primary"
                    onClick={() => handleStartPractice()}
                    disabled={starting}
                  >
                    <Play size={15} />
                    <span>
                      {practiceMode === 'practical_challenge' ? 'Start Challenge' : 'Start Practice'}
                    </span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>

              <div style={{ marginTop: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: 'var(--cl-muted)' }}>
                <Clock size={12} />
                <span>Untimed self-paced practice · Progress &amp; retry history saved automatically</span>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default PracticeQuizPage
