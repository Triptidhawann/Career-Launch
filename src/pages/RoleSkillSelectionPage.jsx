import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import {
  fetchRoleSkills,
  fetchStudentSkillSelection,
  saveStudentSkillSelection,
} from '@/lib/api'
import { ALL_ROLES_TAXONOMY, FRONTEND_DEVELOPER_ROLE } from '@/data/roleSkillTaxonomy'
import { SkillTechLogo } from '@/components/futuristic/SkillTechLogo'
import { BrandNavbar } from '@/components/ui/BrandNavbar'
import '@/styles/futuristic-prep.css'

const SKILL_DOMAIN_DESCRIPTIONS = {
  html: 'Semantic Markup & Accessibility',
  css: 'Layout & Modern Styling',
  javascript: 'Core Runtime & Async',
  typescript: 'Type Systems & Safety',
  react: 'UI Architecture & Hooks',
  nextjs: 'App Router & SSR',
  'state-management': 'Client Stores & Flows',
  'api-integration': 'REST, GraphQL & Fetching',
  'browser-fundamentals': 'DOM, Events & Storage',
  'web-performance': 'Core Web Vitals',
  testing: 'Unit & Integration Specs',
  'git-github': 'Branching & Collaboration',
  nodejs: 'Server Runtime',
  express: 'HTTP Middleware & APIs',
  python: 'Backend & Scripting',
  'rest-apis': 'API Design & Contracts',
  'sql-databases': 'Relational Queries',
  'nosql-databases': 'Document Modeling',
  'caching-redis': 'In-Memory Caching',
  'database-indexing': 'Query Optimization',
  'auth-security': 'JWT & Access Control',
  'system-design': 'Scalable Architecture',
  microservices: 'Queues & Services',
  docker: 'Container Packaging',
  kubernetes: 'Cluster Orchestration',
  'cicd-pipelines': 'Automated Delivery',
  'cloud-platforms': 'Cloud Infrastructure',
  'iac-terraform': 'Infrastructure as Code',
  'monitoring-logging': 'Metrics & Observability',
  'networking-security': 'DNS, TLS & Edge',
  gitops: 'Deployment Workflows',
  'react-native': 'Cross-Platform UI',
  flutter: 'Dart UI Framework',
  'ios-swift': 'Apple Native UI',
  'android-kotlin': 'Android Native UI',
  'mobile-state': 'App State Patterns',
  'offline-storage': 'Local Persistence',
  'mobile-networking': 'Offline Sync & APIs',
  'push-notifications': 'Background Services',
  'mobile-performance': 'Memory & 60fps UI',
  'app-deployment': 'App Store Release',
}

