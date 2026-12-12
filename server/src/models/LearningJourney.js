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
 * LearningJourney Schema
 * Canonical persistent container for a student's learning path on a given (roleId, skillId).
 * Tracks onboarding responses, roadmap versions, historical snapshots, current/completed topics,
 * linked AI Mentor conversation, and journey lifecycle (active / paused / archived / completed).
 */
const LearningJourneySchema = new Schema(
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
    journeyNumber: {
      type: Number,
      default: 1,
      min: 1,
    },
    status: {
      type: String,
      enum: ['onboarding_in_progress', 'active', 'paused', 'archived', 'completed'],
      default: 'onboarding_in_progress',
      index: true,
    },
    onboardingResponses: {
      familiarity: { type: String, default: null },
      projectExperience: { type: String, default: null },
      primaryObjective: { type: String, default: null },
      dailyTime: { type: String, default: null },
      preferredDirection: { type: String, default: null },
      updatedAt: { type: Date, default: null },
    },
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
    activeAssessmentId: {
      type: Schema.Types.ObjectId,
      ref: 'SkillAssessment',
      default: null,
    },
    activeRoadmapId: {
      type: Schema.Types.ObjectId,
      ref: 'PersonalizedRoadmap',
      default: null,
    },
    roadmapVersion: {
      type: Number,
      default: 1,
      min: 1,
    },
    roadmapHistory: [
      {
        version: { type: Number, required: true },
        roadmapId: { type: Schema.Types.ObjectId, ref: 'PersonalizedRoadmap', required: true },
        title: { type: String, default: '' },
        generatedAt: { type: Date, default: Date.now },
        onboardingResponses: { type: Schema.Types.Mixed, default: {} },
        reconciliationSummary: {
          preservedCompletedCount: { type: Number, default: 0 },
          preservedTopics: { type: [String], default: [] },
          addedTopics: { type: [String], default: [] },
          removedTopics: { type: [String], default: [] },
          reorderedTopics: { type: [String], default: [] },
        },
      },
    ],
    activeSessionId: {
      type: Schema.Types.ObjectId,
      ref: 'LearningSession',
      default: null,
    },
    currentStageId: {
      type: String,
      default: null,
    },
    currentTopicId: {
      type: String,
      default: null,
    },
    currentTopicTitle: {
      type: String,
      default: null,
    },
    completedTopics: [
      {
        topicId: { type: String, required: true },
        title: { type: String, required: true },
        concept: { type: String, default: '' },
        completedAt: { type: Date, default: Date.now },
      },
    ],
    lastReconciliation: {
      type: Schema.Types.Mixed,
      default: null,
    },
    lastAccessedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  },
)

LearningJourneySchema.index({ firebaseUid: 1, roleId: 1, skillId: 1, status: 1, updatedAt: -1 })

export const LearningJourney =
  mongoose.models.LearningJourney || mongoose.model('LearningJourney', LearningJourneySchema)
