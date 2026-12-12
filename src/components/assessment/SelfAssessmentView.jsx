import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  PauseCircle,
  Sparkles,
} from 'lucide-react'

/**
 * Progressive 5-Question Skill Onboarding Flow (no technical exam).
 * Presents one focused question at a time with step progress, backward state retention,
 * optional skipping, draft persistence, and a clean review card before generating the roadmap.
 */
export function SelfAssessmentView({
  skillName,
  roleTitle,
  initialValues = {},
  isUpdatingPreferences = false,
  submitting = false,
  onCompleteOnboarding,
  onDraftChange,
  onCancelUpdate = null,
  onPostpone,
}) {
  const [stepIndex, setStepIndex] = useState(0) // 0..4 = 5 questions, 5 = Review & Submit
  const [answers, setAnswers] = useState(() => ({
    familiarity: initialValues?.familiarity || '',
    projectExperience: initialValues?.projectExperience || '',
    primaryObjective: initialValues?.primaryObjective || '',
    dailyTime: initialValues?.dailyTime || '',
    preferredDirection: initialValues?.preferredDirection || '',
  }))

  const questions = useMemo(
    () => [
      {
        key: 'familiarity',
        shortLabel: 'Experience',
        question: `How familiar are you with ${skillName}?`,
        helper: 'This sets your starting depth so you never repeat material you already know.',
        options: [
          { value: 'beginner', label: 'Complete beginner.', hint: 'Starting from first principles' },
          { value: 'basics', label: 'I know the basics.', hint: 'Familiar with core syntax and concepts' },
          { value: 'small_apps', label: 'I can build small applications.', hint: 'Ready for stronger architecture' },
          { value: 'advanced', label: 'I am comfortable with advanced concepts.', hint: 'Focus on internals, scale, and edge cases' },
        ],
      },
      {
        key: 'projectExperience',
        shortLabel: 'Projects',
        question: `Have you built any projects using ${skillName}?`,
        helper: 'Helps calibrate how hands-on and project-heavy your milestones should be.',
        options: [
          { value: 'none', label: 'No projects yet.', hint: 'Include guided starter builds' },
          { value: 'practice', label: 'Small practice projects.', hint: 'Ready for structured mini-apps' },
          { value: 'college_personal', label: 'College or personal projects.', hint: 'Focus on clean patterns & refactoring' },
          { value: 'production', label: 'Real-world or production-level projects.', hint: 'Focus on system trade-offs & senior patterns' },
        ],
      },
      {
        key: 'primaryObjective',
        shortLabel: 'Objective',
        question: 'What is your primary learning objective?',
        helper: 'Shapes the sequence of stages and capstone deliverables in your roadmap.',
        options: [
          { value: 'from_scratch', label: `Learn ${skillName} from scratch.`, hint: 'Step-by-step comprehensive track' },
          { value: 'strengthen_fundamentals', label: 'Strengthen my fundamentals.', hint: 'Deep mental models & edge cases' },
          { value: 'build_projects', label: 'Build real-world projects.', hint: 'Applied architecture & portfolio work' },
          { value: 'interview_prep', label: 'Prepare for technical interviews.', hint: 'High-yield interview topics & trade-offs' },
          { value: 'master_advanced', label: `Master advanced ${skillName} concepts.`, hint: 'Internals, performance, and design' },
        ],
      },
      {
        key: 'dailyTime',
        shortLabel: 'Daily Pace',
        question: 'How much time can you dedicate daily?',
        helper: 'Calibrates topic sizing and estimated stage timelines.',
        options: [
          { value: '30m', label: '30 minutes daily.', hint: 'Compact daily lessons' },
          { value: '1h', label: '1 hour daily.', hint: 'Balanced concept + code routine' },
          { value: '2h', label: '2 hours daily.', hint: 'Accelerated deep practice' },
          { value: '2h_plus', label: 'More than 2 hours daily.', hint: 'Intensive sprint track' },
        ],
      },
      {
        key: 'preferredDirection',
        shortLabel: 'Style',
        question: 'What is your preferred learning direction?',
        helper: 'Guides how your AI Mentor teaches each concept in chat.',
        options: [
          { value: 'concepts_first', label: 'Core concepts & mental models first.', hint: 'Clear intuition before code' },
          { value: 'examples_first', label: 'Practical examples & annotated code.', hint: 'Learn directly from working snippets' },
          { value: 'project_driven', label: 'Hands-on mini-projects while learning.', hint: 'Apply every topic immediately' },
          { value: 'interview_focused', label: 'Real-world trade-offs & interview prep.', hint: 'Engineering decisions & follow-ups' },
        ],
      },
    ],
    [skillName],
  )

  const totalSteps = questions.length + 1 // 5 questions + review
  const isReviewStep = stepIndex === questions.length
  const activeQ = !isReviewStep ? questions[stepIndex] : null
  const progressPercent = Math.round(((stepIndex + 1) / totalSteps) * 100)

  const handleSelectOption = (qKey, value) => {
    const nextVal = answers[qKey] === value ? '' : value
    const updated = { ...answers, [qKey]: nextVal }
    setAnswers(updated)
    if (onDraftChange) {
      onDraftChange({
        familiarity: updated.familiarity || null,
        projectExperience: updated.projectExperience || null,
        primaryObjective: updated.primaryObjective || null,
        dailyTime: updated.dailyTime || null,
        preferredDirection: updated.preferredDirection || null,
      })
    }
  }

  const handleSubmitFinal = (e) => {
    e?.preventDefault()
    onCompleteOnboarding({
      familiarity: answers.familiarity || null,
      projectExperience: answers.projectExperience || null,
      primaryObjective: answers.primaryObjective || null,
      dailyTime: answers.dailyTime || null,
      preferredDirection: answers.preferredDirection || null,
    })
  }

  const resolveOptionLabel = (q, val) => {
    if (!val) return 'Flexible / Not specified'
    const match = q.options.find((o) => o.value === val)
    return match ? match.label : val
  }

  return (
    <section className="sa-card cl-onb-card" aria-label="Personalized Learning Onboarding">
      {/* Header & Progress */}
      <div className="cl-onb-head">
        <div className="sa-badge-row">
          <span className="cl-ui-badge">
            <Compass size={12} />
            <span>{roleTitle}</span>
          </span>
          <span className="cl-ui-badge cl-ui-badge--terracotta">
            <Sparkles size={12} />
            <span>{isUpdatingPreferences ? `Updating ${skillName} Preferences` : `Personalizing ${skillName}`}</span>
          </span>
        </div>

        <div className="cl-onb-step-row">
          <span className="cl-onb-step-label">
            {isReviewStep
              ? 'Final Step · Review Your Preferences'
              : `Preference ${stepIndex + 1} of ${questions.length} (Optional)`}
          </span>
          <span className="cl-onb-step-pct">{progressPercent}%</span>
        </div>

        <div className="cl-ui-progress-track" style={{ marginBottom: '1rem' }}>
          <div className="cl-ui-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>

        {/* Clickable Step Breadcrumbs */}
        <div className="cl-onb-pills" role="tablist" aria-label="Onboarding steps">
          {questions.map((q, idx) => {
            const answered = Boolean(answers[q.key])
            const active = stepIndex === idx
            return (
              <button
                key={q.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`cl-onb-pill ${active ? 'is-active' : ''} ${answered ? 'is-answered' : ''}`}
                onClick={() => setStepIndex(idx)}
              >
                {answered && <Check size={11} />}
                <span>{idx + 1}. {q.shortLabel}</span>
              </button>
            )
          })}
          <button
            type="button"
            role="tab"
            aria-selected={isReviewStep}
            className={`cl-onb-pill ${isReviewStep ? 'is-active' : ''}`}
            onClick={() => setStepIndex(questions.length)}
          >
            <span>Review</span>
          </button>
        </div>
      </div>

      {/* Question Body OR Review Step */}
      <form onSubmit={handleSubmitFinal} className="cl-onb-body">
        {!isReviewStep && activeQ ? (
          <div>
            <h1 className="sa-heading">{activeQ.question}</h1>
            <p className="sa-subheading" style={{ marginBottom: '1.25rem' }}>
              {activeQ.helper}
            </p>

            <div className="cl-onb-options">
              {activeQ.options.map((opt) => {
                const selected = answers[activeQ.key] === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`cl-onb-option ${selected ? 'is-selected' : ''}`}
                    onClick={() => handleSelectOption(activeQ.key, opt.value)}
                    aria-pressed={selected}
                  >
                    <div className="cl-onb-option__radio" aria-hidden="true">
                      {selected && <Check size={12} strokeWidth={3} />}
                    </div>
                    <div>
                      <div className="cl-onb-option__label">{opt.label}</div>
                      {opt.hint && <div className="cl-onb-option__hint">{opt.hint}</div>}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <div>
            <h1 className="sa-heading">Review your {skillName} preferences</h1>
            <p className="sa-subheading" style={{ marginBottom: '1.25rem' }}>
              {isUpdatingPreferences
                ? 'Submitting will regenerate a tailored roadmap while preserving compatible completed topics.'
                : 'CareerLaunch will use these preferences to build your personalized roadmap — no technical exam required.'}
            </p>

            <div className="cl-onb-review-list">
              {questions.map((q, idx) => (
                <div key={q.key} className="cl-onb-review-item">
                  <div>
                    <div className="cl-onb-review-item__q">{idx + 1}. {q.shortLabel}</div>
                    <div className="cl-onb-review-item__a">{resolveOptionLabel(q, answers[q.key])}</div>
                  </div>
                  <button
                    type="button"
                    className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                    onClick={() => setStepIndex(idx)}
                    disabled={submitting}
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="cl-onb-footer">
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            {stepIndex > 0 ? (
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--secondary"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                disabled={submitting}
              >
                <ArrowLeft size={15} />
                <span>Previous</span>
              </button>
            ) : onCancelUpdate ? (
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--secondary"
                onClick={onCancelUpdate}
                disabled={submitting}
              >
                <ArrowLeft size={15} />
                <span>Back to Journey</span>
              </button>
            ) : (
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--secondary"
                onClick={onPostpone}
                disabled={submitting}
              >
                <PauseCircle size={15} />
                <span>Skip &amp; Open AI Mentor</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            {!isReviewStep ? (
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--primary"
                onClick={() => setStepIndex((prev) => Math.min(questions.length, prev + 1))}
                disabled={submitting}
              >
                <span>{stepIndex === questions.length - 1 ? 'Review Answers' : 'Next'}</span>
                <ArrowRight size={15} />
              </button>
            ) : (
              <button
                type="submit"
                className="cl-ui-btn cl-ui-btn--primary"
                disabled={submitting}
              >
                <CheckCircle2 size={16} />
                <span>
                  {submitting
                    ? isUpdatingPreferences
                      ? 'Updating Roadmap...'
                      : 'Building Personalized Roadmap...'
                    : isUpdatingPreferences
                      ? 'Update My Roadmap'
                      : 'Generate My Learning Roadmap'}
                </span>
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  )
}
