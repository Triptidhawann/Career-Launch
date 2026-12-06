# Phase 3.4.2: Interview Backend Foundation & Groq Interview Services Implementation Report

**Date:** November 13, 2026  
**Status:** Completed & Fully Verified  
**Scope:** Backend Mongoose schemas, REST APIs, Groq prompt services (`openai/gpt-oss-120b`), evaluation rubrics, unit & integration test suites.  
**Git Commit Hash:** `df41355bf176240c1eba7ce67b93712878f2d6c4`

---

## 1. Executive Summary

Phase 3.4.2 delivers the complete backend foundation for CareerLaunch's new **AI Interview & Adaptive Cross-Questioning System**. 

Building upon the approved Phase 3.4.1 architecture blueprint, this phase implements:
- The persistent `InterviewSession` Mongoose schema with embedded `turns` and granular evaluation history.
- The 5-dimensional evaluation rubric with normalized 0–100 weighted scoring and 1–5 scoring scales.
- Groq prompt services targeting `openai/gpt-oss-120b` for contextual context extraction, calibrated standalone question generation, adaptive cross-examination, non-revealing progressive hints (max 2 per question), and final report synthesis.
- Complete set of REST endpoints mounted under `/api/interview/*` enforcing Firebase authentication, server-side student data isolation, and idempotency protection against duplicate answer submissions.
- Strict isolation protecting all existing learning conversations, student skill selections, and profile models from pollution.

---

## 2. Changed & Created Files

| File | Type | Description |
|---|---|---|
| `server/src/models/InterviewSession.js` | Created | Mongoose model supporting contextual & standalone studio sessions, turns history, 5-dimensional evaluation subdocuments, hints audit, and final report. |
| `server/src/services/interview/interviewEvaluationRubric.js` | Created | Mathematical scoring logic for 5 dimensions (25%/25%/20%/15%/15%), out-of-bounds clamping, verdict categorization, and performance band mapping. |
| `server/src/services/interview/interviewPromptTemplates.js` | Created | Specialized, modular prompt builders targeting Groq `openai/gpt-oss-120b` in JSON Object mode. |
| `server/src/services/interview/interviewAIService.js` | Created | AI service layer coordinating Groq calls, error-handling, schema sanitization, and fallback responses. |
| `server/src/controllers/interviewController.js` | Created | Route handlers for contextual/standalone session creation, turn answer submissions, progressive hints, question skips, graceful conclusion, and report queries. |
| `server/src/routes/interviewRoutes.js` | Created | Express router mounted at `/api/interview` with authentication and rate limiting (`25 req/min`). |
| `server/src/index.js` | Modified | Registered `/api/interview` router in the Express application. |
| `server/src/scripts/testPhase3_4_2.js` | Created | 44-assertion automated test suite verifying all 12 Phase 3.4.2 requirements. |
| `server/src/scripts/verifyRealGroqInterview.js` | Created | Real-world Groq API verification script testing live generation, evaluation, and hint composition. |

---

## 3. Data Model & Schema Design

