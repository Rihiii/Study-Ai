export function normalizeViewportMetrics(visualViewport, fallbackHeight) {
  const measuredHeight = Number(visualViewport?.height)
  const fallback = Number(fallbackHeight)
  const height = Number.isFinite(measuredHeight) && measuredHeight > 0
    ? measuredHeight
    : Number.isFinite(fallback) && fallback > 0
      ? fallback
      : 0

  const measuredOffsetTop = Number(visualViewport?.offsetTop)
  const offsetTop = Number.isFinite(measuredOffsetTop) ? measuredOffsetTop : 0

  return { height, offsetTop }
}

export function applyViewportMetrics(element, metrics) {
  if (!element?.style?.setProperty) return

  element.style.setProperty(
    '--studyai-v2-visual-viewport-height',
    `${metrics.height}px`,
  )
  element.style.setProperty(
    '--studyai-v2-visual-viewport-offset-top',
    `${metrics.offsetTop}px`,
  )
}
