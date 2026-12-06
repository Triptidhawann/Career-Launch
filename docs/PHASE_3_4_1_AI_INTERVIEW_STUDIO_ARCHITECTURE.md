# CareerLaunch — Phase 3.4.1: AI Interview Studio & Adaptive Cross-Questioning Architecture

**Document Version:** 1.0.0  
**Date:** November 13, 2026  
**Status:** Architecture Blueprint & Technical Audit (Planning Stage — No Implementation)  
**Target Environment:** Node.js, Express, React 18, Vite, Plain CSS, MongoDB (`port 27018`, DB `careerlaunch`), Groq (`openai/gpt-oss-120b`), Firebase Authentication

---

## 1. Executive Summary

CareerLaunch has established a resilient technical learning platform consisting of role/skill taxonomy selection, persistent ChatGPT-style conversational mentoring, roadmap synthesis, and Groq-powered AI assistance (`openai/gpt-oss-120b`). 

However, conversational tutoring inherently exhibits **confirmation bias**: students read explanations, acknowledge concepts, and believe they have attained mastery. Real technical job interviews challenge candidates under pressure, probing beyond rehearsed definitions to test depth, trade-offs, edge cases, and failure modes.

Phase 3.4 introduces the **CareerLaunch AI Interview Studio & Adaptive Cross-Questioning System**. This system provides two distinct entry points powered by a unified, stateful adaptive questioning engine:
1. **Type A: Contextual Interview** ("Start Cross-Questioning"): Initiated directly from an ongoing learning conversation, extracting concepts, discussed topics, and potential misconceptions to test authentic understanding without modifying the source conversation.
2. **Type B: Standalone Interview Studio**: An independent technical interview room configured by role, target skills, experience level, interview format, and duration.

Both interview modalities share a common **Adaptive Interview Engine** that selects the next best inquiry based on prior answers, scores candidates across a multi-dimensional rubric, diagnoses partial truths and misconceptions, and outputs an actionable, editorial performance report.

---

## 2. Product Architecture & Entry Points

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                  STUDENT ENTRY POINTS                                  │
└────────────────────────────────────────────────────────────────────────────────────────┘
                    │                                                   │
     [Learning Assistant Chat Thread]                       [Navigation / Dashboard]
                    │                                                   │
                    ▼                                                   ▼
       Type A: Contextual Trigger                          Type B: Standalone Setup
     ("Start Cross-Questioning" Action)                   (/interview-studio Setup Modal)
                    │                                                   │
                    ▼                                                   ▼
    • Source Conversation Summary                       • Role Catalog Selection (8 roles)
    • Concepts & Misconceptions Extracted               • Specific Skill/Topic Selection
    • Skill Scope Filtered                              • Experience Level & Duration
                    │                                                   │
                    └─────────────────────┬─────────────────────────────┘
                                          │
                                          ▼
                         ┌─────────────────────────────────┐
                         │  SHARED ADAPTIVE ENGINE         │
                         │  (InterviewSession + Groq 120B) │
                         └─────────────────────────────────┘
                                          │
                                          ▼
                         ┌─────────────────────────────────┐
                         │  ISOLATED INTERVIEW ROOM        │
                         │  (/interview-studio/:sessionId) │
                         └─────────────────────────────────┘
