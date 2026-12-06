/**
 * Phase 3.4.2 Safe Live Groq Verification Script
 *
 * Calls real Groq openai/gpt-oss-120b to verify:
 * 1. Opening Question Generation (Standalone)
 * 2. Answer Evaluation & Adaptive Follow-up
 * 3. Progressive Hint Generation
 */
import { interviewAIService } from '../services/interview/interviewAIService.js'

async function verifyRealGroq() {
  console.log('\n======================================================')
  console.log('   PHASE 3.4.2 REAL GROQ API INTEGRATION VERIFICATION')
  console.log('   Model: openai/gpt-oss-120b')
  console.log('======================================================\n')

  try {
    // 1. Initial Standalone Question Generation
    console.log('[1] Testing Standalone Question Generation via Groq...')
    const q1 = await interviewAIService.generateStandaloneInitialQuestion({
      roleTitle: 'Frontend Developer',
      selectedSkills: [{ skillId: 'react', name: 'React' }],
      targetTopics: ['State Management', 'Hooks'],
      interviewStyle: 'conversational',
      experienceLevel: 'intermediate',
    })
    console.log('  ✓ Question Generated Successfully:')
    console.log(`    - ID: ${q1.questionId}`)
    console.log(`    - Topic: ${q1.topicName}`)
    console.log(`    - Type: ${q1.questionType}`)
    console.log(`    - Text: "${q1.questionText}"`)

    // 2. Answer Evaluation & Next Turn
    console.log('\n[2] Testing Live Answer Evaluation via Groq...')
    const mockSession = {
      roleTitle: 'Frontend Developer',
      selectedSkills: [{ skillId: 'react', name: 'React' }],
      interviewStyle: 'conversational',
      experienceLevel: 'intermediate',
      mainQuestionsCount: 1,
      targetMainQuestions: 7,
      turns: [
        {
          turnIndex: 0,
          questionText: q1.questionText,
          topicName: q1.topicName,
          questionType: q1.questionType,
          skillName: 'React',
        },
      ],
    }

    const evalResult = await interviewAIService.evaluateAnswerAndDetermineNextTurn({
      session: mockSession,
      currentTurn: mockSession.turns[0],
      studentAnswer: 'In React, state updates are batched. When you call setState multiple times, React queues them to prevent redundant re-renders. To ensure multiple updates calculate sequentially, you pass an updater function like setCount(prev => prev + 1).',
      studentCode: '',
    })

    console.log('  ✓ Evaluation & Adaptive Next Turn Returned:')
    console.log(`    - Verdict: ${evalResult.evaluation.verdict}`)
    console.log(`    - Normalized Score: ${evalResult.evaluation.scoreTotal}/100`)
    console.log(`    - Technical Accuracy: ${evalResult.evaluation.dimensions.technicalAccuracy}/5`)
    console.log(`    - Conceptual Depth: ${evalResult.evaluation.dimensions.conceptualUnderstanding}/5`)
    console.log(`    - Conversational Feedback: "${evalResult.conversationalFeedback}"`)
    console.log(`    - Next Question Generated: "${evalResult.nextQuestion?.questionText}"`)
    console.log(`    - Is Follow-Up: ${evalResult.nextQuestion?.isFollowUp}`)

    // 3. Progressive Hint Generation
    console.log('\n[3] Testing Progressive Hint Generation via Groq...')
    const hint = await interviewAIService.generateHint({
      questionText: q1.questionText,
      topicName: q1.topicName,
      hintsPreviouslyGiven: [],
    })
    console.log(`  ✓ Hint Generated: "${hint}"`)

    console.log('\n======================================================')
    console.log('   REAL GROQ INTEGRATION VERIFICATION: ALL PASSED!')
    console.log('======================================================\n')
  } catch (err) {
    console.error('Groq verification error:', err)
    process.exit(1)
  }
}

verifyRealGroq()
