import { auth } from './firebase'

const API_BASE = '/api'

/**
 * Retrieves authorization headers attaching Firebase Bearer ID token if user is signed in.
 *
 * @returns {Promise<Record<string, string>>}
 */
/**
 * Creates a valid base64url development student JWT for local offline development.
 */
function getDevFallbackToken() {
  const header = btoa(JSON.stringify({ alg: 'none', typ: 'JWT' }))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  const payload = btoa(
    JSON.stringify({
      user_id: 'H0cYrHDcguQl66eMXY5niCG8mEj2',
      email: 'triptidhawan15@gmail.com',
      name: 'Tripti Dhawan',
      email_verified: true,
    }),
  )
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return header + '.' + payload + '.dev-sig';
}

/**
 * Retrieves authorization headers attaching Firebase Bearer ID token if user is signed in.
 *
 * @returns {Promise<Record<string, string>>}
 */
async function getAuthHeader() {
  const headers = {
    'Content-Type': 'application/json',
  };

  // Ensure Firebase auth state is fully loaded from IndexedDB
  if (auth && typeof auth.authStateReady === 'function') {
    try {
      await auth.authStateReady();
    } catch {
      // Ignore if auth state ready fails
    }
  }

  if (auth && auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      if (token) {
        headers['Authorization'] = 'Bearer ' + token;
        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            window.localStorage.setItem('careerlaunch_preview_token', token);
          } catch {}
        }
      }
    } catch (err) {
      console.warn('Failed to retrieve Firebase ID token:', err);
    }
  }

  // Development/preview fallback from localStorage if not signed into Firebase in browser
  if (!headers['Authorization'] && typeof window !== 'undefined' && window.localStorage) {
    try {
      const previewToken = window.localStorage.getItem('careerlaunch_preview_token');
      if (previewToken) {
        headers['Authorization'] = 'Bearer ' + previewToken;
      }
    } catch {
      // Ignore in non-browser context
    }
  }

  // In local development, if still no Authorization header, auto-generate and persist the dev token
  if (!headers['Authorization'] && typeof window !== 'undefined') {
    const isDev = Boolean(
      import.meta.env?.DEV ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1',
    );
    if (isDev) {
      const devToken = getDevFallbackToken();
      headers['Authorization'] = 'Bearer ' + devToken;
      try {
        window.localStorage.setItem('careerlaunch_preview_token', devToken);
      } catch {}
    }
  }

  return headers;
}

/**
 * Checks the authenticated student's onboarding completion status.
 *
 * @returns {Promise<{ exists: boolean, isCompleted: boolean, stepCompleted: number, fullName?: string, role?: string }>}
 */
export async function fetchOnboardingStatus() {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/profile/status`, {
    headers,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.error || `HTTP error ${res.status}`)
  }

  return res.json()
}

/**
 * Retrieves the full student profile for the currently logged-in user.
 *
 * @returns {Promise<{ profile: object | null, isCompleted: boolean, message?: string }>}
 */
export async function fetchProfile() {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/profile/me`, {
    headers,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.error || `HTTP error ${res.status}`)
  }

  return res.json()
}

/**
 * Submits the complete onboarding data payload to create/update student profile.
 *
 * @param {object} data - Onboarding payload
 * @returns {Promise<{ success: boolean, message: string, profile: object }>}
 */
export async function submitOnboarding(data) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/profile/onboarding`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.error || errorData.details || `HTTP error ${res.status}`)
  }

  return res.json()
}

/**
 * Updates an existing student profile.
 *
 * @param {object} data - Partial profile updates
 * @returns {Promise<{ success: boolean, message: string, profile: object }>}
 */
export async function updateProfile(data) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/profile/me`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(data),
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.error || errorData.details || `HTTP error ${res.status}`)
  }

  return res.json()
}


/**
 * Fetches the AI-generated technical lesson for a topic and role.
 *
 * @param {string} topicId - The unique ID of the technical topic (e.g. "swe-top-1")
 * @param {string} [roleId='software-engineer'] - The specialization track ID
 * @returns {Promise<{ success: boolean, available: boolean, lesson: object | null, message?: string }>}
 */
