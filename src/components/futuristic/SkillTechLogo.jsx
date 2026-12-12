import {
  Activity,
  Cloud,
  Cpu,
  Database,
  GitBranch,
  Globe,
  Layers,
  Lock,
  Server,
  Smartphone,
  Sparkles,
  Terminal,
  Webhook,
} from 'lucide-react'

/**
 * Clean, high-contrast technology logos calibrated for crisp white & soft sage surfaces.
 * Keeps recognizable official shapes & brand colors while respecting CareerLaunch calm restraint.
 */
export function SkillTechLogo({ skillId = '', skillName = '', isCustom = false }) {
  const key = String(skillId || '').toLowerCase()
  const lowerName = String(skillName || '').toLowerCase()

  if (isCustom) {
    return (
      <span className="cl-skill-logo cl-skill-logo--terracotta" aria-hidden="true">
        <Sparkles size={18} />
      </span>
    )
  }

  // HTML
  if (key === 'html' || lowerName === 'html') {
    return (
      <span className="cl-skill-logo cl-skill-logo--html" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
          <path d="M5.5 4h21l-1.9 20.8L16 28l-8.6-3.2L5.5 4z" fill="#FDECE6" stroke="#C7522D" strokeWidth="1.8" />
          <path d="M10.5 10h11l-.35 2.9H13.7l.25 2.8h6.9l-.6 6-4.25 1.3-4.25-1.3-.3-2.7h2.7l.15 1.1 1.7.5 1.7-.5.25-2.1H11.3L10.5 10z" fill="#C7522D" />
        </svg>
      </span>
    )
  }

  // CSS
  if (key === 'css' || lowerName === 'css') {
    return (
      <span className="cl-skill-logo cl-skill-logo--css" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
          <path d="M5.5 4h21l-1.9 20.8L16 28l-8.6-3.2L5.5 4z" fill="#EBF4FB" stroke="#1E6DA8" strokeWidth="1.8" />
          <path d="M10.5 10h11l-.35 2.9H13.7l.2 2.7h6.9l-.55 6.1-4.25 1.3-4.25-1.3-.25-2.5h2.65l.15 1 1.7.5 1.7-.5.2-2.1h-6.1l-.6-8.1z" fill="#1E6DA8" />
        </svg>
      </span>
    )
  }

  // JavaScript
  if (key === 'javascript' || lowerName.includes('javascript')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--js" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
          <rect x="3" y="3" width="26" height="26" rx="5" fill="#F7DF1E" stroke="#C7AC10" strokeWidth="1.4" />
          <text x="16.5" y="23" textAnchor="middle" fill="#20221D" fontSize="13.5" fontWeight="800" fontFamily="Inter, sans-serif">
            JS
          </text>
        </svg>
      </span>
    )
  }

  // TypeScript
  if (key === 'typescript' || lowerName.includes('typescript')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--ts" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
          <rect x="3" y="3" width="26" height="26" rx="5" fill="#2B6CB0" stroke="#22558C" strokeWidth="1.4" />
          <text x="16.5" y="23" textAnchor="middle" fill="#FFFFFF" fontSize="13.5" fontWeight="800" fontFamily="Inter, sans-serif">
            TS
          </text>
        </svg>
      </span>
    )
  }

  // React / React Native
  if (key === 'react' || key === 'react-native' || lowerName.includes('react')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--react" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
          <circle cx="16" cy="16" r="2.6" fill="#0B7B99" />
          <ellipse cx="16" cy="16" rx="11.5" ry="4.5" stroke="#0B7B99" strokeWidth="1.7" />
          <ellipse cx="16" cy="16" rx="11.5" ry="4.5" transform="rotate(60 16 16)" stroke="#0B7B99" strokeWidth="1.7" />
          <ellipse cx="16" cy="16" rx="11.5" ry="4.5" transform="rotate(120 16 16)" stroke="#0B7B99" strokeWidth="1.7" />
        </svg>
      </span>
    )
  }

  // Next.js
  if (key === 'nextjs' || lowerName.includes('next.js')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--next" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
          <circle cx="16" cy="16" r="12.5" fill="#20382D" />
          <path d="M11.5 21.8V10.4l10.1 13.3" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="20.5" y1="10.4" x2="20.5" y2="17.2" stroke="#E5DED2" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      </span>
    )
  }

  // State Management
  if (key.includes('state') || lowerName.includes('state')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--state" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
          <circle cx="16" cy="16" r="3" fill="#5D479A" />
          <path d="M8.5 20.5c2.2 3.8 7.5 5 11.8 2.8M23.5 11.5c-2.2-3.8-7.5-5-11.8-2.8M16 7c-4.4 0-8 3.6-8 8" stroke="#6B52B0" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="10.2" cy="21.5" r="2.2" fill="#C77D5D" />
          <circle cx="21.8" cy="10.5" r="2.2" fill="#20382D" />
        </svg>
      </span>
    )
  }

  // API Integration / REST / GraphQL
  if (key.includes('api') || lowerName.includes('api') || lowerName.includes('graphql')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--terracotta" aria-hidden="true">
        <Webhook size={18} />
      </span>
    )
  }

  // Browser Fundamentals
  if (key.includes('browser') || lowerName.includes('browser')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--forest" aria-hidden="true">
        <Globe size={18} />
      </span>
    )
  }

  // Web Performance
  if (key.includes('performance') || lowerName.includes('performance')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--forest" aria-hidden="true">
        <Activity size={18} />
      </span>
    )
  }

  // Testing
  if (key.includes('test') || lowerName.includes('test')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--forest" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="21" height="21" fill="none">
          <path d="M12 5h8M14 5v7l-5.5 9.8A2.5 2.5 0 0 0 10.7 25h10.6a2.5 2.5 0 0 0 2.2-3.2L18 12V5" stroke="#20382D" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.5 18.5l2.5 2.3 4.8-4.8" stroke="#C77D5D" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    )
  }

  // Git & GitHub
  if (key.includes('git') || lowerName.includes('git')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--terracotta" aria-hidden="true">
        <GitBranch size={18} />
      </span>
    )
  }

  // Node / Express
  if (key.includes('node') || key.includes('express') || lowerName.includes('node')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--forest" aria-hidden="true">
        <Server size={18} />
      </span>
    )
  }

  // Python
  if (key.includes('python') || lowerName.includes('python')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--css" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="20" height="20" fill="none">
          <path d="M16 5c-4.5 0-4.5 2-4.5 4v2h5v1H9.5C7 12 6 13.8 6 16s1 4 3.5 4h2v-2.5c0-2 1.5-3.5 3.5-3.5h4c1.7 0 3-1.3 3-3V9c0-2-1.5-4-6-4z" stroke="#2B6CB0" strokeWidth="1.8" />
          <path d="M16 27c4.5 0 4.5-2 4.5-4v-2h-5v-1h7c2.5 0 3.5-1.8 3.5-4s-1-4-3.5-4h-2v2.5c0 2-1.5 3.5-3.5 3.5h-4c-1.7 0-3 1.3-3 3v2c0 2 1.5 4 6 4z" stroke="#C77D5D" strokeWidth="1.8" />
        </svg>
      </span>
    )
  }

  if (key.includes('sql') || key.includes('database') || key.includes('redis') || lowerName.includes('sql') || lowerName.includes('storage')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--forest" aria-hidden="true">
        <Database size={18} />
      </span>
    )
  }

  if (key.includes('docker') || key.includes('kube') || key.includes('cloud') || key.includes('iac') || key.includes('cicd')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--css" aria-hidden="true">
        <Cloud size={18} />
      </span>
    )
  }

  if (key.includes('auth') || key.includes('security') || lowerName.includes('auth')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--terracotta" aria-hidden="true">
        <Lock size={18} />
      </span>
    )
  }

  if (key.includes('mobile') || key.includes('flutter') || key.includes('ios') || key.includes('android')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--react" aria-hidden="true">
        <Smartphone size={18} />
      </span>
    )
  }

  if (key.includes('algorithm') || key.includes('deep') || key.includes('system') || key.includes('architecture')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--state" aria-hidden="true">
        <Cpu size={18} />
      </span>
    )
  }

  if (key.includes('linux') || key.includes('bash')) {
    return (
      <span className="cl-skill-logo cl-skill-logo--forest" aria-hidden="true">
        <Terminal size={18} />
      </span>
    )
  }

  return (
    <span className="cl-skill-logo cl-skill-logo--forest" aria-hidden="true">
      <Layers size={18} />
    </span>
  )
}
