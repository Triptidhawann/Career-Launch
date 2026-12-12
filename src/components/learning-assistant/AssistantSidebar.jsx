import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  Compass,
  Edit2,
  LayoutDashboard,
  MessageSquare,
  PanelLeftClose,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'

/**
 * Collapsible desktop sidebar / mobile drawer for conversation history, search,
 * rename, delete confirmation, and student profile summary.
 */
export function AssistantSidebar({
  roleId,
  roleTitle,
  conversations,
  groupedConversations,
  loadingConversations,
  activeSessionId,
  searchQuery,
  onSearchChange,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onCollapseDesktop,
  onCloseMobile,
  mobileDrawerOpen,
  sending,
  userDisplayName,
  userInitials,
  studentDegreeLine,
}) {
  const [editingSessionId, setEditingSessionId] = useState(null)
  const [editingTitleText, setEditingTitleText] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const renameInputRef = useRef(null)

  useEffect(() => {
    if (editingSessionId && renameInputRef.current) {
      renameInputRef.current.focus()
      renameInputRef.current.select()
    }
  }, [editingSessionId])

  const handleStartRename = (e, conv) => {
    e.stopPropagation()
    setEditingSessionId(conv.sessionId)
    setEditingTitleText(conv.title || 'New Chat')
    setConfirmDeleteId(null)
  }

  const handleSaveRename = async (sessionId) => {
    const trimmed = editingTitleText.trim()
    setEditingSessionId(null)
    if (!trimmed) return
    await onRenameConversation(sessionId, trimmed)
  }

  const handleConfirmDelete = async (sessionId) => {
    setConfirmDeleteId(null)
    await onDeleteConversation(sessionId)
  }

  const renderConversationItem = (conv) => {
    const isActive = activeSessionId === conv.sessionId
    const isEditing = editingSessionId === conv.sessionId
    const isConfirmingDelete = confirmDeleteId === conv.sessionId

    return (
      <div
        key={conv.sessionId}
        className={`cl-sidebar-item ${isActive ? 'cl-sidebar-item--active' : ''}`}
        onClick={() => !isEditing && onSelectConversation(conv.sessionId)}
        onKeyDown={(e) => {
          if (!isEditing && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            onSelectConversation(conv.sessionId)
          }
        }}
        role="button"
        tabIndex={0}
        aria-current={isActive ? 'page' : undefined}
      >
        <MessageSquare size={14} className="cl-sidebar-item__icon" />

        {isEditing ? (
          <div className="cl-sidebar-item__edit" onClick={(e) => e.stopPropagation()}>
            <input
              ref={renameInputRef}
              type="text"
              className="cl-sidebar-item__edit-input"
              value={editingTitleText}
              onChange={(e) => setEditingTitleText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveRename(conv.sessionId)
                if (e.key === 'Escape') setEditingSessionId(null)
              }}
              maxLength={100}
              aria-label="Rename conversation"
            />
            <button
              type="button"
              className="cl-sidebar-item__edit-btn"
              onClick={() => handleSaveRename(conv.sessionId)}
              title="Save title"
              aria-label="Save title"
            >
              <Check size={13} color="#16a34a" />
            </button>
            <button
              type="button"
              className="cl-sidebar-item__edit-btn"
              onClick={() => setEditingSessionId(null)}
              title="Cancel rename"
              aria-label="Cancel rename"
            >
              <X size={13} color="#dc2626" />
            </button>
          </div>
        ) : (
          <span className="cl-sidebar-item__title" title={conv.title || 'New Chat'}>
            {conv.title || 'New Chat'}
          </span>
        )}

        {!isEditing && (
          <div className="cl-sidebar-item__actions" onClick={(e) => e.stopPropagation()}>
            {isConfirmingDelete ? (
              <div className="cl-sidebar-item__confirm">
                <span className="cl-sidebar-item__confirm-text">Delete?</span>
                <button
                  type="button"
                  className="cl-sidebar-item__confirm-btn"
                  onClick={() => handleConfirmDelete(conv.sessionId)}
                  title="Confirm delete"
                  aria-label="Confirm delete conversation"
                >
                  <Check size={12} color="#dc2626" />
                </button>
                <button
                  type="button"
                  className="cl-sidebar-item__cancel-btn"
                  onClick={() => setConfirmDeleteId(null)}
                  title="Cancel delete"
                  aria-label="Cancel delete"
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className="cl-sidebar-item__action-btn"
                  onClick={(e) => handleStartRename(e, conv)}
                  title="Rename chat"
                  aria-label={`Rename ${conv.title || 'chat'}`}
                >
                  <Edit2 size={13} />
                </button>
                <button
                  type="button"
                  className="cl-sidebar-item__action-btn cl-sidebar-item__action-btn--delete"
                  onClick={(e) => {
                    e.stopPropagation()
                    setConfirmDeleteId(conv.sessionId)
                    setEditingSessionId(null)
                  }}
                  title="Delete chat"
                  aria-label={`Delete ${conv.title || 'chat'}`}
                >
                  <Trash2 size={13} />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    )
  }

  const hasAnyFiltered =
    groupedConversations.today.length > 0 ||
    groupedConversations.yesterday.length > 0 ||
    groupedConversations.last7Days.length > 0 ||
    groupedConversations.older.length > 0

  return (
    <aside
      className={`cl-sidebar ${mobileDrawerOpen ? 'cl-sidebar--mobile-open' : ''}`}
      aria-label="Conversation History Sidebar"
    >
      <div className="cl-sidebar__header">
        <Link to="/interview-preparation" className="cl-sidebar__brand">
          <span className="cl-sidebar__brand-mark">
            <Compass size={16} />
          </span>
          <span>CareerLaunch</span>
        </Link>
        <div className="cl-sidebar__header-actions">
          <button
            type="button"
            className="cl-sidebar__collapse-btn"
            onClick={onCollapseDesktop}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose size={17} />
          </button>
          <button
            type="button"
            className="cl-sidebar__mobile-close-btn"
            onClick={onCloseMobile}
            aria-label="Close sidebar drawer"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="cl-sidebar__new-chat-wrap">
        <button
          type="button"
          className="cl-sidebar__new-chat-btn"
          onClick={onNewChat}
          disabled={sending}
        >
          <Plus size={15} />
          <span>New Chat</span>
        </button>
      </div>

      <div className="cl-sidebar__search-wrap">
        <Search size={13} className="cl-sidebar__search-icon" />
        <input
          type="text"
          className="cl-sidebar__search-input"
          placeholder="Search conversations..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Search conversations"
        />
        {searchQuery && (
          <button
            type="button"
            className="cl-sidebar__search-clear"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
          >
            <X size={12} />
          </button>
        )}
      </div>

      <div className="cl-sidebar__list">
        {loadingConversations ? (
          <div className="cl-sidebar__loading">Loading conversations...</div>
        ) : conversations.length === 0 ? (
          <div className="cl-sidebar__empty">
            <Sparkles size={18} color="var(--color-terracotta)" />
            <p>No conversations yet.</p>
            <button type="button" className="cl-sidebar__empty-btn" onClick={onNewChat}>
              Start your first chat
            </button>
          </div>
        ) : (
          <>
            {groupedConversations.today.length > 0 && (
              <div className="cl-sidebar__group">
                <div className="cl-sidebar__group-title">Today</div>
                {groupedConversations.today.map(renderConversationItem)}
              </div>
            )}

            {groupedConversations.yesterday.length > 0 && (
              <div className="cl-sidebar__group">
                <div className="cl-sidebar__group-title">Yesterday</div>
                {groupedConversations.yesterday.map(renderConversationItem)}
              </div>
            )}

            {groupedConversations.last7Days.length > 0 && (
              <div className="cl-sidebar__group">
                <div className="cl-sidebar__group-title">Previous 7 Days</div>
                {groupedConversations.last7Days.map(renderConversationItem)}
              </div>
            )}

            {groupedConversations.older.length > 0 && (
              <div className="cl-sidebar__group">
                <div className="cl-sidebar__group-title">Older</div>
                {groupedConversations.older.map(renderConversationItem)}
              </div>
            )}

            {searchQuery && !hasAnyFiltered && (
              <div className="cl-sidebar__no-results">
                No conversations matching "{searchQuery}"
              </div>
            )}
          </>
        )}
      </div>

      <div className="cl-sidebar__footer">
        <div className="cl-sidebar__user">
          <div className="cl-sidebar__avatar">{userInitials}</div>
          <div className="cl-sidebar__user-details">
            <span className="cl-sidebar__user-name" title={userDisplayName}>
              {userDisplayName}
            </span>
            <span className="cl-sidebar__user-sub" title={studentDegreeLine || roleTitle}>
              {studentDegreeLine || roleTitle}
            </span>
          </div>
        </div>
        <div className="cl-sidebar__footer-links">
          <Link
            to="/dashboard"
            className="cl-sidebar__exit-btn"
            title="Student Dashboard"
            aria-label="Student Dashboard"
          >
            <LayoutDashboard size={13} />
          </Link>
          <Link
            to={`/interview-preparation/${roleId}`}
            className="cl-sidebar__exit-btn"
            title="Role Preparation Hub"
          >
            <ArrowLeft size={13} />
            <span>Prep</span>
          </Link>
        </div>
      </div>
    </aside>
  )
}
