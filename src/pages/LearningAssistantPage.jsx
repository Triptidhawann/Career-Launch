import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import {
  createLearningConversation,
  deleteLearningConversation,
  editLearningMessageStream,
  fetchLearningMessages,
  fetchLearningSession,
  fetchProfile,
  fetchStudentConversations,
  initiateLearningSession,
  regenerateLearningMessageStream,
  renameLearningConversation,
  sendLearningMessageStream,
  startContextualInterview,
  startLearningFromTopic,
  startOrGetLearningSession,
  submitLearningMessageFeedback,
  updateRoadmapTopicStatus,
} from '@/lib/api'
import { AssistantSidebar } from '@/components/learning-assistant/AssistantSidebar'
import { AssistantTopbar } from '@/components/learning-assistant/AssistantTopbar'
import { AssistantWelcome } from '@/components/learning-assistant/AssistantWelcome'
import { ChatMessageList } from '@/components/learning-assistant/ChatMessageList'
import { ChatComposer } from '@/components/learning-assistant/ChatComposer'
import { RoadmapDrawer } from '@/components/learning-assistant/RoadmapDrawer'
import { PostLessonActionsCard } from '@/components/learning-assistant/PostLessonActionsCard'
import '@/styles/learning-assistant.css'

export function LearningAssistantPage() {
  const { user, signOut } = useAuth()
  const { roleId = 'frontend-developer', sessionId: routeSessionId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()

  // Student profile (real backend profile data)
  const [profile, setProfile] = useState(null)

  // Sidebar & drawer state
  const [conversations, setConversations] = useState([])
  const [loadingConversations, setLoadingConversations] = useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Active conversation & workspace mode state
  const [session, setSession] = useState(null)
  const [messages, setMessages] = useState([])
  const [learningMode, setLearningMode] = useState('learn')
  const [inputContent, setInputContent] = useState('')
  const [loadingSession, setLoadingSession] = useState(true)
  const [sending, setSending] = useState(false)
  const [streamStatus, setStreamStatus] = useState(null)
  const [streamingMessageId, setStreamingMessageId] = useState(null)
  const [errorMessage, setErrorMessage] = useState(null)
  const [expandedMilestones, setExpandedMilestones] = useState(() => new Set([0, 1]))
  const [isStartingInterview, setIsStartingInterview] = useState(false)
  const [roadmapDrawerOpen, setRoadmapDrawerOpen] = useState(false)
  const [initiatingMentor, setInitiatingMentor] = useState(false)
  const [busyDrawerTopicId, setBusyDrawerTopicId] = useState(null)
  const [completedLessonBanner, setCompletedLessonBanner] = useState(null)

  // Stable day boundary for sidebar date grouping
  const [todayStartMs] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  })

  const heroTextareaRef = useRef(null)
  const dockedTextareaRef = useRef(null)
  const isSendingRef = useRef(false)
  const streamAbortRef = useRef(null)
  const lastFailedActionRef = useRef(null)
  const initiatedSessionsRef = useRef(new Set())

  // Fetch student profile once for personalized greeting & profile footer
  useEffect(() => {
    let active = true
    fetchProfile()
      .then((res) => {
        if (active && res?.profile) {
          setProfile(res.profile)
        }
      })
      .catch(() => {
        // Profile is optional enhancement for greeting
      })
    return () => {
      active = false
    }
  }, [])

  // Load conversation list for the sidebar
  const loadConversations = useCallback(async () => {
    try {
      setLoadingConversations(true)
      const data = await fetchStudentConversations(roleId)
      if (data?.conversations) {
        setConversations(data.conversations)
      }
    } catch (err) {
      console.warn('[LearningAssistant] Failed to load conversations:', err)
    } finally {
      setLoadingConversations(false)
    }
  }, [roleId])

  useEffect(() => {
    loadConversations()
  }, [loadConversations])

  // Group conversations by date: Today, Yesterday, Previous 7 Days, Older
  const groupedConversations = useMemo(() => {
    const startOfYesterday = todayStartMs - 86400000
    const startOf7DaysAgo = todayStartMs - 7 * 86400000

    const query = searchQuery.trim().toLowerCase()
    const filtered = conversations.filter((c) => {
      if (!query) return true
      const titleMatch = (c.title || '').toLowerCase().includes(query)
      const roleMatch = (c.roleTitle || '').toLowerCase().includes(query)
      const skillMatch = Array.isArray(c.selectedSkills)
        ? c.selectedSkills.some((s) => (s.name || '').toLowerCase().includes(query))
        : false
      return titleMatch || roleMatch || skillMatch
    })

    const groups = {
      today: [],
      yesterday: [],
      last7Days: [],
      older: [],
    }

    filtered.forEach((c) => {
      const time = new Date(c.lastActivityAt || c.updatedAt || c.createdAt).getTime()
      if (time >= todayStartMs) {
        groups.today.push(c)
      } else if (time >= startOfYesterday) {
        groups.yesterday.push(c)
      } else if (time >= startOf7DaysAgo) {
        groups.last7Days.push(c)
      } else {
        groups.older.push(c)
      }
    })

    return groups
  }, [conversations, searchQuery, todayStartMs])

  // Load active session and persisted messages
  useEffect(() => {
    let isMounted = true

    async function initSession() {
      try {
        setLoadingSession(true)
        setErrorMessage(null)

        let activeSessionId = routeSessionId

        if (!activeSessionId) {
          const createRes = await createLearningConversation(roleId)
          if (createRes?.conversation?.sessionId) {
            activeSessionId = createRes.conversation.sessionId
            if (isMounted) {
              setConversations((prev) => [createRes.conversation, ...prev])
              navigate(`/interview-preparation/${roleId}/assistant/${activeSessionId}`, {
                replace: true,
              })
            }
          }
        }

        if (activeSessionId) {
          try {
            const [sessionData, messagesData] = await Promise.all([
              fetchLearningSession(activeSessionId),
              fetchLearningMessages(activeSessionId),
            ])

            if (isMounted) {
              setSession(sessionData.session)
              setMessages(messagesData.messages || [])
            }
          } catch (sessionErr) {
            console.warn('[LearningAssistant] Session not found, creating fresh conversation:', sessionErr?.message)
            try {
              const freshRes = await createLearningConversation(roleId)
              if (freshRes?.conversation?.sessionId && isMounted) {
                const freshId = freshRes.conversation.sessionId
                setConversations((prev) => [
                  freshRes.conversation,
                  ...prev.filter((c) => c.sessionId !== freshId && c.sessionId !== activeSessionId),
                ])
                setSession(freshRes.conversation)
                setMessages([])
                navigate(`/interview-preparation/${roleId}/assistant/${freshId}`, {
                  replace: true,
                })
                return
              }
            } catch (fallbackErr) {
              console.warn('[LearningAssistant] Fallback to startOrGetLearningSession:', fallbackErr?.message)
              try {
                const fallbackRes = await startOrGetLearningSession(roleId)
                if (fallbackRes?.session?.sessionId && isMounted) {
                  const fallbackId = fallbackRes.session.sessionId
                  setSession(fallbackRes.session)
                  setMessages(fallbackRes.messages || [])
                  navigate(`/interview-preparation/${roleId}/assistant/${fallbackId}`, {
                    replace: true,
                  })
                  return
                }
              } catch (innerErr) {
                console.error('[LearningAssistant] Auto-heal fallback failed:', innerErr)
              }
            }
            throw sessionErr
          }
        }
      } catch (err) {
        if (isMounted) {
          console.error('[LearningAssistant] Failed to init session:', err)
          setErrorMessage(err.message || 'Failed to load conversation.')
        }
      } finally {
        if (isMounted) {
          setLoadingSession(false)
        }
      }
    }

    initSession()

    return () => {
      isMounted = false
    }
  }, [roleId, routeSessionId, navigate])

  // Abort active SSE stream on unmount
  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort()
    }
  }, [])

  const updateSidebarOnReply = useCallback(
    (sessionId, conversationTitle, messageDelta = 2) => {
      setSession((prev) => {
        if (!prev) return null
        const updatedTitle =
          !prev.title || prev.title === 'New Chat'
            ? conversationTitle || prev.title
            : prev.title
        return { ...prev, title: updatedTitle }
      })

      setConversations((prev) => {
        const exists = prev.some((c) => c.sessionId === sessionId)
        if (!exists && session) {
          return [
            {
              sessionId,
              title: conversationTitle || 'New Chat',
              lastActivityAt: new Date().toISOString(),
              messageCount: messageDelta,
              roleId,
            },
            ...prev,
          ]
        }
        return prev.map((c) => {
          if (c.sessionId !== sessionId) return c
          const updatedTitle =
            !c.title || c.title === 'New Chat'
              ? conversationTitle || c.title
              : c.title
          return {
            ...c,
            title: updatedTitle,
            lastActivityAt: new Date().toISOString(),
            messageCount: Math.max(0, (c.messageCount || 0) + messageDelta),
          }
        })
      })
    },
    [roleId, session],
  )

  const handleStopGeneration = useCallback(() => {
    streamAbortRef.current?.abort()
    streamAbortRef.current = null
    setSending(false)
    setStreamStatus(null)
    setStreamingMessageId(null)
    isSendingRef.current = false
  }, [])

  const handleNewChat = async () => {
    if (sending) handleStopGeneration()
    try {
      setErrorMessage(null)
      const res = await createLearningConversation(roleId)
      if (res?.conversation?.sessionId) {
        const newConv = res.conversation
        setConversations((prev) => [newConv, ...prev])
        setSession(newConv)
        setMessages([])
        setMobileDrawerOpen(false)
        navigate(`/interview-preparation/${roleId}/assistant/${newConv.sessionId}`)
      }
    } catch (err) {
      console.error('Failed to create new chat:', err)
      setErrorMessage('Failed to start a new chat. Please try again.')
    }
  }

  const handleSelectConversation = (targetSessionId) => {
    if (sending) handleStopGeneration()
    if (targetSessionId === session?.sessionId) {
      setMobileDrawerOpen(false)
      return
    }
    setMessages([])
    setSession(null)
    setErrorMessage(null)
    setMobileDrawerOpen(false)
    navigate(`/interview-preparation/${roleId}/assistant/${targetSessionId}`)
  }

  const handleRenameConversation = async (sessionId, newTitle) => {
    try {
      await renameLearningConversation(sessionId, newTitle)
      setConversations((prev) =>
        prev.map((c) => (c.sessionId === sessionId ? { ...c, title: newTitle } : c)),
      )
      if (session?.sessionId === sessionId) {
        setSession((prev) => (prev ? { ...prev, title: newTitle } : null))
      }
    } catch (err) {
      console.error('Failed to rename conversation:', err)
      setErrorMessage(err.message || 'Failed to rename conversation.')
    }
  }

  const handleDeleteConversation = async (sessionId) => {
    try {
      await deleteLearningConversation(sessionId)
      const remaining = conversations.filter((c) => c.sessionId !== sessionId)
      setConversations(remaining)

      if (session?.sessionId === sessionId) {
        if (remaining.length > 0) {
          navigate(`/interview-preparation/${roleId}/assistant/${remaining[0].sessionId}`)
        } else {
          await handleNewChat()
        }
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err)
      setErrorMessage('Failed to delete conversation.')
    }
  }

  const handleStartCrossQuestioning = async () => {
    const activeConversationId = session?.sessionId || session?._id || routeSessionId
    if (isStartingInterview) return
    if (!activeConversationId || messages.length === 0) {
      setErrorMessage('Have a short conversation with your mentor before starting Cross-Questioning.')
      return
    }

    try {
      setIsStartingInterview(true)
      const res = await startContextualInterview({
        sourceConversationId: activeConversationId,
        durationMinutes: 30,
        interviewStyle: 'mixed',
      })

      if (res?.interviewSessionId) {
        navigate(`/interview-studio/${res.interviewSessionId}`)
      } else {
        throw new Error('Interview session could not be created.')
      }
    } catch (err) {
      console.error('[LearningAssistantPage] handleStartCrossQuestioning error:', err)
      setErrorMessage(err.message || 'Failed to start cross-questioning interview.')
    } finally {
      setIsStartingInterview(false)
    }
  }

  const handleSendMessage = async (textToSend, overrideMode = null) => {
    if (isSendingRef.current) return
    const content = (typeof textToSend === 'string' ? textToSend : inputContent).trim()
    const activeMode = overrideMode || learningMode
    if (!content || sending || !session?.sessionId) return

    isSendingRef.current = true
    setInputContent('')
    setErrorMessage(null)
    setSending(true)
    setStreamStatus('reasoning')

    const abortController = new AbortController()
    streamAbortRef.current = abortController

    const lastMsgInState = messages[messages.length - 1]
    const isRetryOfLast =
      lastMsgInState &&
      lastMsgInState.role === 'user' &&
      lastMsgInState.content?.trim() === content

    const tempUserId = isRetryOfLast ? lastMsgInState.id : `temp-${Date.now()}`
    const tempStreamId = `stream-${Date.now()}`

    const tempUserMsg = isRetryOfLast
      ? lastMsgInState
      : {
          id: tempUserId,
          role: 'user',
          content,
          type: 'text',
          createdAt: new Date().toISOString(),
        }

    const tempAssistantMsg = {
      id: tempStreamId,
      role: 'assistant',
      content: '',
      type: 'text',
      structuredData: null,
      suggestedActions: [],
      createdAt: new Date().toISOString(),
    }

    setStreamingMessageId(tempStreamId)
    setMessages((prev) => {
      const base = isRetryOfLast ? prev : [...prev, tempUserMsg]
      return [...base, tempAssistantMsg]
    })

    try {
      let persistedUserId = tempUserId
      let finalTitle = null

      await sendLearningMessageStream(session.sessionId, {
        content,
        learningMode: activeMode,
        signal: abortController.signal,
        onMeta: (meta) => {
          if (meta?.userMessage?.id) {
            persistedUserId = meta.userMessage.id
            setMessages((prev) =>
              prev.map((m) => (m.id === tempUserId ? meta.userMessage : m)),
            )
          }
          if (meta?.conversationTitle) {
            finalTitle = meta.conversationTitle
          }
        },
        onStatus: ({ phase }) => {
          setStreamStatus(phase || 'writing')
        },
        onDelta: ({ text }) => {
          if (!text) return
          setStreamStatus('writing')
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempStreamId ? { ...m, content: (m.content || '') + text } : m,
            ),
          )
        },
        onDone: (done) => {
          lastFailedActionRef.current = null
          if (done?.assistantMessage) {
            setMessages((prev) => {
              const withoutTemps = prev.filter(
                (m) => m.id !== tempStreamId && m.id !== tempUserId && m.id !== persistedUserId,
              )
              return [...withoutTemps, done.userMessage || tempUserMsg, done.assistantMessage]
            })
          }
          updateSidebarOnReply(session.sessionId, done?.conversationTitle || finalTitle, 2)
        },
      })
    } catch (err) {
      if (err.name === 'AbortError') {
        // Keep whatever partial response streamed before Stop was clicked
        setMessages((prev) =>
          prev.filter((m) => !(m.id === tempStreamId && !(m.content || '').trim())),
        )
      } else {
        console.error('[LearningAssistant] send message error:', err)
        lastFailedActionRef.current = () => handleSendMessage(content, activeMode)
        setMessages((prev) => prev.filter((m) => m.id !== tempStreamId))
        setErrorMessage(
          err.message || 'The learning assistant is temporarily unavailable. Please try again.',
        )
      }
    } finally {
      streamAbortRef.current = null
      setSending(false)
      setStreamStatus(null)
      setStreamingMessageId(null)
      isSendingRef.current = false
    }
  }

  const handleRegenerateMessage = async (targetAssistantId) => {
    if (isSendingRef.current || !session?.sessionId) return
    const targetIdx = messages.findIndex((m) => m.id === targetAssistantId)
    if (targetIdx === -1) return

    let userIdx = -1
    for (let i = targetIdx - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        userIdx = i
        break
      }
    }
    if (userIdx === -1) return

    const previousMessages = messages
    const preservedPrefix = messages.slice(0, userIdx + 1)
    const tempStreamId = `stream-regen-${Date.now()}`

    isSendingRef.current = true
    setErrorMessage(null)
    setSending(true)
    setStreamStatus('reasoning')
    setStreamingMessageId(tempStreamId)

    const abortController = new AbortController()
    streamAbortRef.current = abortController

    setMessages([
      ...preservedPrefix,
      {
        id: tempStreamId,
        role: 'assistant',
        content: '',
        type: 'text',
        structuredData: null,
        suggestedActions: [],
        createdAt: new Date().toISOString(),
      },
    ])

    try {
      await regenerateLearningMessageStream(session.sessionId, targetAssistantId, {
        learningMode,
        signal: abortController.signal,
        onStatus: ({ phase }) => setStreamStatus(phase || 'writing'),
        onDelta: ({ text }) => {
          if (!text) return
          setStreamStatus('writing')
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempStreamId ? { ...m, content: (m.content || '') + text } : m,
            ),
          )
        },
        onDone: (done) => {
          lastFailedActionRef.current = null
          if (done?.assistantMessage) {
            setMessages([...preservedPrefix, done.assistantMessage])
          }
          updateSidebarOnReply(session.sessionId, done?.conversationTitle, 0)
        },
      })
    } catch (err) {
      if (err.name === 'AbortError') {
        setMessages((prev) =>
          prev.filter((m) => !(m.id === tempStreamId && !(m.content || '').trim())),
        )
      } else {
        console.error('[LearningAssistant] regenerate error:', err)
        setMessages(previousMessages)
        lastFailedActionRef.current = () => handleRegenerateMessage(targetAssistantId)
        setErrorMessage(err.message || 'Failed to regenerate response. Please try again.')
      }
    } finally {
      streamAbortRef.current = null
      setSending(false)
      setStreamStatus(null)
      setStreamingMessageId(null)
      isSendingRef.current = false
    }
  }

  const handleEditAndResubmit = async (userMessageId, newContent) => {
    if (isSendingRef.current || !session?.sessionId) return
    const targetIdx = messages.findIndex((m) => m.id === userMessageId)
    if (targetIdx === -1) return

    const previousMessages = messages
    const updatedUserMsg = { ...messages[targetIdx], content: newContent }
    const preservedPrefix = [...messages.slice(0, targetIdx), updatedUserMsg]
    const tempStreamId = `stream-edit-${Date.now()}`

    isSendingRef.current = true
    setErrorMessage(null)
    setSending(true)
    setStreamStatus('reasoning')
    setStreamingMessageId(tempStreamId)

    const abortController = new AbortController()
    streamAbortRef.current = abortController

    setMessages([
      ...preservedPrefix,
      {
        id: tempStreamId,
        role: 'assistant',
        content: '',
        type: 'text',
        structuredData: null,
        suggestedActions: [],
        createdAt: new Date().toISOString(),
      },
    ])

    try {
      await editLearningMessageStream(session.sessionId, userMessageId, {
        content: newContent,
        learningMode,
        signal: abortController.signal,
        onStatus: ({ phase }) => setStreamStatus(phase || 'writing'),
        onDelta: ({ text }) => {
          if (!text) return
          setStreamStatus('writing')
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempStreamId ? { ...m, content: (m.content || '') + text } : m,
            ),
          )
        },
        onDone: (done) => {
          lastFailedActionRef.current = null
          if (done?.assistantMessage) {
            setMessages([
              ...messages.slice(0, targetIdx),
              done.userMessage || updatedUserMsg,
              done.assistantMessage,
            ])
          }
          updateSidebarOnReply(session.sessionId, done?.conversationTitle, 0)
        },
      })
    } catch (err) {
      if (err.name === 'AbortError') {
        setMessages((prev) =>
          prev.filter((m) => !(m.id === tempStreamId && !(m.content || '').trim())),
        )
      } else {
        console.error('[LearningAssistant] edit resubmit error:', err)
        setMessages(previousMessages)
        lastFailedActionRef.current = () => handleEditAndResubmit(userMessageId, newContent)
        setErrorMessage(err.message || 'Failed to update and resubmit message.')
      }
    } finally {
      streamAbortRef.current = null
      setSending(false)
      setStreamStatus(null)
      setStreamingMessageId(null)
      isSendingRef.current = false
    }
  }

  const handleFeedbackMessage = async (messageId, feedbackValue) => {
    if (!session?.sessionId) return
    // Optimistically update UI state
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId) return m
        const nextStructured = { ...(m.structuredData || {}) }
        if (feedbackValue === null) delete nextStructured.feedback
        else nextStructured.feedback = feedbackValue
        return { ...m, structuredData: nextStructured }
      }),
    )

    try {
      await submitLearningMessageFeedback(session.sessionId, messageId, feedbackValue)
    } catch (err) {
      console.warn('[LearningAssistant] Feedback save failed:', err)
    }
  }

  const handleCopyMessage = async (msg) => {
    if (!msg?.content) return
    try {
      await navigator.clipboard.writeText(msg.content)
    } catch {
      // Ignore if clipboard API blocked
    }
  }

  const handleRetryError = () => {
    const retryFn = lastFailedActionRef.current
    setErrorMessage(null)
    if (!session?.sessionId) {
      handleNewChat()
    } else if (retryFn) {
      retryFn()
    }
  }

  const toggleMilestone = (idx) => {
    setExpandedMilestones((prev) => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/login')
    } catch (err) {
      console.error('Sign out failed:', err)
    }
  }

  const userDisplayName =
    profile?.fullName || user?.displayName || user?.email?.split('@')[0] || 'Student'
  const userInitials = userDisplayName
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'ST'

  const studentDegreeLine = [profile?.degree, profile?.branch].filter(Boolean).join(' • ')
  const activeSkills = session?.selectedSkills || []
  const roleTitle = session?.roleTitle || 'Frontend Developer'
  const hasMessages = messages.length > 0
  const personalization = session?.personalizationSummary || null
  const activeRoadmap = personalization?.activeRoadmap || null
  const primaryOnboarded =
    personalization?.onboardedSkills?.find(
      (o) =>
        o.skillName?.toLowerCase() ===
        (session?.currentLearningContext?.activeSkill || activeRoadmap?.skillName || '').toLowerCase(),
    ) ||
    personalization?.onboardedSkills?.[0] ||
    null

  const runSessionInitiation = useCallback(
    async (targetSessionId) => {
      if (!targetSessionId) return
      try {
        setInitiatingMentor(true)
        setErrorMessage(null)
        const initRes = await initiateLearningSession(targetSessionId)
        if (initRes?.message) {
          setMessages((prev) =>
            prev.some((m) => m.id === initRes.message.id) ? prev : [...prev, initRes.message],
          )
        }
        const sessRes = await fetchLearningSession(targetSessionId)
        if (sessRes?.session) {
          setSession(sessRes.session)
        }
        loadConversations()
      } catch (err) {
        console.error('[LearningAssistant] initiate error:', err)
        setErrorMessage(err.message || 'AI Mentor failed to start this personalized lesson.')
        lastFailedActionRef.current = () => runSessionInitiation(targetSessionId)
      } finally {
        setInitiatingMentor(false)
      }
    },
    [loadConversations],
  )

  // Auto-initiate personalized AI Mentor greeting when entering from onboarding/roadmap
  useEffect(() => {
    const shouldInitiateFromRoute = Boolean(location.state?.autoInitiate)
    const isLinkedRoadmapTopic = Boolean(
      session?.currentLearningContext?.generatedRoadmap?.recommendedTopicId,
    )

    if (
      !loadingSession &&
      session?.sessionId &&
      messages.length === 0 &&
      (shouldInitiateFromRoute || isLinkedRoadmapTopic) &&
      !initiatedSessionsRef.current.has(session.sessionId) &&
      !sending &&
      !initiatingMentor
    ) {
      initiatedSessionsRef.current.add(session.sessionId)
      if (shouldInitiateFromRoute) {
        navigate(location.pathname, { replace: true, state: {} })
      }
      runSessionInitiation(session.sessionId)
    }
  }, [
    loadingSession,
    session,
    messages.length,
    location.state,
    location.pathname,
    navigate,
    sending,
    initiatingMentor,
    runSessionInitiation,
  ])

  const handleUpdateDrawerTopicStatus = async (topicId, status, confirmPracticed = false) => {
    if (!activeRoadmap?.roadmapId || busyDrawerTopicId) return
    try {
      setBusyDrawerTopicId(topicId)
      const updRes = await updateRoadmapTopicStatus(activeRoadmap.roadmapId, topicId, status, confirmPracticed)
      if (status === 'completed' && updRes?.completedTopicContext) {
        setCompletedLessonBanner(updRes.completedTopicContext)
      }
      if (session?.sessionId) {
        const sessRes = await fetchLearningSession(session.sessionId)
        if (sessRes?.session) setSession(sessRes.session)
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not update roadmap progress.')
    } finally {
      setBusyDrawerTopicId(null)
    }
  }

  const activeLessonTopicId = session?.currentLearningContext?.generatedRoadmap?.recommendedTopicId || activeRoadmap?.recommendedTopicId || null
  const activeLessonTopicTitle = session?.currentLearningContext?.currentTopic || null

  const handleCompleteCurrentLesson = async () => {
    if (!activeRoadmap?.roadmapId || !activeLessonTopicId) return
    await handleUpdateDrawerTopicStatus(activeLessonTopicId, 'completed', true)
  }

  const handleContinueNextRoadmapTopic = async () => {
    setCompletedLessonBanner(null)
    if (!activeRoadmap?.roadmapId) return
    try {
      setBusyDrawerTopicId('next-rec')
      const res = await startLearningFromTopic(activeRoadmap.roadmapId, 'recommended')
      if (res?.sessionId && res.sessionId !== session?.sessionId) {
        navigate(`/interview-preparation/${roleId}/assistant/${res.sessionId}`, {
          state: { autoInitiate: true, topicTitle: res.topicTitle },
        })
      } else if (res?.topicTitle) {
        handleSendMessage(`Let's continue learning "${res.topicTitle}" next.`, 'learn')
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not advance to next roadmap topic.')
    } finally {
      setBusyDrawerTopicId(null)
    }
  }

  const handleTeachTopicFromDrawer = async (topic) => {
    if (!activeRoadmap?.roadmapId || busyDrawerTopicId || sending) return
    try {
      setBusyDrawerTopicId(topic.topicId)
      const res = await startLearningFromTopic(activeRoadmap.roadmapId, topic.topicId)
      if (window.innerWidth < 1100) {
        setRoadmapDrawerOpen(false)
      }
      if (res?.sessionId && res.sessionId !== session?.sessionId) {
        navigate(`/interview-preparation/${roleId}/assistant/${res.sessionId}`, {
          state: { autoInitiate: true, topicTitle: topic.title },
        })
      } else {
        handleSendMessage(
          `Let's learn "${topic.title}" (${topic.concept || activeRoadmap.skillName}) next. Start with the intuition and a clear example.`,
          'learn',
        )
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not start topic in AI Mentor.')
    } finally {
      setBusyDrawerTopicId(null)
    }
  }

  return (
    <div className={`cl-workspace ${sidebarCollapsed ? 'cl-workspace--sidebar-collapsed' : ''}`}>
      {mobileDrawerOpen && (
        <div
          className="cl-backdrop"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <AssistantSidebar
        roleId={roleId}
        roleTitle={roleTitle}
        conversations={conversations}
        groupedConversations={groupedConversations}
        loadingConversations={loadingConversations}
        activeSessionId={session?.sessionId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onCollapseDesktop={() => setSidebarCollapsed(true)}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        mobileDrawerOpen={mobileDrawerOpen}
        sending={sending}
        userDisplayName={userDisplayName}
        userInitials={userInitials}
        studentDegreeLine={studentDegreeLine}
      />

      <main className="cl-main">
        <AssistantTopbar
          roleId={roleId}
          roleTitle={roleTitle}
          activeSkills={activeSkills}
          learningMode={learningMode}
          onSelectMode={setLearningMode}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => {
            if (window.innerWidth < 1024) {
              setMobileDrawerOpen((prev) => !prev)
            } else {
              setSidebarCollapsed((prev) => !prev)
            }
          }}
          hasMessages={hasMessages}
          isStartingInterview={isStartingInterview}
          onStartCrossQuestioning={handleStartCrossQuestioning}
          hasRoadmap={Boolean(activeRoadmap?.roadmapId)}
          roadmapOpen={roadmapDrawerOpen}
          roadmapProgress={activeRoadmap?.progressPercent || 0}
          onToggleRoadmap={() => setRoadmapDrawerOpen((prev) => !prev)}
          onNewChat={handleNewChat}
          userDisplayName={userDisplayName}
          userEmail={user?.email || profile?.email || ''}
          userInitials={userInitials}
          onSignOut={handleSignOut}
        />

        {personalization && (
          <div className="cl-context-bar" aria-label="Personalized roadmap and onboarding context">
            {activeRoadmap ? (
              <span>
                <strong>Personalized for you:</strong> {activeRoadmap.skillName}
                {primaryOnboarded?.interpretedProfile?.inferredLevel
                  ? ` (${primaryOnboarded.interpretedProfile.inferredLevel})`
                  : activeRoadmap.targetExperienceLevel
                    ? ` (${activeRoadmap.targetExperienceLevel})`
                    : ''}
                {session?.currentLearningContext?.currentTopic
                  ? ` · Focus: ${session.currentLearningContext.currentTopic}`
                  : ''}
              </span>
            ) : personalization.assessedSkills?.length > 0 ? (
              <span>
                <strong>Personalized for you:</strong>{' '}
                {personalization.assessedSkills
                  .slice(0, 2)
                  .map((a) => `${a.skillName} (${a.overallScore}% · ${a.overallLevel})`)
                  .join(' · ')}
              </span>
            ) : (
              <span>
                <strong>Tailor your AI Mentor:</strong> Complete quick 5-question onboarding to generate your roadmap.
              </span>
            )}
            <div className="cl-context-bar__links">
              {activeRoadmap?.roadmapId && activeLessonTopicId && activeLessonTopicTitle && (
                <button
                  type="button"
                  className="cl-context-bar__link cl-context-bar__btn"
                  onClick={handleCompleteCurrentLesson}
                  disabled={Boolean(busyDrawerTopicId)}
                >
                  {busyDrawerTopicId === activeLessonTopicId ? 'Saving...' : 'Mark Lesson Completed'}
                </button>
              )}
              {activeRoadmap?.roadmapId && (
                <button
                  type="button"
                  className="cl-context-bar__link cl-context-bar__btn"
                  onClick={() => setRoadmapDrawerOpen((prev) => !prev)}
                >
                  {roadmapDrawerOpen ? 'Hide Roadmap' : `Roadmap (${activeRoadmap.progressPercent || 0}%)`}
                </button>
              )}
              <Link
                to={`/interview-preparation/${roleId}/assessment`}
                className="cl-context-bar__link"
              >
                {activeRoadmap ? 'Update Onboarding' : 'Personalize Path'}
              </Link>
            </div>
          </div>
        )}

        <div className="cl-workspace-body">
          <div className="cl-workspace-chat-pane">
            {completedLessonBanner && (
              <div style={{ padding: '0.75rem 1.25rem 0', maxWidth: 880, width: '100%', margin: '0 auto' }}>
                <PostLessonActionsCard
                  skillName={completedLessonBanner.skillName}
                  topicTitle={completedLessonBanner.topicTitle}
                  busy={Boolean(busyDrawerTopicId)}
                  onQuickPractice={() => {
                    const qs = new URLSearchParams({
                      mode: 'quick_practice',
                      skillId: completedLessonBanner.skillId || '',
                      topicTitle: completedLessonBanner.topicTitle || '',
                      topicId: completedLessonBanner.topicId || '',
                      roadmapId: String(completedLessonBanner.roadmapId || ''),
                      journeyId: String(completedLessonBanner.journeyId || ''),
                      learningSessionId: String(session?.sessionId || ''),
                    })
                    navigate(`/practice/${roleId}?${qs.toString()}`)
                  }}
                  onPracticalChallenge={() => {
                    const qs = new URLSearchParams({
                      mode: 'practical_challenge',
                      skillId: completedLessonBanner.skillId || '',
                      topicTitle: completedLessonBanner.topicTitle || '',
                      topicId: completedLessonBanner.topicId || '',
                      roadmapId: String(completedLessonBanner.roadmapId || ''),
                      journeyId: String(completedLessonBanner.journeyId || ''),
                      learningSessionId: String(session?.sessionId || ''),
                    })
                    navigate(`/practice/${roleId}?${qs.toString()}`)
                  }}
                  onSkillMockInterview={() => {
                    const qs = new URLSearchParams({
                      category: 'topic_specific',
                      roleId,
                      skillId: completedLessonBanner.skillId || '',
                      skillName: completedLessonBanner.skillName || '',
                      topic: completedLessonBanner.topicTitle || '',
                      learningSessionId: String(session?.sessionId || ''),
                    })
                    navigate(`/interview-studio?${qs.toString()}`)
                  }}
                  onContinueLearning={handleContinueNextRoadmapTopic}
                  onDismiss={() => setCompletedLessonBanner(null)}
                />
              </div>
            )}
            {(loadingSession && !session) || (initiatingMentor && !hasMessages) ? (
              <div className="cl-loading-view">
                <Sparkles size={22} color="var(--color-terracotta)" />
                <span>
                  {initiatingMentor
                    ? 'Your AI Mentor is welcoming you and preparing your first concept...'
                    : 'Preparing your mentor workspace...'}
                </span>
              </div>
            ) : !hasMessages ? (
              <AssistantWelcome
                roleId={roleId}
                roleTitle={roleTitle}
                activeSkills={activeSkills}
                profile={profile}
                userDisplayName={userDisplayName}
                learningMode={learningMode}
                onSelectMode={setLearningMode}
                inputContent={inputContent}
                onInputChange={setInputContent}
                onSend={handleSendMessage}
                onStop={handleStopGeneration}
                sending={sending}
                errorMessage={errorMessage}
                onRetryError={handleRetryError}
                onFocusComposer={() => heroTextareaRef.current?.focus()}
                textareaRef={heroTextareaRef}
              />
            ) : (
              <div className="cl-chat-view">
                <ChatMessageList
                  messages={messages}
                  sending={sending}
                  streamStatus={streamStatus}
                  streamingMessageId={streamingMessageId}
                  errorMessage={errorMessage}
                  onRetryError={handleRetryError}
                  onSendSuggested={(prompt) => handleSendMessage(prompt)}
                  onCopyMessage={handleCopyMessage}
                  onRegenerateMessage={handleRegenerateMessage}
                  onFeedbackMessage={handleFeedbackMessage}
                  onEditAndResubmit={handleEditAndResubmit}
                  expandedMilestones={expandedMilestones}
                  toggleMilestone={toggleMilestone}
                />

                <ChatComposer
                  variant="docked"
                  value={inputContent}
                  onChange={setInputContent}
                  onSend={(text) => handleSendMessage(text)}
                  onStop={handleStopGeneration}
                  sending={sending}
                  learningMode={learningMode}
                  roleTitle={roleTitle}
                  activeSkills={activeSkills}
                  showSuggestions={messages.length <= 2}
                  textareaRef={dockedTextareaRef}
                />
              </div>
            )}
          </div>

          <RoadmapDrawer
            open={roadmapDrawerOpen}
            onClose={() => setRoadmapDrawerOpen(false)}
            roleId={roleId}
            roadmap={activeRoadmap}
            busyTopicId={busyDrawerTopicId}
            onTeachTopic={handleTeachTopicFromDrawer}
            onUpdateTopicStatus={handleUpdateDrawerTopicStatus}
          />
        </div>
      </main>
    </div>
  )
}

export default LearningAssistantPage
