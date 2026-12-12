import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, MessageSquare } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import {
  completeJourneyOnboarding,
  createLearningConversation,
  fetchAssessmentOverview,
  fetchPersonalizedRoadmap,
  fetchSkillJourney,
  resumeLearningJourney,
  saveJourneyOnboardingDraft,
  startAssistantFromRoadmap,
  startLearningFromTopic,
  startNewLearningJourney,
  updateJourneyPreferences,
  updateRoadmapTopicStatus,
} from '@/lib/api'
import { BrandNavbar } from '@/components/ui/BrandNavbar'
import { BrandErrorBanner, BrandLoadingState } from '@/components/ui/StateFeedback'
import { ReturningJourneyView } from '@/components/assessment/ReturningJourneyView'
import { SelfAssessmentView } from '@/components/assessment/SelfAssessmentView'
import { PersonalizedRoadmapView } from '@/components/assessment/PersonalizedRoadmapView'
import '@/styles/skill-assessment.css'

export function SkillAssessmentPage() {
  const { user, signOut } = useAuth()
  const { roleId: rawRoleId = 'frontend-developer', skillId: routeSkillId, roadmapId: routeRoadmapId } = useParams()
  const navigate = useNavigate()

  const roleId = rawRoleId === 'fullstack-developer' ? 'full-stack-developer' : rawRoleId

  const [overview, setOverview] = useState(null)
  const [selectedSkill, setSelectedSkill] = useState(null)

  // Persistent Journey state
  const [activeJourney, setActiveJourney] = useState(null)
  const [archivedJourneys, setArchivedJourneys] = useState([])
  const [roadmap, setRoadmap] = useState(null)
  const [reconciliation, setReconciliation] = useState(null)

  // 'returning_decision' | 'onboarding' | 'roadmap'
  const [viewMode, setViewMode] = useState('onboarding')
  const [isUpdatingPreferences, setIsUpdatingPreferences] = useState(false)

  // UI & Async states
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [busyAction, setBusyAction] = useState(null)
  const [enteringAssistant, setEnteringAssistant] = useState(false)
  const [busyTopicId, setBusyTopicId] = useState(null)
  const [errorMessage, setErrorMessage] = useState(null)

  const loadJourneyForSkill = useCallback(
    async (skillEntry, forceView = null) => {
      if (!skillEntry) return
      setSelectedSkill(skillEntry)
      setErrorMessage(null)
      setReconciliation(null)

      const jRes = await fetchSkillJourney(roleId, skillEntry.skillId, skillEntry.skillName)
      const activeJ = jRes.activeJourney || null
      setActiveJourney(activeJ)
      setArchivedJourneys(jRes.archivedJourneys || [])

      if (forceView === 'onboarding') {
        setIsUpdatingPreferences(Boolean(activeJ?.activeRoadmapId))
        setRoadmap(activeJ?.roadmap || null)
        setViewMode('onboarding')
        return
      }

      if (activeJ && activeJ.activeRoadmapId && activeJ.roadmap) {
        setRoadmap(activeJ.roadmap)
        if (forceView === 'roadmap') {
          setViewMode('roadmap')
        } else {
          // Returning user detected: always present clean decision interface
          setViewMode('returning_decision')
        }
      } else {
        setRoadmap(null)
        setIsUpdatingPreferences(false)
        setViewMode('onboarding')
      }
    },
    [roleId],
  )

  const initPage = useCallback(async () => {
    try {
      setLoading(true)
      setErrorMessage(null)

      const ov = await fetchAssessmentOverview(roleId)
      setOverview(ov)
      const skills = ov.skills || []

      if (routeRoadmapId) {
        const rmRes = await fetchPersonalizedRoadmap(routeRoadmapId)
        const rm = rmRes.roadmap
        const matchSkill = skills.find((s) => s.skillId === rm.skillId) || {
          skillId: rm.skillId,
          skillName: rm.skillName,
        }
        setSelectedSkill(matchSkill)
        const jRes = await fetchSkillJourney(roleId, matchSkill.skillId, matchSkill.skillName)
        setActiveJourney(jRes.activeJourney || null)
        setArchivedJourneys(jRes.archivedJourneys || [])
        setRoadmap(rm)
        setViewMode('roadmap')
        return
      }

      const target =
        (routeSkillId && skills.find((s) => s.skillId === routeSkillId)) || skills[0] || null
      if (target) {
        await loadJourneyForSkill(target)
      }
    } catch (err) {
      console.error('[SkillAssessmentPage] init error:', err)
      setErrorMessage(err.message || 'Failed to load learning journey workspace.')
    } finally {
      setLoading(false)
    }
  }, [roleId, routeRoadmapId, routeSkillId, loadJourneyForSkill])

  useEffect(() => {
    initPage()
  }, [initPage])

  const handleSelectSkillTab = async (skillEntry) => {
    if (submitting || busyAction) return
    try {
      setLoading(true)
      await loadJourneyForSkill(skillEntry)
      navigate(`/interview-preparation/${roleId}/assessment/${skillEntry.skillId}`, {
        replace: true,
      })
    } catch (err) {
      setErrorMessage(err.message || 'Failed to switch technology.')
    } finally {
      setLoading(false)
    }
  }

  // Returning User Action 1: Continue Learning (restores roadmap & progress cleanly)
  const handleContinueExistingJourney = async () => {
    if (!activeJourney?.journeyId || busyAction) return
    try {
      setBusyAction('resume')
      setErrorMessage(null)
      const res = await resumeLearningJourney(activeJourney.journeyId)
      if (res?.journey) setActiveJourney(res.journey)
      if (res?.roadmap) {
        setRoadmap(res.roadmap)
        setViewMode('roadmap')
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to resume learning journey.')
    } finally {
      setBusyAction(null)
    }
  }

  const handleContinueMentorFromReturning = async () => {
    if (!activeJourney?.journeyId || busyAction) return
    try {
      setBusyAction('resume')
      const res = await resumeLearningJourney(activeJourney.journeyId)
      if (res?.sessionId) {
        navigate(`/interview-preparation/${roleId}/assistant/${res.sessionId}`)
      } else if (res?.roadmap?.roadmapId) {
        const assistRes = await startAssistantFromRoadmap(res.roadmap.roadmapId)
        if (assistRes?.sessionId) {
          navigate(`/interview-preparation/${roleId}/assistant/${assistRes.sessionId}`, {
            state: { autoInitiate: true },
          })
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to open AI Mentor chat.')
    } finally {
      setBusyAction(null)
    }
  }

  // Returning User Action 2: Update Preferences (opens progressive onboarding prefilled with saved answers)
  const handleOpenUpdatePreferences = () => {
    setErrorMessage(null)
    setReconciliation(null)
    setIsUpdatingPreferences(true)
    setViewMode('onboarding')
  }

  // Returning User Action 3: Start New Journey (archives prior journey cleanly; blank onboarding)
  const handleStartNewJourney = async () => {
    if (!selectedSkill || busyAction) return
    try {
      setBusyAction('start_new')
      setErrorMessage(null)
      setReconciliation(null)
      const res = await startNewLearningJourney({
        roleId,
        skillId: selectedSkill.skillId,
        skillName: selectedSkill.skillName,
        archiveExisting: true,
      })
      setActiveJourney(res.journey)
      setRoadmap(null)
      setIsUpdatingPreferences(false)
      const refreshed = await fetchSkillJourney(roleId, selectedSkill.skillId, selectedSkill.skillName)
      setArchivedJourneys(refreshed.archivedJourneys || [])
      setViewMode('onboarding')
    } catch (err) {
      setErrorMessage(err.message || 'Failed to start a new journey.')
    } finally {
      setBusyAction(null)
    }
  }

  const handleRestoreArchivedJourney = async (journeyId) => {
    if (!journeyId || busyAction) return
    try {
      setBusyAction('restore')
      setErrorMessage(null)
      const res = await resumeLearningJourney(journeyId)
      setActiveJourney(res.journey)
      if (res.roadmap) {
        setRoadmap(res.roadmap)
        setViewMode('roadmap')
      }
      if (selectedSkill) {
        const refreshed = await fetchSkillJourney(roleId, selectedSkill.skillId, selectedSkill.skillName)
        setArchivedJourneys(refreshed.archivedJourneys || [])
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to restore archived journey.')
    } finally {
      setBusyAction(null)
    }
  }

  // Save draft answers while stepping through onboarding
  const handleDraftChange = (draftValues) => {
    if (activeJourney?.journeyId && !isUpdatingPreferences) {
      saveJourneyOnboardingDraft(activeJourney.journeyId, draftValues).catch(() => {})
    }
  }

  // Submit Onboarding (either initial complete-onboarding OR update-preferences with reconciliation)
  const handleCompleteOnboarding = async (selfValues) => {
    if (!selectedSkill || submitting) return
    try {
      setSubmitting(true)
      setErrorMessage(null)

      if (isUpdatingPreferences && activeJourney?.journeyId) {
        const res = await updateJourneyPreferences(activeJourney.journeyId, selfValues)
        setActiveJourney(res.journey)
        setRoadmap(res.roadmap)
        setReconciliation(res.reconciliation || null)
        setIsUpdatingPreferences(false)
        setViewMode('roadmap')
      } else {
        const res = await completeJourneyOnboarding({
          journeyId: activeJourney?.journeyId || null,
          roleId,
          skillId: selectedSkill.skillId,
          skillName: selectedSkill.skillName,
          ...selfValues,
        })
        setActiveJourney(res.journey)
        setRoadmap(res.roadmap)
        setReconciliation(null)
        setViewMode('roadmap')
      }

      const refreshedOv = await fetchAssessmentOverview(roleId)
      setOverview(refreshedOv)
    } catch (err) {
      console.error('[SkillAssessmentPage] submit onboarding error:', err)
      setErrorMessage(
        err.message ||
          'Could not generate your roadmap right now. Your preferences are kept intact — please retry.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleEnterAssistant = async () => {
    if (!roadmap?.roadmapId || enteringAssistant) return
    try {
      setEnteringAssistant(true)
      setErrorMessage(null)
      if (activeJourney?.activeSessionId) {
        navigate(`/interview-preparation/${roleId}/assistant/${activeJourney.activeSessionId}`)
        return
      }
      const res = await startAssistantFromRoadmap(roadmap.roadmapId)
      if (res?.sessionId) {
        navigate(`/interview-preparation/${roleId}/assistant/${res.sessionId}`, {
          state: { autoInitiate: true, topicTitle: res.topicTitle },
        })
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to launch AI Learning Assistant.')
    } finally {
      setEnteringAssistant(false)
    }
  }

  const handleStartLearningTopic = async (topicId) => {
    if (!roadmap?.roadmapId || busyTopicId) return
    try {
      setBusyTopicId(topicId)
      const res = await startLearningFromTopic(roadmap.roadmapId, topicId)
      if (res?.sessionId) {
        navigate(`/interview-preparation/${roleId}/assistant/${res.sessionId}`, {
          state: { autoInitiate: true, topicTitle: res.topicTitle },
        })
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to start topic in AI Mentor.')
    } finally {
      setBusyTopicId(null)
    }
  }

  const handleUpdateTopicStatus = async (topicId, status, confirmPracticed = false) => {
    if (!roadmap?.roadmapId || busyTopicId) return
    try {
      setBusyTopicId(topicId)
      const res = await updateRoadmapTopicStatus(
        roadmap.roadmapId,
        topicId,
        status,
        confirmPracticed,
      )
      if (res?.roadmap) {
        setRoadmap(res.roadmap)
        if (selectedSkill) {
          const jRes = await fetchSkillJourney(roleId, selectedSkill.skillId, selectedSkill.skillName)
          setActiveJourney(jRes.activeJourney || null)
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update topic completion.')
    } finally {
      setBusyTopicId(null)
    }
  }

  const handlePostpone = async () => {
    try {
      const convRes = await createLearningConversation(roleId)
      if (convRes?.conversation?.sessionId) {
        navigate(`/interview-preparation/${roleId}/assistant/${convRes.conversation.sessionId}`)
      } else {
        navigate(`/interview-preparation/${roleId}/assistant`)
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not open AI Mentor.')
    }
  }

  const handleOpenMentorDirectly = async () => {
    try {
      if (activeJourney?.activeSessionId) {
        navigate(`/interview-preparation/${roleId}/assistant/${activeJourney.activeSessionId}`)
        return
      }
      const convRes = await createLearningConversation(roleId)
      if (convRes?.conversation?.sessionId) {
        navigate(`/interview-preparation/${roleId}/assistant/${convRes.conversation.sessionId}`)
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not open AI Mentor.')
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

  const roleTitle = overview?.roleTitle || 'Frontend Developer'
  const skills = overview?.skills || []
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Student'
  const userInitials = displayName.slice(0, 2).toUpperCase()

  return (
    <div className="cl-ui-shell">
      <BrandNavbar
        activeKey="prep"
        displayName={displayName}
        subtitle={roleTitle}
        userInitials={userInitials}
        userEmail={user?.email || ''}
        rightSlot={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Link
              to={`/interview-preparation/${roleId}/skills`}
              className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
            >
              <ArrowLeft size={13} />
              <span>Skills</span>
            </Link>
            <button
              type="button"
              className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm"
              onClick={handleOpenMentorDirectly}
            >
              <MessageSquare size={13} />
              <span>AI Mentor</span>
              <ArrowRight size={12} />
            </button>
          </div>
        }
        onSignOut={handleSignOut}
      />

      <main className="cl-ui-container cl-ui-container--narrow">
        {/* Multi-Skill Selector Bar */}
        {skills.length > 0 && (
          <div className="sa-skills-bar" role="navigation" aria-label="Selected technologies">
            {skills.map((sk) => {
              const isSelected = selectedSkill?.skillId === sk.skillId
              const hasRm = Boolean(sk.roadmapId)
              return (
                <button
                  key={sk.skillId}
                  type="button"
                  className={`sa-skill-tab ${isSelected ? 'sa-skill-tab--active' : ''}`}
                  onClick={() => handleSelectSkillTab(sk)}
                >
                  <span className="sa-skill-tab__name">{sk.skillName}</span>
                  <span
                    className={`sa-skill-tab__status ${
                      hasRm ? 'sa-skill-tab__status--done' : 'sa-skill-tab__status--unassessed'
                    }`}
                  >
                    {hasRm ? `${sk.roadmapProgress || 0}% · Active` : 'Setup'}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        <BrandErrorBanner message={errorMessage} />

        {loading ? (
          <BrandLoadingState label="Restoring your learning journey..." />
        ) : !selectedSkill ? (
          <div className="cl-ui-card">
            <h1 className="sa-heading">No skills selected yet</h1>
            <p className="sa-subheading" style={{ marginBottom: '1rem' }}>
              Select target technologies for {roleTitle} to begin your learning journey.
            </p>
            <Link to={`/interview-preparation/${roleId}/skills`} className="cl-ui-btn cl-ui-btn--primary">
              Select Technologies
            </Link>
          </div>
        ) : viewMode === 'returning_decision' && activeJourney ? (
          <ReturningJourneyView
            journey={activeJourney}
            archivedJourneys={archivedJourneys}
            busyAction={busyAction}
            onContinueLearning={handleContinueExistingJourney}
            onContinueMentorChat={handleContinueMentorFromReturning}
            onUpdatePreferences={handleOpenUpdatePreferences}
            onStartNewJourney={handleStartNewJourney}
            onRestoreArchivedJourney={handleRestoreArchivedJourney}
          />
        ) : viewMode === 'roadmap' && roadmap ? (
          <PersonalizedRoadmapView
            roadmap={roadmap}
            journey={activeJourney}
            interpretedProfile={activeJourney?.interpretedProfile}
            reconciliation={reconciliation}
            busyTopicId={busyTopicId}
            enteringAssistant={enteringAssistant}
            onEnterAssistant={handleEnterAssistant}
            onStartLearning={handleStartLearningTopic}
            onUpdateTopicStatus={handleUpdateTopicStatus}
            onEditOnboarding={handleOpenUpdatePreferences}
            onStartNewJourney={handleStartNewJourney}
          />
        ) : (
          <SelfAssessmentView
            key={`${selectedSkill.skillId}-${activeJourney?.journeyId || 'new'}-${
              isUpdatingPreferences ? 'edit' : 'fresh'
            }`}
            skillName={selectedSkill.skillName}
            roleTitle={roleTitle}
            initialValues={activeJourney?.onboardingResponses || {}}
            isUpdatingPreferences={isUpdatingPreferences}
            submitting={submitting}
            onCompleteOnboarding={handleCompleteOnboarding}
            onDraftChange={handleDraftChange}
            onCancelUpdate={
              isUpdatingPreferences && activeJourney?.activeRoadmapId
                ? () => {
                    setIsUpdatingPreferences(false)
                    setViewMode(roadmap ? 'roadmap' : 'returning_decision')
                  }
                : null
            }
            onPostpone={handlePostpone}
          />
        )}
      </main>
    </div>
  )
}

export default SkillAssessmentPage
