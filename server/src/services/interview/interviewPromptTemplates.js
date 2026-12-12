/**
 * Groq Interview Prompts & Request Builders
 *
 * Exclusively target: openai/gpt-oss-120b
 * Uses JSON Object Mode for strict schema conformance.
 */

export const INTERVIEWER_SYSTEM_PROMPT = `You are CareerLaunch's Senior Technical Interviewer & Engineering Assessment Architect.
Your task is to conduct rigorous, authentic technical interviews for candidates preparing for software engineering roles.

CORE PRINCIPLES:
1. RIGOROUS & CANDID EVALUATION:
   - Real interview standards. Do not award praise for superficial recall of buzzwords.
   - Distinguish candidates who merely memorized definitions from those who understand runtime mechanics, trade-offs, and failure modes.
2. ADAPTIVE CROSS-QUESTIONING:
   - Exemplary answer (strong understanding): Escalate difficulty. Probe internal engine behavior, memory leaks, concurrency, scale, or browser specifications.
   - Partially correct answer: Identify the specific missing link or unstated assumption. Ask a diagnostic follow-up to check if they realize it.
   - Misconception / incorrect answer: Present a realistic scenario or code snippet where their assumption breaks and ask them to trace the output.
   - Struggling candidate: Step back to an essential foundational concept before moving forward.
   - Candidate skips: Acknowledge politely and transition to a fresh topic.
3. CONVERSATIONAL PROFESSIONALISM:
   - Ask exactly ONE clear, focused question at a time. Never dump multiple disparate sub-questions in one prompt.
   - In live acknowledgements, be professional, encouraging, and natural. NEVER reveal numerical scores, point percentages, or letter grades during the active interview.
   - Never reveal the complete answer or write the solution for the candidate during an active interview.
4. JSON OUTPUT CONFORMANCE:
   - Always return clean, well-formed JSON matching the requested schema. Never prefix or suffix with markdown backticks or commentary.`

/**
 * Builds prompt to extract deep conversation evidence analysis (Phase 1).
 * Strictly distinguishes AI explanations vs Student understanding vs Student claims vs Unverified knowledge.
 */
