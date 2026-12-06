import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Code,
  Compass,
  FileText,
  History,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react'
import { INTERVIEW_ROLES } from '@/data/interviewRoles'
import { getSkillsByRoleId } from '@/data/roleSkillTaxonomy'
import { fetchInterviewSessions, startStandaloneInterview } from '@/lib/api'
import '@/styles/interview-studio.css'

const EXPERIENCE_LEVELS = [
  {
    id: 'beginner',
    label: 'Beginner',
    desc: 'Foundational syntax, core principles, standard libraries, and basic problem solving.',
  },
  {
    id: 'intermediate',
    label: 'Intermediate',
    desc: 'Real-world implementations, edge cases, error handling, component architecture, and runtime trade-offs.',
  },
  {
    id: 'advanced',
    label: 'Advanced',
    desc: 'Deep runtime mechanics, distributed scale, performance profiling, concurrency, and high-level system design.',
  },
]

const INTERVIEW_STYLES = [
  {
    id: 'conceptual',
    label: 'Technical Conceptual',
    desc: 'Deep dive into language mechanics, browser or engine runtimes, memory models, and execution lifecycles.',
  },
  {
    id: 'coding',
    label: 'Practical Coding',
    desc: 'Implementation problems, data structures, algorithm design, live debugging, and code reviews.',
  },
  {
    id: 'scenario',
    label: 'Scenario-Based',
    desc: 'Production outages, architectural decisions, scaling trade-offs, and system resilience.',
  },
  {
    id: 'mixed',
    label: 'Mixed Round',
    desc: 'Comprehensive interview blending conceptual depth, practical implementation, and scenario reasoning.',
  },
]

const DURATIONS = [
  {
    minutes: 15,
    label: '15 Minutes',
    desc: 'Fast screening (~4 main questions)',
  },
  {
    minutes: 30,
    label: '30 Minutes',
    desc: 'Standard technical round (~7 main questions)',
  },
  {
    minutes: 45,
    label: '45 Minutes',
    desc: 'Comprehensive evaluation (~10 main questions)',
  },
]

export function StandaloneInterviewStudioPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const activeTab = searchParams.get('tab') === 'history' ? 'history' : 'setup'

  // Setup state
  const [selectedRoleId, setSelectedRoleId] = useState('frontend-developer')
  const [selectedSkillIds, setSelectedSkillIds] = useState([])
  const [experienceLevel, setExperienceLevel] = useState('intermediate')
  const [interviewStyle, setInterviewStyle] = useState('mixed')
  const [durationMinutes, setDurationMinutes] = useState(30)
  const [isStarting, setIsStarting] = useState(false)
  const [setupError, setSetupError] = useState(null)

  // History state
  const [historySessions, setHistorySessions] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [historyError, setHistoryError] = useState(null)

  // Available skills for current role
  const roleTaxonomy = getSkillsByRoleId(selectedRoleId)
  const availableSkills = roleTaxonomy?.skills || []

  // Initialize selected skills whenever role changes
  useEffect(() => {
    const roleData = getSkillsByRoleId(selectedRoleId)
    if (roleData?.skills?.length) {
      // Preselect top 3 skills
      setSelectedSkillIds(roleData.skills.slice(0, 3).map((s) => s.id))
    } else {
      setSelectedSkillIds([])
    }
  }, [selectedRoleId])

  // Load history when history tab is active
  const loadHistory = useCallback(async () => {
    try {
      setLoadingHistory(true)
      setHistoryError(null)
      const data = await fetchInterviewSessions({ limit: 50 })
      if (Array.isArray(data?.sessions)) {
        setHistorySessions(data.sessions)
      }
    } catch (err) {
      console.error('[StandaloneInterviewStudio] loadHistory error:', err)
      setHistoryError(err.message || 'Failed to load past interview sessions.')
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    if (activeTab === 'history') {
      loadHistory()
    }
  }, [activeTab, loadHistory])

  // Skill toggle
  const toggleSkill = (skillId) => {
    setSelectedSkillIds((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId],
    )
  }

  const selectAllSkills = () => {
    setSelectedSkillIds(availableSkills.map((s) => s.id))
  }

  const clearSkills = () => {
    setSelectedSkillIds([])
  }

  // Launch Standalone Interview
  const handleLaunchInterview = async () => {
    if (isStarting) return
    if (selectedSkillIds.length === 0) {
      setSetupError('Please select at least one skill to focus your interview.')
      return
    }

    try {
      setIsStarting(true)
      setSetupError(null)
      const res = await startStandaloneInterview({
        roleId: selectedRoleId,
        selectedSkillIds,
        interviewStyle,
        experienceLevel,
        durationMinutes,
      })

      if (res?.interviewSessionId) {
        navigate(`/interview-studio/${res.interviewSessionId}`)
      } else {
        throw new Error('Interview studio could not be created.')
      }
    } catch (err) {
      console.error('[StandaloneInterviewStudio] launch error:', err)
      setSetupError(err.message || 'Failed to launch technical interview.')
      setIsStarting(false)
    }
  }

  const selectedRole = INTERVIEW_ROLES.find((r) => r.id === selectedRoleId) || INTERVIEW_ROLES[0]

  return (
    <div className="cl-studio">
      {/* Top Header */}
      <header className="cl-studio__header">
        <div className="cl-studio__header-left">
          <Link to="/interview-preparation" className="cl-studio__brand">
            <Compass size={20} color="#C66A4A" />
            <span>CareerLaunch Interview Studio</span>
          </Link>
        </div>

        <div className="cl-studio__tabs">
          <button
            type="button"
            className={`cl-studio__tab ${activeTab === 'setup' ? 'cl-studio__tab--active' : ''}`}
            onClick={() => setSearchParams({ tab: 'setup' })}
          >
            <Zap size={14} />
            <span>New Interview</span>
          </button>

          <button
            type="button"
            className={`cl-studio__tab ${activeTab === 'history' ? 'cl-studio__tab--active' : ''}`}
            onClick={() => setSearchParams({ tab: 'history' })}
          >
            <History size={14} />
            <span>Past Sessions</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="cl-studio__container">
        {activeTab === 'setup' ? (
          <>
            {/* Hero Banner */}
            <section className="cl-studio__hero">
              <span className="cl-studio__hero-tag">
                <Sparkles size={12} /> Autonomous Technical Studio
              </span>
              <h1 className="cl-studio__hero-title">Practice Realistic Technical Interviews</h1>
              <p className="cl-studio__hero-desc">
                Select your engineering role, target skills, and evaluation style. CareerLaunch&apos;s adaptive Groq
                engine conducts an authentic multi-turn technical interview, tests problem solving, and synthesizes a
                comprehensive performance breakdown upon completion.
              </p>
            </section>

            {setupError && (
              <div
                style={{
                  background: '#FDF2F0',
                  border: '1px solid #EBC6BE',
                  color: '#9C3626',
                  padding: '0.85rem 1.25rem',
                  borderRadius: '8px',
                  fontSize: '0.9rem',
                }}
              >
                {setupError}
              </div>
            )}

            {/* Step 1: Role Selection */}
            <section className="cl-studio__section">
              <div className="cl-studio__section-header">
                <h3 className="cl-studio__section-title">
                  <span className="cl-studio__step-num">1</span>
                  <span>Select Target Engineering Role</span>
                </h3>
                <span className="cl-studio__section-hint">8 verified role domains</span>
              </div>

              <div className="cl-studio__role-grid">
                {INTERVIEW_ROLES.map((role) => {
                  const isSelected = selectedRoleId === role.id || (role.id === 'fullstack-developer' && selectedRoleId === 'full-stack-developer')
                  return (
                    <button
                      key={role.id}
                      type="button"
                      className={`cl-studio__role-card ${isSelected ? 'cl-studio__role-card--active' : ''}`}
                      onClick={() => setSelectedRoleId(role.id === 'fullstack-developer' ? 'full-stack-developer' : role.id)}
                    >
                      <span className="cl-studio__role-name">{role.title}</span>
                      <span className="cl-studio__role-sub">{role.subtitle}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Step 2: Skill Selection */}
            <section className="cl-studio__section">
              <div className="cl-studio__section-header">
                <h3 className="cl-studio__section-title">
                  <span className="cl-studio__step-num">2</span>
                  <span>Choose Target Skills ({selectedSkillIds.length} selected)</span>
                </h3>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={selectAllSkills}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#C66A4A',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Select All
                  </button>
                  <span style={{ color: '#C5BEB1' }}>•</span>
                  <button
                    type="button"
                    onClick={clearSkills}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#72756A',
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="cl-studio__skills-wrap">
                {availableSkills.map((s) => {
                  const isSelected = selectedSkillIds.includes(s.id)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`cl-studio__skill-chip ${isSelected ? 'cl-studio__skill-chip--selected' : ''}`}
                      onClick={() => toggleSkill(s.id)}
                    >
                      {isSelected && <Check size={13} />}
                      <span>{s.name}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Step 3: Experience Level */}
            <section className="cl-studio__section">
              <div className="cl-studio__section-header">
                <h3 className="cl-studio__section-title">
                  <span className="cl-studio__step-num">3</span>
                  <span>Target Experience Level</span>
                </h3>
              </div>

              <div className="cl-studio__options-grid">
                {EXPERIENCE_LEVELS.map((lvl) => {
                  const isSelected = experienceLevel === lvl.id
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      className={`cl-studio__option-card ${isSelected ? 'cl-studio__option-card--active' : ''}`}
                      onClick={() => setExperienceLevel(lvl.id)}
                    >
                      <span className="cl-studio__option-title">
                        <span>{lvl.label}</span>
                        {isSelected && <Check size={14} color="#C66A4A" />}
                      </span>
                      <span className="cl-studio__option-desc">{lvl.desc}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Step 4: Interview Style */}
            <section className="cl-studio__section">
              <div className="cl-studio__section-header">
                <h3 className="cl-studio__section-title">
                  <span className="cl-studio__step-num">4</span>
                  <span>Select Evaluation Style</span>
                </h3>
              </div>

              <div className="cl-studio__options-grid">
                {INTERVIEW_STYLES.map((st) => {
                  const isSelected = interviewStyle === st.id
                  return (
                    <button
                      key={st.id}
                      type="button"
                      className={`cl-studio__option-card ${isSelected ? 'cl-studio__option-card--active' : ''}`}
                      onClick={() => setInterviewStyle(st.id)}
                    >
                      <span className="cl-studio__option-title">
                        <span>{st.label}</span>
                        {isSelected && <Check size={14} color="#C66A4A" />}
                      </span>
                      <span className="cl-studio__option-desc">{st.desc}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Step 5: Duration */}
            <section className="cl-studio__section">
              <div className="cl-studio__section-header">
                <h3 className="cl-studio__section-title">
                  <span className="cl-studio__step-num">5</span>
                  <span>Interview Duration</span>
                </h3>
              </div>

              <div className="cl-studio__options-grid">
                {DURATIONS.map((dur) => {
                  const isSelected = durationMinutes === dur.minutes
                  return (
                    <button
                      key={dur.minutes}
                      type="button"
                      className={`cl-studio__option-card ${isSelected ? 'cl-studio__option-card--active' : ''}`}
                      onClick={() => setDurationMinutes(dur.minutes)}
                    >
                      <span className="cl-studio__option-title">
                        <span>{dur.label}</span>
                        {isSelected && <Check size={14} color="#C66A4A" />}
                      </span>
                      <span className="cl-studio__option-desc">{dur.desc}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Step 6: Summary & Launch */}
            <section className="cl-studio__summary-card">
              <div className="cl-studio__summary-left">
                <strong style={{ fontSize: '1.05rem', color: '#24372F' }}>
                  Ready to Launch Technical Interview
                </strong>
                <p style={{ margin: 0, fontSize: '0.88rem', color: '#63665E' }}>
                  {selectedRole?.title} • {experienceLevel.toUpperCase()} Level • {interviewStyle.toUpperCase()} Style • {durationMinutes} Minutes
                </p>
                <div className="cl-studio__summary-pills">
                  {selectedSkillIds.map((id) => {
                    const sk = availableSkills.find((s) => s.id === id)
                    return (
                      <span key={id} className="cl-studio__summary-pill">
                        {sk?.name || id}
                      </span>
                    )
                  })}
                </div>
              </div>

              <button
                type="button"
                className="cl-studio__launch-btn"
                onClick={handleLaunchInterview}
                disabled={isStarting || selectedSkillIds.length === 0}
              >
                {isStarting ? (
                  <span>Initializing Studio...</span>
                ) : (
                  <>
                    <span>Start Interview</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </section>
          </>
        ) : (
          /* History View */
          <section className="cl-studio__section">
            <div className="cl-studio__section-header">
              <h2 className="cl-studio__section-title">
                <History size={18} color="#C66A4A" />
                <span>Your Technical Interview History</span>
              </h2>
              <button
                type="button"
                onClick={loadHistory}
                disabled={loadingHistory}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#C66A4A',
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={13} />
                <span>Refresh</span>
              </button>
            </div>

            {loadingHistory && (
              <p style={{ margin: '1rem 0', color: '#63665E', fontSize: '0.9rem' }}>
                Loading past interview records...
              </p>
            )}

            {historyError && (
              <p style={{ margin: '1rem 0', color: '#9C3626', fontSize: '0.9rem' }}>
                {historyError}
              </p>
            )}

            {!loadingHistory && historySessions.length === 0 && (
              <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                <p style={{ fontSize: '1rem', color: '#63665E', margin: '0 0 1rem' }}>
                  You haven&apos;t conducted any technical interviews yet.
                </p>
                <button
                  type="button"
                  className="cl-studio__launch-btn"
                  onClick={() => setSearchParams({ tab: 'setup' })}
                >
                  Configure Your First Interview
                </button>
              </div>
            )}

            {!loadingHistory && historySessions.length > 0 && (
              <div className="cl-studio__history-list">
                {historySessions.map((sess) => {
                  const isDone = sess.status === 'completed'
                  const isContextual = sess.interviewType === 'contextual'
                  const dateStr = sess.createdAt ? new Date(sess.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent'

                  return (
                    <div key={sess.sessionId} className="cl-studio__history-card">
                      <div className="cl-studio__history-meta">
                        <div className="cl-studio__history-title">
                          <span>{sess.roleTitle || 'Software Engineer'}</span>
                          <span
                            style={{
                              fontSize: '0.75rem',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '4px',
                              background: isContextual ? '#EBF1EB' : '#F4EFE6',
                              color: isContextual ? '#2E5339' : '#8A532B',
                              fontWeight: 600,
                              textTransform: 'uppercase',
                            }}
                          >
                            {isContextual ? 'Contextual' : 'Standalone'}
                          </span>
                        </div>

                        <div className="cl-studio__history-sub">
                          <span><Calendar size={12} style={{ display: 'inline', marginRight: '3px' }} />{dateStr}</span>
                          <span>•</span>
                          <span><Clock size={12} style={{ display: 'inline', marginRight: '3px' }} />{sess.durationMinutes} min</span>
                          <span>•</span>
                          <span>{sess.turnCount} Question{sess.turnCount === 1 ? '' : 's'}</span>
                          {sess.sourceConversationTitle && (
                            <>
                              <span>•</span>
                              <em>&ldquo;{sess.sourceConversationTitle}&rdquo;</em>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="cl-studio__history-actions">
                        {isDone && sess.overallScore !== null && (
                          <div style={{ textAlign: 'right', marginRight: '0.75rem' }}>
                            <div className="cl-studio__history-score">
                              {sess.overallScore}<span style={{ fontSize: '0.9rem', color: '#72756A' }}>/100</span>
                            </div>
                            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#C66A4A', textTransform: 'uppercase' }}>
                              {sess.overallBand || 'Evaluated'}
                            </span>
                          </div>
                        )}

                        <button
                          type="button"
                          className="cl-studio__launch-btn"
                          style={{ padding: '0.55rem 1rem', fontSize: '0.85rem' }}
                          onClick={() => navigate(`/interview-studio/${sess.sessionId}`)}
                        >
                          {isDone ? 'Review Report' : 'Resume Interview'}
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
