import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  BookOpen,
  Compass,
  Layers,
  Map,
  MessageSquare,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { useAuth } from '@/hooks/useAuth'

const PILLARS = [
  {
    icon: Map,
    tag: '01 · ROADMAPS',
    title: 'Personalized Roadmaps',
    desc: 'Share your current familiarity, project background, goals, and daily study time through 5 calm onboarding questions — and get a structured stage-by-stage learning plan built specifically for your level.',
    highlights: [
      'Adapts starting depth for beginners, intermediate builders, and advanced learners',
      'Collapsible timeline tracking current stage, estimated time, and milestones',
      'Preserves progress and reconciles completed topics whenever you update goals',
    ],
    ctaLabel: 'Explore Tracks',
    ctaTo: '/interview-preparation',
  },
  {
    icon: MessageSquare,
    tag: '02 · MENTOR',
    title: 'AI Learning Assistant',
    desc: 'Learn one concept at a time in a distraction-free conversational workspace. Your AI Mentor already knows your onboarding profile, current roadmap stage, and completed topics.',
    highlights: [
      'Live streaming explanations with syntax-highlighted code blocks',
      'Collapsible Roadmap drawer right beside your conversation thread',
      'Persistent chat history grouped by date with search, rename, and follow-ups',
    ],
    ctaLabel: 'Open AI Mentor',
    ctaTo: '/interview-preparation/frontend-developer/assistant',
  },
  {
    icon: Award,
    tag: '03 · PRACTICE',
    title: 'Interactive Practice Mode',
    desc: 'Sharpen your engineering intuition with conceptual checks, output prediction, bug spotting, and technical scenario prompts — completely separated from onboarding stress.',
    highlights: [
      'Clean split workspace with question navigator and mark-for-review controls',
      'Immediate concept-by-concept breakdown and explanation review',
      'Highlights weak topics and connects directly back to AI Mentor revision',
    ],
    ctaLabel: 'Start Practice',
    ctaTo: '/practice',
  },
  {
    icon: Sparkles,
    tag: '04 · MOCK INTERVIEWS',
    title: 'Technical Interview Studio',
    desc: 'Simulate real technical interviews calibrated to your target role, experience tier, and focus area — complete with probing follow-up cross-questions and actionable reports.',
    highlights: [
      'Supports Conceptual, Practical Coding, Scenario-Based, and Mixed rounds',
      'Evaluates clarity, technical depth, edge-case handling, and reasoning',
      'Saves every interview session and report so you can track growth over time',
    ],
    ctaLabel: 'Launch Interview Studio',
    ctaTo: '/interview-studio',
  },
  {
    icon: TrendingUp,
    tag: '05 · CONTINUITY',
    title: 'Persistent Learning Progress',
    desc: 'Pick up right where you left off across every device and login session. Resume active journeys, refine preferences as you grow, or start fresh tracks without losing history.',
    highlights: [
      'Resumes your exact active topic, stage, and AI conversation seamlessly',
      'Versioned roadmaps preserve historical milestones and completed topics',
      'Unified Learning Command Center tracks real topics, stacks, and interviews',
    ],
    ctaLabel: 'Open Command Center',
    ctaTo: '/dashboard',
  },
]

export function PlatformOverviewPage() {
  const { isAuthenticated } = useAuth()

  return (
    <div className="cl-ui-shell">
      <Navbar />

      <main className="cl-ui-container">
        <section
          style={{
            padding: '1.5rem 0 2.5rem',
            borderBottom: '1px solid var(--cl-border)',
            marginBottom: '2rem',
          }}
        >
          <span className="cl-ui-badge" style={{ marginBottom: '0.9rem' }}>
            <Compass size={13} />
            <span>Built for Students &amp; Early-Career Engineers</span>
          </span>
          <h1
            style={{
              margin: '0 0 0.85rem',
              fontSize: 'clamp(2.1rem, 4.2vw, 3.25rem)',
              fontWeight: 700,
              letterSpacing: '-0.03em',
              lineHeight: 1.08,
              color: 'var(--cl-forest)',
              maxWidth: '780px',
            }}
          >
            Everything you need to grow from{' '}
            <em style={{ fontFamily: 'var(--cl-font-serif)', color: 'var(--cl-terracotta)', fontWeight: 500 }}>
              fundamentals
            </em>{' '}
            to placement readiness.
          </h1>
          <p
            style={{
              margin: '0 0 1.5rem',
              fontSize: '1.05rem',
              lineHeight: 1.62,
              color: 'var(--cl-body)',
              maxWidth: '660px',
            }}
          >
            CareerLaunch is a student-first technical learning environment combining personalized
            roadmaps, conversational AI mentorship, targeted practice drills, and realistic mock
            interviews.
          </p>

          <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap' }}>
            <Link
              to={isAuthenticated ? '/dashboard' : '/signup'}
              className="cl-ui-btn cl-ui-btn--primary"
            >
              <span>{isAuthenticated ? 'Go to Command Center' : 'Get Started Free'}</span>
              <ArrowRight size={15} />
            </Link>
            <Link to="/interview-preparation" className="cl-ui-btn cl-ui-btn--secondary">
              <Layers size={15} />
              <span>Browse 8 Engineering Tracks</span>
            </Link>
          </div>
        </section>

        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: '1.25rem',
          }}
          aria-label="Platform Capabilities"
        >
          {PILLARS.map((item) => {
            const Icon = item.icon
            return (
              <article
                key={item.title}
                className="cl-ui-card"
                style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 11,
                      backgroundColor: 'var(--cl-sage)',
                      color: 'var(--cl-forest)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={20} />
                  </div>
                  <span className="cl-ui-badge cl-ui-badge--neutral">{item.tag}</span>
                </div>

                <div>
                  <h2 style={{ margin: '0 0 0.45rem', fontSize: '1.15rem', fontWeight: 700 }}>
                    {item.title}
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.89rem', lineHeight: 1.55, color: 'var(--cl-body)' }}>
                    {item.desc}
                  </p>
                </div>

                <ul
                  style={{
                    margin: '0.25rem 0 0 1.1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.35rem',
                    fontSize: '0.83rem',
                    color: 'var(--cl-muted)',
                    flex: 1,
                  }}
                >
                  {item.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>

                <div style={{ paddingTop: '0.75rem', borderTop: '1px solid var(--cl-border)' }}>
                  <Link
                    to={isAuthenticated ? item.ctaTo : '/login'}
                    className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                  >
                    <BookOpen size={13} />
                    <span>{item.ctaLabel}</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              </article>
            )
          })}
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default PlatformOverviewPage
