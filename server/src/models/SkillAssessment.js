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

/**
 * SkillAssessment Schema
 * Persists a student's skill self-assessment, AI diagnostic questions & answers,
 * structured evaluation results, and concept-wise proficiency profile.
 */
const SkillAssessmentSchema = new Schema(
  {
    firebaseUid: {
      type: String,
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
    journeyId: {
      type: Schema.Types.ObjectId,
      ref: 'LearningJourney',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ['self_assessment', 'onboarded', 'diagnostic_in_progress', 'completed', 'postponed'],
      default: 'self_assessment',
      index: true,
    },

    // Step 3: 5 Onboarding preference & experience answers (all optional)
    selfAssessment: {
      familiarity: {
        type: String,
        enum: ['beginner', 'basics', 'small_apps', 'advanced', null],
        default: null,
      },
      projectExperience: {
        type: String,
        enum: ['none', 'practice', 'college_personal', 'production', null],
        default: null,
      },
      primaryObjective: {
        type: String,
        enum: [
          'from_scratch',
          'strengthen_fundamentals',
          'build_projects',
          'interview_prep',
          'master_advanced',
          null,
        ],
        default: null,
      },
      dailyTime: {
        type: String,
        enum: ['30m', '1h', '2h', '2h_plus', null],
        default: null,
      },
      preferredDirection: {
        type: String,
        enum: ['concepts_first', 'examples_first', 'project_driven', 'interview_focused', null],
        default: null,
      },
      completedAt: { type: Date, default: null },
    },

    // AI interpretation of the 5 onboarding responses (strictly self-reported, no fabricated quiz score)
    interpretedProfile: {
      inferredLevel: {
        type: String,
        enum: ['beginner', 'developing', 'intermediate', 'advanced', null],
        default: null,
      },
      learningPace: { type: String, default: '' },
      focusRecommendation: { type: String, default: '' },
      summary: { type: String, default: '' },
    },

    // Step 4: Diagnostic question set & individual student answers
    questions: [
      {
        questionId: { type: String, required: true },
        skill: { type: String, required: true },
        concept: { type: String, required: true },
        difficulty: {
          type: String,
          enum: ['beginner', 'intermediate', 'advanced'],
          required: true,
        },
        questionType: {
          type: String,
          enum: ['mcq', 'predict_output', 'identify_bug', 'short_answer', 'code_scenario'],
          required: true,
        },
        prompt: { type: String, required: true },
        codeSnippet: { type: String, default: '' },
        codeLanguage: { type: String, default: 'javascript' },
        options: { type: [String], default: [] },
        // Server-side grading fields (never exposed to client before submission)
        correctOptionIndex: { type: Number, default: null },
        expectedAnswer: { type: String, required: true },
        explanation: { type: String, required: true },
        evaluationCriteria: { type: [String], default: [] },
        weight: { type: Number, default: 1, min: 0.5, max: 3 },

        // Student submission & evaluation
        studentAnswer: { type: Schema.Types.Mixed, default: null },
        answeredAt: { type: Date, default: null },
        isCorrect: { type: Boolean, default: null },
        scoreRatio: { type: Number, default: null, min: 0, max: 1 },
        earnedScore: { type: Number, default: 0 },
        evaluationFeedback: { type: String, default: '' },
        evaluatedBy: {
          type: String,
          enum: ['deterministic', 'groq', 'rubric', null],
          default: null,
        },
      },
    ],
    currentQuestionIndex: {
      type: Number,
      default: 0,
    },
    questionSource: {
      type: String,
      enum: ['groq_rag', 'validated_bank', null],
      default: null,
    },

    // Step 4/5: Synthesized Skill Profile (only populated once completed)
    skillProfile: {
      overallLevel: {
        type: String,
        enum: ['unassessed', 'foundational', 'developing', 'proficient', 'advanced'],
        default: 'unassessed',
      },
      overallScore: { type: Number, default: null }, // Null when unassessed
      summary: { type: String, default: '' },
      conceptResults: [
        {
          concept: { type: String, required: true },
          status: {
            type: String,
            enum: ['strong', 'moderate', 'needs_improvement', 'weak', 'not_assessed'],
            required: true,
          },
          scorePercent: { type: Number, default: null },
          assessedCount: { type: Number, default: 0 },
          notes: { type: String, default: '' },
        },
      ],
      strongAreas: { type: [String], default: [] },
      weakAreas: { type: [String], default: [] },
      unassessedConcepts: { type: [String], default: [] },
      recommendedPriorities: { type: [String], default: [] },
      suggestedNextSteps: { type: [String], default: [] },
    },

    completedAt: { type: Date, default: null },
    postponedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  },
)

SkillAssessmentSchema.index({ firebaseUid: 1, roleId: 1, skillId: 1, updatedAt: -1 })

export const SkillAssessment =
  mongoose.models.SkillAssessment ||
  mongoose.model('SkillAssessment', SkillAssessmentSchema)
