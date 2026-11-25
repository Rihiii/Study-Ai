import BottomNavigation from './BottomNavigation.jsx'

export default function AppShell({
  children,
  activePage,
  onNavigate,
  isDark = false,
  hasIncompleteStudy = false,
}) {
  return (
    <div className={'v3-app-shell' + (isDark ? ' is-dark' : '')}>
      <main className="v3-page-viewport">
        {children}
      </main>
      <div className="v3-navigation-safe-area">
        <BottomNavigation
          activePage={activePage}
          onNavigate={onNavigate}
          isDark={isDark}
          hasIncompleteStudy={hasIncompleteStudy}
        />
      </div>
    </div>
  )
}