### `InterviewSession` (`interviewsessions`)
```javascript
{
  firebaseUid: String (indexed),
  interviewType: 'contextual' | 'standalone_studio',
  sourceConversationId: ObjectId (ref: 'LearningSession', default: null),
  sourceConversationTitle: String,
  roleId: String (enum of 8 roles),
  roleTitle: String,
  selectedSkills: [{ skillId: String, name: String }],
  targetTopics: [String],
  interviewStyle: 'conversational' | 'coding' | 'scenario' | 'mixed',
  experienceLevel: 'beginner' | 'intermediate' | 'advanced' | 'adaptive',
  durationMinutes: 15 | 30 | 45,
  targetMainQuestions: Number (4, 7, 10),
  status: 'not_started' | 'in_progress' | 'paused' | 'completed' | 'abandoned',
  currentTurnIndex: Number,
  mainQuestionsCount: Number,
  followUpQuestionsCount: Number,
  startedAt: Date,
  completedAt: Date,
  lastActivityAt: Date,
  extractedContext: { ... },
  turns: [
    {
      turnIndex: Number,
      questionId: String,
      questionText: String,
      questionType: 'conceptual' | 'practical_coding' | 'debugging' | 'scenario' | 'edge_case',
      isFollowUp: Boolean,
      parentTurnIndex: Number,
      topicName: String,
      skillName: String,
      difficulty: 'beginner' | 'intermediate' | 'advanced',
      hintsGiven: [{ hintText: String, givenAt: Date }],
      studentAnswer: String,
      studentCode: String,
      answeredAt: Date,
      isSkipped: Boolean,
      timeSpentSeconds: Number,
      conversationalFeedback: String, // Visible to candidate in real-time
      evaluationStatus: 'pending' | 'evaluated' | 'skipped' | 'unable_to_evaluate',
      evaluation: {                    // Hidden during live interview (Deferred Evaluation)
        verdict: 'correct' | 'partially_correct' | 'incorrect' | 'unclear' | 'unable_to_evaluate',
        scoreTotal: Number (0-100),
        dimensions: {
          technicalAccuracy: Number (1-5),       // 25%
          conceptualUnderstanding: Number (1-5), // 25%
          practicalApplication: Number (1-5),    // 20%
          problemSolving: Number (1-5),          // 15%
          communication: Number (1-5)            // 15%
        },
        positiveEvidence: [String],
        improvementEvidence: [String],
        misconceptionsIdentified: [String],
        evaluatorNotes: String
      }
    }
  ],
  finalReport: {
    overallScore: Number (0-100),
    overallBand: 'Needs Foundation' | 'Developing' | 'Competent' | 'Proficient' | 'Exemplary',
    summary: String,
    dimensionScores: { ... },
    mainQuestionsAnswered: Number,
    followUpsAnswered: Number,
    questionsSkipped: Number,
    hintsUsedTotal: Number,
    keyStrengths: [String],
    keyWeaknesses: [String],
    misconceptionsSummary: [String],
    recommendedTopics: [{ topic: String, reason: String }],
    generatedAt: Date
  }
}
```

---

## 4. Evaluation Rubric & Deferred Scoring Implementation

### 5-Dimensional Weight Matrix
$$\text{Score} = 100 \times \sum_{i=1}^5 w_i \times \frac{d_i - 1}{4}$$
- **Technical Accuracy ($w_1 = 0.25$)**
- **Conceptual Understanding ($w_2 = 0.25$)**
- **Practical Application ($w_3 = 0.20$)**
- **Problem-Solving & Edge Cases ($w_4 = 0.15$)**
- **Communication & Clarity ($w_5 = 0.15$)**

### Deferred Evaluation Enforcement
In strict compliance with the approved product decision:
1. When submitting an answer (`POST /api/interview/sessions/:id/answer`), the server evaluates the candidate's response via Groq and stores the granular score subdocument inside `turns[i].evaluation`.
2. The client response is run through `sanitizeSessionForClient()`:
   - While `status === 'in_progress'`, `turns[i].evaluation` is completely stripped from the JSON response.
   - The candidate only receives natural conversational interviewer feedback (e.g., *"Nice explanation of closure batching; let's explore what happens when an asynchronous timer runs during an unmount."*).
   - Once the interview transitions to `'completed'`, the full evaluations and `finalReport` are released for review.

---

## 5. REST API Endpoints Implemented

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/interview/contextual/start` | Required | Reads originating `LearningSession` messages, extracts context, and launches contextual interview. |
| `POST` | `/api/interview/studio/start` | Required | Initializes standalone studio session with chosen role, skills, topics, and duration. |
| `GET` | `/api/interview/sessions` | Required | Lists the authenticated candidate's interview history. |
| `GET` | `/api/interview/sessions/:id` | Required | Loads active or completed interview state (resumable upon page reload). |
| `POST` | `/api/interview/sessions/:id/answer` | Required + Rate Limited | Submits an answer, evaluates internally, and advances to the next adaptive question. |
| `POST` | `/api/interview/sessions/:id/hint` | Required + Rate Limited | Requests a non-revealing hint (strictly capped at 2 hints per turn). |
| `POST` | `/api/interview/sessions/:id/skip` | Required + Rate Limited | Skips the current question and pivots to a fresh lateral topic. |
| `POST` | `/api/interview/sessions/:id/conclude` | Required | Early exit action synthesizing the final performance report. |
| `GET` | `/api/interview/sessions/:id/report` | Required | Fetches the final evaluated report. |

---

## 6. Verification & Automated Test Results

### 6.1 Unit & Integration Test Suite (`testPhase3_4_2.js`)
All 12 required test groups were executed against local MongoDB (`port 27018`):
```text
======================================================
   CAREERLAUNCH PHASE 3.4.2 AUTOMATED TEST SUITE
======================================================