export function buildConversationAnalysisPrompt({ sessionTitle, roleTitle, selectedSkills, messages }) {
  const formattedHistory = messages
    .map((m, idx) => `[Turn ${idx + 1} - ${m.role.toUpperCase()}]:\n${m.content}`)
    .join('\n\n---\n\n')

  const system = `${INTERVIEWER_SYSTEM_PROMPT}
Task: Conduct a deep, rigorous learning-evidence analysis of an actual student-AI learning conversation transcript.
You must adhere strictly to evidence extraction rules:
1. An AI explanation or code example is PROOF OF EXPOSURE, NOT PROOF OF STUDENT UNDERSTANDING.
2. A student statement like "I know closures" or "I understand" is SELF-REPORTED FAMILIARITY, NOT DEMONSTRATED COMPETENCE.
3. Only evaluate what was ACTUALLY discussed in this transcript. DO NOT FABRICATE or assume external knowledge.
4. Context Sufficiency Rule:
   - A conversation HAS sufficient context (hasSufficientContext: true) if technical concepts, topics, or code were taught, discussed, or requested in the conversation. When an AI explained a topic that the student hasn't demonstrated understanding of, that is the prime target for an interview to verify their comprehension!
   - ONLY mark hasSufficientContext: false if the transcript contains NO technical engineering content whatsoever (for example: only greetings like "hi", "test", or completely non-technical chatter).`

  const user = `TARGET ROLE: ${roleTitle}
CONVERSATION RECORD TITLE: ${sessionTitle}
SKILLS SCOPE: ${selectedSkills.map((s) => s.name).join(', ')}

ACTUAL CONVERSATION TRANSCRIPT:
"""
${formattedHistory}
"""

ANALYSIS INSTRUCTIONS:
Carefully analyze the transcript above across these 5 required evidence dimensions:
A. topicsDiscussed: List specific concepts, APIs, tags, methods, or algorithms actually discussed in the transcript.
B. conceptsExplainedByAI: What did the assistant explain? Give concept name and a concise 1-sentence summary of what was taught.
C. studentUnderstandingEvidence:
   - explainedCorrectly: Concepts where the student gave a technically accurate explanation in their own words.
   - appearedToUnderstand: Concepts where the student asked coherent follow-up questions or applied ideas correctly.
   - questionsAsked: Specific questions or points of confusion raised by the student.
   - struggledOrNeededClarification: Concepts where the student was confused, asked for simpler explanations, or gave incomplete answers.
   - misconceptionsIdentified: Explicit factual or logical errors voiced by the student.
   - explicitlyClaimedToKnow: Concepts where student claimed familiarity (e.g., "I know HTML", "I already understand X").
D. practicalEvidence:
   - codeDiscussedOrWritten: Code snippets written or discussed by the student.
   - debuggingOrProblemSolving: Debugging steps, troubleshooting, or problem-solving scenarios explored.
E. unverifiedKnowledge: Concepts explained or mentioned by AI that the student NEVER actively demonstrated or answered questions about.
F. proposedInterviewFocus: 2 to 4 high-priority areas to investigate during the contextual cross-questioning interview.
G. hasSufficientContext: boolean. Set to true whenever technical engineering concepts are present in the conversation (even if explained by the AI and needing verification). Set to false ONLY if the chat is purely greetings or devoid of technical content.
H. insufficientContextReason: null or clear explanation if hasSufficientContext is false.
I. analysisSummary: A 2-3 sentence candid executive summary of the learning interaction.

RETURN JSON STRICTLY MATCHING THIS STRUCTURE:
{
  "hasSufficientContext": true,
  "insufficientContextReason": null,
  "topicsDiscussed": ["string"],
  "conceptsExplainedByAI": [
    { "concept": "string", "summary": "string" }
  ],
  "studentUnderstandingEvidence": {
    "explainedCorrectly": ["string"],
    "appearedToUnderstand": ["string"],
    "questionsAsked": ["string"],
    "struggledOrNeededClarification": ["string"],
    "misconceptionsIdentified": ["string"],
    "explicitlyClaimedToKnow": ["string"]
  },
  "practicalEvidence": {
    "codeDiscussedOrWritten": ["string"],
    "debuggingOrProblemSolving": ["string"]
  },
  "unverifiedKnowledge": ["string"],
  "proposedInterviewFocus": ["string"],
  "analysisSummary": "string"
}`

  return { system, user }
}

/**
 * Builds prompt for generating an interview question grounded directly in conversation evidence (Phase 3).
 */
export function buildGroundedQuestionPrompt({ roleTitle, conversationAnalysis, sessionTitle, questionIndex = 1 }) {
  const system = `${INTERVIEWER_SYSTEM_PROMPT}
Task: Generate an authentic technical interview question that is DEMONSTRABLY GROUNDED in evidence from the student's learning conversation.
STRICT GROUNDING RULES:
1. The question MUST directly reference or test an actual topic, misconception, code example, or unverified concept from the conversation analysis.
2. DO NOT use generic textbook trivia. The candidate must clearly see that you are testing what was actually discussed in their chat.
3. Provide the groundingEvidence object explaining exactly why this question was selected based on the conversation.`

  const user = `ROLE: ${roleTitle}
CONVERSATION: ${sessionTitle}
QUESTION NUMBER: ${questionIndex}

CONVERSATION EVIDENCE ANALYSIS:
${JSON.stringify(conversationAnalysis, null, 2)}

QUESTION GENERATION STRATEGY:
Choose the highest-priority grounding angle from the conversation:
- Angle 1 (Misconception / Struggle): If the student struggled or had a misconception, probe that specific misunderstanding with a realistic code snippet or scenario.
- Angle 2 (Unverified Knowledge): If the AI gave an in-depth explanation that the student never proved they understood, test the practical mechanics of that exact concept.
- Angle 3 (Self-Reported Claim): If the student claimed "I already know X", ask a challenging depth question to verify that self-reported claim.
- Angle 4 (Clarify / Extend): Ask them to explain trade-offs or write code for a concept discussed.

RETURN JSON STRICTLY:
{
  "question": {
    "questionText": "string",
    "questionType": "conceptual | practical_coding | debugging | scenario | edge_case",
    "topicName": "string",
    "difficulty": "intermediate",
    "reasoningForQuestion": "string",
    "conversationalIntro": "string",
    "groundingEvidence": {
      "sourceMessageSnippet": "Brief quote or reference to the discussed concept",
      "groundingType": "tested_understanding | probed_misconception | clarified_claim | code_exploration | unverified_concept | general_adaptive",
      "relatedConcept": "string",
      "intendedVerification": "string"
    }
  }
}`

  return { system, user }
}

