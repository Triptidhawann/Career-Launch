import mongoose, { Schema } from 'mongoose'

/**
 * StudentKnowledgeEvidence Schema
 * Persists fine-grained, evidence-based skill observations per student,
 * explicitly distinguishing self-reported knowledge from demonstrated practice,
 * practical challenge execution, and mock interview evidence.
 */
const StudentKnowledgeEvidenceSchema = new Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      index: true,
    },
    roleId: {
      type: String,
      required: true,
      index: true,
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
    concept: {
      type: String,
      required: true,
      trim: true,
    },
    evidenceSource: {
      type: String,
      enum: ['quick_practice', 'practical_challenge', 'interview', 'diagnostic', 'lesson_completion'],
      required: true,
    },
    sourceId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    outcome: {
      type: String,
      enum: ['strong', 'moderate', 'weak', 'misconception', 'unverified_exposure'],
      required: true,
    },
    scorePercent: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    mistakeCountIncrement: {
      type: Number,
      default: 0,
      min: 0,
    },
    notes: {
      type: String,
      default: '',
    },
    observedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  },
)

StudentKnowledgeEvidenceSchema.index({ firebaseUid: 1, skillId: 1, concept: 1, observedAt: -1 })

export const StudentKnowledgeEvidence =
  mongoose.models.StudentKnowledgeEvidence ||
  mongoose.model('StudentKnowledgeEvidence', StudentKnowledgeEvidenceSchema)