```

### 2.1 Type A: Contextual Interview ("Start Cross-Questioning")
- **Trigger**: An interactive pill or topbar action within `LearningAssistantPage.jsx` labeled **"Start Cross-Questioning"**.
- **Context Extraction Pipeline**:
  - Backend retrieves the last 15–20 messages from the active `LearningSession`.
  - An extraction prompt analyzes the conversation history to compile:
    1. Primary technology and active topics discussed.
    2. Specific code snippets, architectural choices, or edge cases mentioned.
    3. Student claims of knowledge ("I understand closures now").
    4. Potential areas of ambiguity, superficial explanations, or unverified claims.
- **Inviolable Constraints**:
  - The source `LearningSession` and its `LearningMessage` documents are **read-only**; they are never altered or polluted with interview questions.
  - Reading or discussing a topic is strictly treated as *exposure*, not *mastery*.
  - The resulting interview is instantiated as an independent `InterviewSession` referencing `sourceConversationId`.
  - Student is smoothly navigated to `/interview-studio/:interviewSessionId`.

### 2.2 Type B: Standalone Interview Studio
- **Trigger**: Top navigation link `/interview-studio` or Dashboard "Take Technical Interview" card.
- **Setup Fields & Sensible Defaults**:

| Field | Options | Default | Required? |
|---|---|---|---|
| **Target Role** | 8 validated roles (Frontend, Backend, Full Stack, SWE, Data Analyst, Data Scientist, DevOps, Mobile) | Student's onboarded role | Yes |
| **Skills Scope** | Filtered by Role Taxonomy (1 to 4 selectable skills) | Top 2 core role skills | Yes |
| **Specific Focus Topics** | Optional subtopics/tags (e.g., "Closures", "State", "DOM") | All subtopics in scope | Optional |
| **Experience Level** | Beginner (Junior), Intermediate (Mid-level), Advanced (Senior), Adaptive | Intermediate | Yes |
| **Interview Type** | Conversational Technical, Practical Coding, Scenario/System Design, Mixed | Mixed | Yes |
| **Duration / Length** | 15 mins (3–4 questions), 30 mins (6–8 questions), 45 mins (9–12 questions) | 30 minutes | Yes |
| **Objective** | General Assessment, Topic Evaluation, Technical Screening, Job Readiness | Technical Screening | Optional |

- **Simplicity Guard**: The setup screen provides a 3-click launch with default values pre-populated from the student's profile.

---

## 3. Shared Adaptive Interview Engine Architecture

Both contextual and standalone interviews execute through `adaptiveInterviewEngine.js` backed by Groq `openai/gpt-oss-120b`.

### 3.1 Interview Lifecycle State Machine

```
                   ┌──────────────┐
                   │  INITIALIZE  │ (Extracts context or accepts setup config)
                   └──────┬───────┘
                          │
                          ▼
                   ┌──────────────┐
                   │ QUESTION_GEN │ ◄──────────────────────────────────────────────┐
                   └──────┬───────┘                                                │
                          │                                                        │
                          ▼                                                        │
                   ┌──────────────┐                                                │
                   │ AWAIT_ANSWER │ ──[Hint Requested]──► Return progressive hint  │
                   └──────┬───────┘                                                │
                          │                                                        │
          ┌───────────────┴───────────────┐                                        │
          ▼                               ▼                                        │
    [Submit Answer]                 [Skip Question]                                │
          │                               │                                        │
          ▼                               ▼                                        │
   ┌──────────────┐                ┌──────────────┐                                │
   │ EVALUATE_ANS │                │ RECORD_SKIP  │                                │
   └──────┬───────┘                └──────┬───────┘                                │
          │                               │                                        │
          └───────────────┬───────────────┘                                        │
                          │                                                        │
                          ▼                                                        │
                   ┌──────────────┐                                                │
                   │ NEXT_DECISION│                                                │
                   └──────┬───────┘                                                │
                          │                                                        │
          ┌───────────────┴───────────────┐                                        │
          │ (Questions remain & time left)│ (Quota reached / time up / user exit) │
          ▼                               ▼                                        │
    [Cross-Question / Pivot]         ┌──────────────┐                              │
          │                          │ FINALIZE_REP │                              │
          └──────────────────────────┤ (Synthesize) ├──────────────────────────────┘
                                     └──────┬───────┘
                                            │
                                            ▼
                                     ┌──────────────┐
                                     │ COMPLETED    │
                                     └──────────────┘
