import { useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Code2,
  FlaskConical,
  ListChecks,
  PauseCircle,
  Send,
  X,
} from 'lucide-react'
import { CodeBlock } from '@/components/learning-assistant/MarkdownRenderer'

const QUESTION_TYPE_LABELS = {
  mcq: 'Multiple Choice',
  multi_select: 'Multiple Select',
  true_false: 'True / False',
  predict_output: 'Predict Output',
  identify_bug: 'Identify Bug',
  code_interpretation: 'Code Interpretation',
  concept_understanding: 'Concept Check',
  scenario: 'Applied Scenario',
  fix_bug: 'Fix the Bug',
  complete_code: 'Complete Code',
  identify_incorrect: 'Spot Incorrect Code',
  choose_implementation: 'Choose Implementation',
  build_component_or_function: 'Build Implementation',
  explain_snippet: 'Explain Code',
  identify_performance_issue: 'Performance Diagnosis',
}

/**
 * Interactive Split Practice & Practical Challenge Workspace.
 * Supports objective (MCQ, Multi-Select, True/False), code-reading,
 * and Practical Challenges (with starter code & explicit test cases — without fake code execution).
 */
export function DiagnosticQuizView({
  assessment,
  answers,
  codeAnswers = {},
  onAnswerChange,
  onCodeChange = null,
  currentIndex,
  onNavigate,
  savingAnswer,
  submitting,
  onSubmitAssessment,
  onPostpone = null,
}) {
  const [markedIds, setMarkedIds] = useState(() => new Set())
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const questions = assessment?.questions || []
  const total = questions.length
  const question = questions[currentIndex]

  if (!question) {
    return (
      <div className="cl-ui-card">
        <p style={{ margin: 0, color: 'var(--cl-muted)' }}>
          No practice questions are loaded for this topic yet.
        </p>
      </div>
    )
  }

  const currentAnswer = answers[question.questionId]
  const currentCode = codeAnswers?.[question.questionId] ?? question.studentCode ?? question.starterCode ?? ''
  const isMultiSelect = question.questionType === 'multi_select'
  const hasOptions = Array.isArray(question.options) && question.options.length >= 2
  const isCodingPractical = [
    'fix_bug',
    'complete_code',
    'build_component_or_function',
    'identify_performance_issue',
  ].includes(question.questionType)

  const isAnswered = (q) => {
    const val = answers[q.questionId]
    const codeVal = codeAnswers?.[q.questionId]
    if (q.questionType === 'multi_select') {
      return Array.isArray(val) && val.length > 0
    }
    if (q.options && q.options.length >= 2) {
      return val !== null && val !== undefined && val !== ''
    }
    return (
      (typeof val === 'string' && val.trim().length > 0) ||
      (typeof codeVal === 'string' && codeVal.trim().length > 0 && codeVal.trim() !== (q.starterCode || '').trim())
    )
  }

  const answeredCount = questions.filter(isAnswered).length
  const unansweredCount = total - answeredCount
  const markedCount = questions.filter((q) => markedIds.has(q.questionId)).length
  const progressPct = Math.round((answeredCount / Math.max(1, total)) * 100)
  const isMarked = markedIds.has(question.questionId)

  const toggleMultiOption = (idx) => {
    const existing = Array.isArray(currentAnswer) ? currentAnswer : []
    const next = existing.includes(idx)
      ? existing.filter((i) => i !== idx)
      : [...existing, idx].sort((a, b) => a - b)
    onAnswerChange(question.questionId, next)
  }

  const toggleMarkForReview = () => {
    setMarkedIds((prev) => {
      const next = new Set(prev)
      if (next.has(question.questionId)) next.delete(question.questionId)
      else next.add(question.questionId)
      return next
    })
  }

  const handleRequestSubmit = () => {
    if (submitting) return
    setShowSubmitConfirm(true)
  }

  const handleConfirmSubmit = () => {
    if (submitting) return
    setShowSubmitConfirm(false)
    onSubmitAssessment()
  }

  return (
    <div className="cl-quiz-layout">
      <section className="cl-ui-card cl-quiz-main" aria-label="Active Practice Question">
        {assessment?.isSimulated && (
          <div
            className="cl-ui-badge cl-ui-badge--terracotta"
            style={{ marginBottom: '0.8rem', alignSelf: 'flex-start' }}
          >
            Simulated Offline Practice Mode (GROQ_API_KEY not configured)
          </div>
        )}

        <div className="cl-quiz-main__top">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span className="cl-ui-badge">
              Question {currentIndex + 1} of {total}
            </span>
            {(question.topicAssociation || question.concept) && (
              <span className="cl-ui-badge cl-ui-badge--neutral">
                {question.topicAssociation || question.concept}
              </span>
            )}
            <span className="cl-ui-badge cl-ui-badge--terracotta">
              {QUESTION_TYPE_LABELS[question.questionType] || question.questionType}
            </span>
            {question.difficulty && (
              <span className="cl-ui-badge cl-ui-badge--neutral" style={{ textTransform: 'capitalize' }}>
                {question.difficulty}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              className={`cl-ui-btn cl-ui-btn--sm ${
                isMarked ? 'cl-ui-btn--terracotta' : 'cl-ui-btn--secondary'
              }`}
              onClick={toggleMarkForReview}
            >
              <Bookmark size={13} />
              <span>{isMarked ? 'Marked' : 'Mark Review'}</span>
            </button>

            <button
              type="button"
              className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm cl-quiz-mobile-nav-btn"
              onClick={() => setMobileNavOpen(true)}
            >
              <ListChecks size={14} />
              <span>Navigator ({answeredCount}/{total})</span>
            </button>
          </div>
        </div>

        <h2 className="cl-quiz-prompt">{question.prompt}</h2>

        {question.codeSnippet && (
          <div style={{ marginBottom: '1.1rem' }}>
            <CodeBlock
              language={question.codeLanguage || 'javascript'}
              code={question.codeSnippet}
            />
          </div>
        )}

        {/* Test Cases for Practical Challenges */}
        {Array.isArray(question.testCases) && question.testCases.length > 0 && (
          <div
            style={{
              marginBottom: '1rem',
              padding: '0.85rem 1rem',
              borderRadius: '10px',
              background: '#f7faf7',
              border: '1px solid var(--cl-sage-border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.84rem', marginBottom: '0.45rem', color: 'var(--cl-forest)' }}>
              <FlaskConical size={14} />
              <span>Expected Test Cases &amp; Behavior</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.82rem', color: 'var(--cl-body)' }}>
              {question.testCases.map((tc, tIdx) => (
                <div key={tIdx}>
                  <strong>{tc.label || `Case ${tIdx + 1}`}:</strong> Input: <code>{tc.input}</code> {'->'} Expected: <code>{tc.expectedOutput}</code>
                </div>
              ))}
            </div>
          </div>
        )}

        {hasOptions ? (
          <div
            className="cl-onb-options"
            role={isMultiSelect ? 'group' : 'radiogroup'}
            aria-label={isMultiSelect ? 'Multiple select options' : 'Answer options'}
          >
            {isMultiSelect && (
              <div style={{ fontSize: '0.8rem', color: 'var(--cl-muted)', marginBottom: '0.2rem' }}>
                Select all applicable options:
              </div>
            )}
            {question.options.map((opt, idx) => {
              const selected = isMultiSelect
                ? Array.isArray(currentAnswer) && currentAnswer.includes(idx)
                : currentAnswer === idx
              return (
                <button
                  key={idx}
                  type="button"
                  role={isMultiSelect ? 'checkbox' : 'radio'}
                  aria-checked={selected}
                  className={`cl-onb-option ${selected ? 'is-selected' : ''}`}
                  onClick={() =>
                    isMultiSelect ? toggleMultiOption(idx) : onAnswerChange(question.questionId, idx)
                  }
                >
                  <div className="cl-onb-option__radio" aria-hidden="true">
                    {selected && <CheckCircle2 size={13} />}
                  </div>
                  <span className="cl-onb-option__label">{opt}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {onCodeChange && (isCodingPractical || question.starterCode) && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <label
                    htmlFor={`q-code-${question.questionId}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', fontWeight: 700, color: 'var(--cl-forest)' }}
                  >
                    <Code2 size={14} />
                    <span>Code Solution ({question.codeLanguage || 'javascript'})</span>
                  </label>
                  <span style={{ fontSize: '0.75rem', color: 'var(--cl-muted)' }}>
                    Evaluated by AI &amp; rubric (no live runtime execution sandbox)
                  </span>
                </div>
                <textarea
                  id={`q-code-${question.questionId}`}
                  className="cl-quiz-editor"
                  style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', fontSize: '0.85rem' }}
                  rows={8}
                  placeholder="// Write or modify code to solve the challenge..."
                  value={currentCode}
                  onChange={(e) => onCodeChange(question.questionId, e.target.value)}
                />
              </div>
            )}

            <div>
              <label
                htmlFor={`q-editor-${question.questionId}`}
                style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--cl-muted)', marginBottom: '0.4rem' }}
              >
                {isCodingPractical
                  ? 'Explain your fix / reasoning:'
                  : 'Write your technical answer or explanation:'}
              </label>
              <textarea
                id={`q-editor-${question.questionId}`}
                className="cl-quiz-editor"
                rows={isCodingPractical ? 3 : 5}
                placeholder="Explain your reasoning clearly, mentioning edge cases if relevant..."
                value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                onChange={(e) => onAnswerChange(question.questionId, e.target.value)}
              />
            </div>
          </div>
        )}

        {showSubmitConfirm && (
          <div className="cl-quiz-confirm-box" role="alertdialog" aria-label="Confirm submission">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.45rem' }}>
              <AlertCircle size={16} color="#C77D5D" />
              <strong>
                {unansweredCount > 0
                  ? `${unansweredCount} question(s) are still unanswered.`
                  : 'Ready to submit your practice attempt?'}
              </strong>
            </div>
            <p style={{ margin: '0 0 0.75rem', fontSize: '0.84rem', color: 'var(--cl-body)' }}>
              Once submitted, your answers will be checked against test cases and rubric criteria with detailed concept explanations.
            </p>
            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm"
                onClick={handleConfirmSubmit}
                disabled={submitting}
              >
                <Send size={13} />
                <span>{submitting ? 'Evaluating Answers...' : 'Confirm & Submit'}</span>
              </button>
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                onClick={() => setShowSubmitConfirm(false)}
                disabled={submitting}
              >
                Continue Reviewing
              </button>
            </div>
          </div>
        )}

        <div className="cl-quiz-footer">
          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="cl-ui-btn cl-ui-btn--secondary"
              onClick={() => onNavigate(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0 || submitting}
            >
              <ArrowLeft size={14} />
              <span>Previous</span>
            </button>
            {onPostpone && (
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--secondary"
                onClick={onPostpone}
                disabled={submitting}
              >
                <PauseCircle size={14} />
                <span>Exit Practice</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            {currentIndex < total - 1 ? (
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--primary"
                onClick={() => onNavigate(currentIndex + 1)}
                disabled={submitting}
              >
                <span>{savingAnswer ? 'Saving...' : 'Save & Next'}</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                className="cl-ui-btn cl-ui-btn--primary"
                onClick={handleRequestSubmit}
                disabled={submitting}
              >
                <Send size={14} />
                <span>{submitting ? 'Submitting...' : 'Submit Practice'}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <aside
        className={`cl-ui-card cl-quiz-side ${mobileNavOpen ? 'is-mobile-open' : ''}`}
        aria-label="Question Navigator"
      >
        <div className="cl-quiz-side__head">
          <div>
            <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: 'var(--cl-forest)' }}>
              Question Navigator
            </h3>
            <span style={{ fontSize: '0.76rem', color: 'var(--cl-muted)' }}>
              {answeredCount} of {total} answered {savingAnswer ? '· Saving...' : ''}
            </span>
          </div>

          <button
            type="button"
            className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm cl-quiz-mobile-close"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close question navigator"
          >
            <X size={14} />
          </button>
        </div>

        <div className="cl-ui-progress-track" style={{ margin: '0.75rem 0 1rem' }}>
          <div className="cl-ui-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="cl-quiz-nav-grid">
          {questions.map((q, idx) => {
            const answered = isAnswered(q)
            const marked = markedIds.has(q.questionId)
            const active = idx === currentIndex
            return (
              <button
                key={q.questionId}
                type="button"
                className={`cl-quiz-nav-btn ${active ? 'is-active' : ''} ${
                  answered ? 'is-answered' : ''
                } ${marked ? 'is-marked' : ''}`}
                onClick={() => {
                  onNavigate(idx)
                  setMobileNavOpen(false)
                }}
                aria-label={`Go to question ${idx + 1}`}
              >
                {idx + 1}
              </button>
            )
          })}
        </div>

        <div className="cl-quiz-legend">
          <div>
            <span className="cl-quiz-dot cl-quiz-dot--answered" />
            <span>Answered ({answeredCount})</span>
          </div>
          <div>
            <span className="cl-quiz-dot cl-quiz-dot--unanswered" />
            <span>Unanswered ({unansweredCount})</span>
          </div>
          <div>
            <span className="cl-quiz-dot cl-quiz-dot--marked" />
            <span>Marked for review ({markedCount})</span>
          </div>
        </div>

        <button
          type="button"
          className="cl-ui-btn cl-ui-btn--primary"
          style={{ width: '100%', marginTop: '1rem' }}
          onClick={() => {
            setMobileNavOpen(false)
            handleRequestSubmit()
          }}
          disabled={submitting}
        >
          <Send size={14} />
          <span>{submitting ? 'Submitting...' : 'Finish & View Results'}</span>
        </button>
      </aside>
    </div>
  )
}
