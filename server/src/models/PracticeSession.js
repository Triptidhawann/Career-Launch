import mongoose, { Schema } from 'mongoose'

const VALID_ROLE_IDS = [
  'frontend-developer',
  'backend-developer',
  'full-stack-developer',
  'software-engineer',
  'data-analyst',
  'data-scientist',
  'devops-engineer',
  'mobile-app-developer',
]

const TestCaseSchema = new Schema(
  {
    label: { type: String, default: 'Case' },
    input: { type: String, required: true },
    expectedOutput: { type: String, required: true },
    notes: { type: String, default: '' },
  },
  { _id: false },
)

const PracticeQuestionSchema = new Schema(
  {
    questionId: { type: String, required: true },
    topicAssociation: { type: String, required: true, trim: true },
    concept: { type: String, required: true, trim: true },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate',
    },
    questionType: {
      type: String,
      enum: [
        // Quick Practice types
        'mcq',
        'multi_select',
        'true_false',
        'predict_output',
        'identify_bug',
        'code_interpretation',
        'concept_understanding',
        'scenario',
        // Practical Challenge types
        'fix_bug',
        'complete_code',
        'identify_incorrect',
        'choose_implementation',
        'build_component_or_function',
        'explain_snippet',
        'identify_performance_issue',
      ],
      required: true,
    },
    prompt: { type: String, required: true },
    codeSnippet: { type: String, default: '' },
    starterCode: { type: String, default: '' },
    codeLanguage: { type: String, default: 'javascript' },
    options: { type: [String], default: [] },
    correctOptionIndex: { type: Number, default: null },
    correctOptionIndices: { type: [Number], default: [] },
    expectedAnswer: { type: String, required: true },
    explanation: { type: String, required: true },
    evaluationCriteria: { type: [String], default: [] },
    testCases: { type: [TestCaseSchema], default: [] },
    // Student submission fields
    studentAnswer: { type: Schema.Types.Mixed, default: null },
    studentCode: { type: String, default: null },
    answeredAt: { type: Date, default: null },
    markedForReview: { type: Boolean, default: false },
    // Server-validated outcome
    isCorrect: { type: Boolean, default: null },
    scoreRatio: { type: Number, min: 0, max: 1, default: null },
    evaluationFeedback: { type: String, default: '' },
    missingPoints: { type: [String], default: [] },
    evaluatedBy: {
      type: String,
      enum: ['deterministic', 'groq', 'simulated_mock', null],
      default: null,
    },
  },
  { _id: false },
)

/**
 * PracticeSession Schema
 * Persistent store for Quick Practice sets and Practical Coding Challenges
 * tied to an authenticated student, optional roadmap topic/lesson, and retry lineage.
 */
const PracticeSessionSchema = new Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      index: true,
    },
    mode: {
      type: String,
      enum: ['quick_practice', 'practical_challenge'],
      required: true,
      index: true,
    },
    roleId: {
      type: String,
      required: true,
      enum: VALID_ROLE_IDS,
      index: true,
    },
    roleTitle: {
      type: String,
      required: true,
    },
    skillId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    skillName: {
      type: String,
      required: true,
      trim: true,
    },
    topicId: {
      type: String,
      default: null,
    },
    topicTitle: {
      type: String,
      default: null,
    },
    journeyId: {
      type: Schema.Types.ObjectId,
      ref: 'LearningJourney',
      default: null,
    },
    roadmapId: {
      type: Schema.Types.ObjectId,
      ref: 'PersonalizedRoadmap',
      default: null,
    },
    learningSessionId: {
      type: Schema.Types.ObjectId,
      ref: 'LearningSession',
      default: null,
    },
    retryOfAttemptId: {
      type: Schema.Types.ObjectId,
      ref: 'PracticeSession',
      default: null,
    },
    retryNumber: {
      type: Number,
      default: 0,
      min: 0,
    },
    selectedDifficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate',
    },
    adaptiveDifficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate',
    },
    difficultyAdjustmentReason: {
      type: String,
      default: '',
    },
    questionSource: {
      type: String,
      enum: ['groq_adaptive', 'validated_bank', 'simulated_mock', 'retry_subset'],
      default: 'groq_adaptive',
    },
    isSimulated: {
      type: Boolean,
      default: false,
    },
    executionNotice: {
      type: String,
      default: 'No live runtime sandbox is configured. Code submissions are evaluated structurally against test cases and rubric criteria.',
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'abandoned'],
      default: 'in_progress',
      index: true,
    },
    currentQuestionIndex: {
      type: Number,
      default: 0,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    durationSeconds: {
      type: Number,
      default: 0,
    },
    questions: {
      type: [PracticeQuestionSchema],
      default: [],
    },
    results: {
      attemptedCount: { type: Number, default: 0 },
      correctCount: { type: Number, default: 0 },
      incorrectCount: { type: Number, default: 0 },
      actualScore: { type: Number, min: 0, max: 100, default: null },
      summary: { type: String, default: '' },
      topicUnderstanding: [
        {
          concept: { type: String, required: true },
          topic: { type: String, default: '' },
          attempted: { type: Number, default: 0 },
          correct: { type: Number, default: 0 },
          accuracyPercent: { type: Number, default: 0 },
          status: {
            type: String,
            enum: ['strong', 'moderate', 'needs_revision'],
            default: 'moderate',
          },
          notes: { type: String, default: '' },
        },
      ],
      conceptsRequiringRevision: { type: [String], default: [] },
      strongConcepts: { type: [String], default: [] },
      recommendedNextPractice: {
        mode: { type: String, enum: ['quick_practice', 'practical_challenge', 'topic_interview', 'roadmap_revision'], default: 'quick_practice' },
        title: { type: String, default: '' },
        difficulty: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'intermediate' },
        topicTitle: { type: String, default: '' },
        reason: { type: String, default: '' },
      },
      generatedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
  },
)

PracticeSessionSchema.index({ firebaseUid: 1, createdAt: -1 })
PracticeSessionSchema.index({ firebaseUid: 1, skillId: 1, status: 1 })

export const PracticeSession =
  mongoose.models.PracticeSession || mongoose.model('PracticeSession', PracticeQuestionModelWrap(PracticeSessionSchema))

function PracticeQuestionModelWrap(schema) {
  return schema
}
