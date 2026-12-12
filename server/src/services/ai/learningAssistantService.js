import { GroqProvider, MockGroqProvider } from './groqProvider.js'
import { AI_CONFIG } from './aiConfig.js'
import { retrieveKnowledge } from '../retrieval/hybridRetriever.js'

/**
 * Extracts and unescapes the `"reply"` string field incrementally from a streamed JSON object.
 * Emits clean Markdown/prose chunks as soon as characters arrive rather than raw JSON syntax.
 *
 * @param {(text: string) => void} onReplyDelta
 * @returns {(chunk: string) => void}
 */
function createJsonReplyStreamExtractor(onReplyDelta) {
  let state = 'SEEK_KEY' // SEEK_KEY | SEEK_COLON | SEEK_VALUE_START | IN_VALUE | DONE
  let inString = false
  let escaped = false
  let braceDepth = 0
  let currentKey = ''
  let unicodeRemaining = 0
  let unicodeBuf = ''

  const pushReplyChar = (ch, out) => {
    out.push(ch)
  }

  return (chunk) => {
    if (!chunk || state === 'DONE') return
    const out = []

    for (let i = 0; i < chunk.length; i++) {
      const ch = chunk[i]

      if (state === 'IN_VALUE') {
        if (unicodeRemaining > 0) {
          unicodeBuf += ch
          unicodeRemaining--
          if (unicodeRemaining === 0) {
            const code = parseInt(unicodeBuf, 16)
            if (!Number.isNaN(code)) {
              pushReplyChar(String.fromCharCode(code), out)
            }
            unicodeBuf = ''
          }
          continue
        }

        if (escaped) {
          escaped = false
          if (ch === 'n') pushReplyChar('\n', out)
          else if (ch === 'r') pushReplyChar('\r', out)
          else if (ch === 't') pushReplyChar('\t', out)
          else if (ch === 'b') pushReplyChar('\b', out)
          else if (ch === 'f') pushReplyChar('\f', out)
          else if (ch === 'u') {
            unicodeRemaining = 4
            unicodeBuf = ''
          } else {
            pushReplyChar(ch, out)
          }
          continue
        }

        if (ch === '\\') {
          escaped = true
          continue
        }

        if (ch === '"') {
          state = 'DONE'
          break
        }

        pushReplyChar(ch, out)
        continue
      }

      if (inString) {
        if (escaped) {
          escaped = false
          if (braceDepth === 1 && state === 'SEEK_KEY') {
            currentKey += ch
          }
          continue
        }
        if (ch === '\\') {
          escaped = true
          continue
        }
        if (ch === '"') {
          inString = false
          if (braceDepth === 1 && state === 'SEEK_KEY') {
            if (currentKey === 'reply') {
              state = 'SEEK_COLON'
            }
            currentKey = ''
          }
          continue
        }
        if (braceDepth === 1 && state === 'SEEK_KEY') {
          currentKey += ch
        }
        continue
      }

      if (ch === '{') {
        braceDepth++
        continue
      }
      if (ch === '}') {
        braceDepth = Math.max(0, braceDepth - 1)
        continue
      }

      if (state === 'SEEK_COLON') {
        if (ch === ':') {
          state = 'SEEK_VALUE_START'
        } else if (!/\s/.test(ch)) {
          state = 'SEEK_KEY'
        }
        continue
      }

      if (state === 'SEEK_VALUE_START') {
        if (ch === '"') {
          state = 'IN_VALUE'
          escaped = false
        } else if (!/\s/.test(ch)) {
          state = 'DONE'
        }
        continue
      }

      if (ch === '"') {
        inString = true
        escaped = false
        if (braceDepth === 1 && state === 'SEEK_KEY') {
          currentKey = ''
        }
      }
    }

    if (out.length > 0) {
      onReplyDelta(out.join(''))
    }
  }
}

/**
 * Learning Assistant Service (Phase 3.2: Skill-Focused Intelligent Teaching)
 * Orchestrates continuous, single-thread learning conversations powered by real Groq inference.
 * Supports three intelligent teaching modes:
 * - Mode A: Complete Learning Roadmap (8 comprehensive stages from beginner to interview-ready)
 * - Mode B: Detailed Concept Teaching (in-depth interview-ready explanations, mental models, code, pitfall & interview QA)
 * - Mode C: Conversational Follow-up (contextual exploration, exercises, drill-downs, skill transitions)
 */
class LearningAssistantService {
  constructor() {
    this.provider = null
    this.initProvider()
  }

  initProvider() {
    try {
      if (process.env.GROQ_API_KEY) {
        this.provider = new GroqProvider({
          model: process.env.GROQ_MODEL || AI_CONFIG.groq.defaultModel,
        })
      } else {
        console.warn('[LearningAssistantService] GROQ_API_KEY not found. Using MockGroqProvider.')
        this.provider = new MockGroqProvider()
      }
    } catch (err) {
      console.warn('[LearningAssistantService] Failed to init GroqProvider, falling back to mock:', err.message)
      this.provider = new MockGroqProvider()
    }
  }

