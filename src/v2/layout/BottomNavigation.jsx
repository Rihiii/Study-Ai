import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import StudyIcon from '../../components/StudyIcon'

export default function BottomNavigation({ page, navigateTo, showStudyReminder = false, isHostAccount = false, studyTheme = 'light' }) {
  const tabs = [
    { id: 'home', icon: 'home', label: 'ホーム' },
    { id: 'list', icon: 'books', label: '問題' },
    { id: 'study', icon: 'brain', label: '暗記' },
    { id: 'weak', icon: 'chart', label: '苦手' },
    { id: 'ai', icon: 'sparkle', label: 'AIチャット' },
  ]
  const navRef = useRef(null)
  const glassRef = useRef(null)
  const pointerRef = useRef(null)
  const pointerStartRef = useRef(null)
  const draggingRef = useRef(false)
  const suppressClickRef = useRef(false)
  const [isDragging, setIsDragging] = useState(false)
  const [isPressed, setIsPressed] = useState(false)
  const activeIndex = tabs.findIndex((tab) => tab.id === page)

  const [isAutoHidden, setIsAutoHidden] = useState(false)

  // AIチャット画面だけでナビゲーションを自動収納する。
  // ナビゲーションはdocument.bodyへPortal描画されるため、
  // CSS側では#rootを前提にせずbody直下を対象にする。
  useEffect(() => {
    if (page !== 'ai') {
      setIsAutoHidden(false)
      return undefined
    }

    let idleTimer = null
    let touchStart = null
    let previousTapAt = 0

    const hideNavigation = () => setIsAutoHidden(true)
    const showNavigation = () => setIsAutoHidden(false)

    const scheduleAutoHide = () => {
      if (idleTimer) window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(hideNavigation, 4500)
    }

    const handlePointerDown = (event) => {
      if (event.target?.closest?.('.chat-input-area')) {
        if (idleTimer) window.clearTimeout(idleTimer)
        hideNavigation()
        return
      }

      if (!event.target?.closest?.('.v2-bottom-nav')) {
        scheduleAutoHide()
      }
    }

    const handleKeyDown = () => scheduleAutoHide()

    // 下方向スワイプでもAIナビを収納する。ナビ自体のドラッグ操作は除外する。
    // 短いタップの判定は従来どおり画面下部のダブルタップ再表示に利用する。
    const handleTouchStart = (event) => {
      const touch = event.touches?.[0]
      if (!touch) return
      const viewportHeight = window.visualViewport?.height || window.innerHeight
      const isBottomArea = touch.clientY >= viewportHeight - 90
      touchStart = {
        x: touch.clientX,
        y: touch.clientY,
        startedAt: Date.now(),
        isBottomArea,
        startedOnNav: Boolean(event.target?.closest?.('.v2-bottom-nav')),
      }
    }

    const handleTouchEnd = (event) => {
      if (!touchStart) return
      const touch = event.changedTouches?.[0]
      const start = touchStart
      touchStart = null
      if (!touch) return

      const deltaX = touch.clientX - start.x
      const deltaY = touch.clientY - start.y
      const moved = Math.hypot(deltaX, deltaY)
      const elapsed = Date.now() - start.startedAt

      // 少し下になぞるだけでも収納する。横方向のタブ切替ドラッグは除外する。
      // ナビゲーションバー上からの下スワイプも収納ジェスチャーとして受け付ける。
      if (
        deltaY >= 20 &&
        deltaY > Math.abs(deltaX) &&
        elapsed <= 1200
      ) {
        previousTapAt = 0
        if (idleTimer) window.clearTimeout(idleTimer)
        hideNavigation()
        return
      }

      // ダブルタップ再表示は、画面下部での短いタップだけを対象にする。
      if (!start.isBottomArea || moved > 14 || elapsed > 350) return

      const now = Date.now()
      if (now - previousTapAt <= 360) {
        previousTapAt = 0
        showNavigation()
        scheduleAutoHide()
      } else {
        previousTapAt = now
      }
    }

    const handleTouchCancel = () => {
      touchStart = null
      previousTapAt = 0
    }

    document.addEventListener('pointerdown', handlePointerDown, true)
    document.addEventListener('keydown', handleKeyDown, true)
    window.addEventListener('touchstart', handleTouchStart, { passive: true })
    window.addEventListener('touchend', handleTouchEnd, { passive: true })
    window.addEventListener('touchcancel', handleTouchCancel, { passive: true })

    scheduleAutoHide()

    return () => {
      if (idleTimer) window.clearTimeout(idleTimer)
      document.removeEventListener('pointerdown', handlePointerDown, true)
      document.removeEventListener('keydown', handleKeyDown, true)
      window.removeEventListener('touchstart', handleTouchStart)
      window.removeEventListener('touchend', handleTouchEnd)
      window.removeEventListener('touchcancel', handleTouchCancel)
    }
  }, [page])


  // 実際のボタンのレイアウト位置・幅を使い、選択ガラスをぴったり重ねる。
  // 固定値から幅を推測しないため、端末幅やsafe-areaによるズレを防ぐ。
  const syncGlassToIndex = (index) => {
    const nav = navRef.current
    const glass = glassRef.current
    const items = nav?.querySelectorAll('.v2-nav-item')
    const item = items?.[index]
    if (!nav || !glass || !item) return

    glass.style.width = `${item.offsetWidth}px`
    glass.style.transform = `translate3d(${item.offsetLeft}px, 0, 0)`
  }

  useLayoutEffect(() => {
    if (draggingRef.current || isDragging || activeIndex < 0) return
    syncGlassToIndex(activeIndex)

    const handleResize = () => syncGlassToIndex(activeIndex)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [activeIndex, isDragging])

  const getPosition = (clientX) => {
    const nav = navRef.current
    const glass = glassRef.current
    const items = nav?.querySelectorAll('.v2-nav-item')
    if (!nav || !glass || !items?.length) return null

    const navRect = nav.getBoundingClientRect()
    const scaleX = nav.offsetWidth ? navRect.width / nav.offsetWidth : 1
    const localX = (clientX - navRect.left) / (scaleX || 1) - nav.clientLeft
    const firstItem = items[0]
    const lastItem = items[items.length - 1]
    if (!firstItem || !lastItem) return null

    let index = 0
    let nearestDistance = Number.POSITIVE_INFINITY
    items.forEach((item, itemIndex) => {
      const center = item.offsetLeft + item.offsetWidth / 2
      const distance = Math.abs(localX - center)
      if (distance < nearestDistance) {
        nearestDistance = distance
        index = itemIndex
      }
    })

    // 選択中のタブ自身の幅を使い、最後のタブの右端を絶対に越えない。
    const selectedItem = items[index]
    const itemWidth = selectedItem?.offsetWidth || firstItem.offsetWidth
    if (!itemWidth) return null

    const minX = firstItem.offsetLeft
    const maxX = Math.max(
      minX,
      lastItem.offsetLeft + lastItem.offsetWidth - itemWidth
    )
    const x = Math.max(minX, Math.min(maxX, localX - itemWidth / 2))
    return { x, index, itemWidth }
  }

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    pointerRef.current = event.pointerId
    pointerStartRef.current = { x: event.clientX, y: event.clientY }
    setIsPressed(true)
    draggingRef.current = false
    // 通常のタップではPointer Captureを使わない。
    // captureするとクリックがnav側へ retarget される環境があるため、
    // 横ドラッグが成立した瞬間だけcaptureして誤タップを防ぐ。
  }

  const handlePointerMove = (event) => {
    if (pointerRef.current !== event.pointerId) return
    const start = pointerStartRef.current
    if (!start) return
    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (!draggingRef.current && Math.abs(deltaX) >= 7 && Math.abs(deltaX) > Math.abs(deltaY) * 1.3) {
      draggingRef.current = true
      setIsDragging(true)
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // Pointer capture is unavailable in some embedded browsers.
      }
      const initial = getPosition(start.x)
      if (initial && glassRef.current) {
        glassRef.current.style.width = `${initial.itemWidth}px`
        glassRef.current.style.transform = `translate3d(${initial.x}px, 0, 0)`
      }
    }
    if (!draggingRef.current) return

    const position = getPosition(event.clientX)
    if (!position) return
    if (glassRef.current) {
      glassRef.current.style.width = `${position.itemWidth}px`
      glassRef.current.style.transform = `translate3d(${position.x}px, 0, 0)`
    }
    // ドラッグ中は選択インジケーターだけを追従させ、
    // ページの切り替えは指を離した finishPointer 内で確定する。
  }

  const finishPointer = (event) => {
    if (pointerRef.current !== event.pointerId) return
    if (draggingRef.current) {
      suppressClickRef.current = true
      const position = getPosition(event.clientX)
      if (position && tabs[position.index].id !== page) {
        navigateTo(tabs[position.index].id)
      }
    }
    pointerRef.current = null
    pointerStartRef.current = null
    draggingRef.current = false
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
      className={`v2-bottom-nav ${page === 'ai' ? 'v2-ai-dark-nav' : ''} ${isHostAccount ? 'v2-host-nav' : ''} ${studyTheme === 'dark' ? 'v2-dark-nav' : ''} ${page === 'ai' && isAutoHidden ? 'v2-ai-nav-auto-hidden' : ''} ${isPressed ? 'v2-is-pressed' : ''} ${isDragging ? 'v2-is-dragging' : ''}`}
      aria-label="メインナビゲーション"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      onClickCapture={handleClickCapture}
    >
      {activeIndex >= 0 && (
        <span
          ref={glassRef}
          className="v2-nav-selection-glass"
          aria-hidden="true"
        />
      )}
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`v2-nav-item ${page === tab.id ? 'active' : ''} ${tab.id === 'study' && showStudyReminder ? 'has-study-reminder' : ''}`}
          onClick={() => navigateTo(tab.id)}
          aria-current={page === tab.id ? 'page' : undefined}
        >
          <span className="v2-v2-nav-item-icon">
            <StudyIcon name={tab.icon} variant="nav" />
            {tab.id === 'study' && showStudyReminder && (
              <span className="v2-study-reminder-dot" aria-label="暗記の続きがあります" />
            )}
          </span>
          <small>{tab.label}</small>
        </button>
      ))}
    </nav>
  )
}
