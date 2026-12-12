import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  FolderGit2,
  MessageSquare,
  Mic,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'

const CAPABILITY_ITEMS = [
  {
    id: '1',
    num: '01',
    icon: Compass,
    title: 'Personalized learning roadmaps',
    description:
      'Pick a role, choose your technologies, answer 5 brief preference questions, and study a stage-by-stage roadmap suited to your level.',
    previewTitle: 'Frontend Developer · React Roadmap',
    previewTag: 'Stage-by-Stage Progression',
    previewSub: 'Built around your stated familiarity, project experience, and daily study time.',
    points: [
      'Resume learning from your active stage at any time',
      'Update preferences while keeping compatible completed topics',
      'Skip practice freely when you want to keep reading',
    ],
  },
  {
    id: '2',
    num: '02',
    icon: MessageSquare,
    title: 'Focused AI learning mentor',
    description:
      'Learn one topic at a time in a distraction-free chat workspace with access to your active roadmap and conversation history.',
    previewTitle: 'AI Mentor Workspace',
    previewTag: 'Concept Exploration',
    previewSub: 'Explanations and examples scoped to your active skill and current lesson.',
    points: [
      'Mode controls for learning, concept review, and cross-questioning',
      'Quick post-lesson transition into practice or mock interviews',
      'Persistent conversation history saved per role',
    ],
  },
  {
    id: '3',
    num: '03',
    icon: BookOpen,
    title: 'Adaptive practice & challenges',
    description:
      'Reinforce completed lessons with quick concept checks, output prediction, debugging prompts, and test-case practical challenges.',
    previewTitle: 'Skill Practice Studio',
    previewTag: 'Topic-Grounded Practice',
    previewSub: 'Difficulty adjusts from your lesson context and previous practice results.',
    points: [
      'MCQ, multi-select, true/false, debugging, and practical challenges',
      'Clear explanations and one-click retry for missed questions',
      'Concepts requiring revision flagged without exam pressure',
    ],
  },
  {
    id: '4',
    num: '04',
    icon: Mic,
    title: 'Realistic mock interview studio',
    description:
      'Practise Technical, Project Defence, HR, and Mixed interviews that ask adaptive follow-ups based on your actual answers and saved projects.',
    previewTitle: 'Personalized Mock Interview',
    previewTag: 'Adaptive Multi-Turn Session',
    previewSub: 'Uses your saved technologies, completed lessons, practice results, and projects.',
    points: [
      'Project Defence grounded strictly in your saved projects',
      'Student-appropriate HR interviews without forced corporate history',
      'Category-specific feedback report saved in Unified History',
    ],
  },
]

export function InterviewPrep() {
  const { isAuthenticated } = useAuth()
  const [activeIndex, setActiveIndex] = useState(0)
  const active = CAPABILITY_ITEMS[activeIndex] || CAPABILITY_ITEMS[0]

  return (
    <section id="features" className="prep-section" aria-label="Core Capabilities">
      <div className="container">
        <div className="prep-header" style={{ marginBottom: '2.25rem' }}>
          <div className="section-eyebrow">
            <span className="section-eyebrow__dot" />
            <span>Prepare With Clarity</span>
          </div>

          <h2 className="section-title">Everything connected in one workflow.</h2>

          <p className="section-desc">
            Move naturally from learning concepts to testing your understanding and explaining your work clearly.
          </p>
        </div>

        <div className="prep-grid">
          <div className="prep-dashboard-card">
            <div className="prep-dashboard-top">
              <div className="prep-dashboard-role">
                <div className="prep-dashboard-role__icon">
                  <FolderGit2 size={15} />
                </div>
                <div>
                  <div className="prep-dashboard-role__title">{active.previewTitle}</div>
                  <div className="prep-dashboard-role__tag">{active.previewTag}</div>
                </div>
              </div>
            </div>

            <div className="prep-dashboard-body">
              <div className="prep-question-card">
                <div className="prep-question-title">{active.title}</div>
                <p style={{ margin: '0.25rem 0 0.85rem', fontSize: '0.88rem', color: 'var(--color-muted)' }}>
                  {active.previewSub}
                </p>

                <div className="prep-rubric-list">
                  {active.points.map((pt, idx) => (
                    <div key={idx} className="prep-rubric-item">
                      <CheckCircle2 size={14} />
                      <span>{pt}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="prep-capabilities-list">
            {CAPABILITY_ITEMS.map((cap, idx) => {
              const Icon = cap.icon
              const isSelected = idx === activeIndex
              return (
                <div
                  key={cap.id}
                  className={`prep-capability-card ${isSelected ? 'is-active' : ''}`}
                  onClick={() => setActiveIndex(idx)}
                  style={{ cursor: 'pointer' }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setActiveIndex(idx)
                    }
                  }}
                >
                  <div className="prep-capability-top">
                    <span className="prep-capability-num">{cap.num}</span>
                    <div className="prep-capability-icon">
                      <Icon size={16} />
                    </div>
                  </div>
                  <h3 className="prep-capability-title">{cap.title}</h3>
                  <p className="prep-capability-desc">{cap.description}</p>
                </div>
              )
            })}

            <div className="prep-bottom-action">
              <Link to={isAuthenticated ? '/dashboard' : '/signup'} className="btn btn-terracotta">
                <span>{isAuthenticated ? 'Open Dashboard' : 'Create Free Account'}</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default InterviewPrep
