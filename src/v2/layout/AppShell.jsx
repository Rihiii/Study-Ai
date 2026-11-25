import { createPortal } from 'react-dom'
import { useEffect, useState } from 'react'
import BottomNavigation from './BottomNavigation'
import { normalizeViewportMetrics } from '../shell/viewportMetrics.js'

function readVisualViewport() {
  return normalizeViewportMetrics(window.visualViewport, window.innerHeight)
}

export default function AppShell({
  page,
  slideDirection,
  studyTheme,
  isHostAccount,
  navigateTo,
  showStudyReminder,
  showNavigation = true,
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
    visualViewport?.addEventListener('resize', updateViewport)
    visualViewport?.addEventListener('scroll', updateViewport)
    window.addEventListener('resize', updateViewport)
    window.addEventListener('orientationchange', updateViewport)

    return () => {
      visualViewport?.removeEventListener('resize', updateViewport)
      visualViewport?.removeEventListener('scroll', updateViewport)
      window.removeEventListener('resize', updateViewport)
      window.removeEventListener('orientationchange', updateViewport)
    }
  }, [])

  useEffect(() => {
    const isAIPage = page === 'ai'
    document.documentElement.classList.toggle('studyai-ai-screen', isAIPage)
    document.body.classList.toggle('studyai-ai-screen', isAIPage)
    return () => {
      document.documentElement.classList.remove('studyai-ai-screen')
      document.body.classList.remove('studyai-ai-screen')
    }
  }, [page])

  const viewportStyle = {
    '--studyai-visual-viewport-height': `${viewport.height || '100dvh'}${viewport.height ? 'px' : ''}`,
    '--studyai-visual-viewport-offset-top': `${viewport.offsetTop}px`,
  }

  return (
    <>
      <div
        className={`app v2-app-shell ${showNavigation ? '' : 'v2-no-navigation '}${studyTheme === 'dark' ? 'study-dark-mode ' : ''}${isHostAccount ? 'host-mode ' : ''}${page === 'ai' ? 'ai-page' : page === 'home' ? 'home-page' : 'page-shell'}`}
        style={viewportStyle}
        data-studyai-screen={page}
      >
        <div key={page} className={`page-transition slide-${slideDirection}`}>
          {children}
        </div>
      </div>

      {showNavigation ? createPortal(
        <BottomNavigation
          key={page}
          page={page}
          navigateTo={navigateTo}
          showStudyReminder={showStudyReminder}
          isHostAccount={isHostAccount}
          studyTheme={studyTheme}
        />,
        document.body
      ) : null}
    </>
  )
}