export async function fetchTopicLesson(topicId, roleId = 'software-engineer') {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/lessons/${encodeURIComponent(topicId)}?roleId=${encodeURIComponent(roleId)}`, {
    headers,
  })

  if (res.status === 404) {
    const errorData = await res.json().catch(() => ({}))
    return {
      success: false,
      available: false,
      lesson: null,
      message: errorData.message || 'Learning content for this topic is not available yet.',
    }
  }

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    if (res.status === 502 || res.status === 503) {
      throw new Error(
        errorData.error ||
          errorData.message ||
          `Backend service is temporarily unavailable (HTTP ${res.status}). Please verify that the API server is active on port 5000.`
      )
    }
    throw new Error(errorData.error || errorData.message || `Failed to fetch lesson (HTTP ${res.status})`)
  }

  return res.json()
}

/**
 * Saves or updates student's personalised interview preparation setup.
 *
 * @param {object} payload - Setup payload (roleId, goalPrompt, experienceLevel, etc.)
 * @returns {Promise<{ success: boolean, message: string, session: object }>}
 */
export async function savePreparationSetup(payload) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/prep/setup`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to save preparation setup (HTTP ${res.status})`)
  }

  return data
}

/**
 * Retrieves a saved preparation setup session by its ID.
 *
 * @param {string} sessionId - PreparationSession ObjectId
 * @returns {Promise<{ success: boolean, session: object }>}
 */
export async function fetchPreparationSetup(sessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/prep/setup/${encodeURIComponent(sessionId)}`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to fetch preparation setup (HTTP ${res.status})`)
  }

  return data
}

/**
 * Retrieves the latest preparation session for a role.
 *
 * @param {string} [roleId] - Optional role filter (e.g. 'frontend-developer')
 * @returns {Promise<{ success: boolean, session: object | null }>}
 */
export async function fetchLatestPreparationSession(roleId) {
  const headers = await getAuthHeader()
  const url = roleId
    ? `${API_BASE}/prep/session/latest?roleId=${encodeURIComponent(roleId)}`
    : `${API_BASE}/prep/session/latest`
  const res = await fetch(url, { headers })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to fetch latest session (HTTP ${res.status})`)
  }

  return data
}

// =============================================================================
// PHASE B2: ADAPTIVE DIAGNOSTIC & PERSONALISED PREPARATION PLAN API
// =============================================================================

/**
 * Starts or resumes an adaptive knowledge diagnostic session.
 *
 * @param {object} params
 * @param {string} params.sessionId
 * @returns {Promise<{ success: boolean, diagnostic: object }>}
 */
export async function startDiagnostic({ sessionId }) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/prep/diagnostic/start`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ sessionId }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to start diagnostic (HTTP ${res.status})`)
  }

  return data
}

/**
 * Submits an answer to a diagnostic question and retrieves formative feedback + next adaptive question.
 *
 * @param {object} params
 * @param {string} params.diagnosticId
 * @param {string} params.questionId
 * @param {string|number|null} params.studentAnswer
 * @param {boolean} [params.isSkipped=false]
 * @returns {Promise<{ success: boolean, isFinished: boolean, evaluation: object, nextQuestion: object | null, diagnostic: object }>}
 */
export async function submitDiagnosticAnswer({ diagnosticId, questionId, studentAnswer, isSkipped = false }) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/prep/diagnostic/answer`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ diagnosticId, questionId, studentAnswer, isSkipped }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to evaluate answer (HTTP ${res.status})`)
  }

  return data
}

/**
 * Completes or skips the diagnostic session early.
 *
 * @param {object} params
 * @param {string} params.diagnosticId
 * @param {boolean} [params.skipped=false]
 * @returns {Promise<{ success: boolean, diagnostic: object }>}
 */
export async function completeDiagnostic({ diagnosticId, skipped = false }) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/prep/diagnostic/complete`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ diagnosticId, skipped }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to complete diagnostic (HTTP ${res.status})`)
  }

  return data
}

/**
 * Retrieves diagnostic session details by ID.
 *
 * @param {string} diagnosticId
 * @returns {Promise<{ success: boolean, diagnostic: object }>}
 */
export async function fetchDiagnosticSession(diagnosticId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/prep/diagnostic/${encodeURIComponent(diagnosticId)}`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to fetch diagnostic session (HTTP ${res.status})`)
  }

  return data
}