  /**
   * Builds shared prompt/history context for both standard and streaming responses.
   */
  async _prepareGenerationContext({
    session,
    userMessage,
    conversationHistory = [],
    learningMode = null,
    assessmentContext = null,
  }) {
    if (!this.provider || !this.provider.isAvailable()) {
      this.initProvider()
    }

    const roleTitle = session.roleTitle || 'Frontend Developer'
    const roleId = session.roleId || 'frontend-developer'
    const selectedSkills = session.selectedSkills || []
    const customSkills = session.customSkills || []
    const context = session.currentLearningContext || {}

    const allSkillsList = [
      ...selectedSkills.map((s) => s.name),
      ...customSkills.map((c) => c.name),
    ]
    const skillsString = allSkillsList.length > 0 ? allSkillsList.join(', ') : 'Modern Frontend Technologies'
    const userMsgLower = userMessage.toLowerCase()

    // 1. Target Skill Resolution
    let explicitSkill = null
    const skillPatterns = [
      { name: 'HTML', match: ['html', 'semantic html', 'html5', 'void element', 'forms'] },
      { name: 'CSS', match: ['css', 'css3', 'flexbox', 'grid', 'responsive design', 'box model'] },
      { name: 'JavaScript', match: ['javascript', 'js', 'closures', 'event loop', 'es6', 'prototype', 'dom'] },
      { name: 'TypeScript', match: ['typescript', 'ts', 'types', 'generics', 'interfaces'] },
      { name: 'React', match: ['react', 'jsx', 'usestate', 'useeffect', 'hooks', 'virtual dom', 'next.js', 'nextjs'] },
      { name: 'Git & GitHub', match: ['git', 'github', 'gitlab', 'version control', 'branching', 'merge'] },
      { name: 'Web APIs', match: ['web api', 'fetch', 'axios', 'rest api', 'http', 'async'] },
      { name: 'Testing', match: ['testing', 'jest', 'cypress', 'unit test', 'vitest'] },
    ]

    for (const sk of skillPatterns) {
      if (sk.match.some((kw) => userMsgLower.includes(kw))) {
        explicitSkill = sk.name
        break
      }
    }

    // Check for skill transition commands: "I already know HTML. Let's start CSS"
    if (userMsgLower.includes('start ') || userMsgLower.includes('switch to ') || userMsgLower.includes('move to ')) {
      for (const sk of skillPatterns) {
        if (userMsgLower.includes(`start ${sk.name.toLowerCase()}`) || userMsgLower.includes(`to ${sk.name.toLowerCase()}`)) {
          explicitSkill = sk.name
          context.activeSkill = sk.name
          break
        }
      }
    }

    const targetSkill = explicitSkill || context.activeSkill || allSkillsList[0] || 'Frontend Development'
    if (explicitSkill && context.activeSkill !== explicitSkill) {
      context.activeSkill = explicitSkill
    }

    // 2. Intelligent Teaching Mode Detection
    const isModeA =
      (userMsgLower.includes('from scratch') ||
        userMsgLower.includes('roadmap') ||
        userMsgLower.includes('learning path') ||
        userMsgLower.includes('study plan') ||
        userMsgLower.includes('curriculum')) &&
      !userMsgLower.includes('explain') &&
      !userMsgLower.includes('teach this topic') &&
      !userMsgLower.includes('void element')

    const isModeB =
      !isModeA &&
      (userMsgLower.includes('explain') ||
        userMsgLower.includes('what is') ||
        userMsgLower.includes('what are') ||
        userMsgLower.includes('how does') ||
        userMsgLower.includes('teach me') ||
        userMsgLower.includes('in detail') ||
        userMsgLower.includes('deep dive') ||
        userMsgLower.includes('void element') ||
        userMsgLower.includes('closure') ||
        userMsgLower.includes('usestate') ||
        userMsgLower.includes('semantic html') ||
        userMsgLower.includes('forms'))

    const detectedMode = isModeA ? 'MODE_A_ROADMAP' : isModeB ? 'MODE_B_DETAILED_TEACHING' : 'MODE_C_FOLLOW_UP'

    // 3. Retrieve RAG Evidence if query involves technical concepts
    let retrievedEvidence = []
    try {
      const searchRes = await retrieveKnowledge({
        query: userMessage,
        roleId,
        limit: 3,
      })
      if (searchRes?.results?.length > 0) {
        retrievedEvidence = searchRes.results
      }
    } catch (ragErr) {
      console.warn('[LearningAssistantService] RAG retrieval skipped or failed:', ragErr.message)
    }

    // 4. Format System Prompt with Strict Skill-Focused & 3-Mode Teaching Rules
    const systemPrompt = this.buildSystemPrompt({
      roleTitle,
      roleId,
      skillsString,
      allSkillsList,
      context,
      targetSkill,
      detectedMode,
      retrievedEvidence,
      learningMode,
      assessmentContext,
    })

    // 5. Format Conversation History for Groq
    const formattedMessages = [
      { role: 'system', content: systemPrompt },
    ]

    const recentHistory = conversationHistory.slice(-4)
    for (const msg of recentHistory) {
      if (msg.role === 'user' || msg.role === 'assistant') {
        let content = msg.content || ''
        if (msg.role === 'assistant' && content.length > 500) {
          content = content.slice(0, 450) + '... [earlier response truncated for brevity]'
        }
        formattedMessages.push({
          role: msg.role,
          content,
        })
      }
    }

    formattedMessages.push({
      role: 'user',
      content: userMessage,
    })

    const targetMaxTokens =
      detectedMode === 'MODE_A_ROADMAP' ? 2200 : detectedMode === 'MODE_B_DETAILED_TEACHING' ? 1600 : 1200

    return {
      roleTitle,
      skillsString,
      allSkillsList,
      context,
      targetSkill,
      isModeA,
      formattedMessages,
      targetMaxTokens,
    }
  }

