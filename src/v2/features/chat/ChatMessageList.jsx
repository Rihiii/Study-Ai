import ChatRobotIcon from './ChatRobotIcon'
import MathText from '../../../components/MathText'
import QuestionCard from './QuestionCard'

export default function ChatMessageList({
  chatMessagesRef,
  bottomRef,
  isLoadingMessages,
  isLoadingMemory,
  messages,
  getQuestionKey,
  userId,
  onStudyRecordSaved,
  onLearningResultSaved,
  onQuestionAnswered,
  onEnsureQuestionSaved,
  onAnswerSaved,
  isSending,
  thinkingStatus,
  thinkingFile,
}) {
  return (
<section ref={chatMessagesRef} className="chat-messages">
        {isLoadingMessages && (
          <p className="chat-loading">
            過去の会話を読み込んでいるよ... 🌱
          </p>
        )}

        {isLoadingMemory && (
          <p className="chat-loading">
            長期記憶を読み込んでいるよ... 🌱
          </p>
        )}

        {messages.map((message, index) => (
          <div
            key={message.id || `message-${index}`}
            className={`chat-message ${message.role}`}
          >
            {message.role === 'ai' && (
              <div className="chat-small-avatar"><ChatRobotIcon /></div>
            )}

            <div className="chat-bubble">
              {message.imageDataUrl && <img className="chat-attached-image" src={message.imageDataUrl} alt="添付された写真" loading="lazy" />}
              <MathText text={message.text} />

              {message.type === 'questions' && (
                <div className="ai-question-list">
                  {message.questions.map(
                    (question, questionIndex) => (
                      <QuestionCard
                        key={`${message.id || index}-${getQuestionKey(question, questionIndex)}-${questionIndex}`}
                        question={question}
                        index={questionIndex}
                        userId={userId}
                        onStudyRecordSaved={
                          onStudyRecordSaved
                        }
                        onLearningResultSaved={
                          saveLearningMemory
                        }
                        onQuestionAnswered={
                          setLatestAnsweredQuestion
                        }
                        onEnsureQuestionSaved={onEnsureQuestionSaved}
                        onAnswerSaved={onAnswerSaved}
                      />
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {isSending && (
          <div className="chat-message ai chat-thinking-message">
            <div className="chat-small-avatar"><ChatRobotIcon /></div>
            <div className="chat-bubble chat-thinking-bubble" aria-live="polite">
              <div className="chat-thinking-title">
                {thinkingStatus || '考えています…'}
                <span className="chat-thinking-dots" aria-hidden="true">
                  <i /> <i /> <i />
                </span>
              </div>
              <div className="chat-thinking-file">
                使用中の処理：{thinkingFile || 'ChatAI.jsx'}
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />

      </section>
  )
}