/**
 * Requests Groq AI synthesis of a personalised preparation plan.
 *
 * @param {object} params
 * @param {string} params.sessionId
 * @param {string} [params.diagnosticId]
 * @returns {Promise<{ success: boolean, planId: string, plan: object }>}
 */
export async function generatePreparationPlan({ sessionId, diagnosticId }) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/prep/plan/generate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ sessionId, diagnosticId }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to generate preparation plan (HTTP ${res.status})`)
  }

  return data
}

/**
 * Retrieves a preparation plan by ID.
 *
 * @param {string} planId
 * @returns {Promise<{ success: boolean, plan: object }>}
 */
export async function fetchPreparationPlan(planId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/prep/plan/${encodeURIComponent(planId)}`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to fetch preparation plan (HTTP ${res.status})`)
  }

  return data
}

/**
 * Retrieves latest preparation plan for a role.
 *
 * @param {string} [roleId]
 * @returns {Promise<{ success: boolean, plan: object | null }>}
 */
export async function fetchLatestPreparationPlan(roleId) {
  const headers = await getAuthHeader()
  const url = roleId
    ? `${API_BASE}/prep/plan/latest?roleId=${encodeURIComponent(roleId)}`
    : `${API_BASE}/prep/plan/latest`
  const res = await fetch(url, { headers })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to fetch latest plan (HTTP ${res.status})`)
  }

  return data
}

/**
 * Customizes milestones or schedule in an existing plan.
 *
 * @param {string} planId
 * @param {object} updates - { milestones, weeklySchedule, overview }
 * @returns {Promise<{ success: boolean, plan: object }>}
 */
export async function customizePreparationPlan(planId, updates) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/prep/plan/${encodeURIComponent(planId)}/customize`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(updates),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to customize plan (HTTP ${res.status})`)
  }

  return data
}

/**
 * Accepts and finalizes a preparation plan.
 *
 * @param {string} planId
 * @returns {Promise<{ success: boolean, plan: object, message: string }>}
 */
export async function acceptPreparationPlan(planId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/prep/plan/${encodeURIComponent(planId)}/accept`, {
    method: 'POST',
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to accept plan (HTTP ${res.status})`)
  }

  return data
}

/**
 * Fetches the official skill taxonomy for a specific role.
 *
 * @param {string} roleId
 * @returns {Promise<{ success: boolean, roleId: string, roleTitle: string, subtitle: string, categories: Array }>}
 */
export async function fetchRoleSkills(roleId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/skills/${encodeURIComponent(roleId)}`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to fetch skills taxonomy (HTTP ${res.status})`)
  }

  return data
}

/**
 * Fetches the authenticated student's saved skill selection for a role.
 *
 * @param {string} roleId
 * @returns {Promise<{ exists: boolean, roleId: string, selectedSkills: Array, customSkills: Array, updatedAt?: string }>}
 */
export async function fetchStudentSkillSelection(roleId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/selection/${encodeURIComponent(roleId)}`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to fetch skill selection (HTTP ${res.status})`)
  }

  return data
}

/**
 * Saves the authenticated student's selected skills and custom skills for a role.
 *
 * @param {string} roleId
 * @param {{ selectedSkillIds: string[], customSkills: string[] }} payload
 * @returns {Promise<{ success: boolean, selection: object, message: string }>}
 */
export async function saveStudentSkillSelection(roleId, payload) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/selection/${encodeURIComponent(roleId)}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to save skill selection (HTTP ${res.status})`)
  }

  return data
}

/**
 * Starts or retrieves the active continuous learning session for a role.
 *
 * @param {string} [roleId='frontend-developer']
 * @returns {Promise<{ success: boolean, isNew: boolean, session: object }>}
 */
export async function startOrGetLearningSession(roleId = 'frontend-developer') {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/sessions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ roleId }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to initialize learning session (HTTP ${res.status})`)
  }

  return data
}

/**
 * Fetches learning session metadata.
 *
 * @param {string} sessionId
 * @returns {Promise<{ success: boolean, session: object }>}
 */
export async function fetchLearningSession(sessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/sessions/${encodeURIComponent(sessionId)}`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to retrieve learning session (HTTP ${res.status})`)
  }

  return data
}

