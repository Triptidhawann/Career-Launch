import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  FolderGit2,
  History,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { INTERVIEW_ROLES } from '@/data/interviewRoles'
import { getSkillsByRoleId } from '@/data/roleSkillTaxonomy'
import {
  fetchInterviewSessions,
  fetchInterviewStudioContext,
  startStandaloneInterview,
  updateProfile,
} from '@/lib/api'
import { BrandNavbar } from '@/components/ui/BrandNavbar'
import { BrandErrorBanner, BrandLoadingState } from '@/components/ui/StateFeedback'
import '@/styles/interview-studio.css'

const PRIMARY_INTERVIEW_TYPES = [
  {
    id: 'technical',
    label: 'Technical Interview',
    icon: Layers,
    desc: 'Adaptive questions covering your skills or a chosen technical topic.',
  },
  {
    id: 'project_defence',
    label: 'Project Defence',
    icon: FolderGit2,
    desc: 'Architecture and trade-off discussion based on your saved projects.',
  },
  {
    id: 'hr',
    label: 'HR Interview',
    icon: UserCheck,
    desc: 'Teamwork, motivation, and situational questions fit for your background.',
  },
  {
    id: 'mixed',
    label: 'Mixed Interview',
    icon: Sparkles,
    desc: 'Balanced session blending technical depth, projects, and HR questions.',
  },
]

const EXPERIENCE_LEVELS = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
]

