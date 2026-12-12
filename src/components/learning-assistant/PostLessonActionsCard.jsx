import { ArrowRight, BookOpen, Code2, Compass, Mic, Sparkles, X } from 'lucide-react'

/**
 * Post-Lesson Practice Action Bar shown cleanly inside the AI Learning Assistant
 * after completing a lesson/topic. Non-blocking: students may always dismiss and
 * continue their roadmap or chat freely.
 */
export function PostLessonActionsCard({
  skillName,
  topicTitle,
  onQuickPractice,
  onPracticalChallenge,
  onSkillMockInterview,
  onContinueLearning,
  onDismiss,
  busy = false,
}) {
  return (
    <section
      aria-label="Lesson completed next actions"
      style={{
        margin: '0 0 0.75rem',
        padding: '0.95rem 1.1rem',
        borderRadius: '12px',
        background: '#f7faf7',
        border: '1px solid #c9d9cc',
        boxShadow: '0 4px 14px rgba(32, 56, 45, 0.06)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.65rem' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 700, color: '#20382D', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            <Sparkles size={13} color="#C77D5D" />
            <span>Lesson Completed · Next Step</span>
          </div>
          <h3 style={{ margin: '0.15rem 0 0', fontSize: '1rem', fontWeight: 700, color: '#20382D' }}>
            {skillName ? `${skillName} → ` : ''}
            {topicTitle || 'Current Lesson'}
          </h3>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: '#5c665f' }}>
            Test what you just learned, try a practical code exercise, or skip ahead cleanly along your roadmap.
          </p>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss post-lesson panel"
            style={{
              background: 'none',
              border: 'none',
              color: '#777b75',
              cursor: 'pointer',
              padding: '0.2rem',
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm"
          onClick={onQuickPractice}
          disabled={busy}
        >
          <BookOpen size={13} />
          <span>Quick Practice</span>
        </button>

        <button
          type="button"
          className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
          onClick={onPracticalChallenge}
          disabled={busy}
        >
          <Code2 size={13} />
          <span>Practical Challenge</span>
        </button>

        <button
          type="button"
          className="cl-ui-btn cl-ui-btn--terracotta cl-ui-btn--sm"
          onClick={onSkillMockInterview}
          disabled={busy}
        >
          <Mic size={13} />
          <span>Skill Mock Interview</span>
        </button>

        <button
          type="button"
          className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
          onClick={onContinueLearning}
          disabled={busy}
        >
          <Compass size={13} />
          <span>Continue Learning</span>
          <ArrowRight size={13} />
        </button>
      </div>
    </section>
  )
}