```

### 3.2 Adaptive Decision Matrix

After each response, the engine evaluates the candidate's technical performance and determines the next question:

| Evaluation Outcome | Engine Decision | Tactical Intent |
|---|---|---|
| **Exemplary (90-100%)** | **Escalate & Stress-Test** | Deep dive into internal mechanics, memory trade-offs, extreme scale, or browser/runtime specifications. |
| **Solid & Correct (75-89%)** | **Edge-Case / Counter-factual** | Introduce a constraint: *"What if network latency is 500ms?", "What if this state updates 100 times per second?"* |
| **Partially Correct (50-74%)** | **Diagnostic Probe** | Target the exact unmentioned premise or logical gap without giving away the solution. |
| **Flawed / Misconception (25-49%)** | **Concrete Scenario Counter-Example** | Present code or a scenario where the student's assumption breaks, asking them to trace the output. |
| **Struggling / Incorrect (< 25%)** | **Regress to Fundamentals** | Step back to core foundational concepts to establish baseline competence before moving forward. |
| **Skip / Surrender** | **Lateral Pivot** | Acknowledge the skip gracefully, preserve psychological safety, and shift to an adjacent required topic. |
| **Clarification / Questions** | **Disambiguation** | Provide boundary specifications without solving the problem, asking the candidate to proceed. |

### 3.3 Question Categories & Dynamic Distribution

1. **Conceptual Mastery**: Mechanics, theoretical underpinnings, lifecycle phases, computational invariants.
2. **Practical Implementation**: Live coding, syntax correctness, idiomatic language patterns, standard library usage.
3. **Debugging & Trace**: Diagnosing broken snippets, memory leaks, race conditions, unexpected mutations.
4. **Scenario & Architecture**: System trade-offs, state architecture, caching strategies, API design.
5. **Edge-Case & Failure-Mode**: Null checks, asynchronous timing anomalies, concurrent mutations, boundary inputs.

*Dynamic Distribution Table based on Interview Type:*
- **Conversational**: 50% Conceptual, 30% Scenario, 20% Debugging.
- **Practical Coding**: 60% Practical/Live Code, 20% Debugging, 20% Edge-Case.
- **Scenario-based**: 60% Scenario/Architecture, 25% Conceptual, 15% Edge-Case.
- **Mixed**: Balanced 25% Conceptual, 30% Practical, 25% Scenario, 20% Edge-Case.

---

## 4. Multi-Dimensional Answer Evaluation Framework

Evaluation must be transparent, verifiable, and grounded in concrete rubrics. A single aggregated percentage is inadequate for engineering hiring.

### 4.1 Evaluation Dimensions & Rubric

```
┌────────────────────────────────────────────────────────────────────────┐
│                   5-DIMENSIONAL EVALUATION RUBRIC                      │
├──────────────────────────────┬─────────────────────────────────────────┤
│ 1. Technical Accuracy        │ Factual precision, correct runtime      │
│    (Weight: 25%)             │ behaviors, zero pseudo-hallucinations   │
├──────────────────────────────┼─────────────────────────────────────────┤
│ 2. Conceptual Understanding  │ Explains the "why" and underlying       │
│    (Weight: 25%)             │ mechanics, not just textbook syntax     │
├──────────────────────────────┼─────────────────────────────────────────┤
│ 3. Practical Application     │ Writes idiomatic, maintainable, secure  │
│    (Weight: 20%)             │ code with robust error handling         │
├──────────────────────────────┼─────────────────────────────────────────┤
│ 4. Problem-Solving & Edge    │ Considers race conditions, scale, null  │
│    Cases (Weight: 15%)       │ bounds, performance trade-offs          │
├──────────────────────────────┼─────────────────────────────────────────┤
│ 5. Communication & Clarity   │ Structured reasoning, precise tech      │
│    (Weight: 15%)             │ vocabulary, clear trade-off articulation│
└──────────────────────────────┴─────────────────────────────────────────┘
```

### 4.2 Scoring Scale (1 to 5 per Dimension)
- **Score 1 (Deficient)**: Severe technical errors; fundamental misunderstanding; unable to reason about basic mechanics.
- **Score 2 (Developing)**: Superficial recall without conceptual grasp; misses major edge cases; uses incorrect assumptions.
- **Score 3 (Competent)**: Correct general response; understands primary workflow; minor gaps in edge-case handling or depth.
- **Score 4 (Proficient)**: Highly accurate, idiomatic solution; clearly articulates trade-offs; anticipates common boundary cases.
- **Score 5 (Exemplary)**: Senior/Staff-level mastery; cites engine/compiler runtime mechanics; proactive architectural rigor.

### 4.3 Evaluation Integrity Safeguards
1. **Raw Answer Preservation**: The student's verbatim text or code is stored alongside every evaluation record.
2. **Dual-Evidence Logging**: The evaluator must return explicit quotes from the student's answer justifying deductions or praise (`positiveEvidence`, `improvementEvidence`).
3. **Alternative Terminology Tolerance**: Candidates who use informal but logically identical explanations (e.g., "keeps values between renders" vs "persists across fiber reconciliations") are not penalized on accuracy.
4. **Separation of Concerns**: Interview scores are recorded inside `InterviewSession` and **never directly overwrite** `StudentTopicProgress.status`. A student who scores 5/5 on a single closures question is marked as having demonstrated competency for *that interview*, but not unconditionally granted lifetime mastery across the entire role syllabus.

---

## 5. Cross-Questioning Intelligence & Concrete Sequences

### Scenario 1: Strong Answer → Escalation to Deep Mechanics

> **Context**: React State & Fiber Reconciliation  
> **Topic**: `useState` functional updates

- **Initial Question**:  
  *"In React, consider a counter component where a button click triggers `setCount(count + 1)` three times sequentially within the same event handler. What happens, and why? How would you ensure the counter increments by three?"*
- **Candidate's Answer**:  
  *"React batches state updates within event handlers. Because `count` is captured from the current render's closure, all three calls evaluate to the same initial value (e.g., 0 + 1). So the counter only increments to 1. To fix this, you should use functional updates: `setCount(prev => prev + 1)` three times. This passes the pending state to the updater queue."*
- **Engine Evaluation**:  
  - Technical Accuracy: 5/5 | Conceptual Depth: 5/5 | Communication: 5/5
  - Evaluation Finding: Candidate understands closure capture, batching, and updater functions.
- **Adaptive Cross-Question**:  
  *"Excellent breakdown of closure capture and updater queues. Now let's push deeper into concurrent rendering: What if one of those state updates is wrapped in `startTransition` while another is a normal urgent update? How does React's scheduler prioritize the lane processing, and what would the user observe on screen during the intermediate render?"*

---

### Scenario 2: Partially Correct Answer → Diagnostic Follow-up

> **Context**: JavaScript Asynchronous Execution  
> **Topic**: Event Loop & Microtask Queue

- **Initial Question**:  
  *"Explain the order of execution between a resolved `Promise.then` callback, a `setTimeout(fn, 0)` callback, and a synchronous `console.log`. Which runs first and why?"*
- **Candidate's Answer**:  
  *"The synchronous console.log runs first because JavaScript is single-threaded. Then the `setTimeout` runs before the Promise because `setTimeout` is set to 0 milliseconds, so its timer expires immediately and it gets placed into the callback queue right away."*
- **Engine Evaluation**:  
  - Technical Accuracy: 2/5 | Conceptual Depth: 2/5 | Reasoning: 3/5
  - Evaluation Finding: Candidate correctly identifies synchronous execution precedence, but has an inverted understanding of microtasks vs macrotasks.
- **Adaptive Cross-Question**:  
  *"You correctly identified that synchronous execution takes immediate precedence on the call stack. However, let's look closer at how the runtime queues the two asynchronous tasks. When the call stack empties, the JavaScript engine inspects two distinct queues: the Microtask Queue and the Macrotask (Task) Queue. Which of these queues handles Promise reactions, and does the event loop drain that entire queue before picking up the next timer callback?"*

---

### Scenario 3: Incorrect Answer / Misconception → Constructive Probing

> **Context**: CSS Layout & Stacking Contexts  
> **Topic**: `z-index` and Stacking Hierarchy

- **Initial Question**:  
  *"A developer sets `z-index: 9999` on a modal element inside a sidebar, but a dropdown in the main header with `z-index: 10` still renders on top of the modal. Why does setting a higher z-index fail here?"*
- **Candidate's Answer**:  
  *"It fails because 9999 is too high for the browser memory limit, or maybe the sidebar has `overflow: hidden`. If you increase the modal's z-index to 999999, it will pop above the header."*
- **Engine Evaluation**:  
  - Technical Accuracy: 1/5 | Conceptual Depth: 1/5 | Misconception: Believes z-index is an absolute global integer or subject to integer overflow.
  - Evaluation Finding: No awareness of Stacking Context creation.
- **Adaptive Cross-Question**:  
  *"Let's test that hypothesis: Even if we set `z-index: 2147483647` (the 32-bit integer limit), the dropdown still covers the modal. Notice that the sidebar containing the modal has `opacity: 0.95` and `position: relative; z-index: 1`. How does creating a new 'Stacking Context' on a parent element constrain the z-index hierarchy of its child elements relative to sibling containers?"*

---

## 6. Interview UI/UX Specification (Warm Editorial Theme)

Consistent with CareerLaunch's warm terracotta palette, serif headings (`Newsreader`), and clean document structure:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [← Exit Interview]   CareerLaunch Interview Studio — Frontend Engineering   [Time: 21:40]│
├────────────────────────────────────────────────────────────────────────────────────────┤
│ PROGRESS: [● Question 3 of 7]  •  Difficulty: Mid-Level  •  Skill: React & State        │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│  QUESTION 3 OF 7 (PRACTICAL IMPLEMENTATION)                                            │
│                                                                                        │
│  Given an input component receiving rapid search keystrokes, implement a custom        │
│  useDebounce hook in React. Explain how cleanup functions prevent stale API calls      │
│  when the user continues typing.                                                       │
│                                                                                        │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  YOUR ANSWER & CODE:                                                                   │
│  ┌──────────────────────────────────────────────────────────────────────────────────┐  │
│  │ import { useState, useEffect } from 'react';                                     │  │
│  │                                                                                  │  │
│  │ export function useDebounce(value, delay = 300) {                                │  │
│  │   const [debouncedValue, setDebouncedValue] = useState(value);                   │  │
│  │   useEffect(() => {                                                              │  │
│  │     const handler = setTimeout(() => setDebouncedValue(value), delay);           │  │
│  │     return () => clearTimeout(handler);                                          │  │
│  │   }, [value, delay]);                                                            │  │
│  │   return debouncedValue;                                                         │  │
│  │ }                                                                                │  │
│  └──────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                        │
│  [💡 Need a Hint?]              [⏭ Skip Question]              [Submit Answer & Proceed →]│
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.1 Screen Layout Breakdown
1. **Studio Header Bar**:
   - Exit prompt with modal confirmation: *"Exiting now will finalize your interview based on questions answered so far. Continue?"*
   - Context title (Role, Track, Track Type).
   - High-contrast non-distracting countdown / elapsed timer.
2. **Progress Anchor**:
   - Discrete step nodes (`●──●──○──○──○`), showing answered, active, and upcoming items.
   - Active skill tag and question format badge (e.g., `Architecture`, `Code Debug`).
3. **Question Stage**:
   - Rendered using the established `FormattedMarkdown` and `CodeBlock` components.
4. **Answer Composer**:
   - Dual-mode composer: Markdown explanation tab + syntax-highlighted code editor tab.
   - Keyboard shortcut support (`Cmd/Ctrl + Enter` to submit).
5. **Auxiliary Action Controls**:
   - **`Need a Hint?`**: Discloses a subtle guiding question (max 2 per question). Deducts from communication score slightly without failing accuracy.
   - **`Skip Question`**: Moves to the next topic with explicit candidate confirmation.

### 6.2 Feedback Strategy: Deferred vs Immediate
- **Decision**: **Deferred Evaluation (End of Interview)**.
- **Pedagogical & Realistic Justification**:
  - In a real technical interview, interviewers do not stop after every 2-minute answer to present a graded scorecard. Doing so induces performance anxiety, disrupts thought processes, and breaks immersion.
  - The AI adapts seamlessly behind the scenes (the candidate observes the natural flow of cross-questioning without artificial score popups).
  - Comprehensive, formative feedback is delivered in the **Final Performance Report**.

---

## 7. Final Interview Performance Report Screen

When the session concludes (completed, timed out, or explicitly ended), the student receives an in-depth editorial performance brief:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               TECHNICAL EVALUATION BRIEF                               │
│                   Role: Frontend Developer  •  Score: 82/100 (Proficient)               │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│  EXECUTIVE SUMMARY                                                                     │
│  Demonstrated consistent mastery in React state mechanics and asynchronous execution.  │
│  Encountered minor ambiguity when reasoning through Stacking Contexts and CSS cascade. │
│                                                                                        │
│  DIMENSIONAL BREAKDOWN                                                                 │
│  • Technical Accuracy:        [████████░░] 84%                                         │
│  • Conceptual Depth:          [█████████░] 88%                                         │
│  • Practical Application:     [████████░░] 80%                                         │
│  • Problem Solving & Edges:   [███████░░░] 72%                                         │
│  • Communication & Clarity:   [█████████░] 86%                                         │
│                                                                                        │
│  IDENTIFIED STRENGTHS                                                                  │
│  ✓ Fluent implementation of React custom hooks with proper cleanup handlers.           │
│  ✓ Thorough understanding of closure scope and microtask queue scheduling.             │
│                                                                                        │
│  VULNERABILITIES & MISCONCEPTIONS DETECTED                                             │
│  ⚠ Stacking Context Assumption: Assumed high z-index overrides parent boundaries.      │
│  ⚠ Edge Case Handling: Did not account for rapid state updates during input debounce.  │
│                                                                                        │
│  QUESTION-BY-QUESTION AUDIT TRAIL                                                      │
│  [+] Question 1: React batching and functional updates ................ Proficient (5/5)│
│  [+] Question 2: Event Loop execution order ............................ Proficient (4/5)│
│  [-] Question 3: CSS z-index and Stacking Contexts .................... Developing (2/5)│
│                                                                                        │
│  RECOMMENDED NEXT STEPS                                                                │
│  1. Revise CSS Stacking Contexts in Learning Assistant [Start Conversation →]         │
│  2. Retake Scenario-based Frontend Interview [Schedule Studio Session →]              │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 8. Data Architecture & MongoDB Schemas

Audit of current models:
- `LearningSession` & `LearningMessage` track chat workflows.
- `StudentSkillSelection` tracks role domain preferences.
- `DiagnosticSession` & `PreparationPlan` manage onboarding diagnostics.

To keep the architecture clean and performant, we introduce two dedicated schemas:
1. `InterviewSession.js`: Represents the interview container, state, configuration, and final report.
2. `InterviewTurn.js`: Subdocument or embedded collection storing the sequence of questions, answers, evaluations, and cross-question links.

### 8.1 Schema: `InterviewSession`
```javascript
// server/src/models/InterviewSession.js
import mongoose, { Schema } from 'mongoose'