const DURATIONS = [
  { minutes: 15, label: '15 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 45, label: '45 min' },
]

/**
 * Simplified Personalized Mock Interview Setup (/interview-studio).
 * Displays 4 clean interview types (no DSA round, no oversized hero/profile stat walls),
 * revealing only relevant configuration for the selected type. Topic-specific technical
 * interviews live naturally inside Technical Interview configuration.
 */
export function StandaloneInterviewStudioPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const activeTab = searchParams.get('tab') === 'history' ? 'history' : 'setup'
  const queryCategory = searchParams.get('category') || ''
  const queryRoleId = searchParams.get('roleId') || ''
  const querySkillId = searchParams.get('skillId') || ''
  const querySkillName = searchParams.get('skillName') || ''
  const queryTopic = searchParams.get('topic') || ''

  const [selectedPrimaryType, setSelectedPrimaryType] = useState(() => {
    if (queryCategory === 'project_defence' || queryCategory === 'hr' || queryCategory === 'mixed') {
      return queryCategory
    }
    if (queryCategory === 'topic_specific' || queryCategory === 'skill_technical' || queryTopic) {
      return 'technical'
    }
    return null
  })

  // Technical sub-mode: 'general' (skill_technical) vs 'topic' (topic_specific)
  const [technicalFocusMode, setTechnicalFocusMode] = useState(
    queryCategory === 'topic_specific' || queryTopic ? 'topic' : 'general',
  )

  const [selectedRoleId, setSelectedRoleId] = useState(() => {
    const r = queryRoleId === 'fullstack-developer' ? 'full-stack-developer' : queryRoleId
    return r || 'frontend-developer'
  })
  const [selectedSkillIds, setSelectedSkillIds] = useState(() => (querySkillId ? [querySkillId] : []))
  const [specificTopic, setSpecificTopic] = useState(queryTopic)
  const [interviewObjective, setInterviewObjective] = useState('')
  const [experienceLevel, setExperienceLevel] = useState('intermediate')
  const [durationMinutes, setDurationMinutes] = useState(30)

  const [savedProjects, setSavedProjects] = useState([])
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [showAddProject, setShowAddProject] = useState(false)
  const [newProjectTitle, setNewProjectTitle] = useState('')
  const [newProjectDesc, setNewProjectDesc] = useState('')
  const [newProjectTechs, setNewProjectTechs] = useState('')
  const [savingProject, setSavingProject] = useState(false)
  const [missingPrompts, setMissingPrompts] = useState([])
  const [quickContextAnswers, setQuickContextAnswers] = useState({})

  const [isStarting, setIsStarting] = useState(false)
  const [setupError, setSetupError] = useState(null)

  const [historySessions, setHistorySessions] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [historyError, setHistoryError] = useState(null)

  const roleTaxonomy = getSkillsByRoleId(selectedRoleId)
  const availableSkills = roleTaxonomy?.skills || []

  // Silently preload student profile context to prepopulate role, skills, difficulty & projects
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const ctx = await fetchInterviewStudioContext({
          roleId: queryRoleId || selectedRoleId,
          skillId: querySkillId || null,
          skillName: querySkillName || null,
          topicTitle: queryTopic || null,
        })
        if (!active) return
        const kp = ctx?.knowledgeProfile
        const projects = ctx?.savedProjects || []
        setSavedProjects(projects)
        if (projects.length > 0 && !selectedProjectId) {
          setSelectedProjectId(projects[0].projectId)
        }
        setMissingPrompts(ctx?.missingContextPrompts || [])

        if (!queryRoleId && kp?.targetContext?.roleId) {
          setSelectedRoleId(kp.targetContext.roleId)
        }
        if (ctx?.recommendedDifficulty) {
          setExperienceLevel(ctx.recommendedDifficulty)
        }
        if (!querySkillId && kp?.selfReportedKnowledge?.selectedTechnologies?.length > 0) {
          const rSkills = getSkillsByRoleId(kp?.targetContext?.roleId || selectedRoleId)?.skills || []
          const matchedIds = rSkills
            .filter((rs) =>
              kp.selfReportedKnowledge.selectedTechnologies.some(
                (t) => t.toLowerCase() === rs.name.toLowerCase(),
              ),
            )
            .map((rs) => rs.id)
          if (matchedIds.length > 0) {
            setSelectedSkillIds(matchedIds.slice(0, 4))
          }
        }
      } catch {
        // non-blocking preload
      }
    })()
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const roleData = getSkillsByRoleId(selectedRoleId)
    if (!roleData?.skills?.length) return
    setSelectedSkillIds((prev) => {
      const valid = prev.filter((id) => roleData.skills.some((s) => s.id === id))
      return valid.length > 0 ? valid : roleData.skills.slice(0, 3).map((s) => s.id)
    })
  }, [selectedRoleId])

  const loadHistory = useCallback(async () => {
    try {
      setLoadingHistory(true)
      setHistoryError(null)
      const data = await fetchInterviewSessions({ limit: 40 })
      if (Array.isArray(data?.sessions)) {
        setHistorySessions(data.sessions)
      }
    } catch (err) {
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

  const toggleSkill = (skillId) => {
    setSelectedSkillIds((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId],
    )
  }

  const handleSaveNewProject = async (e) => {
    e.preventDefault()
    if (!newProjectTitle.trim() || savingProject) return
    try {
      setSavingProject(true)
      setSetupError(null)
      const techList = newProjectTechs
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
      const nextProjects = [
        ...savedProjects.map((p) => ({
          title: p.title,
          description: p.description,
          technologies: p.technologies,
          repoUrl: p.repoUrl,
          liveUrl: p.liveUrl,
        })),
        {
          title: newProjectTitle.trim(),
          description: newProjectDesc.trim(),
          technologies: techList,
        },
      ]
      const res = await updateProfile({ projects: nextProjects })
      const updated = (res?.profile?.projects || nextProjects).map((p, idx) => ({
        projectId: p._id ? String(p._id) : `proj-${idx}`,
        title: p.title,
        description: p.description || '',
        technologies: p.technologies || [],
      }))
      setSavedProjects(updated)
      setSelectedProjectId(updated[updated.length - 1].projectId)
      setShowAddProject(false)
      setNewProjectTitle('')
      setNewProjectDesc('')
      setNewProjectTechs('')
    } catch (err) {
      setSetupError(err.message || 'Could not save project.')
    } finally {
      setSavingProject(false)
    }
  }

  const resolveBackendCategory = () => {
    if (selectedPrimaryType === 'technical') {
      return technicalFocusMode === 'topic' ? 'topic_specific' : 'skill_technical'
    }
    return selectedPrimaryType || 'skill_technical'
  }

  const handleLaunchInterview = async () => {
    if (isStarting || !selectedPrimaryType) return
    setSetupError(null)

    const backendCategory = resolveBackendCategory()

    if ((backendCategory === 'skill_technical' || backendCategory === 'mixed') && selectedSkillIds.length === 0) {
      setSetupError('Select at least one skill for technical questions.')
      return
    }
    if (backendCategory === 'topic_specific' && !specificTopic.trim() && selectedSkillIds.length === 0) {
      setSetupError('Enter a specific topic (e.g. React Hooks) to focus this interview.')
      return
    }
    if (backendCategory === 'project_defence' && !selectedProjectId) {
      setSetupError('Select or add a saved project before starting Project Defence.')
      return
    }

    const activeProj = savedProjects.find((p) => p.projectId === selectedProjectId) || null
    const mappedStyle =
      backendCategory === 'hr'
        ? 'conversational'
        : backendCategory === 'project_defence'
          ? 'scenario'
          : 'mixed'

    try {
      setIsStarting(true)
      const res = await startStandaloneInterview({
        roleId: selectedRoleId,
        interviewCategory: backendCategory,
        selectedSkillIds,
        targetTopics: specificTopic.trim() ? [specificTopic.trim()] : [],
        specificTopic: backendCategory === 'topic_specific' ? specificTopic.trim() || null : null,
        interviewObjective: interviewObjective.trim() || null,
        selectedProjectId: activeProj ? selectedProjectId : null,
        selectedProject: activeProj || null,
        quickContextAnswers: Object.keys(quickContextAnswers).length > 0 ? quickContextAnswers : null,
        interviewStyle: mappedStyle,
        experienceLevel,
        durationMinutes,
      })

      if (res?.interviewSessionId) {
        navigate(`/interview-studio/${res.interviewSessionId}`)
      } else {
        throw new Error('Could not initialize interview session.')
      }
    } catch (err) {
      setSetupError(err.message || 'Failed to launch mock interview.')
      setIsStarting(false)
    }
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
  const activeTypeMeta = PRIMARY_INTERVIEW_TYPES.find((t) => t.id === selectedPrimaryType) || null

  return (
    <div className="cl-ui-shell">
      <BrandNavbar
        activeKey="studio"
        displayName={displayName}
        subtitle="Interview Studio"
        userInitials={userInitials}
        userEmail={user?.email || ''}
        onSignOut={handleSignOut}
      />

      <main className="cl-ui-container cl-ui-container--narrow">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
          <div>
            <h1 className="sa-heading" style={{ fontSize: 'clamp(1.7rem, 3.2vw, 2.25rem)', marginBottom: '0.25rem' }}>
              Mock Interview
            </h1>
            <p className="sa-subheading">
              Practise interviews based on your skills and experience.
            </p>
          </div>

          <button
            type="button"
            className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
            onClick={() => setSearchParams(activeTab === 'history' ? { tab: 'setup' } : { tab: 'history' })}
          >
            <History size={14} />
            <span>{activeTab === 'history' ? 'New Interview' : 'Past Sessions'}</span>
          </button>
        </header>

        <BrandErrorBanner message={setupError} />

        {activeTab === 'setup' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* 4 Clean Compact Primary Interview Types */}
            <section className="cl-ui-card" aria-label="Choose Interview Type">
              <h2 style={{ margin: '0 0 0.85rem', fontSize: '1rem', fontWeight: 700, color: 'var(--cl-forest)' }}>
                Select an interview type
              </h2>

              <div className="cl-studio__options-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))' }}>
                {PRIMARY_INTERVIEW_TYPES.map((typeObj) => {
                  const Icon = typeObj.icon
                  const isSelected = selectedPrimaryType === typeObj.id
                  return (
                    <button
                      key={typeObj.id}
                      type="button"
                      className={`cl-studio__option-card ${isSelected ? 'cl-studio__option-card--active' : ''}`}
                      onClick={() => {
                        setSelectedPrimaryType(typeObj.id)
                        setSetupError(null)
                      }}
                    >
                      <span className="cl-studio__option-title">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          <Icon size={16} color="#20382D" />
                          <span>{typeObj.label}</span>
                        </span>
                        {isSelected && <Check size={15} color="#C77D5D" />}
                      </span>
                      <span className="cl-studio__option-desc">{typeObj.desc}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Show ONLY configuration relevant to the chosen interview type */}
            {selectedPrimaryType && (
              <section className="cl-ui-card" aria-label="Interview Configuration">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                  <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--cl-forest)' }}>
                    {activeTypeMeta?.label} Settings
                  </h2>
                  <span style={{ fontSize: '0.8rem', color: 'var(--cl-muted)' }}>
                    Pre-filled from your profile
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                  {/* Role selector */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '0.4rem' }}>
                      Target Role
                    </label>
                    <select
                      className="cl-ui-input"
                      value={selectedRoleId}
                      onChange={(e) => setSelectedRoleId(e.target.value)}
                      aria-label="Target Engineering Role"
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

                  {/* Technical Interview Config (includes General vs Topic-Specific) */}
                  {selectedPrimaryType === 'technical' && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '0.45rem' }}>
                        Technical Focus
                      </label>
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.8rem' }}>
                        <button
                          type="button"
                          className={`cl-ui-btn cl-ui-btn--sm ${
                            technicalFocusMode === 'general' ? 'cl-ui-btn--primary' : 'cl-ui-btn--secondary'
                          }`}
                          onClick={() => setTechnicalFocusMode('general')}
                        >
                          Selected Skills
                        </button>
                        <button
                          type="button"
                          className={`cl-ui-btn cl-ui-btn--sm ${
                            technicalFocusMode === 'topic' ? 'cl-ui-btn--primary' : 'cl-ui-btn--secondary'
                          }`}
                          onClick={() => setTechnicalFocusMode('topic')}
                        >
                          Specific Topic
                        </button>
                      </div>

                      {technicalFocusMode === 'topic' ? (
                        <input
                          type="text"
                          className="cl-ui-input"
                          placeholder="e.g., React Hooks (useState), JavaScript Closures, SQL Joins, Python OOP"
                          value={specificTopic}
                          onChange={(e) => setSpecificTopic(e.target.value)}
                        />
                      ) : (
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
                      )}
                    </div>
                  )}

                  {/* Mixed Interview skills quick picker */}
                  {selectedPrimaryType === 'mixed' && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '0.4rem' }}>
                        Skills to Include ({selectedSkillIds.length})
                      </label>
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
                    </div>
                  )}

                  {/* Project Selector (shown for Project Defence & optionally Mixed) */}
                  {(selectedPrimaryType === 'project_defence' || selectedPrimaryType === 'mixed') && (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                        <label style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                          {selectedPrimaryType === 'project_defence' ? 'Project to Defend' : 'Saved Project (Optional)'}
                        </label>
                        <button
                          type="button"
                          className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                          onClick={() => setShowAddProject((prev) => !prev)}
                        >
                          <Plus size={13} />
                          <span>{showAddProject ? 'Cancel' : 'Add Project'}</span>
                        </button>
                      </div>

                      {savedProjects.length > 0 && (
                        <div className="cl-studio__options-grid" style={{ marginBottom: '0.65rem' }}>
                          {savedProjects.map((proj) => {
                            const active = selectedProjectId === proj.projectId
                            return (
                              <button
                                key={proj.projectId}
                                type="button"
                                className={`cl-studio__option-card ${active ? 'cl-studio__option-card--active' : ''}`}
                                onClick={() => setSelectedProjectId(proj.projectId)}
                              >
                                <span className="cl-studio__option-title">
                                  <span>{proj.title}</span>
                                  {active && <Check size={14} color="#C77D5D" />}
                                </span>
                                <span className="cl-studio__option-desc">
                                  {proj.technologies?.length ? proj.technologies.join(', ') : proj.description || 'Saved project'}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      )}

                      {savedProjects.length === 0 && !showAddProject && (
                        <p style={{ margin: '0 0 0.5rem', fontSize: '0.85rem', color: 'var(--cl-muted)' }}>
                          No projects saved yet. Add a project to discuss your architecture and code.
                        </p>
                      )}

                      {showAddProject && (
                        <form onSubmit={handleSaveNewProject} style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', padding: '0.85rem', borderRadius: '10px', background: '#fcfaf5', border: '1px solid var(--cl-border)' }}>
                          <input
                            type="text"
                            className="cl-ui-input"
                            placeholder="Project Title"
                            value={newProjectTitle}
                            onChange={(e) => setNewProjectTitle(e.target.value)}
                            required
                          />
                          <input
                            type="text"
                            className="cl-ui-input"
                            placeholder="Technologies (e.g., React, Node.js, MongoDB)"
                            value={newProjectTechs}
                            onChange={(e) => setNewProjectTechs(e.target.value)}
                          />
                          <textarea
                            className="cl-ui-input"
                            rows={2}
                            placeholder="Short description of what you built"
                            value={newProjectDesc}
                            onChange={(e) => setNewProjectDesc(e.target.value)}
                          />
                          <button type="submit" className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm" disabled={savingProject} style={{ alignSelf: 'flex-start' }}>
                            {savingProject ? 'Saving...' : 'Save Project'}
                          </button>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Quick context prompts only when profile has insufficient info */}
                  {missingPrompts.length > 0 && selectedPrimaryType !== 'hr' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      {missingPrompts.slice(0, 1).map((q) => (
                        <div key={q.key}>
                          <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                            {q.prompt}
                          </label>
                          <input
                            type="text"
                            className="cl-ui-input"
                            placeholder="Brief context (optional)..."
                            value={quickContextAnswers[q.key] || ''}
                            onChange={(e) =>
                              setQuickContextAnswers((prev) => ({ ...prev, [q.key]: e.target.value }))
                            }
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Difficulty & Duration row */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                    {selectedPrimaryType !== 'hr' && (
                      <div>
                        <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '0.4rem' }}>
                          Difficulty
                        </label>
                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                          {EXPERIENCE_LEVELS.map((lvl) => (
                            <button
                              key={lvl.id}
                              type="button"
                              className={`cl-ui-btn cl-ui-btn--sm ${
                                experienceLevel === lvl.id ? 'cl-ui-btn--primary' : 'cl-ui-btn--secondary'
                              }`}
                              onClick={() => setExperienceLevel(lvl.id)}
                            >
                              {lvl.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '0.4rem' }}>
                        Duration
                      </label>
                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        {DURATIONS.map((dur) => (
                          <button
                            key={dur.minutes}
                            type="button"
                            className={`cl-ui-btn cl-ui-btn--sm ${
                              durationMinutes === dur.minutes ? 'cl-ui-btn--primary' : 'cl-ui-btn--secondary'
                            }`}
                            onClick={() => setDurationMinutes(dur.minutes)}
                          >
                            {dur.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                      Session Focus (Optional)
                    </label>
                    <input
                      type="text"
                      className="cl-ui-input"
                      placeholder="e.g., Focus on explaining state management trade-offs clearly"
                      value={interviewObjective}
                      onChange={(e) => setInterviewObjective(e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '0.35rem' }}>
                    <button
                      type="button"
                      className="cl-ui-btn cl-ui-btn--primary"
                      onClick={handleLaunchInterview}
                      disabled={isStarting}
                    >
                      <span>{isStarting ? 'Starting Session...' : 'Start Interview'}</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              </section>
            )}
          </div>
        ) : (
          <section className="cl-ui-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', gap: '0.75rem', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--cl-forest)' }}>
                Past Interview Sessions
              </h2>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Link to="/history" className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm">
                  All Activity
                </Link>
                <button
                  type="button"
                  onClick={loadHistory}
                  disabled={loadingHistory}
                  className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                >
                  <RotateCcw size={13} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {loadingHistory ? (
              <BrandLoadingState label="Loading interview sessions..." />
            ) : historyError ? (
              <BrandErrorBanner message={historyError} />
            ) : historySessions.length === 0 ? (
              <p style={{ margin: '1rem 0', fontSize: '0.9rem', color: 'var(--cl-muted)' }}>
                No mock interviews yet. Choose an interview type to start practising.
              </p>
            ) : (
              <div className="cl-studio__history-list">
                {historySessions.map((sess) => {
                  const isDone = sess.status === 'completed'
                  const dateStr = sess.createdAt
                    ? new Date(sess.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                    : 'Recent'

                  return (
                    <div key={sess.sessionId} className="cl-studio__history-card">
                      <div className="cl-studio__history-meta">
                        <div className="cl-studio__history-title">
                          <span>
                            {sess.specificTopic
                              ? sess.specificTopic
                              : sess.selectedProjectTitle
                                ? `Project Defence: ${sess.selectedProjectTitle}`
                                : sess.roleTitle || 'Mock Interview'}
                          </span>
                          <span className="cl-ui-badge">{sess.interviewCategory || 'Interview'}</span>
                        </div>
                        <div className="cl-studio__history-sub">
                          <span><Calendar size={12} style={{ display: 'inline', marginRight: '3px' }} />{dateStr}</span>
                          <span>·</span>
                          <span><Clock size={12} style={{ display: 'inline', marginRight: '3px' }} />{sess.durationMinutes} min</span>
                          <span>·</span>
                          <span style={{ textTransform: 'capitalize' }}>{sess.status}</span>
                        </div>
                      </div>

                      <div className="cl-studio__history-actions">
                        {isDone && sess.overallScore !== null && (
                          <strong style={{ marginRight: '0.65rem', color: 'var(--cl-forest)' }}>
                            {sess.overallScore}%
                          </strong>
                        )}
                        <button
                          type="button"
                          className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm"
                          onClick={() => navigate(`/interview-studio/${sess.sessionId}`)}
                        >
                          <span>{isDone ? 'View Report' : 'Resume'}</span>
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
