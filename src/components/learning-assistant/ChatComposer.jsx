import { useEffect, useRef } from 'react'
import { Lightbulb, Send, Sparkles, Square, Zap } from 'lucide-react'
import { buildContextualPrompts, getLearningModeMeta } from './learningModes'

/**
 * Shared conversational composer supporting multiline input, Enter-to-send,
 * Shift+Enter newline, Stop generation during streaming, and contextual prompt starters.
 */
export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  sending,
  learningMode,
  roleTitle,
  activeSkills = [],
  variant = 'docked', // 'docked' | 'hero'
  showSuggestions = false,
  textareaRef: externalRef,
}) {
  const internalRef = useRef(null)
  const textareaRef = externalRef || internalRef
  const modeMeta = getLearningModeMeta(learningMode)

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    const maxHeight = variant === 'hero' ? 180 : 140
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`
  }, [value, variant, textareaRef])

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!sending && value.trim()) {
        onSend()
      }
    }
  }

  const contextualPrompts = showSuggestions
    ? buildContextualPrompts({ modeId: learningMode, roleTitle, skills: activeSkills })
    : []

  const isHero = variant === 'hero'

  return (
    <div className={isHero ? 'cl-hero-composer-wrap' : 'cl-composer-dock'}>
      <div className={isHero ? 'cl-hero-card' : 'cl-composer-box'}>
        {showSuggestions && contextualPrompts.length > 0 && !sending && !value.trim() && (
          <div className="cl-composer-suggestions" aria-label="Contextual prompt suggestions">
            {contextualPrompts.map((promptText, idx) => (
              <button
                key={idx}
                type="button"
                className="cl-composer-suggestion-pill"
                onClick={() => onSend(promptText)}
              >
                <Sparkles size={11} />
                <span>{promptText}</span>
              </button>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          className={isHero ? 'cl-hero-textarea' : 'cl-composer-textarea'}
          placeholder={modeMeta.placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={isHero ? 2 : 1}
          disabled={sending}
          autoFocus={isHero}
          aria-label="Message your AI mentor"
        />

        <div className={isHero ? 'cl-hero-card__footer' : 'cl-composer-footer'}>
          <div className="cl-composer-meta-left">
            <span className="cl-model-indicator cl-model-indicator--subtle" title="Active Groq reasoning model">
              <Zap size={11} color="var(--color-terracotta)" />
              <span>Groq 120B</span>
            </span>
            <span className="cl-composer-mode-pill" title={modeMeta.shortDesc}>
              {modeMeta.label} mode
            </span>
            <span className="cl-composer-hint">Enter to send • Shift + Enter for new line</span>
          </div>

          <div className="cl-composer-actions-right">
            {isHero && (
              <button
                type="button"
                className="cl-hero-roadmap-btn"
                title="Generate an 8-stage structured learning roadmap"
                onClick={() =>
                  onSend(
                    `Create a comprehensive ${activeSkills[0]?.name || roleTitle} learning roadmap from scratch for interviews`,
                  )
                }
                disabled={sending}
              >
                <Lightbulb size={13} />
                <span>Roadmap</span>
              </button>
            )}

            {sending ? (
              <button
                type="button"
                className="cl-composer-stop-btn"
                onClick={onStop}
                aria-label="Stop generation"
                title="Stop generating"
              >
                <Square size={12} fill="currentColor" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                className={isHero ? 'cl-hero-send-btn' : 'cl-composer-send-btn'}
                onClick={() => onSend()}
                disabled={!value.trim()}
                aria-label="Send message"
                title="Send message"
              >
                <Send size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
