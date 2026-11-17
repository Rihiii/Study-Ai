import React from 'react'

const MATH_EXPRESSION_PATTERN =
  /[A-Za-z0-9]+(?:\\s*[=+\\-×÷*/^²³≠≤≥<>]\\s*[A-Za-z0-9()[\\]{}²³√]+)+/g

const ITALIC_VARIABLES = {
  a: '𝑎',
  b: '𝑏',
  c: '𝑐',
  d: '𝑑',
  e: '𝑒',
  f: '𝑓',
  g: '𝑔',
  h: 'ℎ',
  i: '𝑖',
  j: '𝑗',
  k: '𝑘',
  l: '𝑙',
  m: '𝑚',
  n: '𝑛',
  o: '𝑜',
  p: '𝑝',
  q: '𝑞',
  r: '𝑟',
  s: '𝑠',
  t: '𝑡',
  u: '𝑢',
  v: '𝑣',
  w: '𝑤',
  x: '𝑥',
  y: '𝑦',
  z: '𝑧',
}

function MathExpression({ value }) {
  const parts = value.split(/(\\^[0-9]+)/g)

  return (
    <span className="study-math-expression">
      {parts.map((part, index) => {
        if (/^\\^[0-9]+$/.test(part)) {
          return (
            <sup key={index}>
              {part.slice(1)}
            </sup>
          )
        }

        return [...part].map((character, characterIndex) => (
          <span
            key={`${index}-${characterIndex}`}
            className={
              ITALIC_VARIABLES[character]
                ? 'study-math-variable'
                : undefined
            }
          >
            {ITALIC_VARIABLES[character] || character}
          </span>
        ))
      })}
    </span>
  )
}

export default function MathText({ text = '' }) {
  const lines = String(text ?? '').split('\\n')

  return (
    <span className="study-math-text">
      {lines.map((line, lineIndex) => {
        const pieces = []
        let lastIndex = 0
        const expressionPattern = new RegExp(
          MATH_EXPRESSION_PATTERN.source,
          'g'
        )
        let match

        while ((match = expressionPattern.exec(line)) !== null) {
          if (match.index > lastIndex) {
            pieces.push(line.slice(lastIndex, match.index))
          }

          pieces.push(
            <MathExpression
              key={`math-${lineIndex}-${match.index}`}
              value={match[0]}
            />
          )

          lastIndex = match.index + match[0].length
        }

        if (lastIndex < line.length || pieces.length === 0) {
          pieces.push(line.slice(lastIndex))
        }

        return (
          <React.Fragment key={lineIndex}>
            {lineIndex > 0 && <br />}
            {pieces}
          </React.Fragment>
        )
      })}
    </span>
  )
}
