# Phase 3.4 Contextual Interview Intelligence & UX Overhaul Report

## Executive Summary

This update resolves the contextual grounding limitation in CareerLaunch's Cross-Questioning studio. Previously, clicking **"Start Cross-Questioning"** from a learning chat immediately created an active interview session and navigated directly into question answering, occasionally producing generic questions that did not visibly demonstrate understanding of the student's actual conversation.

The new system introduces a **two-step conversational intelligence lifecycle**:
1. **Phase 1 Deep Conversation Analysis (`POST /api/interview/contextual/start`)**: The server inspects the source conversation transcript, extracts 5 distinct evidence dimensions using Groq `openai/gpt-oss-120b`, checks context sufficiency, and returns the session in `ready_to_start` (or `insufficient_context`) state.
2. **Phase 2 Contextual Preparation Screen (`ready_to_start`)**: Students review a calibration summary showing discussed concepts, AI explanations (exposure), student understanding evidence, unverified knowledge targets, and the proposed questioning trajectory.
3. **Phase 3 Grounded Question Generation (`POST /api/interview/sessions/:id/begin`)**: When the student clicks **"Begin Cross-Questioning"**, the engine formulates Question 1 directly quoting or referencing a conversational snippet with explicit `groundingEvidence`.
4. **Phase 4 Active Interview Grounding Badge**: The active question displays a subtle grounding indicator showing why the question is being asked based on their discussion.
5. **Phase 5 Evidence Comparison in Final Report**: Upon interview completion, a dedicated **Conversation vs Interview Grounding Comparison** section contrasts what was discussed in chat against verified demonstrations and persistent conceptual gaps.

---

## 1. Root Cause Audit & Analysis

Prior to this overhaul, the audit revealed why previous questions lacked deep grounding:
1. **Single-shot prompt overload**: Context extraction and initial question generation were bundled into a single prompt (`prepareContextualInterview`), which prioritized generating a syntactically valid interview question over doing a rigorous audit of what the student had actually said or understood.
2. **Immediate transition to in-progress**: The endpoint immediately created turn 0, set status to `in_progress`, and navigated to the question composer. The candidate was given no visibility into how or why the interview was grounded in their conversation.
3. **Absence of Grounding Constraints**: The question generator did not require a `sourceMessageSnippet` or `groundingType` reference, allowing the model to default to general textbook questions for the role.
4. **No Context Sufficiency Check**: Conversations with only a single greeting or short message were accepted, causing the LLM to invent questions unrelated to the actual chat transcript.

---

## 2. Core Epistemic Distinctions Implemented

In accordance with product principles, the system strictly enforces 3 key epistemic distinctions during conversation analysis:
1. **AI Explanation = Proof of Exposure, NOT Proof of Understanding**:
   - Stored in `conversationAnalysis.conceptsExplainedByAI`.
   - Never assumed to be mastered by the student; flagged as primary targets for cross-examination.
2. **Student Self-Claim = Familiarity Claim, NOT Demonstrated Competence**:
   - Stored in `conversationAnalysis.studentUnderstandingEvidence.explicitlyClaimedToKnow`.
   - E.g., when a student says "I know closures", the system marks this as a claim requiring empirical verification.
3. **Verified Understanding = Demonstrated Competence**:
   - Stored in `conversationAnalysis.studentUnderstandingEvidence.explainedCorrectly` and `practicalEvidence.codeDiscussedOrWritten`.

---

## 3. Schema & Architectural Changes

### `InterviewSession` Schema Updates (`server/src/models/InterviewSession.js`)
- Added `conversationAnalysis` schema:
  - `topicsDiscussed`: `[String]`
  - `conceptsExplainedByAI`: `[{ concept: String, summary: String }]`
  - `studentUnderstandingEvidence`: `explainedCorrectly`, `appearedToUnderstand`, `questionsAsked`, `struggledOrNeededClarification`, `misconceptionsIdentified`, `explicitlyClaimedToKnow`
  - `practicalEvidence`: `codeDiscussedOrWritten`, `debuggingOrProblemSolving`
  - `unverifiedKnowledge`: `[String]`
  - `proposedInterviewFocus`: `[String]`
  - `hasSufficientContext`: `Boolean`
  - `insufficientContextReason`: `String`
  - `analysisSummary`: `String`