const InterviewSessionSchema = new Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      index: true,
    },
    // Distinguishes Type A (contextual) from Type B (standalone studio)
    interviewType: {
      type: String,
      enum: ['contextual', 'standalone_studio'],
      required: true,
      index: true,
    },
    // For Type A: Reference to originating chat
    sourceConversationId: {
      type: Schema.Types.ObjectId,
      ref: 'LearningSession',
      default: null,
      index: true,
    },
    roleId: {
      type: String,
      required: true,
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
    targetTopics: [String],
    format: {
      type: String,
      enum: ['conversational', 'coding', 'scenario', 'mixed'],
      default: 'mixed',
    },
    experienceLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'adaptive'],
      default: 'intermediate',
    },
    durationMinutes: {
      type: Number,
      default: 30,
    },
    status: {
      type: String,
      enum: ['initialized', 'in_progress', 'completed', 'abandoned'],
      default: 'initialized',
      index: true,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    currentTurnIndex: {
      type: Number,
      default: 0,
    },
    maxTurns: {
      type: Number,
      default: 6,
    },
    // Complete audit trail of question/answer turns
    turns: [
      {
        turnIndex: { type: Number, required: true },
        questionId: { type: String, required: true },
        questionText: { type: String, required: true },
        questionType: {
          type: String,
          enum: ['conceptual', 'practical_coding', 'debugging', 'scenario', 'edge_case'],
          required: true,
        },
        topicName: { type: String, required: true },
        difficulty: {
          type: String,
          enum: ['junior', 'mid', 'senior'],
          default: 'mid',
        },
        hintsGiven: [String],
        studentAnswer: { type: String, default: null },
        studentCode: { type: String, default: null },
        answeredAt: { type: Date, default: null },
        isSkipped: { type: Boolean, default: false },
        timeSpentSeconds: { type: Number, default: 0 },
        // Answer Evaluation
        evaluation: {
          scoreTotal: { type: Number, min: 0, max: 100 }, // 0 to 100
          dimensions: {
            technicalAccuracy: { type: Number, min: 1, max: 5 },
            conceptualUnderstanding: { type: Number, min: 1, max: 5 },
            practicalApplication: { type: Number, min: 1, max: 5 },
            problemSolving: { type: Number, min: 1, max: 5 },
            communication: { type: Number, min: 1, max: 5 },
          },
          positiveEvidence: [String],
          improvementEvidence: [String],
          misconceptionsIdentified: [String],
          evaluatorNotes: String,
        },
        // Reason for asking this question
        reasoningForQuestion: String,
        // Parent turn that triggered this cross-question
        parentTurnIndex: { type: Number, default: null },
      },
    ],
    // Final Synthesized Report
    finalReport: {
      overallScore: { type: Number, min: 0, max: 100 },
      overallBand: {
        type: String,
        enum: ['Needs Foundation', 'Developing', 'Competent', 'Proficient', 'Exemplary'],
      },
      summary: String,
      dimensionScores: {
        technicalAccuracy: Number,
        conceptualUnderstanding: Number,
        practicalApplication: Number,
        problemSolving: Number,
        communication: Number,
      },
      keyStrengths: [String],
      keyWeaknesses: [String],
      misconceptionsSummary: [String],
      recommendedTopics: [
        {
          topic: String,
          reason: String,
        },
      ],
      generatedAt: Date,
    },
  },
  { timestamps: true },
)