/**
 * Fetches the ordered message history for a learning session.
 *
 * @param {string} sessionId
 * @returns {Promise<{ success: boolean, messages: Array }>}
 */
export async function fetchLearningMessages(sessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/sessions/${encodeURIComponent(sessionId)}/messages`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to retrieve conversation messages (HTTP ${res.status})`)
  }

  return data
}

/**
 * Sends a student message to the learning assistant and receives the AI response.
 *
 * @param {string} sessionId
 * @param {string} content
 * @returns {Promise<{ success: boolean, userMessage: object, assistantMessage: object, sessionContext: object }>}
 */
export async function sendLearningMessage(sessionId, content) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/sessions/${encodeURIComponent(sessionId)}/messages`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ content }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to send message (HTTP ${res.status})`)
  }

  return data
}

/**
 * Shared SSE stream parser for learning assistant endpoints.
 */
async function streamLearningSse(url, { method = 'POST', body = {}, signal, onMeta, onStatus, onDelta, onDone } = {}) {
  const headers = await getAuthHeader()
  const res = await fetch(url, {
    method,
    headers: {
      ...headers,
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(body),
    signal,
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || `Request failed (HTTP ${res.status})`)
  }

  const reader = res.body?.getReader()
  if (!reader) {
    throw new Error('Streaming response body is not available in this browser.')
  }

  const decoder = new TextDecoder()
  let buffer = ''
  let donePayload = null

  const dispatchEventBlock = (block) => {
    const lines = block.split('\n')
    let eventName = 'message'
    const dataLines = []
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim())
      }
    }
    if (dataLines.length === 0) return

    const rawData = dataLines.join('\n')
    let parsed
    try {
      parsed = JSON.parse(rawData)
    } catch {
      return
    }

    if (eventName === 'meta') onMeta?.(parsed)
    else if (eventName === 'status') onStatus?.(parsed)
    else if (eventName === 'delta') onDelta?.(parsed)
    else if (eventName === 'done') {
      donePayload = parsed
      onDone?.(parsed)
    } else if (eventName === 'error') {
      throw new Error(parsed.error || 'AI Learning Assistant generation temporarily failed.')
    }
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop() || ''

    for (const block of blocks) {
      if (block.trim()) {
        dispatchEventBlock(block)
      }
    }
  }

  if (buffer.trim()) {
    dispatchEventBlock(buffer)
  }

  return donePayload
}

/**
 * Streams a student message and receives real-time token deltas via SSE.
 */
export async function sendLearningMessageStream(
  sessionId,
  { content, learningMode = null, signal, onMeta, onStatus, onDelta, onDone } = {},
) {
  return streamLearningSse(
    `${API_BASE}/learning/sessions/${encodeURIComponent(sessionId)}/messages/stream`,
    {
      method: 'POST',
      body: { content, learningMode },
      signal,
      onMeta,
      onStatus,
      onDelta,
      onDone,
    },
  )
}

/**
 * Regenerates an assistant response via SSE streaming.
 */
export async function regenerateLearningMessageStream(
  sessionId,
  messageId,
  { learningMode = null, signal, onMeta, onStatus, onDelta, onDone } = {},
) {
  return streamLearningSse(
    `${API_BASE}/learning/sessions/${encodeURIComponent(sessionId)}/messages/${encodeURIComponent(messageId)}/regenerate/stream`,
    {
      method: 'POST',
      body: { learningMode },
      signal,
      onMeta,
      onStatus,
      onDelta,
      onDone,
    },
  )
}

/**
 * Edits and resubmits a user message, streaming the fresh assistant reply via SSE.
 */
export async function editLearningMessageStream(
  sessionId,
  messageId,
  { content, learningMode = null, signal, onMeta, onStatus, onDelta, onDone } = {},
) {
  return streamLearningSse(
    `${API_BASE}/learning/sessions/${encodeURIComponent(sessionId)}/messages/${encodeURIComponent(messageId)}/stream`,
    {
      method: 'PUT',
      body: { content, learningMode },
      signal,
      onMeta,
      onStatus,
      onDelta,
      onDone,
    },
  )
}

