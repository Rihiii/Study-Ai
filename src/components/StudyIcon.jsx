const iconPaths = {
  pencil: <><path d="m5 19 3.8-.8L19 8a2.1 2.1 0 0 0-3-3L5.8 15.2 5 19Z"/><path d="m14.8 6.2 3 3"/><path d="M4 21h16"/></>,
  clipboard: <><rect x="5" y="5" width="14" height="16" rx="2.2"/><path d="M9 5.5V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5"/><path d="m8.5 12 1.6 1.6 3.4-3.4M8.5 17h7"/></>,
  brain: <><path d="M12 4.2a3.1 3.1 0 0 0-5.9 1.2 3.2 3.2 0 0 0-2.2 5.3 3.4 3.4 0 0 0 2.4 5.8A3.1 3.1 0 0 0 12 18.8Z"/><path d="M12 4.2a3.1 3.1 0 0 1 5.9 1.2 3.2 3.2 0 0 1 2.2 5.3 3.4 3.4 0 0 1-2.4 5.8 3.1 3.1 0 0 1-5.7 2.3Z"/><path d="M8 8.5c1.8 0 2.4 1.2 2.4 2.4M16 8.5c-1.8 0-2.4 1.2-2.4 2.4M8.2 15c1.4-.2 2.2-.9 2.2-2M15.8 15c-1.4-.2-2.2-.9-2.2-2"/></>,
  book: <><path d="M3 5.5c3.4-1.4 6.4-.9 9 1.2v13c-2.6-2.1-5.6-2.6-9-1.2v-13Z"/><path d="M21 5.5c-3.4-1.4-6.4-.9-9 1.2v13c2.6-2.1 5.6-2.6 9-1.2v-13Z"/><path d="M6 9h3M6 12h3M15 9h3M15 12h3"/></>,
  chart: <><path d="M4 19V11h4v8M10 19V6h4v13M16 19V3h4v16"/><path d="m4 8 5-4 4 1 6-3"/></>,
  books: <><path d="M4 5.5 17.5 3l1 4.2L5 10Z"/><path d="m5 11 13.5-2.5 1 4.2L6 15Z"/><path d="m6 16 12.5-2.2 1 4.2L7 20Z"/><path d="M4 5.5v4.2M5 11v4M6 16v4"/></>,
  ai: <><path d="M12 3.2a2.2 2.2 0 0 1 2.2 2.2v.4h.4a2.2 2.2 0 0 1 0 4.4h-.4v.4a2.2 2.2 0 0 1-4.4 0v-.4h-.4a2.2 2.2 0 0 1 0-4.4h.4v-.4A2.2 2.2 0 0 1 12 3.2Z"/><path d="M5 14h14a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H9l-4 2v-4a2 2 0 0 1-2-2v-0a2 2 0 0 1 2-2Z"/><path d="M9 17h.01M12 17h.01M15 17h.01"/></>,
  sparkle: <><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z"/><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15ZM5 2l.7 1.8L7.5 4.5l-1.8.7L5 7l-.7-1.8-1.8-.7 1.8-.7L5 2Z"/></>,
  report: <><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 12h8M8 16h3"/><path d="m13 17 1.5 1.5L18 15"/></>,
  sprout: <><path d="M12 21v-9"/><path d="M12 13C5 13 4 8 4 5c5 0 8 2 8 8Z"/><path d="M12 11c0-5 3-8 8-8 0 4-1 9-8 10"/></>,
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1V10Z"/></>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
}
export default function StudyIcon({ name, variant = 'menu' }) {
  return (
    <svg className={`study-icon study-icon--${variant}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`study-icon-gradient-${name}-${variant}`} x1="0" y1="12" x2="24" y2="12" gradientUnits="userSpaceOnUse">
          {variant !== 'nav' && <>
            <stop stopColor="#8CF8BD"/><stop offset=".48" stopColor="#20B875"/><stop offset="1" stopColor="#08764D"/>
          </>}
          {variant === 'nav' && <>
            <stop offset="0" stopColor="#ff334f"/>
            <stop offset=".16" stopColor="#ff8a24"/>
            <stop offset=".32" stopColor="#ffe23b"/>
            <stop offset=".48" stopColor="#35cf78"/>
            <stop offset=".64" stopColor="#20c7df"/>
            <stop offset=".80" stopColor="#4267f5"/>
            <stop offset=".92" stopColor="#a94de8"/>
            <stop offset="1" stopColor="#ff4fa3"/>
          </>}
        </linearGradient>
        <filter id={`study-icon-glow-${name}-${variant}`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="1.2" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <circle className="study-icon-orbit" cx="12" cy="12" r="10.3"/>
      <g stroke={`url(#study-icon-gradient-${name}-${variant})`} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" filter={`url(#study-icon-glow-${name}-${variant})`}>
        {iconPaths[name] || iconPaths.sparkle}
      </g>
    </svg>
  )
}
