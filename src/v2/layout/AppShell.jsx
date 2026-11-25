import { createPortal } from 'react-dom'
import { useEffect, useState } from 'react'
import BottomNavigation from './BottomNavigation'

function readVisualViewport() {
  const viewport = window.visualViewport
  return {
    height: Math.round(viewport?.height || window.innerHeight),
    offsetTop: Math.round(viewport?.offsetTop || 0),
  }
}

export default function AppShell({
  page,
  slideDirection,
  studyTheme,
  isHostAccount,
  navigateTo,
  showStudyReminder,
  children,
}) {
  const [viewport, setViewport] = useState(() =>
    typeof window === 'undefined' ? { height: 0, offsetTop: 0 } : readVisualViewport()
  )

  useEffect(() => {
    const updateViewport = () => {
      const next = readVisualViewport()
      setViewport((current) =>
        current.height === next.height && current.offsetTop === next.offsetTop
          ? current
          : next
      )
    }

    const visualViewport = window.visualViewport
    updateViewport()
    visualViewport?.addEventListener('resize', updateViewport)
    visualViewport?.addEventListener('scroll', updateViewport)
    window.addEventListener('resize', updateViewport)

    return () => {
      visualViewport?.removeEventListener('resize', updateViewport)
      visualViewport?.removeEventListener('scroll', updateViewport)
      window.removeEventListener('resize', updateViewport)
    }
  }, [])

  useEffect(() => {
    const isAIPage = page === 'ai'
    document.body.classList.toggle('studyai-ai-screen', isAIPage)
    return () => document.body.classList.remove('studyai-ai-screen')
  }, [page])

  const viewportStyle = {
    '--studyai-visual-viewport-height': `${viewport.height || '100dvh'}${viewport.height ? 'px' : ''}`,
    '--studyai-visual-viewport-offset-top': `${viewport.offsetTop}px`,
  }

  return (
    <>
      <div
        className={`app v2-app-shell ${studyTheme === 'dark' ? 'study-dark-mode ' : ''}${isHostAccount ? 'host-mode ' : ''}${page === 'ai' ? 'ai-page' : page === 'home' ? 'home-page' : 'page-shell'}`}
        style={viewportStyle}
        data-studyai-screen={page}
      >
        <div key={page} className={`page-transition slide-${slideDirection}`}>
          {children}
        </div>
      </div>

      {createPortal(
        <BottomNavigation
          page={page}
          navigateTo={navigateTo}
          showStudyReminder={showStudyReminder}
          isHostAccount={isHostAccount}
          studyTheme={studyTheme}
        />,
        document.body
      )}
    </>
  )
}
