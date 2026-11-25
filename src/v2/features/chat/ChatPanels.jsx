import ChatRobotIcon from './ChatRobotIcon'

export function ChatHeader({ onBack, isHistoryOpen, onToggleHistory }) {
  return (
<header className="chat-header">
        <button
          onClick={onBack}
          className="chat-back"
          type="button"
        >
          ‹
        </button>

        <div className="chat-avatar">
          <ChatRobotIcon />
        </div>

        <div className="chat-header-info">
          <strong>StudyAI</strong>
          <span>
            あなた専用の学習アシスタント
          </span>
        </div>

        <button
          type="button"
          className={`chat-history-toggle${isHistoryOpen ? ' is-open' : ''}`}
          onClick={onToggleHistory}
          aria-label="チャット履歴を開く"
          aria-expanded={isHistoryOpen}
          aria-controls="studyai-chat-history-panel"
          title="チャット履歴"
        >
          <span className="chat-history-toggle-icon" aria-hidden="true">☷</span>
          <span>履歴</span>
        </button>
      </header>
  )
}

export function ChatHistoryPanel({
  isHistoryOpen,
  onCloseHistory,
  chatSessions,
  currentSessionId,
  onStartNewChat,
  onOpenSession,
  formatDate,
}) {
  return (
    <>
      <button
        type="button"
        className={`chat-history-backdrop${isHistoryOpen ? ' is-visible' : ''}`}
        onClick={onCloseHistory}
        aria-label="チャット履歴を閉じる"
        tabIndex={isHistoryOpen ? 0 : -1}
      />

      <aside
        id="studyai-chat-history-panel"
        className={`chat-history-panel${isHistoryOpen ? ' is-open' : ''}`}
        aria-hidden={!isHistoryOpen}
      >
        <div className="chat-history-panel-header">
          <div>
            <strong>チャット履歴</strong>
            <span>過去の会話に戻れます</span>
          </div>
          <button type="button" onClick={onCloseHistory} aria-label="閉じる">×</button>
        </div>

        <button
          type="button"
          className="chat-history-new-button"
          onClick={onStartNewChat}
        >
          <span aria-hidden="true">＋</span>
          新しいチャット
        </button>

        <div className="chat-history-list">
          {chatSessions.length === 0 ? (
            <div className="chat-history-empty">
              <span aria-hidden="true">💬</span>
              <strong>まだ履歴はありません</strong>
              <p>会話を始めると、ここに保存されます。</p>
            </div>
          ) : (
            chatSessions.map((session) => (
              <button
                type="button"
                key={session.id}
                className={`chat-history-item${session.id === currentSessionId ? ' is-current' : ''}`}
                onClick={() => onOpenSession(session)}
              >
                <span className="chat-history-item-icon" aria-hidden="true">◌</span>
                <span className="chat-history-item-copy">
                  <strong>{session.title || '新しいチャット'}</strong>
                  <small>{session.messages?.filter((item) => item.role === 'user').length || 0}件のメッセージ</small>
                </span>
                <time>{formatDate(session.updatedAt)}</time>
              </button>
            ))
          )}
        </div>
      </aside>
    </>
  )
}
