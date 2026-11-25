export function StudyDonutChart({ title, description, segments, total, centerLabel }) {
  const segmentTotal = segments.reduce((sum, segment) => sum + segment.value, 0)
  const gradientStops = segments
    .filter((segment) => segment.value > 0 && segmentTotal > 0)
    .reduce((result, segment) => {
      const start = (result.accumulated / segmentTotal) * 100
      const accumulated = result.accumulated + segment.value
      const end = (accumulated / segmentTotal) * 100
      return {
        accumulated,
        stops: [...result.stops, `${segment.color} ${start}% ${end}%`],
      }
    }, { accumulated: 0, stops: [] }).stops
  const ringBackground = gradientStops.length > 0
    ? `conic-gradient(${gradientStops.join(', ')})`
    : '#edf3ee'

  return (
    <section className="study-donut-card">
      <div className="study-donut-heading">
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>

      <div className="study-donut-content">
        <div
          className="study-donut-visual"
          role="img"
          aria-label={`${title}: ${segments.map((segment) => `${segment.label} ${segment.value}件`).join('、')}`}
        >
          <div
            className="study-donut-ring"
            style={{ background: ringBackground }}
            aria-hidden="true"
          >
            <div className="study-donut-center">
              <strong>{total}</strong>
              <span>{centerLabel}</span>
            </div>
          </div>
        </div>

        <ul className="study-donut-legend">
          {segments.map((segment) => (
            <li key={segment.label}>
              <span
                className="study-donut-dot"
                style={{ background: segment.color }}
              />
              <span className="study-donut-legend-label">{segment.label}</span>
              <strong>{segment.value}</strong>
              <small>
                {segmentTotal > 0
                  ? `${Math.round((segment.value / segmentTotal) * 100)}%`
                  : '0%'}
              </small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function StudyResultQuestionList({ title, items, emptyText, tone = 'neutral' }) {
  return (
    <section className={`study-result-insight-card tone-${tone}`}>
      <div className="study-result-insight-heading">
        <h3>{title}</h3>
        <span>{items.length}問</span>
      </div>
      {items.length > 0 ? (
        <ul>
          {items.map((item) => (
            <li key={item.key}>
              <span className="study-result-question-number">
                Q{item.index + 1}
              </span>
              <span>{item.question.question || '問題文なし'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="study-result-empty-text">{emptyText}</p>
      )}
    </section>
  )
}