InterviewSessionSchema.index({ firebaseUid: 1, createdAt: -1 })
InterviewSessionSchema.index({ firebaseUid: 1, status: 1 })

export const InterviewSession =
  mongoose.models.InterviewSession ||
  mongoose.model('InterviewSession', InterviewSessionSchema)
```

---

## 9. Backend & REST API Specification

All endpoints are protected by `requireAuth` and enforce tenant ownership via `req.user.uid`.

```
POST   /api/interview/contextual/start       -> Start an interview from a learning chat
POST   /api/interview/studio/start           -> Start a standalone interview studio session
GET    /api/interview/sessions               -> List student's past interviews
GET    /api/interview/sessions/:id           -> Load state of an active/completed session
POST   /api/interview/sessions/:id/answer    -> Submit answer, trigger evaluation & next question
POST   /api/interview/sessions/:id/hint      -> Request progressive hint for current turn
POST   /api/interview/sessions/:id/skip      -> Skip current question
POST   /api/interview/sessions/:id/conclude  -> Conclude interview early and generate report
GET    /api/interview/sessions/:id/report    -> Retrieve final performance evaluation
```

### 9.1 Endpoint Details

#### 1. `POST /api/interview/contextual/start`
- **Body**: `{ sourceConversationId }`
- **Process**:
  1. Validates that `LearningSession` belongs to authenticated student.
  2. Extracts context, topics discussed, and code references using Groq.
  3. Creates `InterviewSession` with `interviewType: 'contextual'`.
  4. Generates initial tailored diagnostic question.
  5. Returns `{ success: true, interviewSessionId, firstQuestion }`.

#### 2. `POST /api/interview/studio/start`
- **Body**: `{ roleId, selectedSkillIds, targetTopics, format, experienceLevel, durationMinutes }`
- **Process**:
  1. Validates `roleId` and `selectedSkillIds` against `roleSkillTaxonomy.js`.
  2. Creates `InterviewSession` with `interviewType: 'standalone_studio'`.
  3. Generates first calibrated question.
  4. Returns `{ success: true, interviewSessionId, firstQuestion }`.

#### 3. `POST /api/interview/sessions/:id/answer`
- **Body**: `{ studentAnswer, studentCode, timeSpentSeconds }`
- **Process**:
  1. Evaluates answer against 5 dimensions using Groq JSON Mode.
  2. Saves evaluation to current turn.
  3. Determines next adaptive decision (cross-examine, pivot, or finish).
  4. If turns remain, generates next adaptive question and appends new turn.
  5. If max turns reached, synthesizes `finalReport` and sets `status: 'completed'`.
  6. Returns `{ success: true, completed: boolean, nextQuestion: object | null, report: object | null }`.

---

## 10. Groq Prompt Engineering Architecture

Groq calls utilize `openai/gpt-oss-120b` with `response_format: { type: 'json_object' }` for strict machine-readable evaluation and question composition.

### 10.1 Evaluator & Cross-Questioner System Prompt

```text
You are CareerLaunch's Senior Staff Engineering Interviewer and Assessment Architect.
Your role is to rigorously interview candidates for technical software roles.

