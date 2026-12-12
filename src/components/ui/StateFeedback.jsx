import { AlertCircle, Loader2, Sparkles } from 'lucide-react'

export function BrandLoadingState({ label = 'Loading your workspace...' }) {
  return (
    <div className="cl-ui-loading" role="status" aria-live="polite">
      <Loader2 size={24} className="cl-spin" color="#20382D" />
      <span>{label}</span>
    </div>
  )
}

export function BrandEmptyState({ icon: Icon = Sparkles, title, description, action = null }) {
  return (
    <div className="cl-ui-empty">
      <Icon size={24} color="#C77D5D" />
      {title && <h3 className="cl-ui-empty__title">{title}</h3>}
      {description && <p className="cl-ui-empty__desc">{description}</p>}
      {action}
    </div>
  )
}

export function BrandErrorBanner({ message, onRetry = null }) {
  if (!message) return null
  return (
    <div className="cl-ui-error" role="alert">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
        <AlertCircle size={17} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          className="cl-ui-btn cl-ui-btn--secondary cl-ui-btn--sm"
          onClick={onRetry}
        >
          Retry
        </button>
      )}
    </div>
  )
}
