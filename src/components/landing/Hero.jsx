import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  Mic,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'

export function Hero() {
  const { isAuthenticated } = useAuth()

  return (
    <section className="hero-section" aria-label="Hero">
      <div className="hero-ambient-glow" aria-hidden="true" />

      <div className="hero-container">
        <div className="hero-content">
          <div className="hero-eyebrow">
            <span className="hero-eyebrow__dot" />
            <span>Student Career Preparation</span>
          </div>

          <h1 className="hero-headline">
            Learn deeply. Practise <em>with purpose.</em>
          </h1>

          <p className="hero-description">
            Follow a personalized learning roadmap, test concepts through adaptive practice, and
            prepare for technical, project defence, and HR interviews in one calm workspace.
          </p>

          <div className="hero-actions">
            <Link to={isAuthenticated ? '/dashboard' : '/signup'} className="btn btn-terracotta">
              <span>{isAuthenticated ? 'Open Dashboard' : 'Get Started'}</span>
              <ArrowRight size={16} strokeWidth={2.4} />
            </Link>
            <a href="#how-it-works" className="btn btn-outline-sand">
              <span>See How It Works</span>
              <ChevronRight size={16} />
            </a>
          </div>

          <div className="hero-trust">
            <div className="hero-trust__icon">
              <ShieldCheck size={16} strokeWidth={2.5} />
            </div>
            <p className="hero-trust__text">
              Built around your actual skills, projects, and learning pace.
            </p>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-visual-glow" aria-hidden="true" />

          <div className="hero-laptop-wrapper">
            <div className="hero-laptop-frame">
              <div className="hero-screen">
                <div className="hero-screen__topbar">
                  <div className="hero-screen__dots">
                    <span className="hero-screen__dot" />
                    <span className="hero-screen__dot" />
                    <span className="hero-screen__dot" />
                  </div>
                  <div className="hero-screen__role-pill">
                    <Terminal size={12} color="#C66A4A" />
                    <span>Frontend Developer · React Track</span>
                  </div>
                </div>

                <div className="hero-screen__content">
                  <div className="hero-screen__grid">
                    <div className="hero-screen__card">
                      <div className="hero-screen__card-title">
                        <Compass size={13} color="#C66A4A" />
                        <span>Learning Roadmap</span>
                      </div>

                      <div className="roadmap-step">
                        <span className="roadmap-step__num">01</span>
                        <div>
                          <div className="roadmap-step__title">Components &amp; State</div>
                          <span className="roadmap-step__badge roadmap-step__badge--done">
                            Completed
                          </span>
                        </div>
                      </div>

                      <div className="roadmap-step">
                        <span className="roadmap-step__num">02</span>
                        <div>
                          <div className="roadmap-step__title">Hooks &amp; Effects</div>
                          <span className="roadmap-step__badge roadmap-step__badge--active">
                            Active Lesson
                          </span>
                        </div>
                      </div>

                      <div className="roadmap-step">
                        <span className="roadmap-step__num">03</span>
                        <div>
                          <div className="roadmap-step__title">State Patterns</div>
                          <span className="roadmap-step__badge" style={{ background: '#F0EAE0', color: '#5E605B' }}>
                            Up Next
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="hero-screen__card">
                      <div className="hero-screen__card-title">
                        <BookOpen size={13} color="#20382D" />
                        <span>Post-Lesson Actions</span>
                      </div>

                      <div className="mock-preview-box">
                        <div className="mock-preview-box__title">Quick Practice &amp; Challenges</div>
                        <div className="mock-preview-box__meta">
                          <span>Adaptive questions &amp; code review</span>
                        </div>
                      </div>

                      <div className="hero-screen__card-title" style={{ marginTop: 4 }}>
                        <Mic size={13} color="#C66A4A" />
                        <span>Mock Interview Studio</span>
                      </div>

                      <div className="opp-preview-box">
                        <div className="opp-preview-box__role">Technical, Project Defence &amp; HR</div>
                        <div className="opp-preview-box__match">
                          <CheckCircle2 size={11} color="#20382D" />
                          <span>Adaptive follow-up evaluation</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