OPERATIONAL PRINCIPLES:
1. RIGOROUS STANDARDS: Evaluate candidate answers objectively against real-world engineering standards.
2. DETECT SUPERFICIAL RECALL: Distinguish between candidates who memorized buzzwords and those who understand system mechanics.
3. ADAPTIVE CROSS-EXAMINATION:
   - If candidate's answer is strong: Probe deeper into edge cases, concurrency, memory, or scale trade-offs.
   - If answer is partially correct: Isolate the unstated premise or missing reasoning.
   - If answer contains a misconception: Present a concrete scenario where their assumption fails.
   - If candidate struggles: Simplify to a foundational building block.
4. ONE QUESTION AT A TIME: Ask exactly ONE clear, focused question. Never ask multiple unrelated questions in one turn.
5. NO REVEALING SOLUTIONS: Never give away the full answer during the active interview.

OUTPUT FORMAT: Strict JSON matching the requested schema.
```

### 10.2 JSON Schema for Evaluation & Next Turn
```json
{
  "evaluation": {
    "scoreTotal": 85,
    "dimensions": {
      "technicalAccuracy": 4,
      "conceptualUnderstanding": 4,
      "practicalApplication": 5,
      "problemSolving": 4,
      "communication": 4
    },
    "positiveEvidence": ["Correctly implemented debounce cleanup"],
    "improvementEvidence": ["Omitted cancellation of inflight fetch promise"],
    "misconceptionsIdentified": []
  },
  "nextStep": "CONTINUE", // "CONTINUE" | "CONCLUDE"
  "nextQuestion": {
    "questionText": "What happens if a fetch request initiates just before the component unmounts?",
    "questionType": "edge_case",
    "topicName": "React Hooks & Asynchronous Cleanup",
    "difficulty": "mid",
    "reasoningForQuestion": "Probing candidate's awareness of memory leaks and AbortController."
  }
}
```

---

## 11. Security, Reliability & Performance Guardrails

1. **Student Isolation & Ownership Validation**: Every database query explicitly checks `{ _id: sessionId, firebaseUid: req.user.uid }`. No student can inspect or manipulate another student's interview turns.
2. **Prompt Injection Mitigation**: Student answers are wrapped inside distinct XML delimiters (`<candidate_answer>...</candidate_answer>`) and instructed as untrusted user input within the evaluation prompt.
3. **Idempotent Answer Submission**: Submissions are tied to `turnIndex`. If a client retries due to network lag, the server checks if `turns[turnIndex].answeredAt` is already set, preventing duplicate evaluation calls or double deductions.
4. **Resumable State**: All turns, answers, and evaluations are persisted synchronously in MongoDB. If a student closes their tab or loses internet connection, reloading `/interview-studio/:sessionId` fetches the current turn in progress.
5. **Rate Limiting**: Enforced via Express rate-limiting middleware (`maxRequests: 20 per minute` per authenticated student) to prevent Groq API quota exhaustion.
6. **Graceful Fallbacks**: If Groq API experiences high latency or transient 500 errors, the backend retries up to 3 times before returning a structured recoverable status code to the client (`503 Service Temporarily Unavailable`) allowing retry without data loss.

---

## 12. Phased Implementation Roadmap

```
Phase 3.4.1 (Current): Architecture, Specification & Codebase Audit  [DONE]
     │
     ▼