/**
 * Saves student feedback ('up' | 'down' | null) on an assistant message.
 */
export async function submitLearningMessageFeedback(sessionId, messageId, feedback) {
  const headers = await getAuthHeader()
  const res = await fetch(
    `${API_BASE}/learning/sessions/${encodeURIComponent(sessionId)}/messages/${encodeURIComponent(messageId)}/feedback`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ feedback }),
    },
  )

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to submit feedback (HTTP ${res.status})`)
  }

  return data
}

/**
 * Clears message history for a learning session (resets to empty hero).
 *
 * @param {string} sessionId
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export async function clearLearningMessages(sessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/sessions/${encodeURIComponent(sessionId)}/messages`, {
    method: 'DELETE',
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to clear messages (HTTP ${res.status})`)
  }

  return data
}


/**
 * Phase 3.3: Creates a brand new, independent conversation snapshotting selected skills.
 *
 * @param {string} roleId
 * @param {{ selectedSkillIds?: string[], customSkills?: object[], initialTitle?: string }} [payload={}]
 * @returns {Promise<{ success: boolean, conversation: object }>}
 */
export async function createLearningConversation(roleId = 'frontend-developer', payload = {}) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/conversations`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ roleId, ...payload }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to create conversation (HTTP ${res.status})`)
  }

  return data
}

/**
 * Phase 3.3: Lists the student's saved conversations for a role.
 *
 * @param {string} [roleId='frontend-developer']
 * @param {{ search?: string, limit?: number }} [options={}]
 * @returns {Promise<{ success: boolean, conversations: Array<object> }>}
 */
export async function fetchStudentConversations(roleId = 'frontend-developer', options = {}) {
  const headers = await getAuthHeader()
  const queryParams = new URLSearchParams()
  if (roleId) queryParams.set('roleId', roleId)
  if (options.search) queryParams.set('search', options.search)
  if (options.limit) queryParams.set('limit', String(options.limit))

  const res = await fetch(`${API_BASE}/learning/conversations?${queryParams.toString()}`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to retrieve conversations (HTTP ${res.status})`)
  }

  return data
}

/**
 * Phase 3.3: Renames an existing conversation.
 *
 * @param {string} sessionId
 * @param {string} title
 * @returns {Promise<{ success: boolean, conversation: object, message: string }>}
 */
export async function renameLearningConversation(sessionId, title) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/conversations/${encodeURIComponent(sessionId)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ title }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to rename conversation (HTTP ${res.status})`)
  }

  return data
}

/**
 * Phase 3.3: Soft deletes a conversation.
 *
 * @param {string} sessionId
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export async function deleteLearningConversation(sessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/learning/conversations/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Failed to delete conversation (HTTP ${res.status})`)
  }

  return data
}

// =============================================================================
// PHASE 3.4: TECHNICAL INTERVIEW & ADAPTIVE CROSS-QUESTIONING API
// =============================================================================

/**
 * Starts an adaptive contextual interview seeded from an existing learning conversation.
 *
 * @param {object} payload
 * @param {string} payload.sourceConversationId
 * @param {number} [payload.durationMinutes=30]
 * @param {string} [payload.interviewStyle='mixed']
 * @returns {Promise<{ success: boolean, interviewSessionId: string, session: object }>}
 */
export async function startContextualInterview({ sourceConversationId, durationMinutes = 30, interviewStyle = 'mixed' }) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/interview/contextual/start`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ sourceConversationId, durationMinutes, interviewStyle }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Failed to start contextual interview (HTTP ${res.status})`)
  }

  return data
}

/**
 * Transitions a contextual interview session from 'ready_to_start' to 'in_progress',
 * generating the first grounded question based on conversation evidence.
 *
 * @param {string} interviewSessionId
 * @returns {Promise<{ success: boolean, session: object }>}
 */
export async function beginInterviewSession(interviewSessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/interview/sessions/${encodeURIComponent(interviewSessionId)}/begin`, {
    method: 'POST',
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Failed to begin interview (HTTP ${res.status})`)
  }

  return data
}