export function RoleSkillSelectionPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { roleId = 'frontend-developer' } = useParams()

  const resolvedApiRoleId = roleId === 'fullstack-developer' ? 'full-stack-developer' : roleId

  // Preserved backend + taxonomy data sources
  const [roleData, setRoleData] = useState(ALL_ROLES_TAXONOMY[roleId] || FRONTEND_DEVELOPER_ROLE)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)

  // Selection state
  const [selectedSkillIds, setSelectedSkillIds] = useState(() => new Set())
  const [customSkills, setCustomSkills] = useState([])
  const [customSkillInput, setCustomSkillInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadData() {
      try {
        setLoading(true)
        setErrorMessage(null)

        try {
          const fetchedData = await fetchRoleSkills(resolvedApiRoleId)
          if (isMounted && fetchedData?.skills) {
            setRoleData(fetchedData)
          }
        } catch (err) {
          console.warn('Falling back to local skills list:', err)
        }

        try {
          const selectionData = await fetchStudentSkillSelection(resolvedApiRoleId)
          const sel = selectionData?.selection || (selectionData?.exists ? selectionData : null)
          if (isMounted && sel) {
            const savedIds = new Set(
              (sel.selectedSkills || []).map((s) => s.skillId || s.id || s.name.toLowerCase()),
            )
            setSelectedSkillIds(savedIds)
            setCustomSkills((sel.customSkills || []).map((c) => c.name))
          }
        } catch (err) {
          console.warn('Could not retrieve existing selection:', err)
        }
      } catch (err) {
        if (isMounted) {
          setErrorMessage(err.message || 'Failed to load skill selection data.')
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    loadData()
    return () => {
      isMounted = false
    }
  }, [resolvedApiRoleId])

  const skillLookup = useMemo(() => {
    const map = new Map()
    if (!roleData?.skills) return map
    for (const skill of roleData.skills) {
      map.set(skill.id, skill.name)
    }
    return map
  }, [roleData])

  const filteredSkills = useMemo(() => {
    if (!roleData?.skills) return []
    const q = searchQuery.trim().toLowerCase()
    if (!q) return roleData.skills
    return roleData.skills.filter((skill) => skill.name.toLowerCase().includes(q))
  }, [roleData, searchQuery])

  const handleToggleSkill = (skillId) => {
    setSelectedSkillIds((prev) => {
      const next = new Set(prev)
      if (next.has(skillId)) next.delete(skillId)
      else next.add(skillId)
      return next
    })
  }

  const handleSelectAllVisible = () => {
    setSelectedSkillIds((prev) => {
      const next = new Set(prev)
      filteredSkills.forEach((s) => next.add(s.id))
      return next
    })
  }

  const handleClearAll = () => {
    setSelectedSkillIds(new Set())
    setCustomSkills([])
  }

  const handleAddCustomSkill = (e) => {
    e?.preventDefault()
    const trimmed = customSkillInput.trim()
    if (!trimmed) return

    const lower = trimmed.toLowerCase()
    const alreadyExists =
      customSkills.some((c) => c.toLowerCase() === lower) ||
      (roleData?.skills || []).some((s) => s.name.toLowerCase() === lower)

    if (alreadyExists) {
      setCustomSkillInput('')
      return
    }

    setCustomSkills((prev) => [...prev, trimmed])
    setCustomSkillInput('')
  }

  const handleRemoveCustomSkill = (skillName) => {
    setCustomSkills((prev) => prev.filter((s) => s !== skillName))
  }

  const handleSaveSelection = async () => {
    const totalCount = selectedSkillIds.size + customSkills.length
    if (totalCount === 0 || saving) return

    try {
      setSaving(true)
      setErrorMessage(null)

      await saveStudentSkillSelection(resolvedApiRoleId, {
        selectedSkillIds: Array.from(selectedSkillIds),
        customSkills: customSkills.map((name) => ({ name })),
      })

      navigate(`/interview-preparation/${resolvedApiRoleId}/assessment`)
    } catch (err) {
      console.error('Failed to save selection:', err)
      setErrorMessage(err.message || 'Failed to save skill selection. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const totalSelected = selectedSkillIds.size + customSkills.length
  const userInitials = user?.displayName
    ? user.displayName
        .split(' ')
        .map((p) => p[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || 'ST'

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Student'

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/login')
    } catch {
      navigate('/login')
    }
  }

  const allVisibleSelected =
    filteredSkills.length > 0 && filteredSkills.every((s) => selectedSkillIds.has(s.id))

  return (
    <div className="cl-ui-shell">
      <BrandNavbar
        activeKey="learn"
        displayName={displayName}
        subtitle={roleData.roleTitle}
        userInitials={userInitials}
        userEmail={user?.email || ''}
        rightSlot={
          <Link to="/interview-preparation" className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm">
            <ArrowLeft size={13} />
            <span>Roles</span>
          </Link>
        }
        onSignOut={handleSignOut}
      />

      <main className="cl-ui-container">
        <header style={{ marginBottom: '1.35rem' }}>
          <h1 className="sa-heading" style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)', marginBottom: '0.3rem' }}>
            Select technologies for {roleData.roleTitle}
          </h1>
          <p className="sa-subheading" style={{ maxWidth: 640 }}>
            Choose the skills you want to focus on for your personalized roadmap and AI Mentor.
          </p>
        </header>

        {errorMessage && (
          <div className="cl-prep-error" role="alert">
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Toolbar: Search & Quick Actions */}
        <div className="cl-skill-controls">
          <div className="cl-skill-search">
            <Search size={16} className="cl-skill-search__icon" />
            <input
              type="text"
              className="cl-skill-search__input"
              placeholder="Filter technologies (e.g. React, TypeScript, CSS)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Filter technologies"
            />
          </div>

          <div className="cl-skill-controls__actions">
            {searchQuery && (
              <button
                type="button"
                className="cl-prep-btn-secondary"
                onClick={() => setSearchQuery('')}
              >
                <X size={14} />
                <span>Reset Search</span>
              </button>
            )}
            <button
              type="button"
              className="cl-prep-btn-secondary"
              onClick={handleSelectAllVisible}
              disabled={filteredSkills.length === 0 || allVisibleSelected}
            >
              <Check size={14} />
              <span>Select All</span>
            </button>
            {totalSelected > 0 && (
              <button type="button" className="cl-prep-btn-secondary" onClick={handleClearAll}>
                <RotateCcw size={14} />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        {/* Preserved Two-Column Layout: 3-Col Tech Grid + Sticky Right Selected Stack Panel */}
        <div className="cl-skill-layout">
          <div>
            {loading ? (
              <div className="cl-loading-grid" aria-label="Loading skills">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="cl-skeleton-tile" />
                ))}
              </div>
            ) : filteredSkills.length === 0 ? (
              <div className="cl-prep-empty">
                <p style={{ margin: '0 0 0.85rem' }}>
                  No technologies match &ldquo;{searchQuery}&rdquo;. Add it below as a custom
                  technology or reset your search filter.
                </p>
                <button
                  type="button"
                  className="cl-prep-btn-secondary"
                  onClick={() => setSearchQuery('')}
                >
                  Show All Technologies
                </button>
              </div>
            ) : (
              <div className="cl-skill-grid" role="group" aria-label="Technology modules">
                {filteredSkills.map((skill) => {
                  const isSelected = selectedSkillIds.has(skill.id)
                  const shortDesc = SKILL_DOMAIN_DESCRIPTIONS[skill.id] || 'Core Competency'

                  return (
                    <button
                      key={skill.id}
                      type="button"
                      className={`cl-skill-tile ${isSelected ? 'cl-skill-tile--selected' : ''}`}
                      onClick={() => handleToggleSkill(skill.id)}
                      aria-pressed={isSelected}
                    >
                      <div className="cl-skill-tile__top">
                        <SkillTechLogo skillId={skill.id} skillName={skill.name} />
                        <span className="cl-skill-tile__check" aria-hidden="true">
                          <Check size={13} strokeWidth={3} />
                        </span>
                      </div>

                      <div>
                        <div className="cl-skill-tile__name">{skill.name}</div>
                        <div className="cl-skill-tile__desc">{shortDesc}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            {/* Clean Custom Technologies Section */}
            <section className="cl-custom-box" aria-label="Custom technologies">
              <h2 className="cl-custom-box__title">Add Custom Technologies</h2>
              <p className="cl-custom-box__desc">
                Include specific frameworks or tools (e.g. Tailwind CSS, GraphQL, Zustand) to
                include in your personalized preparation track.
              </p>

              <form onSubmit={handleAddCustomSkill} className="cl-custom-form">
                <input
                  type="text"
                  className="cl-custom-input"
                  placeholder="Enter technology or framework name..."
                  value={customSkillInput}
                  onChange={(e) => setCustomSkillInput(e.target.value)}
                  aria-label="Custom technology name"
                />
                <button
                  type="submit"
                  className="cl-prep-btn-primary"
                  disabled={!customSkillInput.trim()}
                >
                  <Plus size={15} />
                  <span>Add Skill</span>
                </button>
              </form>

              {customSkills.length > 0 && (
                <div className="cl-custom-chips">
                  {customSkills.map((c) => (
                    <span key={c} className="cl-selected-chip">
                      <span>{c}</span>
                      <button
                        type="button"
                        className="cl-selected-chip__remove"
                        onClick={() => handleRemoveCustomSkill(c)}
                        aria-label={`Remove ${c}`}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Selected Stack Panel (Clean White Card) */}
          <aside className="cl-selected-panel" aria-label="Selected Technology Stack">
            <div className="cl-selected-panel__head">
              <h2 className="cl-selected-panel__title">Selected Stack</h2>
              <span className="cl-count-badge">{totalSelected} selected</span>
            </div>

            <p className="cl-selected-panel__sub">
              {totalSelected === 0
                ? 'Choose one or more technologies from the grid to assemble your track.'
                : `Configured for ${roleData.roleTitle}. Continue to personalize your roadmap.`}
            </p>

            <div className="cl-selected-chips">
              {totalSelected === 0 ? (
                <div className="cl-selected-empty">No technologies selected yet</div>
              ) : (
                <>
                  {Array.from(selectedSkillIds).map((id) => {
                    const name = skillLookup.get(id) || id
                    return (
                      <span key={id} className="cl-selected-chip">
                        <span>{name}</span>
                        <button
                          type="button"
                          className="cl-selected-chip__remove"
                          onClick={() => handleToggleSkill(id)}
                          aria-label={`Remove ${name}`}
                        >
                          <X size={11} />
                        </button>
                      </span>
                    )
                  })}
                  {customSkills.map((c) => (
                    <span key={c} className="cl-selected-chip">
                      <span>{c}</span>
                      <button
                        type="button"
                        className="cl-selected-chip__remove"
                        onClick={() => handleRemoveCustomSkill(c)}
                        aria-label={`Remove ${c}`}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </>
              )}
            </div>

            <div className="cl-selected-panel__actions">
              <button
                type="button"
                className="cl-prep-btn-primary cl-continue-btn"
                onClick={handleSaveSelection}
                disabled={totalSelected === 0 || saving}
              >
                <span>
                  {saving ? 'Saving Stack...' : `Continue (${totalSelected} Selected)`}
                </span>
                <ArrowRight size={16} />
              </button>

              {totalSelected > 0 && (
                <button
                  type="button"
                  className="cl-prep-btn-secondary"
                  onClick={handleClearAll}
                  style={{ width: '100%' }}
                >
                  <RotateCcw size={14} />
                  <span>Clear Stack</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}

export default RoleSkillSelectionPage