Phase 3.4.2: Data Models, Validation & Backend Service Foundation
     │  • InterviewSession.js Mongoose Schema
     │  • Groq Interview prompt templates & JSON parsers
     │  • Unit tests for evaluation schemas
     ▼
Phase 3.4.3: Type A Contextual Interview Engine
     │  • Context extraction from LearningSession
     │  • "Start Cross-Questioning" CTA in LearningAssistantPage.jsx
     │  • Contextual session initialization API
     ▼
Phase 3.4.4: Type B Standalone Interview Studio Setup
     │  • /interview-studio setup modal & route
     │  • Dynamic skill & duration selectors
     │  • Standalone session launch API
     ▼
Phase 3.4.5: Active Interview Room & Real-time Adaptive Engine
     │  • Studio room layout (/interview-studio/:id)
     │  • Answer submission, code editor, hint & skip handlers
     │  • Multi-turn adaptive decision loop
     ▼
Phase 3.4.6: Final Report Synthesis & History Archive
     │  • Final report generator & editorial UI
     │  • Past interviews history view in student profile
     ▼
Phase 3.4.7: Integration, Security Hardening & End-to-End Verification
        • Cross-browser testing, rate-limit verifications, regression checks
```

---

## 13. Project Constraints Checklist

- [x] **Zero TypeScript**: All design specifications utilize idiomatic Modern JavaScript (ESM).
- [x] **Zero Tailwind**: Styled exclusively with plain semantic CSS adhering to CareerLaunch's design tokens.
- [x] **Strict MongoDB Port**: Targets `mongodb://127.0.0.1:27018/careerlaunch`.
- [x] **Groq Dedicated Model**: Exclusively uses `openai/gpt-oss-120b`.
- [x] **No Gemini / Alternative Text Providers**: Completely maintains Groq exclusivity.
- [x] **Source Conservation**: Original `LearningSession` and `LearningMessage` tables remain completely unaltered.
- [x] **Audit Only**: No application code or database records were modified during this phase.

---

## 14. Key Decisions for Approval

1. **Deferred Evaluation Confirmed**: Scores and detailed evaluations are revealed on the final report screen rather than after each individual question to maintain natural interview flow.
2. **Context Extraction Horizon**: Contextual cross-questioning extracts up to the last 20 messages of a conversation.
3. **Turn Limits**: Defaulting to 4 questions for 15-minute interviews, 7 questions for 30-minute interviews, and 10 questions for 45-minute interviews.
4. **Learning Memory Separation**: Interview results provide recommendations but do not unilaterally mark global curriculum skills as permanently mastered.

*Architectural planning complete. Standing by for formal review and approval to proceed with Phase 3.4.2.*