/**
 * Phase 3.5: Starts a standalone technical interview with role, skills, experience level, and style.
 *
 * @param {object} payload
 * @param {string} payload.roleId
 * @param {string[]} [payload.selectedSkillIds]
 * @param {string[]} [payload.targetTopics]
 * @param {string} [payload.interviewStyle='mixed']
 * @param {string} [payload.experienceLevel='intermediate']
 * @param {number} [payload.durationMinutes=30]
 * @returns {Promise<{ success: boolean, interviewSessionId: string, session: object }>}
 */
export async function startStandaloneInterview(payload) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/interview/studio/start`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Failed to start standalone interview (HTTP ${res.status})`)
  }

  return data
}

/**
 * Phase 3.5: Lists the student's past interview sessions (both standalone and contextual).
 *
 * @param {object} [params={}]
 * @param {string} [params.roleId]
 * @param {number} [params.limit=20]
 * @returns {Promise<{ success: boolean, sessions: Array<object> }>}
 */
export async function fetchInterviewSessions(params = {}) {
  const headers = await getAuthHeader()
  const query = new URLSearchParams()
  if (params.roleId) query.set('roleId', params.roleId)
  if (params.limit) query.set('limit', String(params.limit))

  const res = await fetch(`${API_BASE}/interview/sessions?${query.toString()}`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Failed to fetch interview sessions (HTTP ${res.status})`)
  }

  return data
}

/**
 * Loads interview session state by ID (resumes in-progress interview or displays completed report).
 *
 * @param {string} interviewSessionId
 * @returns {Promise<{ success: boolean, session: object }>}
 */
export async function fetchInterviewSession(interviewSessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/interview/sessions/${encodeURIComponent(interviewSessionId)}`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Failed to fetch interview session (HTTP ${res.status})`)
  }

  return data
}

/**
 * Submits an answer for the active turn in an interview session.
 *
 * @param {string} interviewSessionId
 * @param {object} payload
 * @param {string} [payload.studentAnswer]
 * @param {string} [payload.studentCode]
 * @param {number} [payload.timeSpentSeconds]
 * @param {number} [payload.turnIndex]
 * @returns {Promise<{ success: boolean, completed: boolean, conversationalFeedback: string, session: object }>}
 */
export async function submitInterviewAnswer(interviewSessionId, payload) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/interview/sessions/${encodeURIComponent(interviewSessionId)}/answer`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Failed to submit answer (HTTP ${res.status})`)
  }

  return data
}

/**
 * Requests a progressive hint for the active question (max 2 per question).
 *
 * @param {string} interviewSessionId
 * @returns {Promise<{ success: boolean, hint: string, hintsRemaining: number }>}
 */
export async function requestInterviewHint(interviewSessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/interview/sessions/${encodeURIComponent(interviewSessionId)}/hint`, {
    method: 'POST',
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Failed to request hint (HTTP ${res.status})`)
  }

  return data
}

/**
 * Skips the active question and pivots laterally to the next topic.
 *
 * @param {string} interviewSessionId
 * @returns {Promise<{ success: boolean, completed: boolean, session: object }>}
 */
export async function skipInterviewQuestion(interviewSessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/interview/sessions/${encodeURIComponent(interviewSessionId)}/skip`, {
    method: 'POST',
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Failed to skip question (HTTP ${res.status})`)
  }

  return data
}

/**
 * Concludes an interview session early and synthesizes final report.
 *
 * @param {string} interviewSessionId
 * @returns {Promise<{ success: boolean, report: object, session: object }>}
 */
export async function concludeInterview(interviewSessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/interview/sessions/${encodeURIComponent(interviewSessionId)}/conclude`, {
    method: 'POST',
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Failed to conclude interview (HTTP ${res.status})`)
  }

  return data
}

/**
 * Retrieves the comprehensive final report of a completed interview.
 *
 * @param {string} interviewSessionId
 * @returns {Promise<{ success: boolean, report: object, sessionSummary: object }>}
 */
export async function fetchInterviewReport(interviewSessionId) {
  const headers = await getAuthHeader()
  const res = await fetch(`${API_BASE}/interview/sessions/${encodeURIComponent(interviewSessionId)}/report`, {
    headers,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Failed to fetch report (HTTP ${res.status})`)
  }

  return data
}

// ==========================================================================
// PHASE 1.5: SKILL ASSESSMENT & PERSONALIZED ROADMAP API
// ==========================================================================

async function assessmentJsonFetch(url, options = {}) {
  const headers = await getAuthHeader()
  const res = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.details || `Request failed (HTTP ${res.status})`)
  }
  return data
}

