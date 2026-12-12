import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Calendar, Clock, Mic, RotateCcw, Sparkles } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { fetchUnifiedHistory } from '@/lib/api'
import { BrandNavbar } from '@/components/ui/BrandNavbar'
import { BrandEmptyState, BrandErrorBanner, BrandLoadingState } from '@/components/ui/StateFeedback'
import '@/styles/skill-assessment.css'

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'quick_practice', label: 'Quick Practice' },
  { id: 'practical_challenge', label: 'Challenges' },
  { id: 'interview', label: 'Mock Interviews' },
]

/**
 * Clean Chronological History (/history).
 * Shows practice sets, practical challenges, and mock interviews with simple filters
 * and direct report links.
 */
export function ActivityHistoryPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const [filter, setFilter] = useState('all')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await fetchUnifiedHistory({ filter, limit: 50 })
      setItems(res?.items || [])
    } catch (err) {
      setError(err.message || 'Could not load activity history.')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/login')
    } catch {
      navigate('/login')
    }
  }

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Student'
  const userInitials = displayName.slice(0, 2).toUpperCase()

  return (
    <div className="cl-ui-shell">
      <BrandNavbar
        activeKey="history"
        displayName={displayName}
        subtitle="History"
        userInitials={userInitials}
        userEmail={user?.email || ''}
        onSignOut={handleSignOut}
      />

      <main className="cl-ui-container cl-ui-container--narrow">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
          <div>
            <h1 className="sa-heading" style={{ fontSize: 'clamp(1.6rem, 3vw, 2.1rem)', marginBottom: '0.25rem' }}>
              Activity History
            </h1>
            <p className="sa-subheading">
              Reopen past practice results, practical challenges, and interview reports.
            </p>
          </div>

          <button
            type="button"
            className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
            onClick={loadHistory}
            disabled={loading}
          >
            <RotateCcw size={13} />
            <span>Refresh</span>
          </button>
        </header>

        <BrandErrorBanner message={error} onRetry={loadHistory} />

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          {FILTER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`cl-ui-btn cl-ui-btn--sm ${
                filter === t.id ? 'cl-ui-btn--primary' : 'cl-ui-btn--secondary'
              }`}
              onClick={() => setFilter(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="cl-ui-card">
          {loading ? (
            <BrandLoadingState label="Loading your activity history..." />
          ) : items.length === 0 ? (
            <BrandEmptyState
              title="No Activity Recorded Yet"
              description="Complete a practice session or mock interview to review your reports here."
              action={
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <Link to="/practice" className="cl-ui-btn cl-ui-btn--primary">
                    <Sparkles size={14} />
                    <span>Open Practice</span>
                  </Link>
                  <Link to="/interview-studio" className="cl-ui-btn cl-ui-btn--secondary">
                    <Mic size={14} />
                    <span>Open Interview Studio</span>
                  </Link>
                </div>
              }
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {items.map((item) => {
                const durMins = Math.max(1, Math.round((item.durationSeconds || 60) / 60))
                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    style={{
                      padding: '0.9rem 1.05rem',
                      borderRadius: '10px',
                      border: '1px solid var(--cl-border)',
                      background: '#fcfaf5',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '1rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 230 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
                        <strong style={{ color: 'var(--cl-forest)', fontSize: '0.96rem' }}>
                          {item.title}
                        </strong>
                        <span className="cl-ui-badge">{item.categoryLabel}</span>
                        {item.retryOfId && (
                          <span className="cl-ui-badge cl-ui-badge--terracotta">
                            Retry{item.retryNumber > 1 ? ` #${item.retryNumber}` : ''}
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '0.8rem', color: 'var(--cl-muted)', display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                        <span>{item.skillName}</span>
                        <span>·</span>
                        <span>
                          <Clock size={12} style={{ display: 'inline', marginRight: '3px' }} />~{durMins}m
                        </span>
                        <span>·</span>
                        <span>
                          <Calendar size={12} style={{ display: 'inline', marginRight: '3px' }} />
                          {new Date(item.date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                      {typeof item.score === 'number' && (
                        <div style={{ textAlign: 'right' }}>
                          <strong style={{ fontSize: '1.05rem', color: 'var(--cl-forest)' }}>
                            {item.score}%
                          </strong>
                        </div>
                      )}

                      <Link
                        to={item.reportPath}
                        className="cl-ui-btn cl-ui-btn--primary cl-ui-btn--sm"
                      >
                        <span>{item.status === 'completed' ? 'View Report' : 'Resume'}</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default ActivityHistoryPage
