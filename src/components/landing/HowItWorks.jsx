import { useState } from 'react'
import {
  CheckCircle2,
  ChevronRight,
  Sparkles,
} from 'lucide-react'

const STEPS = [
  {
    num: '01',
    title: 'Set up your profile',
    desc: 'Save your education, skills, and projects once so practice and interviews adapt automatically.',
    output: 'Profile Saved',
    detailsTitle: 'Step 01: Student Profile & Projects',
    detailsDesc:
      'Add your academic details, technologies, and real projects once so you never have to repeat background details before a practice session or interview.',
    deliverables: [
      'Education and graduation track saved cleanly',
      'Project titles, descriptions, and tech stacks used in Project Defence',
      'Editable anytime from Profile & Settings',
    ],
    flowNodes: ['Profile', 'Technologies', 'Saved Projects'],
  },
  {
    num: '02',
    title: 'Generate your roadmap',
    desc: 'Choose a target career role, select technologies, and share 5 quick preferences.',
    output: 'Personalized Plan',
    detailsTitle: 'Step 02: Role, Skills & 5 Preferences',
    detailsDesc:
      'Select from 8 engineering and data roles, choose your technologies, and generate a stage-by-stage roadmap with no mandatory entrance test.',
    deliverables: [
      '8 structured career roles with core skill stacks',
      '5 brief preference questions covering familiarity and pace',
      'Update goals anytime while preserving completed lessons',
    ],
    flowNodes: ['Target Role', '5 Preferences', 'Stage Roadmap'],
  },
  {
    num: '03',
    title: 'Learn & practise topics',
    desc: 'Study lessons with your AI Mentor and reinforce topics with targeted practice and challenges.',
    output: 'Concept Clarity',
    detailsTitle: 'Step 03: Guided Lessons & Skill Practice',
    detailsDesc:
      'Explore each lesson concept interactively, then try optional Quick Practice or Practical Challenges tailored to that topic and your recent results.',
    deliverables: [
      'Focused AI Learning Assistant conversations per topic',
      'Topic-grounded questions with explanations and missed-item retries',
      'Optional skip directly to the next roadmap lesson',
    ],
    flowNodes: ['AI Mentor', 'Quick Practice', 'Practical Challenges'],
  },
  {
    num: '04',
    title: 'Practise mock interviews',
    desc: 'Run Technical, Project Defence, HR, and Mixed interviews that adapt follow-ups to your answers.',
    output: 'Actionable Feedback',
    detailsTitle: 'Step 04: Adaptive Mock Interviews & History',
    detailsDesc:
      'Prepare in realistic multi-turn sessions where follow-up questions respond to what you say and reports highlight exact concepts to revise.',
    deliverables: [
      'Category-appropriate rubrics (HR never scores technical trivia)',
      'Project Defence grounded strictly in your saved projects',
      'Unified History to reopen reports and track improvement',
    ],
    flowNodes: ['Mock Interview', 'Report Review', 'Unified History'],
  },
]

export function HowItWorks() {
  const [activeStepIndex, setActiveStepIndex] = useState(0)
  const currentStep = STEPS[activeStepIndex]

  return (
    <section id="how-it-works" className="how-section" aria-label="How CareerLaunch Works">
      <div className="container">
        {/* Header */}
        <div className="how-header">
          <div className="section-eyebrow">
            <span className="section-eyebrow__dot" />
            <span>The Connected Journey</span>
          </div>

          <h2 className="section-title">
            How CareerLaunch works
          </h2>

          <p className="section-desc" style={{ margin: '0 auto' }}>
            From your initial skills assessment to your first interview offer, every
            step connects into one continuous, structured progression.
          </p>
        </div>

        {/* 4 Steps Timeline Track */}
        <div className="how-timeline-container">
          <div className="how-timeline-track">
            {STEPS.map((step, idx) => (
              <div
                key={step.num}
                className={`how-step-card ${idx === activeStepIndex ? 'how-step-card--active' : ''}`}
                onClick={() => setActiveStepIndex(idx)}
              >
                <div className="how-step-num-bubble">{step.num}</div>
                <h3 className="how-step-title">{step.title}</h3>
                <p className="how-step-desc">{step.desc}</p>
                <div className="how-step-output">
                  <CheckCircle2 size={13} />
                  <span>{step.output}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Deep Dive Preview Panel for Active Step */}
        <div className="how-preview-panel">
          <div className="how-preview-info">
            <div className="section-eyebrow" style={{ marginBottom: 8 }}>
              <span className="section-eyebrow__dot" />
              <span>STAGE {currentStep.num} FOCUS</span>
            </div>
            <h3>{currentStep.detailsTitle}</h3>
            <p>{currentStep.detailsDesc}</p>

            <div className="how-preview-meta-list">
              {currentStep.deliverables.map((item, i) => (
                <div key={i} className="how-preview-meta-item">
                  <CheckCircle2 size={14} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Connected Pipeline Flow */}
          <div className="how-preview-visual">
            <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: '#5E605B', marginBottom: 12 }}>
              Continuous Lifecycle Pipeline
            </div>
            <div className="how-pipeline-flow">
              {currentStep.flowNodes.map((node, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className="how-flow-node">
                    <Sparkles size={12} color="#C66A4A" />
                    <span>{node}</span>
                  </div>
                  {i < currentStep.flowNodes.length - 1 && (
                    <ChevronRight size={14} className="how-flow-arrow" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default HowItWorks
