import { BookOpen, Code2, Compass, Map, Target } from 'lucide-react'
import { ChatComposer } from './ChatComposer'

/**
 * Clean, distraction-free welcome screen for AI Learning Assistant.
 * Keeps greeting concise and puts the composer and 4 real actions front and center.
 */
export function AssistantWelcome({
  roleTitle,
  activeSkills = [],
  profile,
  userDisplayName,
  learningMode,
  onSelectMode,
  inputContent,
  onInputChange,
  onSend,
  onStop,
  sending,
  errorMessage,
  onRetryError,
  textareaRef,
}) {
  const firstName =
    (profile?.fullName || userDisplayName || '').trim().split(/\s+/)[0] || 'there'
  const primarySkill = activeSkills[0]?.name || roleTitle
  const secondarySkill = activeSkills[1]?.name || primarySkill

  const quickActions = [
    {
      id: 'learn',
      title: 'Learn a Concept',
      desc: `Explore ${primarySkill} fundamentals and examples.`,
      icon: BookOpen,
      onClick: () => {
        onSelectMode('learn')
        onSend(`Explain ${primarySkill} core concepts clearly with practical examples.`, 'learn')
      },
    },
    {
      id: 'practice',
      title: 'Practice Coding',
      desc: `Work through a guided ${primarySkill} exercise.`,
      icon: Code2,
      onClick: () => {
        onSelectMode('practice')
        onSend(
          `Give me a practical ${primarySkill} coding exercise with edge cases and hints.`,
          'practice',
        )
      },
    },
    {
      id: 'interview',
      title: 'Interview Questions',
      desc: `Practise ${roleTitle} follow-up questioning.`,
      icon: Target,
      onClick: () => {
        onSelectMode('interview')
        onSend(
          `Ask me a realistic ${roleTitle} question on ${primarySkill} and ${secondarySkill}.`,
          'interview',
        )
      },
    },
    {
      id: 'roadmap',
      title: 'Topic Breakdown',
      desc: `See a structured study plan for ${primarySkill}.`,
      icon: Map,
      onClick: () => {
        onSelectMode('learn')
        onSend(
          `Outline a clear step-by-step study breakdown for ${primarySkill}.`,
          'learn',
        )
      },
    },
  ]

  return (
    <div className="cl-welcome-view">
      <div className="cl-welcome-container">
        <div className="cl-welcome-mentor-id" style={{ marginBottom: '0.6rem' }}>
          <div className="cl-welcome-mentor-orb" aria-hidden="true">
            <Compass size={18} />
          </div>
          <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--color-muted, #6f756e)' }}>
            {roleTitle} Mentor
            {activeSkills.length > 0
              ? ` · ${activeSkills.slice(0, 3).map((s) => s.name).join(', ')}`
              : ''}
          </span>
        </div>

        <h1 className="cl-welcome-title">
          What would you like to learn, <em>{firstName}?</em>
        </h1>

        {errorMessage && (
          <div className="cl-error-banner cl-error-banner--welcome" role="alert">
            <span>{errorMessage}</span>
            {onRetryError && (
              <button type="button" className="cl-error-retry-btn" onClick={onRetryError}>
                Retry
              </button>
            )}
          </div>
        )}

        <ChatComposer
          variant="hero"
          value={inputContent}
          onChange={onInputChange}
          onSend={(text) => onSend(text)}
          onStop={onStop}
          sending={sending}
          learningMode={learningMode}
          roleTitle={roleTitle}
          activeSkills={activeSkills}
          textareaRef={textareaRef}
        />

        <section className="cl-quick-actions" aria-label="Quick starting actions">
          {quickActions.map((action) => {
            const IconComponent = action.icon
            return (
              <button
                key={action.id}
                type="button"
                className="cl-quick-action-card"
                onClick={action.onClick}
                disabled={sending}
              >
                <div className="cl-quick-action-card__icon">
                  <IconComponent size={16} />
                </div>
                <div className="cl-quick-action-card__body">
                  <span className="cl-quick-action-card__title">{action.title}</span>
                  <span className="cl-quick-action-card__desc">{action.desc}</span>
                </div>
              </button>
            )
          })}
        </section>
      </div>
    </div>
  )
}
