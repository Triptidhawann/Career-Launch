import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  Check,
  Copy,
  Edit2,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react'
import { MarkdownRenderer } from './MarkdownRenderer'
import { RoadmapGuide } from './RoadmapGuide'

function formatTimestamp(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/**
 * Conversational thread with smart auto-scroll (does not interrupt reading history),
 * real-time streaming cursor, message timestamps, copy/regenerate/feedback on AI turns,
 * and inline edit + resubmit on user turns.
 */
export function ChatMessageList({
  messages,
  sending,
  streamStatus,
  streamingMessageId,
  errorMessage,
  onRetryError,
  onSendSuggested,
  onCopyMessage,
  onRegenerateMessage,
  onFeedbackMessage,
  onEditAndResubmit,
  expandedMilestones,
  toggleMilestone,
}) {
  const scrollContainerRef = useRef(null)
  const threadEndRef = useRef(null)
  const shouldAutoScrollRef = useRef(true)

  const [showScrollButton, setShowScrollButton] = useState(false)
  const [copiedId, setCopiedId] = useState(null)
  const [editingMsgId, setEditingMsgId] = useState(null)
  const [editingText, setEditingText] = useState('')

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const nearBottom = distanceFromBottom < 96
    shouldAutoScrollRef.current = nearBottom
    setShowScrollButton(!nearBottom)
  }, [])

  const scrollToLatest = useCallback((behavior = 'smooth') => {
    shouldAutoScrollRef.current = true
    setShowScrollButton(false)
    threadEndRef.current?.scrollIntoView({ behavior })
  }, [])

  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      threadEndRef.current?.scrollIntoView({ behavior: sending ? 'auto' : 'smooth' })
    }
  }, [messages, sending])

  const handleCopy = async (msg) => {
    await onCopyMessage(msg)
    setCopiedId(msg.id)
    setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 2000)
  }

  const handleStartEdit = (msg) => {
    setEditingMsgId(msg.id)
    setEditingText(msg.content || '')
  }

  const handleSubmitEdit = async (msgId) => {
    const trimmed = editingText.trim()
    if (!trimmed) return
    setEditingMsgId(null)
    setEditingText('')
    shouldAutoScrollRef.current = true
    await onEditAndResubmit(msgId, trimmed)
  }

  const dedupedMessages = messages.filter((msg, idx) => {
    if (idx === 0) return true
    const prev = messages[idx - 1]
    if (
      msg.role === 'user' &&
      prev.role === 'user' &&
      msg.content?.trim() === prev.content?.trim()
    ) {
      return false
    }
    return true
  })

  return (
    <div className="cl-chat-scroll" ref={scrollContainerRef} onScroll={handleScroll}>
      <div className="cl-chat-thread">
        {dedupedMessages.map((msg) => {
          const isUser = msg.role === 'user'
          const timestamp = formatTimestamp(msg.createdAt)
          const isTempId = String(msg.id).startsWith('temp-') || String(msg.id).startsWith('stream-')

          if (isUser) {
            const isEditing = editingMsgId === msg.id
            return (
              <article key={msg.id} className="cl-msg cl-msg--user">
                <div className="cl-msg__user-col">
                  {isEditing ? (
                    <div className="cl-msg-edit-box">
                      <textarea
                        className="cl-msg-edit-textarea"
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault()
                            handleSubmitEdit(msg.id)
                          }
                          if (e.key === 'Escape') {
                            setEditingMsgId(null)
                          }
                        }}
                        rows={3}
                        autoFocus
                        aria-label="Edit message"
                      />
                      <div className="cl-msg-edit-actions">
                        <button
                          type="button"
                          className="cl-msg-edit-cancel"
                          onClick={() => setEditingMsgId(null)}
                        >
                          <X size={13} />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="button"
                          className="cl-msg-edit-save"
                          onClick={() => handleSubmitEdit(msg.id)}
                          disabled={!editingText.trim() || sending}
                        >
                          <Check size={13} />
                          <span>Save & Resubmit</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="cl-msg__user-bubble">
                        <p className="cl-msg__user-text">{msg.content}</p>
                      </div>
                      <div className="cl-msg__meta cl-msg__meta--user">
                        {timestamp && <span className="cl-msg__time">{timestamp}</span>}
                        {!isTempId && !sending && (
                          <button
                            type="button"
                            className="cl-msg-action-btn"
                            onClick={() => handleStartEdit(msg)}
                            title="Edit and resubmit message"
                            aria-label="Edit message"
                          >
                            <Edit2 size={12} />
                            <span>Edit</span>
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </article>
            )
          }

          const isThisStreaming = streamingMessageId === msg.id
          const roadmap = msg.structuredData?.roadmap
          const feedback = msg.structuredData?.feedback || null

          return (
            <article key={msg.id} className="cl-msg cl-msg--assistant">
              <div className="cl-msg__avatar" aria-hidden="true">
                <Sparkles size={15} />
              </div>

              <div className="cl-msg__body">
                {isThisStreaming && (
                  <div className="cl-msg__author-row">
                    <span className="cl-msg__streaming-badge">
                      {streamStatus === 'reasoning' ? 'Thinking...' : 'Writing...'}
                    </span>
                  </div>
                )}

                {msg.content ? (
                  <MarkdownRenderer content={msg.content} isStreaming={isThisStreaming} />
                ) : isThisStreaming ? (
                  <div className="cl-typing">
                    <span className="cl-typing__dot" />
                    <span className="cl-typing__dot" />
                    <span className="cl-typing__dot" />
                    <span className="cl-typing__label">
                      {streamStatus === 'reasoning'
                        ? 'Mentor is reasoning through your question...'
                        : 'Mentor is writing...'}
                    </span>
                  </div>
                ) : null}

                {roadmap && (
                  <RoadmapGuide
                    roadmap={roadmap}
                    expandedMilestones={expandedMilestones}
                    toggleMilestone={toggleMilestone}
                    onTeachTopic={(topicTitle) =>
                      onSendSuggested(
                        `Teach me ${topicTitle} in detail with practical code examples and interview relevance.`,
                      )
                    }
                  />
                )}

                {!isThisStreaming && Array.isArray(msg.suggestedActions) && msg.suggestedActions.length > 0 && (
                  <div className="cl-followup-chips">
                    {msg.suggestedActions.map((action, aIdx) => (
                      <button
                        key={aIdx}
                        type="button"
                        className="cl-followup-chip"
                        onClick={() => onSendSuggested(action)}
                        disabled={sending}
                      >
                        <span>{action}</span>
                      </button>
                    ))}
                  </div>
                )}

                {!isThisStreaming && msg.content && !isTempId && (
                  <div className="cl-msg__actions" aria-label="Message actions">
                    <button
                      type="button"
                      className="cl-msg-action-btn"
                      onClick={() => handleCopy(msg)}
                      title="Copy response"
                      aria-label="Copy response"
                    >
                      {copiedId === msg.id ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                      <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      type="button"
                      className="cl-msg-action-btn"
                      onClick={() => onRegenerateMessage(msg.id)}
                      disabled={sending}
                      title="Regenerate response"
                      aria-label="Regenerate response"
                    >
                      <RotateCcw size={13} />
                      <span>Regenerate</span>
                    </button>

                    <button
                      type="button"
                      className={`cl-msg-action-btn ${feedback === 'up' ? 'cl-msg-action-btn--active-up' : ''}`}
                      onClick={() => onFeedbackMessage(msg.id, feedback === 'up' ? null : 'up')}
                      title="Helpful response"
                      aria-label="Positive feedback"
                      aria-pressed={feedback === 'up'}
                    >
                      <ThumbsUp size={13} />
                    </button>

                    <button
                      type="button"
                      className={`cl-msg-action-btn ${feedback === 'down' ? 'cl-msg-action-btn--active-down' : ''}`}
                      onClick={() => onFeedbackMessage(msg.id, feedback === 'down' ? null : 'down')}
                      title="Needs improvement"
                      aria-label="Negative feedback"
                      aria-pressed={feedback === 'down'}
                    >
                      <ThumbsDown size={13} />
                    </button>
                  </div>
                )}
              </div>
            </article>
          )
        })}

        {errorMessage && (
          <div className="cl-error-banner" role="alert">
            <span>{errorMessage}</span>
            <button type="button" className="cl-error-retry-btn" onClick={onRetryError}>
              Retry
            </button>
          </div>
        )}

        <div ref={threadEndRef} className="cl-thread-end-anchor" />
      </div>

      {showScrollButton && (
        <button
          type="button"
          className="cl-scroll-latest-btn"
          onClick={() => scrollToLatest('smooth')}
          aria-label="Scroll to latest message"
        >
          <ArrowDown size={14} />
          <span>Latest</span>
        </button>
      )}
    </div>
  )
}