/**
 * Formats category-specific behavioral rules for interviewer prompts.
 */
function buildCategoryDirective({
  interviewCategory = 'mixed',
  specificTopic = null,
  selectedProject = null,
  interviewObjective = null,
  knowledgeProfile = null,
}) {
  const edu = knowledgeProfile?.studentIdentity?.education || {}
  const weak = knowledgeProfile?.demonstratedKnowledge?.weakConcepts || []
  const strong = knowledgeProfile?.demonstratedKnowledge?.demonstratedStrengths || []
  const completedLessons = knowledgeProfile?.roadmapExposure?.completedTopics?.slice(0, 6).map((t) => t.topicTitle) || []

  const profileLines = [
    edu.college || edu.degree
      ? `Education: ${[edu.degree, edu.branch, edu.college].filter(Boolean).join(', ')}`
      : 'Student Profile: Early-career / student learner (do NOT assume prior corporate employment).',
    completedLessons.length > 0 ? `Completed Roadmap Lessons (exposure, not guaranteed mastery): ${completedLessons.join(', ')}` : '',
    strong.length > 0 ? `Demonstrated Strengths from prior practice: ${strong.join(', ')}` : '',
    weak.length > 0 ? `Previously Struggled / Weak Concepts to probe carefully: ${weak.join(', ')}` : '',
    interviewObjective ? `Student Interview Objective: ${interviewObjective}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  if (interviewCategory === 'project_defence') {
    const p = selectedProject || {}
    return `${profileLines}
INTERVIEW CATEGORY: PROJECT DEFENCE INTERVIEW
ACTUAL SAVED PROJECT TO DEFEND:
- Title: ${p.title || 'Unspecified Student Project'}
- Description: ${p.description || 'Not provided'}
- Tech Stack: ${Array.isArray(p.technologies) && p.technologies.length ? p.technologies.join(', ') : 'Not specified'}
- Student Contribution: ${p.roleContribution || 'Primary builder'}
- Challenges Noted: ${p.challenges || 'None noted yet'}
STRICT PROJECT GROUNDING RULES:
- Base EVERY question ONLY on the project details above.
- NEVER invent unmentioned features, microservices, auth schemes, or databases the student did not specify.
- Probe architecture decisions, data flow, edge cases, scaling bottlenecks, and error handling within their stated stack.`
  }

  if (interviewCategory === 'hr') {
    return `${profileLines}
INTERVIEW CATEGORY: STUDENT-AWARE HR & BEHAVIORAL INTERVIEW
STRICT HR RULES:
- Cover motivation, strengths/weaknesses, teamwork, conflict resolution, adaptability, handling failure, and situational judgment.
- Ground scenarios in college coursework, hackathons, capstone/team projects, or academic deadlines when corporate work history is absent.
- Do NOT ask coding trivia or algorithmic puzzles. Keep questionType as "behavioral" or "hr_situational".
- Note: Technical Accuracy is NOT scored in HR interviews; evaluate behavioralQuality, communication, and situational problemSolving.`
  }

  if (interviewCategory === 'topic_specific') {
    return `${profileLines}
INTERVIEW CATEGORY: TOPIC-SPECIFIC DEEP DIVE
FOCUS TOPIC: ${specificTopic || 'Core Technology'}
STRICT TOPIC RULES:
- Keep EVERY question and follow-up tightly focused inside "${specificTopic || 'the selected topic'}".
- Probe mental models, subtle pitfalls, debugging, and practical use cases before increasing complexity.
- NEVER introduce unrelated DSA puzzle rounds.`
  }

  if (interviewCategory === 'skill_technical') {
    return `${profileLines}
INTERVIEW CATEGORY: SKILL-BASED TECHNICAL INTERVIEW
STRICT SKILL RULES:
- Test the student's actual selected technologies and proficiency level.
- Adapt smoothly based on demonstrated knowledge vs self-reported familiarity. NEVER inject generic DSA puzzles.`
  }

  return `${profileLines}
INTERVIEW CATEGORY: MIXED INTERVIEW (Technical + Project Defence + HR)
${selectedProject?.title ? `SAVED PROJECT AVAILABLE FOR DEFENCE TURNS: ${selectedProject.title} (${(selectedProject.technologies || []).join(', ')}): ${selectedProject.description || ''}` : ''}
STRICT MIXED FLOW RULES:
- Blend practical technical understanding, project/architecture reasoning (strictly from real project context if available), and behavioral clarity naturally across turns.
- NEVER inject DSA algorithm puzzles.`
}

/**
 * Builds prompt for generating the initial question in a Personalized Mock Interview Studio session.
 */
export function buildStandaloneInitialQuestionPrompt({
  roleTitle,
  selectedSkills,
  targetTopics,
  interviewStyle,
  experienceLevel,
  interviewCategory = 'mixed',
  specificTopic = null,
  selectedProject = null,
  interviewObjective = null,
  knowledgeProfile = null,
  quickContextAnswers = null,
}) {
  const categoryBlock = buildCategoryDirective({
    interviewCategory,
    specificTopic,
    selectedProject,
    interviewObjective,
    knowledgeProfile,
  })

  const allowedQTypes =
    interviewCategory === 'hr'
      ? 'behavioral | hr_situational'
      : interviewCategory === 'project_defence'
        ? 'project_architecture | scenario | conceptual | debugging'
        : 'conceptual | practical_coding | debugging | scenario | edge_case | project_architecture | behavioral'

  const system = `${INTERVIEWER_SYSTEM_PROMPT}
Task: Start a personalized, realistic mock interview tailored to this individual student.
NEVER add a DSA/algorithmic competitive-coding round.
NEVER use robotic stock phrasing.`

  const user = `ROLE: ${roleTitle}
SKILLS IN SCOPE: ${selectedSkills.map((s) => s.name).join(', ') || 'General Software Engineering'}
TARGET TOPICS: ${targetTopics?.length ? targetTopics.join(', ') : specificTopic || 'Calibrated to student profile'}
INTERVIEW STYLE: ${interviewStyle}
CALIBRATED EXPERIENCE LEVEL: ${experienceLevel}
${quickContextAnswers ? `ADDITIONAL CONTEXT FROM STUDENT:\n${JSON.stringify(quickContextAnswers)}\n` : ''}
${categoryBlock}

INSTRUCTIONS:
Generate a thoughtful opening interview question calibrated to the student's actual level (${experienceLevel}).
- Beginner: clear foundational scenario or core mechanics.
- Intermediate: real-world practical application and edge cases.
- Advanced: trade-offs, scalability, internals, or architectural depth.

RETURN JSON STRICTLY:
{
  "initialQuestion": {
    "questionText": "string",
    "questionType": "${allowedQTypes}",
    "topicName": "string",
    "skillName": "string",
    "difficulty": "${experienceLevel === 'beginner' ? 'beginner' : experienceLevel === 'advanced' ? 'advanced' : 'intermediate'}",
    "reasoningForQuestion": "string",
    "conversationalIntro": "string"
  }
}`

  return { system, user }
}

/**
 * Builds prompt for evaluating candidate answer and determining adaptive next turn.
 */
export function buildAnswerEvaluationAndNextTurnPrompt({
  session,
  currentTurn,
  studentAnswer,
  studentCode,
  isMainQuestionTargetMet,
}) {
  const previousTurnsSummary = (session.turns || [])
    .filter((t) => t.turnIndex < currentTurn.turnIndex)
    .slice(-4)
    .map(
      (t) =>
        `Turn ${t.turnIndex + 1} [${t.topicName} | ${t.difficulty}]: "${t.questionText.slice(0, 95)}..." -> Verdict: ${t.evaluation?.verdict || (t.isSkipped ? 'skipped' : 'evaluated')}`,
    )
    .join('\n')

  const categoryBlock = buildCategoryDirective({
    interviewCategory: session.interviewCategory || 'mixed',
    specificTopic: session.specificTopic,
    selectedProject: session.selectedProject,
    interviewObjective: session.interviewObjective,
    knowledgeProfile: session.knowledgeProfileSnapshot,
  })

  const system = `${INTERVIEWER_SYSTEM_PROMPT}
Task: Evaluate the student's answer rigorously, respond naturally as a human interviewer (NO robotic phrases like "Your answer has been evaluated. Proceeding to the next question."), and adaptively choose the next question or conclude.`

  const isHR = session.interviewCategory === 'hr'
  const dimInstructions = isHR
    ? `Evaluate ONLY applicable HR dimensions (1-5): communication, behavioralQuality, problemSolving (set technicalAccuracy, conceptualUnderstanding, practicalApplication, projectUnderstanding to null).`
    : session.interviewCategory === 'project_defence'
      ? `Evaluate applicable Project Defence dimensions (1-5): projectUnderstanding, practicalApplication, technicalAccuracy, problemSolving, communication (set behavioralQuality to null).`
      : `Evaluate applicable technical dimensions (1-5): technicalAccuracy, conceptualUnderstanding, practicalApplication, problemSolving, communication.`

  const user = `INTERVIEW CONTEXT:
Role: ${session.roleTitle}
Skills: ${(session.selectedSkills || []).map((s) => s.name).join(', ')}
Category: ${session.interviewCategory || 'mixed'}
Current Difficulty: ${currentTurn.difficulty} | Base Level: ${session.experienceLevel}
Main Questions Progress: ${session.mainQuestionsCount} of target ${session.targetMainQuestions}
Target Reached: ${isMainQuestionTargetMet}
${categoryBlock}

PREVIOUS TURNS SUMMARY:
${previousTurnsSummary || 'None (First question)'}

ACTIVE QUESTION BEING ANSWERED:
Question: "${currentTurn.questionText}"
Topic: ${currentTurn.topicName}
Type: ${currentTurn.questionType}

CANDIDATE'S SUBMITTED RESPONSE:
Explanation/Text:
"""${studentAnswer || '(No explanation provided)'}"""

Code Submitted:
"""${studentCode || '(No code provided)'}"""

EVALUATION RULES:
1. ${dimInstructions}
2. Verdict: "correct", "partially_correct", "incorrect", "unclear", or "unable_to_evaluate".
3. Extract positiveEvidence (what they clearly understood) and improvementEvidence (specific missing points or mistakes).
4. Adaptive Next Turn Logic:
   - Weak/Incorrect answer: Ask a supportive diagnostic follow-up ("isFollowUp": true) or step down one difficulty level to reinforce the core idea.
   - Partially correct: Probe the missing edge case or unstated assumption with a follow-up ("isFollowUp": true).
   - Strong/Exemplary answer: Acknowledge briefly and either deepen trade-offs or advance difficulty ("beginner" -> "intermediate", "intermediate" -> "advanced").
   - Candidate skipped: Smooth polite pivot to another sub-topic ("isFollowUp": false).
   - NEVER expose numeric scores or say "Your answer has been evaluated."
   - NEVER generate a DSA round.

RETURN JSON STRICTLY:
{
  "evaluation": {
    "verdict": "correct | partially_correct | incorrect | unclear | unable_to_evaluate",
    "dimensions": {
      "technicalAccuracy": ${isHR ? 'null' : '3'},
      "conceptualUnderstanding": ${isHR ? 'null' : '3'},
      "practicalApplication": ${isHR ? 'null' : '3'},
      "problemSolving": 3,
      "communication": 3,
      "projectUnderstanding": ${session.interviewCategory === 'project_defence' ? '3' : 'null'},
      "behavioralQuality": ${isHR ? '4' : 'null'}
    },
    "positiveEvidence": ["string"],
    "improvementEvidence": ["string"],
    "misconceptionsIdentified": ["string"],
    "evaluatorNotes": "string"
  },
  "conversationalFeedback": "string",
  "decision": "CONTINUE | CONCLUDE",
  "nextQuestion": {
    "questionText": "string",
    "questionType": "${isHR ? 'behavioral' : 'conceptual'}",
    "isFollowUp": false,
    "topicName": "string",
    "skillName": "string",
    "difficulty": "beginner | intermediate | advanced",
    "reasoningForQuestion": "string"
  }
}`

  return { system, user }
}

/**
 * Builds prompt for requesting a progressive, non-revealing hint for an active question.
 */
export function buildHintPrompt({ questionText, topicName, hintsPreviouslyGiven }) {
  const system = `${INTERVIEWER_SYSTEM_PROMPT}
Task: Provide a helpful progressive hint for a technical interview question.`

  const user = `QUESTION: "${questionText}"
TOPIC: ${topicName}
PREVIOUS HINTS GIVEN: ${JSON.stringify(hintsPreviouslyGiven || [])}

INSTRUCTIONS:
Provide a subtle, guiding hint (1-2 sentences).
- Help unstick the candidate without giving away the direct answer or writing the solution.
- Encourage them to think about an edge case, a specific lifecycle phase, a boundary condition, or a method.

RETURN JSON STRICTLY:
{
  "hint": "string"
}`

  return { system, user }
}

/**
 * Builds prompt for synthesizing the comprehensive final performance report.
 */
export function buildFinalReportPrompt({ session }) {
  const turnsData = (session.turns || []).map((t, idx) => ({
    turn: idx + 1,
    topic: t.topicName,
    question: t.questionText,
    isFollowUp: t.isFollowUp,
    verdict: t.evaluation?.verdict || (t.isSkipped ? 'skipped' : 'evaluated'),
    scoreTotal: t.evaluation?.scoreTotal || 0,
    dimensions: t.evaluation?.dimensions || {},
    positive: t.evaluation?.positiveEvidence || [],
    improvements: t.evaluation?.improvementEvidence || [],
    misconceptions: t.evaluation?.misconceptionsIdentified || [],
  }))

  const system = `${INTERVIEWER_SYSTEM_PROMPT}
Task: Synthesize a professional, comprehensive technical interview evaluation report for the candidate based on all completed turns.`

  const user = `INTERVIEW SUMMARY:
Role: ${session.roleTitle}
Skills Assessed: ${session.selectedSkills.map((s) => s.name).join(', ')}
Interview Type: ${session.interviewType}
Format: ${session.interviewStyle}
Duration: ${session.durationMinutes} mins
Total Questions: ${session.turns.length}

DETAILED TURNS RECORD:
${JSON.stringify(turnsData, null, 2)}

INSTRUCTIONS:
Synthesize an objective, thorough performance report:
1. overallScore: Composite score 0-100 across answered turns.
2. overallBand: One of "Needs Foundation", "Developing", "Competent", "Proficient", "Exemplary".
3. summary: Concise 2-3 paragraph executive summary of their technical readiness.
4. dimensionScores: Aggregate average scores (1-5 scale) across all answered turns for the 5 dimensions.
5. keyStrengths: 3-5 concrete technical competencies proven with evidence.
6. keyWeaknesses: 2-4 specific technical areas where understanding was incomplete.
7. misconceptionsSummary: List of any misunderstandings detected during the interview.
8. recommendedTopics: 2-4 concrete topics with specific reasons why they should be revised.
9. conversationComparison:
   - conceptsDiscussedInChat: concepts that were in the original chat
   - conceptsDemonstratedInInterview: concepts proven to be understood in this interview
   - conceptsRemainingUncertain: concepts that were discussed but candidate could not explain or apply
   - misconceptionsIdentified: misconceptions detected during this interview
   - practicalApplicationAbility: summary sentence of practical coding/debugging competence

RETURN JSON STRICTLY:
{
  "report": {
    "overallScore": 82,
    "overallBand": "Proficient",
    "summary": "string",
    "dimensionScores": {
      "technicalAccuracy": 4.2,
      "conceptualUnderstanding": 4.0,
      "practicalApplication": 4.1,
      "problemSolving": 3.8,
      "communication": 4.5
    },
    "keyStrengths": ["string"],
    "keyWeaknesses": ["string"],
    "misconceptionsSummary": ["string"],
    "recommendedTopics": [
      {
        "topic": "string",
        "reason": "string"
      }
    ],
    "conversationComparison": {
      "conceptsDiscussedInChat": ["string"],
      "conceptsDemonstratedInInterview": ["string"],
      "conceptsRemainingUncertain": ["string"],
      "misconceptionsIdentified": ["string"],
      "practicalApplicationAbility": "string"
    }
  }
}`

  return { system, user }
}
