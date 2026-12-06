/**
 * Interview Evaluation Rubric and Calculations
 *
 * Implements the 5 Approved Assessment Dimensions:
 * 1. Technical Accuracy (25%)
 * 2. Conceptual Understanding (25%)
 * 3. Practical Application (20%)
 * 4. Problem-Solving & Edge Cases (15%)
 * 5. Communication & Clarity (15%)
 *
 * Scoring Scale (1 to 5 per dimension):
 * 1: Deficient / Fundamental Misunderstanding
 * 2: Developing / Superficial Recall with Gaps
 * 3: Competent / Standard Working Knowledge
 * 4: Proficient / Thorough with Trade-off Understanding
 * 5: Exemplary / Staff-Level Depth and Precision
 */

export const EVALUATION_WEIGHTS = {
  technicalAccuracy: 0.25,
  conceptualUnderstanding: 0.25,
  practicalApplication: 0.2,
  problemSolving: 0.15,
  communication: 0.15,
}

export const VALID_VERDICTS = [
  'correct',
  'partially_correct',
  'incorrect',
  'unclear',
  'unable_to_evaluate',
]

/**
 * Calculates a 0-100 normalized composite score from 1-5 dimension scores.
 *
 * @param {object} dimensions - { technicalAccuracy, conceptualUnderstanding, practicalApplication, problemSolving, communication }
 * @returns {number} Normalized score between 0 and 100
 */
export function calculateTurnScore(dimensions) {
  if (!dimensions) return 0

  const d = {
    technicalAccuracy: clampDimension(dimensions.technicalAccuracy),
    conceptualUnderstanding: clampDimension(dimensions.conceptualUnderstanding),
    practicalApplication: clampDimension(dimensions.practicalApplication),
    problemSolving: clampDimension(dimensions.problemSolving),
    communication: clampDimension(dimensions.communication),
  }

  // Convert 1-5 scale to 0-100: ((score - 1) / 4) * 100
  const weightedSum =
    ((d.technicalAccuracy - 1) / 4) * EVALUATION_WEIGHTS.technicalAccuracy +
    ((d.conceptualUnderstanding - 1) / 4) * EVALUATION_WEIGHTS.conceptualUnderstanding +
    ((d.practicalApplication - 1) / 4) * EVALUATION_WEIGHTS.practicalApplication +
    ((d.problemSolving - 1) / 4) * EVALUATION_WEIGHTS.problemSolving +
    ((d.communication - 1) / 4) * EVALUATION_WEIGHTS.communication

  return Math.round(weightedSum * 100)
}

/**
 * Maps a numerical score (0-100) to an editorial achievement band.
 *
 * @param {number} score
 * @returns {'Needs Foundation' | 'Developing' | 'Competent' | 'Proficient' | 'Exemplary'}
 */
export function getPerformanceBand(score) {
  if (score >= 90) return 'Exemplary'
  if (score >= 75) return 'Proficient'
  if (score >= 55) return 'Competent'
  if (score >= 35) return 'Developing'
  return 'Needs Foundation'
}

/**
 * Clamps and safely coerces an evaluation dimension to an integer between 1 and 5.
 */
function clampDimension(val) {
  const num = Number(val)
  if (Number.isNaN(num)) return 3 // Default fallback to competent midpoint
  return Math.max(1, Math.min(5, Math.round(num)))
}

/**
 * Validates and sanitizes raw evaluation JSON produced by Groq.
 *
 * @param {object} rawEvaluation
 * @returns {object} Cleaned evaluation object safe for Mongoose persistence
 */
export function sanitizeEvaluation(rawEvaluation) {
  if (!rawEvaluation || typeof rawEvaluation !== 'object') {
    return {
      verdict: 'unable_to_evaluate',
      scoreTotal: 50,
      dimensions: {
        technicalAccuracy: 3,
        conceptualUnderstanding: 3,
        practicalApplication: 3,
        problemSolving: 3,
        communication: 3,
      },
      positiveEvidence: [],
      improvementEvidence: [],
      misconceptionsIdentified: [],
      evaluatorNotes: 'Automated evaluation format could not be verified reliably.',
    }
  }

  const verdict = VALID_VERDICTS.includes(rawEvaluation.verdict)
    ? rawEvaluation.verdict
    : 'partially_correct'

  const dims = rawEvaluation.dimensions || {}
  const dimensions = {
    technicalAccuracy: clampDimension(dims.technicalAccuracy),
    conceptualUnderstanding: clampDimension(dims.conceptualUnderstanding),
    practicalApplication: clampDimension(dims.practicalApplication),
    problemSolving: clampDimension(dims.problemSolving),
    communication: clampDimension(dims.communication),
  }

  const scoreTotal = calculateTurnScore(dimensions)

  return {
    verdict,
    scoreTotal,
    dimensions,
    positiveEvidence: Array.isArray(rawEvaluation.positiveEvidence)
      ? rawEvaluation.positiveEvidence.map((s) => String(s).trim()).filter(Boolean).slice(0, 5)
      : [],
    improvementEvidence: Array.isArray(rawEvaluation.improvementEvidence)
      ? rawEvaluation.improvementEvidence.map((s) => String(s).trim()).filter(Boolean).slice(0, 5)
      : [],
    misconceptionsIdentified: Array.isArray(rawEvaluation.misconceptionsIdentified)
      ? rawEvaluation.misconceptionsIdentified.map((s) => String(s).trim()).filter(Boolean).slice(0, 5)
      : [],
    evaluatorNotes: typeof rawEvaluation.evaluatorNotes === 'string'
      ? rawEvaluation.evaluatorNotes.slice(0, 500)
      : null,
  }
}