export function fetchAssessmentOverview(roleId = 'frontend-developer') {
  return assessmentJsonFetch(`${API_BASE}/assessment/overview/${encodeURIComponent(roleId)}`)
}

export function saveSelfAssessment(payload) {
  return assessmentJsonFetch(`${API_BASE}/assessment/self-assessment`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function startSkillDiagnostic(assessmentId) {
  return assessmentJsonFetch(`${API_BASE}/assessment/${encodeURIComponent(assessmentId)}/diagnostic/start`, {
    method: 'POST',
  })
}

export function saveDiagnosticAnswer(assessmentId, payload) {
  return assessmentJsonFetch(`${API_BASE}/assessment/${encodeURIComponent(assessmentId)}/answer`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function postponeSkillAssessment(assessmentId) {
  return assessmentJsonFetch(`${API_BASE}/assessment/${encodeURIComponent(assessmentId)}/postpone`, {
    method: 'POST',
  })
}

export function submitSkillAssessment(assessmentId, answers = {}) {
  return assessmentJsonFetch(`${API_BASE}/assessment/${encodeURIComponent(assessmentId)}/submit`, {
    method: 'POST',
    body: JSON.stringify({ answers }),
  })
}

export function fetchSkillAssessment(assessmentId) {
  return assessmentJsonFetch(`${API_BASE}/assessment/${encodeURIComponent(assessmentId)}`)
}

export function generateSkillRoadmap(assessmentId, forceRegenerate = false) {
  return assessmentJsonFetch(`${API_BASE}/assessment/${encodeURIComponent(assessmentId)}/roadmap/generate`, {
    method: 'POST',
    body: JSON.stringify({ forceRegenerate }),
  })
}

export function fetchPersonalizedRoadmap(roadmapId) {
  return assessmentJsonFetch(`${API_BASE}/assessment/roadmap/${encodeURIComponent(roadmapId)}`)
}

export function fetchRoleRoadmaps(roleId = 'frontend-developer') {
  return assessmentJsonFetch(`${API_BASE}/assessment/roadmaps/${encodeURIComponent(roleId)}`)
}

export function updateRoadmapTopicStatus(roadmapId, topicId, status, confirmPracticed = false) {
  return assessmentJsonFetch(
    `${API_BASE}/assessment/roadmap/${encodeURIComponent(roadmapId)}/topics/${encodeURIComponent(topicId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, confirmPracticed }),
    },
  )
}

export function startLearningFromTopic(roadmapId, topicId) {
  return assessmentJsonFetch(
    `${API_BASE}/assessment/roadmap/${encodeURIComponent(roadmapId)}/topics/${encodeURIComponent(topicId)}/start-learning`,
    {
      method: 'POST',
    },
  )
}

export function completeOnboardingAndRoadmap(payload) {
  return assessmentJsonFetch(`${API_BASE}/assessment/onboarding/complete`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function startAssistantFromRoadmap(roadmapId) {
  return assessmentJsonFetch(
    `${API_BASE}/assessment/roadmap/${encodeURIComponent(roadmapId)}/start-assistant`,
    {
      method: 'POST',
    },
  )
}

export function initiateLearningSession(sessionId) {
  return assessmentJsonFetch(
    `${API_BASE}/learning/sessions/${encodeURIComponent(sessionId)}/initiate`,
    {
      method: 'POST',
    },
  )
}

export function fetchJourneysOverview() {
  return assessmentJsonFetch(`${API_BASE}/journeys/overview`)
}

export function fetchSkillJourney(roleId, skillId, skillName = null) {
  const qs = skillName ? `?skillName=${encodeURIComponent(skillName)}` : ''
  return assessmentJsonFetch(
    `${API_BASE}/journeys/skill/${encodeURIComponent(roleId)}/${encodeURIComponent(skillId)}${qs}`,
  )
}

export function startNewLearningJourney(payload) {
  return assessmentJsonFetch(`${API_BASE}/journeys/start-new`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function saveJourneyOnboardingDraft(journeyId, payload) {
  return assessmentJsonFetch(`${API_BASE}/journeys/${encodeURIComponent(journeyId)}/onboarding-draft`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function completeJourneyOnboarding(payload) {
  return assessmentJsonFetch(`${API_BASE}/journeys/complete-onboarding`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateJourneyPreferences(journeyId, payload) {
  return assessmentJsonFetch(`${API_BASE}/journeys/${encodeURIComponent(journeyId)}/preferences`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function resumeLearningJourney(journeyId) {
  return assessmentJsonFetch(`${API_BASE}/journeys/${encodeURIComponent(journeyId)}/resume`, {
    method: 'POST',
  })
}

export function archiveLearningJourney(journeyId) {
  return assessmentJsonFetch(`${API_BASE}/journeys/${encodeURIComponent(journeyId)}/archive`, {
    method: 'PATCH',
  })
}

// ==========================================================================
// ADAPTIVE PRACTICE & PERSONALIZED MOCK INTERVIEW ECOSYSTEM API
// ==========================================================================

export function fetchPracticeAdaptiveContext({ roleId, skillId, skillName, topicTitle, difficulty } = {}) {
  const qs = new URLSearchParams()
  if (roleId) qs.set('roleId', roleId)
  if (skillId) qs.set('skillId', skillId)
  if (skillName) qs.set('skillName', skillName)
  if (topicTitle) qs.set('topicTitle', topicTitle)
  if (difficulty) qs.set('difficulty', difficulty)
  return assessmentJsonFetch(`${API_BASE}/practice/profile?${qs.toString()}`)
}

export function startAdaptivePractice(payload) {
  return assessmentJsonFetch(`${API_BASE}/practice/start`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function saveAdaptivePracticeAnswer(practiceSessionId, payload) {
  return assessmentJsonFetch(
    `${API_BASE}/practice/${encodeURIComponent(practiceSessionId)}/answer`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
  )
}

export function submitAdaptivePractice(practiceSessionId, payload = {}) {
  return assessmentJsonFetch(
    `${API_BASE}/practice/${encodeURIComponent(practiceSessionId)}/submit`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )
}

export function retryIncorrectAdaptivePractice(practiceSessionId) {
  return assessmentJsonFetch(
    `${API_BASE}/practice/${encodeURIComponent(practiceSessionId)}/retry-incorrect`,
    {
      method: 'POST',
    },
  )
}

export function fetchPracticeHistory({ skillId, mode, limit = 30 } = {}) {
  const qs = new URLSearchParams()
  if (skillId) qs.set('skillId', skillId)
  if (mode) qs.set('mode', mode)
  if (limit) qs.set('limit', String(limit))
  return assessmentJsonFetch(`${API_BASE}/practice/history?${qs.toString()}`)
}

export function fetchPracticeSessionById(practiceSessionId) {
  return assessmentJsonFetch(
    `${API_BASE}/practice/${encodeURIComponent(practiceSessionId)}`,
  )
}

export function fetchInterviewStudioContext({ roleId, skillId, skillName, topicTitle } = {}) {
  const qs = new URLSearchParams()
  if (roleId) qs.set('roleId', roleId)
  if (skillId) qs.set('skillId', skillId)
  if (skillName) qs.set('skillName', skillName)
  if (topicTitle) qs.set('topicTitle', topicTitle)
  return assessmentJsonFetch(`${API_BASE}/interview/studio/context?${qs.toString()}`)
}

export function pauseInterviewSession(interviewSessionId) {
  return assessmentJsonFetch(
    `${API_BASE}/interview/sessions/${encodeURIComponent(interviewSessionId)}/pause`,
    { method: 'POST' },
  )
}

export function retryInterviewSession(interviewSessionId) {
  return assessmentJsonFetch(
    `${API_BASE}/interview/sessions/${encodeURIComponent(interviewSessionId)}/retry`,
    { method: 'POST' },
  )
}

export function fetchUnifiedHistory({ filter = 'all', limit = 40 } = {}) {
  const qs = new URLSearchParams()
  if (filter) qs.set('filter', filter)
  if (limit) qs.set('limit', String(limit))
  return assessmentJsonFetch(`${API_BASE}/history/unified?${qs.toString()}`)
}
