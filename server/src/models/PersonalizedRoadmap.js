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
 * PersonalizedRoadmap Schema
 * Stores an assessment-driven learning roadmap for a specific skill and role,
 * prioritizing demonstrated weak areas and marking strong areas as revision/optional.
 */
const PersonalizedRoadmapSchema = new Schema(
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
    assessmentId: {
      type: Schema.Types.ObjectId,
      ref: 'SkillAssessment',
      default: null,
      index: true,
    },
    journeyId: {
      type: Schema.Types.ObjectId,
      ref: 'LearningJourney',
      default: null,
      index: true,
    },
    roadmapVersion: {
      type: Number,
      default: 1,
      min: 1,
    },
    title: {
      type: String,
      required: true,
    },
    summary: {
      type: String,
      default: '',
    },
    basedOnSelfReport: {
      type: Boolean,
      default: true,
    },
    targetExperienceLevel: {
      type: String,
      enum: ['beginner', 'developing', 'intermediate', 'advanced'],
      default: 'beginner',
    },
    estimatedTotalHours: {
      type: Number,
      default: 20,
    },
    personalizationNotes: {
      type: [String],
      default: [],
    },
    recommendedProjects: {
      type: [Schema.Types.Mixed],
      default: [],
    },
    stages: [
      {
        stageId: { type: String, required: true },
        stageNumber: { type: Number, required: true },
        title: { type: String, required: true },
        difficulty: {
          type: String,
          enum: ['beginner', 'intermediate', 'advanced'],
          default: 'beginner',
        },
        priority: {
          type: String,
          enum: ['priority', 'core', 'revision', 'optional'],
          default: 'core',
        },
        rationale: { type: String, default: '' },
        learningObjectives: { type: [String], default: [] },
        practicalMilestone: { type: String, default: '' },
        topics: [
          {
            topicId: { type: String, required: true },
            title: { type: String, required: true },
            concept: { type: String, default: '' },
            description: { type: String, default: '' },
            estimatedMinutes: { type: Number, default: 30 },
            priority: {
              type: String,
              enum: ['high', 'medium', 'revision', 'optional'],
              default: 'medium',
            },
            status: {
              type: String,
              enum: ['not_started', 'in_progress', 'completed'],
              default: 'not_started',
            },
            startedAt: { type: Date, default: null },
            completedAt: { type: Date, default: null },
            completionNotes: { type: String, default: '' },
            linkedSessionId: {
              type: Schema.Types.ObjectId,
              ref: 'LearningSession',
              default: null,
            },
          },
        ],
      },
    ],
    currentStageId: { type: String, default: null },
    recommendedTopicId: { type: String, default: null },
    lastVisitedTopicId: { type: String, default: null },
    progressPercent: { type: Number, default: 0, min: 0, max: 100 },
    generationSource: {
      type: String,
      enum: ['groq', 'groq_onboarding', 'adaptive_blueprint'],
      default: 'groq',
    },
  },
  {
    timestamps: true,
  },
)

PersonalizedRoadmapSchema.index({ firebaseUid: 1, roleId: 1, skillId: 1, updatedAt: -1 })

export const PersonalizedRoadmap =
  mongoose.models.PersonalizedRoadmap ||
  mongoose.model('PersonalizedRoadmap', PersonalizedRoadmapSchema)
