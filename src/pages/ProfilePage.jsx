import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Briefcase,
  CheckCircle2,
  FolderGit2,
  GraduationCap,
  Layers,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { fetchProfile, updateProfile } from '@/lib/api'
import { BrandNavbar } from '@/components/ui/BrandNavbar'
import { BrandErrorBanner, BrandLoadingState } from '@/components/ui/StateFeedback'
import '@/styles/dashboard-command.css'

/**
 * Unified Student Profile, Projects & Preferences (/profile).
 * Consolidates academic info, skills, career targets, and saved projects
 * (preserved for Personalized Roadmaps and Project Defence interviews).
 */
export function ProfilePage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [savedToast, setSavedToast] = useState(null)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [education, setEducation] = useState({
    college: '',
    degree: '',
    branch: '',
    graduationYear: '',
  })
  const [skills, setSkills] = useState([])
  const [newSkillName, setNewSkillName] = useState('')
  const [newSkillLevel, setNewSkillLevel] = useState('Intermediate')

  const [projects, setProjects] = useState([])
  const [targetRoles, setTargetRoles] = useState([])
  const [newTargetRole, setNewTargetRole] = useState('')

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await fetchProfile()
      const p = res?.profile
      if (p) {
        setFullName(p.fullName || user?.displayName || '')
        setEmail(p.email || user?.email || '')
        setEducation({
          college: p.education?.college || '',
          degree: p.education?.degree || '',
          branch: p.education?.branch || '',
          graduationYear: p.education?.graduationYear ? String(p.education.graduationYear) : '',
        })
        setSkills(Array.isArray(p.skills) ? p.skills : [])
        setProjects(
          Array.isArray(p.projects)
            ? p.projects.map((proj) => ({
                ...proj,
                technologiesText: Array.isArray(proj.technologies) ? proj.technologies.join(', ') : '',
              }))
            : [],
        )
        setTargetRoles(p.careerPreferences?.targetRoles || [])
      }
    } catch (err) {
      setError(err.message || 'Could not load your profile.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSave = async (e) => {
    e.preventDefault()
    if (saving) return
    try {
      setSaving(true)
      setError(null)
      setSavedToast(null)

      const cleanedProjects = projects
        .filter((p) => p.title?.trim())
        .map((p) => ({
          title: p.title.trim(),
          description: String(p.description || '').trim(),
          technologies: String(p.technologiesText || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          repoUrl: p.repoUrl || '',
          liveUrl: p.liveUrl || '',
        }))

      const payload = {
        fullName: fullName.trim() || 'Student',
        education: {
          college: education.college.trim(),
          degree: education.degree.trim(),
          branch: education.branch.trim(),
          graduationYear: education.graduationYear ? Number(education.graduationYear) : undefined,
        },
        skills,
        projects: cleanedProjects,
        careerPreferences: {
          targetRoles,
          careerInterests: targetRoles,
        },
      }

      await updateProfile(payload)
      setSavedToast('Profile and saved projects updated.')
    } catch (err) {
      setError(err.message || 'Failed to save changes.')
    } finally {
      setSaving(false)
    }
  }

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/login')
    } catch {
      navigate('/login')
    }
  }

  const displayName = fullName || user?.displayName || user?.email?.split('@')[0] || 'Student'
  const userInitials = displayName.slice(0, 2).toUpperCase()

  return (
    <div className="cl-ui-shell">
      <BrandNavbar
        activeKey="profile"
        displayName={displayName}
        subtitle="Profile & Projects"
        userInitials={userInitials}
        userEmail={email || user?.email || ''}
        onSignOut={handleSignOut}
      />

      <main className="cl-ui-container cl-ui-container--narrow">
        <header style={{ marginBottom: '1.5rem' }}>
          <h1 className="sa-heading" style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)', marginBottom: '0.3rem' }}>
            Profile &amp; Projects
          </h1>
          <p className="sa-subheading">
            Keep your academic background, skills, target roles, and projects updated in one place.
          </p>
        </header>

        <BrandErrorBanner message={error} onRetry={loadData} />

        {savedToast && (
          <div
            className="cl-ui-card cl-ui-card--sage"
            style={{ marginBottom: '1rem', padding: '0.8rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <CheckCircle2 size={16} color="#20382D" />
            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>{savedToast}</span>
          </div>
        )}

        {loading ? (
          <BrandLoadingState label="Loading your profile details..." />
        ) : (
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* 1. Account & Academic */}
            <section className="cl-ui-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '1rem' }}>
                <GraduationCap size={17} color="#20382D" />
                <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Account &amp; Education</h2>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
                <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  Full Name
                  <input
                    className="cl-ui-input"
                    style={{ marginTop: '0.3rem' }}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </label>

                <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  Email
                  <input
                    className="cl-ui-input"
                    style={{ marginTop: '0.3rem', opacity: 0.72 }}
                    value={email}
                    disabled
                  />
                </label>

                <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  College / University
                  <input
                    className="cl-ui-input"
                    style={{ marginTop: '0.3rem' }}
                    value={education.college}
                    onChange={(e) => setEducation({ ...education, college: e.target.value })}
                    placeholder="e.g. NIT Pune"
                  />
                </label>

                <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  Degree
                  <input
                    className="cl-ui-input"
                    style={{ marginTop: '0.3rem' }}
                    value={education.degree}
                    onChange={(e) => setEducation({ ...education, degree: e.target.value })}
                    placeholder="e.g. B.Tech"
                  />
                </label>

                <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  Branch
                  <input
                    className="cl-ui-input"
                    style={{ marginTop: '0.3rem' }}
                    value={education.branch}
                    onChange={(e) => setEducation({ ...education, branch: e.target.value })}
                    placeholder="e.g. Computer Science"
                  />
                </label>

                <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  Graduation Year
                  <input
                    type="number"
                    className="cl-ui-input"
                    style={{ marginTop: '0.3rem' }}
                    value={education.graduationYear}
                    onChange={(e) => setEducation({ ...education, graduationYear: e.target.value })}
                    placeholder="2027"
                  />
                </label>
              </div>
            </section>

            {/* 2. Saved Projects (used cleanly by Project Defence interviews) */}
            <section className="cl-ui-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <FolderGit2 size={17} color="#C77D5D" />
                  <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Saved Projects</h2>
                </div>
                <button
                  type="button"
                  className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                  onClick={() =>
                    setProjects([...projects, { title: '', technologiesText: '', description: '' }])
                  }
                >
                  <Plus size={14} />
                  <span>Add Project</span>
                </button>
              </div>

              {projects.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--cl-muted)' }}>
                  No projects saved yet. Add a project to enable grounded Project Defence interviews.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {projects.map((p, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '0.9rem',
                        borderRadius: '10px',
                        border: '1px solid var(--cl-border)',
                        background: '#fcfaf5',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.6rem',
                      }}
                    >
                      <div style={{ display: 'flex', gap: '0.55rem' }}>
                        <input
                          className="cl-ui-input"
                          placeholder="Project Name"
                          value={p.title || ''}
                          onChange={(e) => {
                            const next = [...projects]
                            next[idx] = { ...next[idx], title: e.target.value }
                            setProjects(next)
                          }}
                        />
                        <button
                          type="button"
                          className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
                          onClick={() => setProjects(projects.filter((_, i) => i !== idx))}
                          aria-label="Delete project"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <input
                        className="cl-ui-input"
                        placeholder="Technologies used (comma-separated, e.g. React, Node.js, PostgreSQL)"
                        value={p.technologiesText || ''}
                        onChange={(e) => {
                          const next = [...projects]
                          next[idx] = { ...next[idx], technologiesText: e.target.value }
                          setProjects(next)
                        }}
                      />
                      <textarea
                        className="cl-ui-input"
                        rows={2}
                        placeholder="Brief summary of what you built"
                        value={p.description || ''}
                        onChange={(e) => {
                          const next = [...projects]
                          next[idx] = { ...next[idx], description: e.target.value }
                          setProjects(next)
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 3. Skills & Target Roles */}
            <section className="cl-ui-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.9rem' }}>
                <Layers size={17} color="#20382D" />
                <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Skills</h2>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                <input
                  className="cl-ui-input"
                  style={{ flex: 1, minWidth: 180 }}
                  placeholder="Add skill (e.g. React, SQL)"
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                />
                <select
                  className="cl-ui-input"
                  style={{ width: 145 }}
                  value={newSkillLevel}
                  onChange={(e) => setNewSkillLevel(e.target.value)}
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
                <button
                  type="button"
                  className="cl-ui-btn cl-ui-btn--secondary"
                  onClick={() => {
                    const trimmed = newSkillName.trim()
                    if (!trimmed) return
                    setSkills([...skills, { name: trimmed, level: newSkillLevel }])
                    setNewSkillName('')
                  }}
                >
                  <Plus size={14} />
                  <span>Add</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1.25rem' }}>
                {skills.map((s, idx) => (
                  <span key={idx} className="cl-selected-chip">
                    <span>
                      {s.name} ({s.level})
                    </span>
                    <button
                      type="button"
                      className="cl-selected-chip__remove"
                      onClick={() => setSkills(skills.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${s.name}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.75rem' }}>
                <Briefcase size={16} color="#C77D5D" />
                <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700 }}>Target Roles</h3>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <input
                  className="cl-ui-input"
                  placeholder="Add target role (e.g. Frontend Developer)"
                  value={newTargetRole}
                  onChange={(e) => setNewTargetRole(e.target.value)}
                />
                <button
                  type="button"
                  className="cl-ui-btn cl-ui-btn--secondary"
                  onClick={() => {
                    const t = newTargetRole.trim()
                    if (!t) return
                    setTargetRoles([...targetRoles, t])
                    setNewTargetRole('')
                  }}
                >
                  <Plus size={14} />
                  <span>Add</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {targetRoles.map((r, idx) => (
                  <span key={idx} className="cl-selected-chip">
                    <span>{r}</span>
                    <button
                      type="button"
                      className="cl-selected-chip__remove"
                      onClick={() => setTargetRoles(targetRoles.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${r}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            </section>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="cl-ui-btn cl-ui-btn--primary" disabled={saving}>
                <Save size={15} />
                <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  )
}

export default ProfilePage
