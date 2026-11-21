import React from 'react'

// Gemini may return a mixture of LaTeX commands, Unicode mathematical
// alphabets, and ordinary text. Normalize the common notation before parsing.
const MATH_EXPRESSION_PATTERN =
  /(?:\\\\(?:d?frac)\\s*\\{[^{}]+\\}\\s*\\{[^{}]+\\}|[0-9]+[A-Za-z𝑎-𝑧][23]|[A-Za-z0-9𝑎-𝑧α-ωΑ-Ω]+(?:\\s*[=+\\-×÷*/^²³≠≤≥<>′']\\s*[A-Za-z0-9𝑎-𝑧α-ωΑ-Ω(){}²³√⁄]+)+)/gu

const LATEX_REPLACEMENTS = [
  [/\\times\b/g, '×'],
  [/\\cdot\b/g, '·'],
  [/\\div\b/g, '÷'],
  [/\\pm\b/g, '±'],
  [/\\neq\b/g, '≠'],
  [/\\leq\b|\\le\b/g, '≤'],
  [/\\geq\b|\\ge\b/g, '≥'],
  [/\\rightarrow\b|\\to\b/g, '→'],
  [/\\leftarrow\b/g, '←'],
  [/\\pi\b/g, 'π'],
  [/\\infty\b/g, '∞'],
  [/\\alpha\b/g, 'α'],
  [/\\beta\b/g, 'β'],
  [/\\gamma\b/g, 'γ'],
  [/\\delta\b/g, 'δ'],
  [/\\epsilon\b/g, 'ε'],
  [/\\theta\b/g, 'θ'],
  [/\\lambda\b/g, 'λ'],
  [/\\mu\b/g, 'μ'],
  [/\\rho\b/g, 'ρ'],
  [/\\sigma\b/g, 'σ'],
  [/\\phi\b/g, 'φ'],
  [/\\omega\b/g, 'ω'],
  [/\\Delta\b/g, 'Δ'],
  [/\\Gamma\b/g, 'Γ'],
  [/\\Theta\b/g, 'Θ'],
  [/\\Lambda\b/g, 'Λ'],
  [/\\Sigma\b/g, 'Σ'],
  [/\\Omega\b/g, 'Ω'],
  [/\\sqrt\s*\{([^{}]+)\}/g, '√($1)'],
  [/\\left\b|\\right\b/g, ''],
  [/\\,/g, ' '],
  [/\\;/g, ' '],
  [/\\quad\b|\\qquad\b/g, '  '],
  [/\\text\s*\{([^{}]*)\}/g, '$1'],
  [/\\mathrm\s*\{([^{}]*)\}/g, '$1'],
  [/\\mathbf\s*\{([^{}]*)\}/g, '$1'],
]

const ITALIC_VARIABLES = {
  a: '𝑎', b: '𝑏', c: '𝑐', d: '𝑑', e: '𝑒',
  f: '𝑓', g: '𝑔', h: 'ℎ', i: '𝑖', j: '𝑗',
  k: '𝑘', l: '𝑙', m: '𝑚', n: '𝑛', o: '𝑜',
  p: '𝑝', q: '𝑞', r: '𝑟', s: '𝑠', t: '𝑡',
  u: '𝑢', v: '𝑣', w: '𝑤', x: '𝑥', y: '𝑦', z: '𝑧',
}

function normalizeLatex(value) {
  let result = String(value ?? '')

  for (const [pattern, replacement] of LATEX_REPLACEMENTS) {
    result = result.replace(pattern, replacement)
  }

  result = result.replace(/([A-Za-z𝑎-𝑧])([23])(?=\s|[+\-=),.;]|$)/gu, '$1^$2')

  return result
}

function renderMathContent(value, keyPrefix = 'math') {
  const normalized = normalizeLatex(value)
  const fractionPattern = /\\(?:d?frac)\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g
  const parts = []
  let lastIndex = 0
  let fractionMatch

  while ((fractionMatch = fractionPattern.exec(normalized)) !== null) {
    if (fractionMatch.index > lastIndex) {
      parts.push(...renderMathTokens(normalized.slice(lastIndex, fractionMatch.index), keyPrefix + '-before-' + fractionMatch.index))
    }
    parts.push(
      <span className="study-math-fraction" key={keyPrefix + '-fraction-' + fractionMatch.index}>
        <span className="study-math-fraction-numerator">{renderMathTokens(fractionMatch[1], keyPrefix + '-num-' + fractionMatch.index)}</span>
        <span className="study-math-fraction-denominator">{renderMathTokens(fractionMatch[2], keyPrefix + '-den-' + fractionMatch.index)}</span>
      </span>
    )
    lastIndex = fractionMatch.index + fractionMatch[0].length
  }

  if (lastIndex > 0) {
    if (lastIndex < normalized.length) {
      parts.push(...renderMathTokens(normalized.slice(lastIndex), keyPrefix + '-after'))
    }
    return parts
  }

  return renderMathTokens(normalized, keyPrefix)
}

function renderMathTokens(normalized, keyPrefix) {
  const tokens = normalized.split(/(\^\{[^{}]*\}|\^[A-Za-z0-9]+|_\{[^{}]*\}|_[A-Za-z0-9]+)/g)

  return tokens.map((token, index) => {
    const superscript = token.match(/^\^(?:\{([^{}]*)\}|([A-Za-z0-9]+))$/)
    if (superscript) {
      return <sup key={keyPrefix + '-sup-' + index}>{superscript[1] ?? superscript[2]}</sup>
    }

    const subscript = token.match(/^_(?:\{([^{}]*)\}|([A-Za-z0-9]+))$/)
    if (subscript) {
      return <sub key={keyPrefix + '-sub-' + index}>{subscript[1] ?? subscript[2]}</sub>
    }

    return [...token].map((character, characterIndex) => (
      <span
        key={keyPrefix + '-' + index + '-' + characterIndex}
        className={ITALIC_VARIABLES[character] ? 'study-math-variable' : undefined}
      >
        {ITALIC_VARIABLES[character] || character}
      </span>
    ))
  })
}

function MathExpression({ value }) {
  return (
    <span className="study-math-expression">
      {renderMathContent(value)}
    </span>
  )
}

function renderPlainText(value, keyPrefix) {
  const normalized = normalizeLatex(value)
  const pieces = []
  const expressionPattern = new RegExp(MATH_EXPRESSION_PATTERN.source, 'gu')
  let lastIndex = 0
  let match

  while ((match = expressionPattern.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      pieces.push(normalized.slice(lastIndex, match.index))
    }

    pieces.push(
      <MathExpression
        key={keyPrefix + '-auto-' + match.index}
        value={match[0]}
      />
    )
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < normalized.length || pieces.length === 0) {
    pieces.push(normalized.slice(lastIndex))
  }

  return pieces
}

function renderLine(line, lineIndex) {
  const delimiterPattern = /(\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/g
  const pieces = []
  let lastIndex = 0
  let match

  while ((match = delimiterPattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      pieces.push(...renderPlainText(line.slice(lastIndex, match.index), 'line-' + lineIndex))
    }

    const token = match[0]
    let formula = token

    if (token.startsWith('$$')) formula = token.slice(2, -2)
    else if (token.startsWith('$')) formula = token.slice(1, -1)
    else if (token.startsWith('\\(')) formula = token.slice(2, -2)
    else if (token.startsWith('\\[')) formula = token.slice(2, -2)

    pieces.push(
      <MathExpression
        key={'delimited-math-' + lineIndex + '-' + match.index}
        value={formula}
      />
    )
    lastIndex = match.index + token.length
  }

  if (lastIndex < line.length || pieces.length === 0) {
    pieces.push(...renderPlainText(line.slice(lastIndex), 'line-' + lineIndex + '-tail'))
  }

  return pieces
}

export default function MathText({ text = '' }) {
  const lines = String(text ?? '').split(/\\n|\r?\n/)

  return (
    <span className="study-math-text">
      {lines.map((line, lineIndex) => (
        <React.Fragment key={lineIndex}>
          {lineIndex > 0 && <br />}
          {renderLine(line, lineIndex)}
        </React.Fragment>
      ))}
    </span>
  )
}