[1] Testing Evaluation Rubric & Weight Calculation...
  ✓ 5 dimensions sum to exactly 1.0 (100%)
  ✓ Perfect 5/5 scores calculate to 100 (got 100)
  ✓ 100% maps to Exemplary
  ✓ Minimum 1/1 scores calculate to 0 (got 0)
  ✓ 0% maps to Needs Foundation
  ✓ Midpoint 3/5 scores calculate to 50 (got 50)
  ✓ 50% maps to Developing

[2] Testing Evaluation Sanitization & Clamping...
  ✓ Clamped upper bound to 5
  ✓ Clamped lower bound to 1
  ✓ Parsed string decimal 4.2 to 4
  ✓ Handled non-numeric fallback to 3
  ✓ Sanitized & trimmed evidence arrays
  ✓ Handled null arrays safely

[3] Testing Standalone Interview Session Creation...
  ✓ Standalone InterviewSession persisted with valid ObjectId
  ✓ interviewType set to standalone_studio
  ✓ Opening turn initialized
  ✓ Opening question correctly marked as main question

[4] Testing Turn Answer Submission & Persistence...
  ✓ Answer timestamp persisted
  ✓ Submitted code persisted
  ✓ Evaluation dimensions persisted
  ✓ Evaluation status updated to evaluated

[5] Testing Duplicate Answer Prevention (Idempotency)...
  ✓ Server detects turn is already answered
  ✓ Duplicate answer submission prevented by server check

[6] Testing Adaptive Follow-Up Question Appending...
  ✓ Follow-up turn appended
  ✓ Turn classified as follow-up
  ✓ Parent turn correctly linked to turnIndex 0
  ✓ followUpQuestionsCount incremented independently

[7] Testing Progressive Hint System & Max 2 Limit...
  ✓ First hint appended
  ✓ Second hint appended
  ✓ Third hint blocked: strict limit of 2 hints enforced

[8] Testing Contextual Interview & Learning Chat Isolation...
  ✓ Contextual InterviewSession created
  ✓ sourceConversationId correctly references source LearningSession
  ✓ Source conversation title unchanged
  ✓ Source LearningMessages count unchanged (zero pollution)

[9] Testing Student Authorization & Data Isolation...
  ✓ Unauthorized student cannot access another student interview

[10] Testing Interrupted Interview Resumption State...
  ✓ Session accurately reports in_progress status
  ✓ Current turn index preserved across restarts
  ✓ Active turn loaded without loss of context

[11] Testing Final Report Structure & Band Assignment...
  ✓ Session status updated to completed
  ✓ overallScore stored correctly
  ✓ overallBand stored correctly
  ✓ hintsUsedTotal audited correctly

[12] Testing Preservation of Existing Database Records...
  ✓ Existing student learning sessions preserved (34 sessions intact)
  ✓ Existing student learning messages preserved (110 messages intact)

======================================================
   ALL 44/44 TESTS PASSED SUCCESSFULLY!
======================================================
```

### 6.2 Live Groq Integration Verification (`verifyRealGroqInterview.js`)
Executed live requests using `openai/gpt-oss-120b`:
- **Opening question generated**: Formulated an architectural scenario question on `useReducer` vs `useState` for complex dynamic forms.
- **Answer evaluated**: Correctly diagnosed a batched state update explanation, flagged that the candidate omitted form structure, assigned score `10/100`, provided encouraging feedback, and generated a direct follow-up inquiry with `isFollowUp: true`.
- **Progressive hint generated**: Delivered a concise clue guiding the candidate to think about centralized action-based state transitions without revealing the code.

---

## 7. Data Safety & Environmental Invariants

- **MongoDB Database & Port**: Connected strictly to `mongodb://127.0.0.1:27018/careerlaunch`.
- **Existing Records Preserved**: 34 `LearningSession` documents and 110 `LearningMessage` documents confirmed intact and untouched.
- **Zero Third-Party Model Pollution**: Exclusively utilizes Groq (`openai/gpt-oss-120b`). No alternative text-generation models or external vector services were introduced.
- **Zero Codebase Contamination**: No TypeScript, Tailwind, or client-side UI files were modified or added during this backend phase.

---

## 8. Completion & Next Steps

Phase 3.4.2 is fully verified and complete. 

In strict adherence to the execution rule, **all implementation is halted**. I am standing by for your review and explicit approval before proceeding to **Phase 3.4.3: Contextual Interview Frontend & Trigger Integration**.
