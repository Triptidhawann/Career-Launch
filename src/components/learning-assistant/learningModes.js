/**
 * Shared Learning Mode definitions and contextual prompt helpers
 * for the AI Learning Assistant workspace.
 */

export const LEARNING_MODES = [
  {
    id: 'learn',
    label: 'Learn',
    shortDesc: 'Concept deep-dives & roadmaps',
    placeholder: 'Ask to learn a concept, mental model, or roadmap...',
  },
  {
    id: 'practice',
    label: 'Practice',
    shortDesc: 'Guided coding prompts & walkthroughs',
    placeholder: 'Ask for a coding exercise, edge-case drill, or walkthrough...',
  },
  {
    id: 'interview',
    label: 'Interview',
    shortDesc: 'Interview prep & cross-questioning',
    placeholder: 'Ask for mock interview questions, trade-offs, or pitfalls...',
  },
  {
    id: 'ask',
    label: 'Ask Mentor',
    shortDesc: 'Direct Q&A and debugging advice',
    placeholder: 'Ask your AI mentor any technical question...',
  },
]

export function getLearningModeMeta(modeId) {
  return LEARNING_MODES.find((m) => m.id === modeId) || LEARNING_MODES[0]
}

/**
 * Generates contextual prompt suggestions based on active mode, role title, and selected skills.
 */
export function buildContextualPrompts({ modeId = 'learn', roleTitle = 'Frontend Developer', skills = [] }) {
  const primarySkill = skills[0]?.name || 'JavaScript'
  const secondarySkill = skills[1]?.name || primarySkill

  switch (modeId) {
    case 'practice':
      return [
        `Give me a hands-on ${primarySkill} coding exercise with hints and edge cases.`,
        `Walk me through a common ${secondarySkill} bug and how to fix it.`,
      ]
    case 'interview':
      return [
        `Ask me a realistic ${roleTitle} interview question on ${primarySkill} and critique my reasoning.`,
        `What are the top ${secondarySkill} follow-up questions interviewers ask?`,
      ]
    case 'ask':
      return [
        `Compare two key patterns or trade-offs in ${primarySkill}.`,
        `How do I explain my ${secondarySkill} experience clearly in an interview?`,
      ]
    case 'learn':
    default:
      return [
        `Teach me ${primarySkill} from the fundamentals with practical code examples.`,
        `Create a structured ${primarySkill} learning roadmap for ${roleTitle} interviews.`,
      ]
  }
}