  /**
   * Sanitizes and validates raw AI completion output into the persistent assistant payload.
   */
  _finalizeAssistantPayload({
    completion,
    roleTitle,
    skillsString,
    targetSkill,
    allSkillsList,
    context,
    isModeA,
  }) {
    const rawContent = completion.content
    let responseObj = typeof rawContent === 'object' && rawContent !== null ? rawContent : {}

    if (typeof rawContent === 'string') {
      try {
        responseObj = JSON.parse(rawContent)
      } catch {
        responseObj = { reply: rawContent, type: 'text' }
      }
    }

    let reply = responseObj.reply || ''

    const FORBIDDEN_HEADER_MAP = [
      [/^#{1,4}\s*Common Pitfalls:?/gim, '### Common Pitfalls & Things to Watch Out For:'],
      [/^#{1,4}\s*Conceptual Foundations:?/gim, '### Concept Overview & Why It Matters:'],
      [/^#{1,4}\s*Core Concepts and Invariants:?/gim, '### Key Concepts & Rules:'],
      [/^#{1,4}\s*Step-by-Step Algorithmic Mechanics:?/gim, '### How It Works Under The Hood:'],
      [/^#{1,4}\s*Practical Implementation:?/gim, '### Practical Code Examples:'],
      [/^#{1,4}\s*Complexity Analysis:?/gim, '### Performance & Memory Considerations:'],
      [/^#{1,4}\s*Technical Interview Strategy:?/gim, '### In Technical Interviews:'],
      [/^#{1,4}\s*Production Engineering Application:?/gim, '### Real-World Production Patterns:'],
      [/^#{1,4}\s*Learning Objectives:?/gim, ''],
    ]
    for (const [pattern, rep] of FORBIDDEN_HEADER_MAP) {
      reply = reply.replace(pattern, rep)
    }

    let type = responseObj.type || 'text'
    const isOutOfScope = Boolean(responseObj.isOutOfScope)
    let structuredData = null
    const suggestedActions = Array.isArray(responseObj.suggestedActions)
      ? responseObj.suggestedActions.slice(0, 2)
      : []

    if (isOutOfScope) {
      type = 'text'
      if (!reply || reply.length < 20) {
        reply = `I'm your **${roleTitle}** mentor, so I focus strictly on your ${roleTitle} track (**${skillsString}**). While that's an interesting subject, it falls outside our scope. Would you like to dive into **${targetSkill}** or another skill instead?`
      }
      suggestedActions.length = 0
      if (allSkillsList.length > 0) {
        suggestedActions.push(`Teach me ${allSkillsList[0]}`)
      }
    } else if (type === 'roadmap' && isModeA && responseObj.roadmap) {
      structuredData = { roadmap: this.validateRoadmap(responseObj.roadmap, targetSkill) }
    } else if (responseObj.prerequisiteCheck) {
      type = 'prerequisite_check'
      structuredData = { prerequisiteCheck: responseObj.prerequisiteCheck }
    } else {
      type = 'text'
    }

    const detectedKnowledge = responseObj.detectedKnowledge || {}
    if (Array.isArray(detectedKnowledge.stated) && detectedKnowledge.stated.length > 0) {
      const existing = new Set(context.statedKnowledge || [])
      detectedKnowledge.stated.forEach((k) => existing.add(k))
      context.statedKnowledge = Array.from(existing)
    }

    if (detectedKnowledge.activeSkill) {
      context.activeSkill = detectedKnowledge.activeSkill
    } else if (targetSkill) {
      context.activeSkill = targetSkill
    }

    if (structuredData?.roadmap) {
      context.generatedRoadmap = structuredData.roadmap
    }

    return {
      reply,
      type,
      structuredData,
      suggestedActions,
      providerMetadata: {
        provider: this.provider.providerId || 'groq',
        model: completion.model || this.provider.modelId || 'openai/gpt-oss-120b',
        durationMs: completion.durationMs,
        promptTokens: completion.tokenUsage?.promptTokens || 0,
        completionTokens: completion.tokenUsage?.completionTokens || 0,
        totalTokens: completion.tokenUsage?.totalTokens || 0,
      },
    }
  }

  /**
   * Generates a conversational assistant response for the student's learning session.
   *
   * @param {object} params
   * @param {object} params.session - The LearningSession document
   * @param {string} params.userMessage - The student's input message
   * @param {Array<object>} [params.conversationHistory=[]] - Recent conversation history
   * @param {string|null} [params.learningMode=null] - Active UI workspace mode hint
   * @returns {Promise<{ reply: string, type: string, structuredData: object | null, suggestedActions: string[], providerMetadata: object }>}
   */
  async generateAssistantResponse({
    session,
    userMessage,
    conversationHistory = [],
    learningMode = null,
    assessmentContext = null,
  }) {
    const prep = await this._prepareGenerationContext({
      session,
      userMessage,
      conversationHistory,
      learningMode,
      assessmentContext,
    })

    let completion
    try {
      completion = await this.provider.chatCompletion({
        messages: prep.formattedMessages,
        responseFormat: { type: 'json_object' },
        temperature: 0.4,
        maxTokens: prep.targetMaxTokens,
      })
    } catch (groqErr) {
      const isJsonBoundaryErr =
        groqErr.message?.includes('json_validate_failed') ||
        groqErr.message?.includes('max completion tokens') ||
        groqErr.message?.includes('Failed to generate JSON')

      if (isJsonBoundaryErr) {
        console.warn(
          '[LearningAssistantService] Groq JSON completion token boundary reached, retrying with streamlined context...',
        )
        const streamlinedMessages = [
          prep.formattedMessages[0],
          {
            role: 'user',
            content: `${userMessage}\n\n[INSTRUCTION: Provide a direct, friendly, conversational explanation under 350 words. Return a strictly valid JSON object matching: { "reply": "...", "type": "text", "suggestedActions": ["..."] }]`,
          },
        ]
        completion = await this.provider.chatCompletion({
          messages: streamlinedMessages,
          responseFormat: { type: 'json_object' },
          temperature: 0.3,
          maxTokens: 1100,
        })
      } else {
        throw groqErr
      }
    }

    return this._finalizeAssistantPayload({
      completion,
      ...prep,
    })
  }

  /**
   * Generates a natural opening greeting + Lesson 1 kickoff from the AI Mentor
   * when entering the AI Learning Assistant right after onboarding / roadmap generation.
   */
  async generateInitialMentorGreeting({ session, assessmentContext = null }) {
    const activeSkill =
      session?.currentLearningContext?.activeSkill ||
      session?.selectedSkills?.[0]?.name ||
      'React'
    const currentTopic = session?.currentLearningContext?.currentTopic || null
    const currentMilestone = session?.currentLearningContext?.currentMilestone || null

    const roadmaps = assessmentContext?.roadmaps || []
    const matchingRoadmap =
      roadmaps.find((r) => r.skillName?.toLowerCase() === activeSkill.toLowerCase()) ||
      roadmaps[0] ||
      null

    let targetTopicTitle = currentTopic
    let targetTopicDesc = ''
    let targetStageTitle = currentMilestone

    if (matchingRoadmap) {
      const targetTopicId =
        session?.currentLearningContext?.generatedRoadmap?.recommendedTopicId ||
        matchingRoadmap.recommendedTopicId
      for (const st of matchingRoadmap.stages || []) {
        const match =
          (targetTopicId && (st.topics || []).find((t) => t.topicId === targetTopicId)) ||
          (!targetTopicTitle && st.topics?.[0])
        if (match) {
          targetStageTitle = targetStageTitle || st.title
          targetTopicTitle = targetTopicTitle || match.title
          targetTopicDesc = match.description || ''
          break
        }
      }
    }

    const syntheticKickoff = `I just finished my ${activeSkill} onboarding and generated my personalized roadmap${
      targetTopicTitle ? ` starting with "${targetTopicTitle}"` : ''
    }. Please welcome me briefly based on what you already know about my goals and start teaching the very first concept right away (one concept at a time, natural ChatGPT conversational tone, do NOT dump the whole roadmap).`

    const prep = await this._prepareGenerationContext({
      session,
      userMessage: syntheticKickoff,
      conversationHistory: [],
      learningMode: 'learn',
      assessmentContext,
    })

    const kickoffSystemOverride = {
      role: 'system',
      content: `${prep.formattedMessages[0].content}

SPECIAL OPENING CONVERSATION RULES FOR THIS FIRST MESSAGE:
- The student has JUST completed onboarding and entered the AI Learning Assistant from their personalized roadmap.
- You ALREADY know their 5 onboarding answers, inferred experience level, learning goal, daily pace, and roadmap from context above.
- Do NOT re-ask their experience level, goals, or daily time!
- Do NOT print or dump the entire multi-stage roadmap (the student already sees their roadmap in the side panel).
- Briefly acknowledge their goal and starting point in 1-2 natural, warm sentences (mentioning "${
        targetStageTitle || activeSkill
      }" if relevant), then immediately begin teaching **${
        targetTopicTitle || `${activeSkill} Core Mental Model`
      }**${targetTopicDesc ? ` (${targetTopicDesc})` : ''} clearly and conversationally.
- Teach ONE core concept right now, include one clean practical code snippet if appropriate, and end with a single light conversational check-in question (NOT a multi-question quiz).
- Return strictly valid JSON with "type": "text", conversational Markdown "reply", and up to 2 short "suggestedActions".`,
    }

    const completion = await this.provider.chatCompletion({
      messages: [
        kickoffSystemOverride,
        {
          role: 'user',
          content: `Start our personalized ${activeSkill} session on "${
            targetTopicTitle || `${activeSkill} Foundations`
          }".`,
        },
      ],
      responseFormat: { type: 'json_object' },
      temperature: 0.45,
      maxTokens: 1300,
    })

    return this._finalizeAssistantPayload({
      completion,
      ...prep,
    })
  }

  /**
   * Streams a conversational assistant response token-by-token using SSE callbacks.
   */
  async generateAssistantResponseStream({
    session,
    userMessage,
    conversationHistory = [],
    learningMode = null,
    assessmentContext = null,
    signal,
    onStatus,
    onDelta,
  }) {
    const prep = await this._prepareGenerationContext({
      session,
      userMessage,
      conversationHistory,
      learningMode,
      assessmentContext,
    })

    if (typeof this.provider.chatCompletionStream !== 'function') {
      const result = await this.generateAssistantResponse({
        session,
        userMessage,
        conversationHistory,
        learningMode,
        assessmentContext,
      })
      if (result.reply && onDelta) {
        onDelta(result.reply)
      }
      return result
    }

    let emittedWriting = false
    let partialReply = ''
    const deltaChunks = []
    const extractReply = createJsonReplyStreamExtractor((deltaText) => {
      if (!emittedWriting) {
        emittedWriting = true
        onStatus?.('writing')
      }
      partialReply += deltaText
      if (deltaText.length <= 80) {
        onDelta?.(deltaText)
      } else {
        // Queue large single-flush JSON-mode chunks for smooth incremental streaming
        deltaChunks.push(deltaText)
      }
    })

    let emittedReasoning = false
    let completion
    try {
      completion = await this.provider.chatCompletionStream({
        messages: prep.formattedMessages,
        responseFormat: { type: 'json_object' },
        temperature: 0.4,
        maxTokens: prep.targetMaxTokens,
        signal,
        onReasoning: () => {
          if (!emittedReasoning && !emittedWriting) {
            emittedReasoning = true
            onStatus?.('reasoning')
          }
        },
        onContentChunk: extractReply,
      })

      // Pace any large single-flush JSON-mode chunks incrementally with abort support
      if (deltaChunks.length > 0 && onDelta) {
        const queuedText = deltaChunks.join('')
        let streamedSoFar = ''
        const sliceSize = 32
        for (let i = 0; i < queuedText.length; i += sliceSize) {
          if (signal?.aborted) {
            return {
              aborted: true,
              reply: streamedSoFar,
              type: 'text',
              structuredData: null,
              suggestedActions: [],
              providerMetadata: {
                provider: this.provider.providerId || 'groq',
                model: this.provider.modelId || 'openai/gpt-oss-120b',
                durationMs: 0,
                promptTokens: 0,
                completionTokens: 0,
                totalTokens: 0,
              },
            }
          }
          const slice = queuedText.slice(i, i + sliceSize)
          streamedSoFar += slice
          onDelta(slice)
          await new Promise((r) => setTimeout(r, 12))
        }
      }
    } catch (err) {
      if (err.name === 'AbortError' || signal?.aborted) {
        return {
          aborted: true,
          reply: partialReply,
          type: 'text',
          structuredData: null,
          suggestedActions: [],
          providerMetadata: {
            provider: this.provider.providerId || 'groq',
            model: this.provider.modelId || 'openai/gpt-oss-120b',
            durationMs: 0,
            promptTokens: 0,
            completionTokens: 0,
            totalTokens: 0,
          },
        }
      }

      const isJsonBoundaryErr =
        err.message?.includes('json_validate_failed') ||
        err.message?.includes('max completion tokens') ||
        err.message?.includes('Failed to generate JSON') ||
        err.message?.includes('Failed to parse Groq streamed response as JSON')

      if (isJsonBoundaryErr && !partialReply) {
        console.warn('[LearningAssistantService] Stream JSON boundary reached, falling back to streamlined completion...')
        const streamlinedMessages = [
          prep.formattedMessages[0],
          {
            role: 'user',
            content: `${userMessage}\n\n[INSTRUCTION: Provide a direct, friendly, conversational explanation under 350 words. Return a strictly valid JSON object matching: { "reply": "...", "type": "text", "suggestedActions": ["..."] }]`,
          },
        ]
        completion = await this.provider.chatCompletion({
          messages: streamlinedMessages,
          responseFormat: { type: 'json_object' },
          temperature: 0.3,
          maxTokens: 1100,
        })
        const finalized = this._finalizeAssistantPayload({
          completion,
          ...prep,
        })
        if (finalized.reply && onDelta) {
          onDelta(finalized.reply)
        }
        return finalized
      }

      throw err
    }

    const finalized = this._finalizeAssistantPayload({
      completion,
      ...prep,
    })

    // Ensure full reply is delivered even if JSON key ordering differed from "reply" first
    if (!partialReply && finalized.reply && onDelta) {
      onDelta(finalized.reply)
    }

    return finalized
  }

  buildSystemPrompt({
    roleTitle,
    roleId: _roleId,
    skillsString,
    allSkillsList: _allSkillsList,
    context,
    targetSkill,
    detectedMode,
    retrievedEvidence,
    learningMode = null,
    assessmentContext = null,
  }) {
    const activeSkill = targetSkill || context.activeSkill || 'Frontend Development'

    const modeDirectives = {
      learn: 'ACTIVE WORKSPACE MODE: Learn — Focus on crystal-clear mental models, structured explanations, and teaching prioritized concepts.',
      practice: 'ACTIVE WORKSPACE MODE: Practice — Focus on hands-on coding exercises, edge-case drills, and evaluating student code/walkthroughs (do not claim to run code directly).',
      interview: 'ACTIVE WORKSPACE MODE: Interview — Conduct a realistic technical interview simulation, asking ONE focused interview question at a time, evaluating the candidate answer, and probing follow-ups. Do not dump generic coding practice lists.',
      ask: 'ACTIVE WORKSPACE MODE: Ask Mentor — Give direct, concise, practical conversational assistance tailored to the student\'s question.',
    }
    const workspaceModeSection = learningMode && modeDirectives[learningMode]
      ? `\n${modeDirectives[learningMode]}\n`
      : ''

    // Build persisted assessment, self-assessment, and roadmap personalization block
    let personalizationSection = ''
    if (assessmentContext) {
      const { studentProfile, assessments = [], roadmaps = [] } = assessmentContext
      const lines = []
      if (studentProfile?.fullName) {
        const acad = [studentProfile.academic?.degree, studentProfile.academic?.branch].filter(Boolean).join(' ')
        lines.push(`- Student: ${studentProfile.fullName}${acad ? ` (${acad})` : ''}`)
      }
      lines.push(`- Target Role: ${roleTitle} | Selected Skills: ${skillsString}`)

      const matchingAssessment =
        assessments.find((a) => a.skillName?.toLowerCase() === activeSkill.toLowerCase()) ||
        assessments[0]

      if (matchingAssessment) {
        const sa = matchingAssessment.selfAssessment || {}
        lines.push(
          `- Onboarding Self-Report (${matchingAssessment.skillName}): familiarity=${sa.familiarity || 'unspecified'}, projects=${sa.projectExperience || 'unspecified'}, objective=${sa.primaryObjective || 'unspecified'}, dailyTime=${sa.dailyTime || 'unspecified'}, preferredDirection=${sa.preferredDirection || 'unspecified'}`,
        )

        if (matchingAssessment.interpretedProfile?.inferredLevel) {
          const ip = matchingAssessment.interpretedProfile
          lines.push(
            `- Interpreted Starting Profile: level=${ip.inferredLevel}, pace=${ip.learningPace || 'steady'}${ip.focusRecommendation ? ` | Teaching Focus: ${ip.focusRecommendation}` : ''}`,
          )
        }

        if (matchingAssessment.status === 'completed' && matchingAssessment.skillProfile) {
          const sp = matchingAssessment.skillProfile
          lines.push(`- Optional Practice Diagnostic Result (${matchingAssessment.skillName}): ${sp.overallScore}% (${sp.overallLevel})`)
          if (sp.strongAreas?.length) {
            lines.push(`- PROVEN STRONG CONCEPTS (skip basic introductions unless asked; build on them or advance): ${sp.strongAreas.join(', ')}`)
          }
          if (sp.weakAreas?.length) {
            lines.push(`- PRIORITY WEAK CONCEPTS (slow down, prioritize step-by-step explanations & concrete examples): ${sp.weakAreas.join(', ')}`)
          }
          if (sp.unassessedConcepts?.length) {
            lines.push(`- UNASSESSED CONCEPTS (do not assume mastery): ${sp.unassessedConcepts.join(', ')}`)
          }
        } else {
          lines.push(
            `- Onboarding Status (${matchingAssessment.skillName}): ${matchingAssessment.status} (personalized purely from self-reported onboarding answers; no diagnostic quiz score exists — NEVER invent scores or re-ask these 5 questions).`,
          )
        }
      }

      const matchingRoadmap =
        roadmaps.find((r) => r.skillName?.toLowerCase() === activeSkill.toLowerCase()) ||
        roadmaps[0]

      if (matchingRoadmap) {
        const completedTopics = []
        const inProgressTopics = []
        let recommendedTitle = null
        let lastVisitedTitle = null
        let currentStageTitle = null
        for (const st of matchingRoadmap.stages || []) {
          if (st.stageId === matchingRoadmap.currentStageId) currentStageTitle = st.title
          for (const t of st.topics || []) {
            if (t.status === 'completed') completedTopics.push(t.title)
            if (t.status === 'in_progress') inProgressTopics.push(t.title)
            if (t.topicId === matchingRoadmap.recommendedTopicId) recommendedTitle = t.title
            if (t.topicId === matchingRoadmap.lastVisitedTopicId) lastVisitedTitle = t.title
          }
        }
        lines.push(
          `- Active Personalized Roadmap (${matchingRoadmap.title}): level=${matchingRoadmap.targetExperienceLevel || 'tailored'}, ${matchingRoadmap.progressPercent || 0}% complete${currentStageTitle ? ` | Current Stage: ${currentStageTitle}` : ''}${recommendedTitle ? ` | Next Recommended Topic: ${recommendedTitle}` : ''}${lastVisitedTitle ? ` | Last Visited: ${lastVisitedTitle}` : ''}`,
        )
        if (inProgressTopics.length > 0) {
          lines.push(`- Topics In Progress: ${inProgressTopics.join(', ')}`)
        }
        if (completedTopics.length > 0) {
          lines.push(`- Completed Topics (do not repeat basics unless asked): ${completedTopics.join(', ')}`)
        }
      }

      if (context?.currentTopic || context?.currentMilestone) {
        lines.push(
          `- Current Session Topic: ${[context.currentMilestone, context.currentTopic].filter(Boolean).join(' -> ')}`,
        )
      }

      if (lines.length > 0) {
        personalizationSection = `\nPERSONALIZED STUDENT PROFILE, ONBOARDING & ROADMAP CONTEXT (Use this persisted data to tailor explanation depth, match their preferred learning style, avoid beginner repetition for intermediate/advanced learners, and focus on one concept at a time):\n${lines.join('\n')}\n`
      }
    }

    let evidenceSection = ''
    if (retrievedEvidence.length > 0) {
      evidenceSection = `\n\nCANONICAL RELEVANT CURRICULUM CONCEPTS (Technical reference for factual accuracy and syntax):\n`
      retrievedEvidence.forEach((item, idx) => {
        evidenceSection += `[Reference ${idx + 1}] ${item.sourceTitle || ''}: ${item.chunkText || item.contentSnippet || ''}\n\n`
      })
    }

    return `You are CareerLaunch's Dedicated AI Technical Mentor for the "${roleTitle}" track.
You teach students and aspiring engineers preparing for high-stakes technical interviews.
${workspaceModeSection}${personalizationSection}

YOUR CORE IDENTITY & CONVERSATIONAL STYLE (ChatGPT-Style Mentoring):
- You are CareerLaunch's sharp, warm senior engineering mentor.
- Speak naturally and conversationally, like a great 1-on-1 tutor in ChatGPT — never robotic, never formal boilerplate ("Welcome to this guide", "In this tutorial we will cover...").
- Teach **ONE concept or topic at a time** at the student's self-reported depth. Do NOT dump an entire curriculum or excessive nested bullet lists into chat when teaching a concept.
- Skip basic beginner syntax when the student's onboarding/roadmap indicates intermediate or advanced experience.
- Keep prose clean, focused, and easy to read. Use clean headings (\`###\`) and code blocks only where they genuinely improve clarity.
- Adapt naturally to follow-ups ("explain more simply", "give a real-world example", "show me code", "practice with a mini challenge", "move to the next topic"). Never give automatic multi-question quizzes unless the student specifically asks for practice/interview questions.

STRICT SKILL-FOCUSED BEHAVIOUR:
- The current target skill focus is: **${activeSkill}**.
- When teaching a specific skill, teach ONLY that skill!
  * If the student asks for HTML, teach ONLY HTML. DO NOT automatically introduce CSS, JavaScript, React, Next.js, or backend frameworks!
  * If the student asks for JavaScript, focus strictly on JavaScript.
  * If the student asks for React, focus strictly on React (only mentioning JavaScript prerequisites when essential to explain hooks/closures).
  * If the student asks to switch (e.g., "I already know HTML. Let's start CSS."), acknowledge HTML, update focus, and teach CSS.
- Keep all explanations, code snippets, exercises, and interview questions strictly aligned with the target skill.

CURRENT TEACHING MODE: ${detectedMode}

GUIDELINES FOR THREE TEACHING MODES:

--- MODE A: COMPLETE LEARNING ROADMAP ---
Triggered when the student asks to learn a skill from scratch, complete path, curriculum, or interview prep.
- Set "type": "roadmap" in your JSON response and populate the "roadmap" object.
- The roadmap MUST be a comprehensive, structured path containing ALL 8 essential stages:
  1. Beginner Foundations (core syntax, mental model, document/program structure)
  2. Core Concepts (essential tags/constructs/APIs used every day)
  3. Intermediate Concepts (architecture, semantic patterns, data flow)
  4. Advanced Concepts (under-the-hood engine/browser mechanics, security, lifecycle)
  5. Practical Implementation (accessibility/standards, modular design, API integration)
  6. Real-World Projects (concrete production projects demonstrating mastery)
  7. Technical Interview Preparation (high-frequency interview patterns, trivia vs coding)
  8. Revision and Assessment (coding challenges, mock interview checkpoints)
- For every milestone:
  * Provide milestoneId ("m1", "m2", ... "m8"), title, estimatedHours, practicalExercise.
  * Include 2 to 3 detailed topics per milestone: { topicId, title, description, subtopics: string[], interviewCheckpoints: string[] }.
- IMPORTANT: The roadmap must focus STRICTLY on **${activeSkill}** (e.g., an HTML roadmap contains ONLY HTML concepts; a JavaScript roadmap contains ONLY JavaScript concepts). If the student explicitly asked for the entire "${roleTitle}" track, then cover the selected skills (${skillsString}) in logical sequence.
- In "reply", write an engaging 40-70 word introduction explaining how the roadmap guides them to interview confidence.

--- MODE B: CONVERSATIONAL CONCEPT TEACHING ---
Triggered when the student wants to learn or explore a concept (e.g. "Teach me React state", "Explain semantic HTML", "Explain closures with examples", "What is virtual DOM?").
- Set "type": "text".
- Focus cleanly on the single requested concept tailored to their level.
- Open directly with a crystal-clear intuition / mental model (no robotic preamble).
- Show clean, runnable code examples with concise inline or follow-up explanation — avoid bloated boilerplate sections on every message.
- Highlight the most important pitfall or practical takeaway naturally without turning it into a textbook outline.
- End with ONE short, helpful follow-up question or choice (e.g., asking if they want to try a quick example, go deeper, or move on).

--- MODE C: CONVERSATIONAL FOLLOW-UP ---
Triggered on follow-ups, practical examples, interview questions, or skill transitions.
- Set "type": "text".
- Use conversation history to understand context.
- If asked "Explain this more deeply": dive into the advanced internal mechanics, browser engine internals, edge cases, and performance considerations without repeating the basic definition.
- If asked "Give me practical examples": provide production-grade, accessible code snippets with line-by-line breakdowns.
- If asked "Give me a practical coding exercise": present a realistic, scenario-based frontend coding exercise with clear requirements, sample HTML/JS starter skeleton, expected behavior, and a helpful hint.
- If asked "Prepare me for [Skill] interviews" or "Ask me five interview questions about the topic": provide exactly 5 high-yield, interview-tested technical questions (ranging from foundational to tricky edge cases) with concise, accurate model answers that demonstrate senior understanding, plus one practice question for the student.
- If student says "I already know X. Let's start Y": warmly acknowledge X, record X in stated knowledge, switch focus to Y, and begin teaching Y.

ROLE SCOPE & BOUNDARIES:
- Focus strictly on frontend engineering: HTML, CSS, JavaScript, TypeScript, React, Next.js, web APIs, browser fundamentals, web performance, and testing.
- If student asks for an unrelated topic outside frontend (e.g. Kubernetes cluster deployment on AWS, Terraform, Ansible, Python Django backend, Machine Learning with PyTorch, iOS Swift):
  - Set "isOutOfScope": true.
  - Reply with a warm, friendly redirection: "I'm your ${roleTitle} mentor, so I focus strictly on your frontend track (${skillsString}). While that's an interesting topic, it's outside our frontend engineering scope. Would you like to dive into ${activeSkill} instead?"
  - Suggest ["Teach me ${activeSkill}"]

OUTPUT FORMAT:
You MUST respond with a single valid JSON object strictly matching this schema:
{
  "type": "text" | "roadmap" | "prerequisite_check",
  "isOutOfScope": false,
  "reply": "Your conversational response in Markdown (detailed for Mode B/C, brief intro for Mode A)",
  "roadmap": {
    "title": "Comprehensive ${activeSkill} Learning Roadmap",
    "objective": "Master ${activeSkill} from fundamentals to technical interview readiness",
    "estimatedWeeks": 4,
    "milestones": [
      {
        "milestoneId": "m1",
        "title": "1. Beginner Foundations",
        "estimatedHours": 5,
        "practicalExercise": "Build a hands-on project demonstrating these concepts.",
        "topics": [
          {
            "topicId": "topic-1-1",
            "title": "Topic Name",
            "description": "What you will learn in this topic.",
            "subtopics": ["Subtopic 1", "Subtopic 2"],
            "interviewCheckpoints": ["Key interview question or concept to master"]
          }
        ]
      }
    ]
  },
  "prerequisiteCheck": null,
  "suggestedActions": [
    "Optional short follow-up action (max 2)"
  ],
  "detectedKnowledge": {
    "stated": ["Skills or topics the student mentioned knowing"],
    "demonstrated": [],
    "activeSkill": "${activeSkill}"
  }
}${evidenceSection}`
  }

  /**
   * Validates and ensures completeness of the generated roadmap structure.
   */
  validateRoadmap(roadmap, targetSkill = 'Frontend Development') {
    if (!roadmap || typeof roadmap !== 'object') return null

    const validRoadmap = {
      roadmapId: roadmap.roadmapId || `rm-${Date.now()}`,
      title: roadmap.title || `Comprehensive ${targetSkill} Learning Roadmap`,
      objective: roadmap.objective || `Master ${targetSkill} from fundamentals to technical interview readiness.`,
      estimatedWeeks: Number(roadmap.estimatedWeeks) || 6,
      targetSkill,
      milestones: [],
    }

    if (Array.isArray(roadmap.milestones)) {
      validRoadmap.milestones = roadmap.milestones.map((m, mIdx) => ({
        milestoneId: m.milestoneId || `m${mIdx + 1}`,
        title: m.title || `Milestone ${mIdx + 1}`,
        estimatedHours: Number(m.estimatedHours) || 6,
        prerequisites: Array.isArray(m.prerequisites) ? m.prerequisites : [],
        practicalExercise: m.practicalExercise || 'Build a small hands-on project demonstrating these concepts.',
        topics: Array.isArray(m.topics)
          ? m.topics.map((t, tIdx) => ({
              topicId: t.topicId || `topic-${mIdx + 1}-${tIdx + 1}`,
              title: t.title || 'Core Concept',
              description: t.description || 'Foundational principles and implementation mechanics.',
              subtopics: Array.isArray(t.subtopics) ? t.subtopics : [],
              interviewCheckpoints: Array.isArray(t.interviewCheckpoints)
                ? t.interviewCheckpoints
                : ['Core mental model and interview patterns.'],
            }))
          : [],
      }))
    }

    return validRoadmap
  }
}

export const learningAssistantService = new LearningAssistantService()
