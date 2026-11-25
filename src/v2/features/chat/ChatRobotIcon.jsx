export default function ChatRobotIcon() {
  return (
    <svg className="chat-robot-icon" viewBox="0 0 64 64" role="img" aria-label="StudyAIロボット">
      <defs>
        <linearGradient id="chatRobotShell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d9d2" />
        </linearGradient>
        <linearGradient id="chatRobotGreen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8cf6bb" />
          <stop offset="1" stopColor="#079653" />
        </linearGradient>
      </defs>
      <path d="M17 23 31 14l18 9-16 8z" fill="#173f32" stroke="#58d995" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="m31 14 18 9-5 3-18-9z" fill="#315e4b"/>
      <path d="M30 17 43 9l12 6-13 8z" fill="#12382d" stroke="#6be5a2" strokeWidth="1.5"/>
      <path d="m43 9 12 6-3 2-12-6z" fill="#6be5a2"/>
      <path d="M49 16v10" stroke="#42c982" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M17 29c0-7 6-12 15-12h3c9 0 15 5 15 12v13c0 8-6 13-15 13h-3c-9 0-15-5-15-13z" fill="url(#chatRobotShell)" stroke="#7aab94" strokeWidth="1.6"/>
      <path d="M22 32c0-5 4-8 10-8h4c6 0 10 3 10 8v8c0 5-4 8-10 8h-4c-6 0-10-3-10-8z" fill="#102f2b" stroke="#4fdc9a" strokeWidth="1.5"/>
      <path d="M28 36q3-4 6 0M38 36q3-4 6 0" fill="none" stroke="#8effc3" strokeWidth="2.6" strokeLinecap="round"/>
      <path d="M12 32c0-5 2-8 6-8M52 24c4 0 6 3 6 8" fill="none" stroke="url(#chatRobotGreen)" strokeWidth="3.5" strokeLinecap="round"/>
      <circle cx="13" cy="34" r="3.5" fill="#e8fff2" stroke="#18a967" strokeWidth="2"/>
      <circle cx="55" cy="34" r="3.5" fill="#e8fff2" stroke="#18a967" strokeWidth="2"/>
      <path d="M23 53 18 59h28l-5-6" fill="#e7f5ed" stroke="#72a88b" strokeWidth="1.3" strokeLinejoin="round"/>
      <path d="M21 55 32 50l11 5-11 7z" fill="#075f3b" stroke="#63e5a0" strokeWidth="1.4" strokeLinejoin="round"/>
      <path d="m32 50 11 5-11 7z" fill="#16a765"/>
      <path d="m8 14 1.4 3.6L13 19l-3.6 1.4L8 24l-1.4-3.6L3 19l3.6-1.4zM55 43l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#4bdc98"/>
    </svg>
  )
}