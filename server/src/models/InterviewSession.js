import mongoose, { Schema } from 'mongoose'

/**
 * Single Question/Answer Turn within an Interview Session
 */
const InterviewTurnSchema = new Schema(
  {
    turnIndex: {
      type: Number,
      required: true,
    },
    questionId: {
      type: String,
      required: true,
    },
    questionText: {
      type: String,
      required: true,
    },
    questionType: {
      type: String,
      enum: [
        'conceptual',
        'practical_coding',
        'debugging',
        'scenario',
        'edge_case',
        'project_architecture',
        'behavioral',
        'hr_situational',
      ],
      required: true,
    },
    // Distinguishes top-level roadmap/agenda questions from adaptive follow-ups
    isFollowUp: {
      type: Boolean,
      default: false,
    },
    parentTurnIndex: {
      type: Number,
      default: null,
    },
    topicName: {
      type: String,
      required: true,
    },
    skillName: {
      type: String,
      default: null,
    },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate',
    },
    hintsGiven: [
      {
        hintText: { type: String, required: true },
        givenAt: { type: Date, default: Date.now },
      },
    ],
    studentAnswer: {
      type: String,
      default: null,
    },
    studentCode: {
      type: String,
      default: null,
    },
    answeredAt: {
      type: Date,
      default: null,
    },
    isSkipped: {
      type: Boolean,
      default: false,
    },
    timeSpentSeconds: {
      type: Number,
      default: 0,
    },
    // Conversational interviewer acknowledgement to candidate (deferred evaluation: no numbers)
    conversationalFeedback: {
      type: String,
      default: null,
    },
    // Evaluation status: pending, evaluated, skipped, unable_to_evaluate
    evaluationStatus: {
      type: String,
      enum: ['pending', 'evaluated', 'skipped', 'unable_to_evaluate'],
      default: 'pending',
    },
    // Internal Evaluation Structure (5 Dimensions, strictly hidden during live interview)
    evaluation: {
      verdict: {
        type: String,
        enum: ['correct', 'partially_correct', 'incorrect', 'unclear', 'unable_to_evaluate'],
        default: null,
      },
      scoreTotal: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },
      dimensions: {
        technicalAccuracy: { type: Number, min: 1, max: 5, default: null },
        conceptualUnderstanding: { type: Number, min: 1, max: 5, default: null },
        practicalApplication: { type: Number, min: 1, max: 5, default: null },
        problemSolving: { type: Number, min: 1, max: 5, default: null },
        communication: { type: Number, min: 1, max: 5, default: null },
        projectUnderstanding: { type: Number, min: 1, max: 5, default: null },
        behavioralQuality: { type: Number, min: 1, max: 5, default: null },
      },
      positiveEvidence: {
        type: [String],
        default: [],
      },
      improvementEvidence: {
        type: [String],
        default: [],
      },
      misconceptionsIdentified: {
        type: [String],
        default: [],
      },
      evaluatorNotes: {
        type: String,
        default: null,
      },
    },
    reasoningForQuestion: {
      type: String,
      default: null,
    },
    // Phase 3.4 Update: Explicit conversation grounding provenance
    groundingEvidence: {
      sourceMessageSnippet: { type: String, default: null },
      groundingType: {
        type: String,
        enum: ['tested_understanding', 'probed_misconception', 'clarified_claim', 'code_exploration', 'unverified_concept', 'general_adaptive'],
        default: 'tested_understanding',
      },
      relatedConcept: { type: String, default: null },
      intendedVerification: { type: String, default: null },
    },
  },
  { _id: true, timestamps: true },
)

/**
 * Main InterviewSession Schema
 */
