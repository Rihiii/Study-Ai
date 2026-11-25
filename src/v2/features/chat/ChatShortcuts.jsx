export default function ChatShortcuts({
  isShortcutsVisible,
  onToggleShortcuts,
  isSending,
  isLoadingMessages,
  isLoadingMemory,
  sendQuickMessage,
  latestAnsweredQuestion,
}) {
  return (
<div id="studyai-chat-shortcuts" className="chat-quick-section">

        <div className="chat-quick-heading">
          <span>✨ StudyAIでできること</span>
          <button
            type="button"
            className="chat-quick-collapse-button"
            onClick={() => setIsShortcutsVisible((visible) => !visible)}
            aria-label={isShortcutsVisible ? 'ショートカットを閉じる' : 'ショートカットを開く'}
            aria-expanded={isShortcutsVisible}
            aria-controls="studyai-chat-shortcut-actions"
          >
            {isShortcutsVisible ? '⌄' : '⌃'}
          </button>
        </div>

        <div id="studyai-chat-shortcut-actions" className={`chat-quick-actions${isShortcutsVisible ? '' : ' is-hidden'}`} aria-hidden={!isShortcutsVisible}>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                'このアプリの使い方を、StudyAIの操作ガイドに沿って説明して'
              )
            }
            title="StudyAIの画面・操作方法をAIに聞く"
          >
            📘 このアプリの使い方
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '学習状況を分析して'
              )
            }
          >
            📊 学習状況
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '自分の苦手分野を教えて'
              )
            }
          >
            🎯 苦手分野
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '苦手分野の復習問題を出して'
              )
            }
          >
            🎯 苦手分野を復習
          </button>

          <button
            type="button"
            disabled={isSending || isLoadingMessages || isLoadingMemory}
            onClick={() => sendQuickMessage('AIに自分専用の確認テストを作って')}
            title="保存済み問題と学習統計から、あなた専用の確認テストを作成"
          >
            🤖 AI確認テスト
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '問題を出して'
              )
            }
          >
            📝 問題を解く
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '教科別の成績を教えて'
              )
            }
          >
            📚 教科別成績
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '数学の問題を出して'
              )
            }
          >
            🔢 数学の問題
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory
            }
            onClick={() =>
              sendQuickMessage(
                '勉強方法を提案して'
              )
            }
          >
            💡 勉強方法
          </button>

          <button
            type="button"
            disabled={
              isSending ||
              isLoadingMessages ||
              isLoadingMemory ||
              !latestAnsweredQuestion
            }
            onClick={() =>
              sendQuickMessage(
                '今解いた問題の解説をして'
              )
            }
            title={
              !latestAnsweredQuestion
                ? '問題に回答すると使えるようになるよ'
                : '直近で解いた問題の解説'
            }
          >
            📖 今解いた問題の解説
          </button>

        </div>
      </div>
  )
}
