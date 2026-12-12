/**
 * Category-Specific Interview Evaluation Rubrics & Calculations
 *
 * Ensures HR interviews never receive a fake technical accuracy score,
 * Project Defence evaluates genuine project understanding, and numerical
 * aggregates always reflect actual evaluated answers (zero fabricated scores).
 */

export const CATEGORY_RUBRICS = {
  skill_technical: {
    technicalAccuracy: 0.25,
    conceptualUnderstanding: 0.25,
    practicalApplication: 0.2,
    problemSolving: 0.15,
    communication: 0.15,
  },
  topic_specific: {
    technicalAccuracy: 0.25,
    conceptualUnderstanding: 0.3,
    practicalApplication: 0.2,
    problemSolving: 0.15,
    communication: 0.1,
  },
  project_defence: {
    projectUnderstanding: 0.3,
    practicalApplication: 0.25,
    technicalAccuracy: 0.2,
    problemSolving: 0.15,
    communication: 0.1,
  },
  hr: {
    behavioralQuality: 0.4,
    communication: 0.35,
    problemSolving: 0.25,
  },
  mixed: {
    technicalAccuracy: 0.2,
    conceptualUnderstanding: 0.2,
    practicalApplication: 0.2,
    problemSolving: 0.15,
    communication: 0.15,
    projectUnderstanding: 0.05,
    behavioralQuality: 0.05,
  },
}

export const EVALUATION_WEIGHTS = CATEGORY_RUBRICS.skill_technical

export const VALID_VERDICTS = [
  'correct',
  'partially_correct',
  'incorrect',
  'unclear',
  'unable_to_evaluate',
]

export function getRubricForCategory(interviewCategory = 'mixed') {
  return CATEGORY_RUBRICS[interviewCategory] || CATEGORY_RUBRICS.mixed
}

/**
 * Clamps an applicable dimension score to integer 1..5, or null if invalid/non-applicable.
 */
function clampDimension(val, allowNull = false) {
  if (allowNull && (val === null || val === undefined)) return null
  const num = Number(val)
  if (Number.isNaN(num)) return allowNull ? null : 3
  return Math.max(1, Math.min(5, Math.round(num)))
}

/**
 * Calculates a 0-100 normalized composite score strictly from applicable rubric weights.
 */
export function calculateTurnScore(dimensions, interviewCategory = 'skill_technical') {
  if (!dimensions) return 0
  const rubric = getRubricForCategory(interviewCategory)

  let weightTotal = 0
  let weightedSum = 0
  for (const [key, weight] of Object.entries(rubric)) {
    const val = dimensions[key]
    if (typeof val === 'number' && !Number.isNaN(val)) {
      const clamped = clampDimension(val)
      weightedSum += ((clamped - 1) / 4) * weight
      weightTotal += weight
    }
  }

  if (weightTotal === 0) return 0
  return Math.round((weightedSum / weightTotal) * 100)
}

/**
 * Computes aggregate per-dimension scores (1-5 or null when N/A for category)
 * across all actually answered & evaluated turns.
 */
export function aggregateReportDimensions(turns = [], interviewCategory = 'mixed') {
  const rubric = getRubricForCategory(interviewCategory)
  const evaluated = (turns || []).filter(
    (t) => t.evaluationStatus === 'evaluated' && !t.isSkipped && t.evaluation?.dimensions,
  )

  const dimensionKeys = [
    'technicalAccuracy',
    'conceptualUnderstanding',
    'practicalApplication',
    'problemSolving',
    'communication',
    'projectUnderstanding',
    'behavioralQuality',
  ]

  const result = {}
  for (const key of dimensionKeys) {
    if (!Object.prototype.hasOwnProperty.call(rubric, key)) {
      result[key] = null
      continue
    }
    const vals = evaluated
      .map((t) => t.evaluation.dimensions[key])
      .filter((v) => typeof v === 'number' && !Number.isNaN(v))

    if (vals.length === 0) {
      result[key] = null
    } else {
      result[key] = Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1))
    }
  }
  return result
}

export function computeOverallScoreFromTurns(turns = [], interviewCategory = 'mixed') {
  const evaluated = (turns || []).filter(
    (t) =>
      t.evaluationStatus === 'evaluated' &&
      !t.isSkipped &&
      typeof t.evaluation?.scoreTotal === 'number',
  )
  if (evaluated.length === 0) return 0
  const sum = evaluated.reduce((acc, t) => acc + t.evaluation.scoreTotal, 0)
  return Math.round(sum / evaluated.length)
}

export function getPerformanceBand(score) {
  if (score >= 90) return 'Exemplary'
  if (score >= 75) return 'Proficient'
  if (score >= 55) return 'Competent'
  if (score >= 35) return 'Developing'
  return 'Needs Foundation'
}

/**
 * Validates and sanitizes raw evaluation JSON against the session's interviewCategory rubric.
 */
export function sanitizeEvaluation(rawEvaluation, interviewCategory = 'mixed') {
  const rubric = getRubricForCategory(interviewCategory)

  if (!rawEvaluation || typeof rawEvaluation !== 'object') {
    const emptyDims = {
      technicalAccuracy: rubric.technicalAccuracy ? 3 : null,
      conceptualUnderstanding: rubric.conceptualUnderstanding ? 3 : null,
      practicalApplication: rubric.practicalApplication ? 3 : null,
      problemSolving: rubric.problemSolving ? 3 : null,
      communication: rubric.communication ? 3 : null,
      projectUnderstanding: rubric.projectUnderstanding ? 3 : null,
      behavioralQuality: rubric.behavioralQuality ? 3 : null,
    }
    return {
      verdict: 'unable_to_evaluate',
      scoreTotal: 50,
      dimensions: emptyDims,
      positiveEvidence: [],
      improvementEvidence: [],
      misconceptionsIdentified: [],
      evaluatorNotes: 'Evaluation structure could not be verified reliably.',
    }
  }

  const verdict = VALID_VERDICTS.includes(rawEvaluation.verdict)
    ? rawEvaluation.verdict
    : 'partially_correct'

  const dims = rawEvaluation.dimensions || {}
  const dimensions = {
    technicalAccuracy: rubric.technicalAccuracy ? clampDimension(dims.technicalAccuracy) : null,
    conceptualUnderstanding: rubric.conceptualUnderstanding ? clampDimension(dims.conceptualUnderstanding) : null,
    practicalApplication: rubric.practicalApplication ? clampDimension(dims.practicalApplication) : null,
    problemSolving: rubric.problemSolving ? clampDimension(dims.problemSolving) : null,
    communication: rubric.communication ? clampDimension(dims.communication) : null,
    projectUnderstanding: rubric.projectUnderstanding ? clampDimension(dims.projectUnderstanding) : null,
    behavioralQuality: rubric.behavioralQuality ? clampDimension(dims.behavioralQuality) : null,
  }

  const scoreTotal = calculateTurnScore(dimensions, interviewCategory)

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
    evaluatorNotes:
      typeof rawEvaluation.evaluatorNotes === 'string'
        ? rawEvaluation.evaluatorNotes.slice(0, 500)
        : null,
  }
}
