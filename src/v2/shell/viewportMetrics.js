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

  return {
    height: Math.round(height),
    offsetTop: Math.round(offsetTop),
  }
}