- Added `groundingEvidence` to `InterviewTurnSchema`:
  - `sourceMessageSnippet`: `String`
  - `groundingType`: `String` (enum: `'direct_quote'`, `'student_question'`, `'student_misconception'`, `'unverified_concept'`, `'practical_extension'`)
  - `relatedConcept`: `String`
  - `intendedVerification`: `String`
- Added status states: `'ready_to_start'`, `'insufficient_context'`.
- Added `conversationComparison` to `finalReport` schema.

---

## 4. Endpoints & Route Architecture

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/interview/contextual/start` | Runs Groq deep conversation analysis. Returns session with status `ready_to_start` (or `insufficient_context`). Does **not** generate turn 0 yet. |
| `POST` | `/api/interview/sessions/:id/begin` | Generates first grounded turn referencing chat snippet. Transitions session to `in_progress`. |
| `POST` | `/api/interview/sessions/:id/answer` | Evaluates response. Strictly withholds numeric score (Deferred Evaluation). |
| `POST` | `/api/interview/sessions/:id/conclude` | Generates final report with 5-dimension rubric & `conversationComparison`. |
| `GET`  | `/api/interview/sessions/:id/report` | Retrieves completed report with full evaluation breakdown. |

---

## 5. UI / UX Enhancements

1. **Contextual Preparation Screen (`ready_to_start`)**:
   - Displays discussed concepts as tags.
   - Shows AI-explained concepts alongside targeted unverified concepts.
   - Outlines the proposed questioning trajectory.
   - Provides clear actions: `[Begin Cross-Questioning]` and `[Return to Chat]`.
2. **Insufficient Context Screen (`insufficient_context`)**:
   - Clear banner explaining why the conversation lacks sufficient technical exchanges.
   - Actionable tips on what to discuss with the mentor first.
   - `[Back to Learning Assistant]` action.
3. **Active Question Grounding Indicator**:
   - Grounding badge displayed directly above active questions linking the question to a specific conversational quote or topic.
4. **Final Report Evidence Comparison**:
   - Compares concepts demonstrated during questioning against areas of remaining uncertainty.
   - Evaluates practical application ability.

---

## 6. Live E2E Verification Results

Executed against MongoDB (`mongodb://127.0.0.1:27018/careerlaunch`) and Groq (`openai/gpt-oss-120b`):

```text
======================================================
   PHASE 3.4 CONTEXTUAL INTELLIGENCE E2E VERIFICATION
======================================================

[1] Selected Source Chat: "I Want to Learn HTML" (6af6b148d66dc62027cb40d6)
[2] Calling POST /api/interview/contextual/start (Groq deep analysis)...
    ✓ Session Created: 6af7f12a151a102e9d1fd7a8
    ✓ Status: ready_to_start
    ✓ Has Sufficient Context: true
    ✓ Topics Extracted: 10 distinct HTML concepts
    ✓ Concepts Explained By AI: 10
    ✓ Unverified Targets: 7 targets

[3] Calling POST /api/interview/sessions/:id/begin (generates grounded turn 0)...
    ✓ Status: in_progress
    ✓ Initial Question: Grounded in HTML semantic tags, heading hierarchy, and accessibility attributes.
    ✓ Grounding Evidence:
      - Source snippet: "Student requested 'teach me single single tags' and a rapid interview-ready overview..."
      - Grounding type: "unverified_concept"
      - Intended verification: "Confirm candidate can spot and correct misuse of semantic elements..."

[4] Submitting student answer to verify deferred evaluation...
    ✓ Conversational Feedback returned
    ✓ Numeric Score Exposed on Turn: NO (Deferred as required)

[5] Concluding interview and synthesizing final report...
    ✓ Overall Score: 28/100 (Needs Foundation)
    ✓ Conversation Comparison Extracted: true
      - Demonstrated in Interview: ['awareness that semantic tags improve hierarchy']
      - Remaining Uncertain: ['identifying specific semantic issues', 'correcting markup', 'proper labeling of form controls']
      - Practical Ability: Evaluated on actual markup production

[6] Verified source chat message count: 10 (Untouched)

>>> ALL INTELLIGENCE & GROUNDING VERIFICATION CHECKS PASSED SUCCESSFULLY! <<<
```

- **Regression Test Suite**: Baseline Phase 3.4.2 tests passed **44/44** tests.
- **Frontend Build**: `npm run build` completed cleanly with **0 errors**.
- **Data Integrity**: Source `LearningSession` and `LearningMessage` collections were completely preserved and unpolluted.