const InterviewSessionSchema = new Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      index: true,
    },
    interviewType: {
      type: String,
      enum: ['contextual', 'standalone_studio'],
      required: true,
      index: true,
    },
    interviewCategory: {
      type: String,
      enum: ['skill_technical', 'project_defence', 'hr', 'mixed', 'topic_specific'],
      default: 'mixed',
      index: true,
    },
    specificTopic: {
      type: String,
      default: null,
    },
    interviewObjective: {
      type: String,
      default: null,
    },
    selectedProject: {
      projectId: { type: String, default: null },
      title: { type: String, default: null },
      description: { type: String, default: '' },
      technologies: { type: [String], default: [] },
      roleContribution: { type: String, default: '' },
      challenges: { type: String, default: '' },
    },
    quickContextAnswers: {
      type: Schema.Types.Mixed,
      default: null,
    },
    knowledgeProfileSnapshot: {
      type: Schema.Types.Mixed,
      default: null,
    },
    retryOfSessionId: {
      type: Schema.Types.ObjectId,
      ref: 'InterviewSession',
      default: null,
    },
    isSimulated: {
      type: Boolean,
      default: false,
    },
    // For contextual interviews: references the source LearningSession
    sourceConversationId: {
      type: Schema.Types.ObjectId,
      ref: 'LearningSession',
      default: null,
      index: true,
    },
    sourceConversationTitle: {
      type: String,
      default: null,
    },
    // Phase 3.4 Update: Explicit conversation evidence analysis stage
    conversationAnalysis: {
      isAnalyzed: { type: Boolean, default: false },
      hasSufficientContext: { type: Boolean, default: false },
      insufficientContextReason: { type: String, default: null },
      topicsDiscussed: [String],
      conceptsExplainedByAI: [
        {
          concept: String,
          summary: String,
        },
      ],
      studentUnderstandingEvidence: {
        explainedCorrectly: [String],
        appearedToUnderstand: [String],
        questionsAsked: [String],
        struggledOrNeededClarification: [String],
        misconceptionsIdentified: [String],
        explicitlyClaimedToKnow: [String],
      },
      practicalEvidence: {
        codeDiscussedOrWritten: [String],
        debuggingOrProblemSolving: [String],
      },
      unverifiedKnowledge: [String],
      proposedInterviewFocus: [String],
      analysisSummary: String,
    },
    roleId: {
      type: String,
      required: true,
      enum: [
        'frontend-developer',
        'backend-developer',
        'full-stack-developer',
        'software-engineer',
        'data-analyst',
        'data-scientist',
        'devops-engineer',
        'mobile-app-developer',
      ],
      index: true,
    },
    roleTitle: {
      type: String,
      required: true,
    },
    selectedSkills: [
      {
        skillId: { type: String, required: true },
        name: { type: String, required: true },
      },
    ],
    targetTopics: {
      type: [String],
      default: [],
    },
    interviewStyle: {
      type: String,
      enum: ['conceptual', 'conversational', 'coding', 'practical_coding', 'scenario', 'mixed'],
      default: 'mixed',
    },
    experienceLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'adaptive'],
      default: 'intermediate',
    },
    durationMinutes: {
      type: Number,
      enum: [15, 30, 45],
      default: 30,
    },
    targetMainQuestions: {
      type: Number,
      default: 7, // 15min: 4, 30min: 7, 45min: 10
    },
    status: {
      type: String,
      enum: ['not_started', 'ready_to_start', 'in_progress', 'paused', 'completed', 'abandoned', 'insufficient_context'],
      default: 'not_started',
      index: true,
    },
    currentTurnIndex: {
      type: Number,
      default: 0,
    },
    mainQuestionsCount: {
      type: Number,
      default: 0,
    },
    followUpQuestionsCount: {
      type: Number,
      default: 0,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    // Context snapshot extracted for Contextual interviews
    extractedContext: {
      primarySkills: [String],
      topicsDiscussed: [String],
      codeConceptsMentioned: [String],
      potentialMisconceptions: [String],
      suggestedFocusAreas: [String],
    },
    // Complete ordered sequence of interview turns
    turns: [InterviewTurnSchema],
    // Final Synthesized Performance Report (rendered post-interview)
    finalReport: {
      overallScore: { type: Number, min: 0, max: 100, default: null },
      overallBand: {
        type: String,
        enum: ['Needs Foundation', 'Developing', 'Competent', 'Proficient', 'Exemplary'],
        default: null,
      },
      summary: { type: String, default: null },
      dimensionScores: {
        technicalAccuracy: { type: Number, default: null },
        conceptualUnderstanding: { type: Number, default: null },
        practicalApplication: { type: Number, default: null },
        problemSolving: { type: Number, default: null },
        communication: { type: Number, default: null },
        projectUnderstanding: { type: Number, default: null },
        behavioralQuality: { type: Number, default: null },
      },
      practiceDisclaimer: {
        type: String,
        default: 'These scores reflect practice evidence from this session for self-improvement and are not official recruiter assessments.',
      },
      recommendedPracticeAction: {
        skillId: { type: String, default: null },
        skillName: { type: String, default: null },
        topicTitle: { type: String, default: null },
        mode: { type: String, default: 'quick_practice' },
        difficulty: { type: String, default: 'intermediate' },
      },
      mainQuestionsAnswered: { type: Number, default: 0 },
      followUpsAnswered: { type: Number, default: 0 },
      questionsSkipped: { type: Number, default: 0 },
      hintsUsedTotal: { type: Number, default: 0 },
      keyStrengths: [String],
      keyWeaknesses: [String],
      misconceptionsSummary: [String],
      recommendedTopics: [
        {
          topic: { type: String, required: true },
          reason: { type: String, required: true },
        },
      ],
      // Phase 3.4 Update: Differentiate discussed vs demonstrated vs unverified
      conversationComparison: {
        conceptsDiscussedInChat: [String],
        conceptsDemonstratedInInterview: [String],
        conceptsRemainingUncertain: [String],
        misconceptionsIdentified: [String],
        practicalApplicationAbility: String,
      },
      generatedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
  },
)

// Compound Indexes for fast retrieval and user isolation
InterviewSessionSchema.index({ firebaseUid: 1, roleId: 1, status: 1 })
InterviewSessionSchema.index({ firebaseUid: 1, createdAt: -1 })

export const InterviewSession =
  mongoose.models.InterviewSession ||
  mongoose.model('InterviewSession', InterviewSessionSchema)
