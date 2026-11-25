import { useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'

const TABS = [
  { id: 'home', label: 'ホーム', icon: 'home' },
  { id: 'list', label: '問題', icon: 'book' },
  { id: 'study', label: '暗記', icon: 'brain' },
  { id: 'weak', label: '苦手', icon: 'chart' },
  { id: 'ai', label: 'AIチャット', icon: 'sparkles' },
]

export default function BottomNavigation({
  activePage,
  onNavigate,
  isDark = false,
  hasIncompleteStudy = false,
}) {
  const navRef = useRef(null)
  const pointerRef = useRef(null)
  const suppressClickRef = useRef(false)
  const [previewPage, setPreviewPage] = useState(activePage)
  const [isPressed, setIsPressed] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const selectedPage = isDragging ? previewPage : activePage
  const selectedIndex = TABS.findIndex((tab) => tab.id === selectedPage)

  const findPageAt = (clientX) => {
    const nav = navRef.current
    if (!nav) return null
    const buttons = Array.from(nav.querySelectorAll('[data-v3-tab]'))
    if (!buttons.length) return null

    let closest = null
    let closestDistance = Number.POSITIVE_INFINITY
    buttons.forEach((button) => {
      const rect = button.getBoundingClientRect()
      const center = rect.left + rect.width / 2
      const distance = Math.abs(clientX - center)
      if (distance < closestDistance) {
        closestDistance = distance
        closest = button.dataset.v3Tab
      }
    })
    return closest
  }

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    pointerRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
    }
    setPreviewPage(activePage)
    setIsPressed(true)
  }

  const handlePointerMove = (event) => {
    const pointer = pointerRef.current
    if (!pointer || pointer.id !== event.pointerId) return

    const deltaX = event.clientX - pointer.startX
    const deltaY = event.clientY - pointer.startY
    if (
      !pointer.dragging &&
      Math.abs(deltaX) >= 8 &&
      Math.abs(deltaX) > Math.abs(deltaY) * 1.25
    ) {
      pointer.dragging = true
      setIsDragging(true)
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // Pointer capture is optional on embedded browsers.
      }
    }

    if (pointer.dragging) {
      const nextPage = findPageAt(event.clientX)
      if (nextPage) setPreviewPage(nextPage)
    }
  }

  const finishPointer = (event) => {
    const pointer = pointerRef.current
    if (!pointer || pointer.id !== event.pointerId) return

    if (pointer.dragging) {
      suppressClickRef.current = true
      const nextPage = findPageAt(event.clientX) || previewPage
      if (nextPage && nextPage !== activePage) onNavigate(nextPage)
    }

    pointerRef.current = null
    setIsDragging(false)
    setIsPressed(false)
  }

  const handleClickCapture = (event) => {
    if (!suppressClickRef.current) return
    suppressClickRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <nav
      ref={navRef}
      className={
        'v3-bottom-nav' +
        (isDark ? ' is-dark' : '') +
        (isPressed ? ' is-pressed' : '') +
        (isDragging ? ' is-dragging' : '')
      }
      aria-label="メインナビゲーション"
      style={{ '--v3-active-offset': (Math.max(0, selectedIndex) * 100) + '%' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      onClickCapture={handleClickCapture}
    >
      {selectedIndex >= 0 && (
        <span className="v3-nav-indicator" aria-hidden="true" />
      )}
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          data-v3-tab={tab.id}
          className={'v3-nav-button' + (activePage === tab.id ? ' is-active' : '')}
          aria-current={activePage === tab.id ? 'page' : undefined}
          onClick={() => onNavigate(tab.id)}
        >
          <span className="v3-nav-icon-wrap">
            <Icon name={tab.icon} />
            {tab.id === 'study' && hasIncompleteStudy && (
              <span className="v3-study-reminder" aria-label="続きがあります" />
            )}
          </span>
          <span className="v3-nav-label">{tab.label}</span>
        </button>
      ))}
    </nav>
  )
}
