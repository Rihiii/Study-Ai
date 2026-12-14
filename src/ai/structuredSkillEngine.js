/**
 * StudyAI 安全な構造化スキル検証エンジン
 *
 * 任意のJavaScriptを実行せず、許可されたJSON定義だけを解釈する。
 * 対応スキル: phrase_response
 */

const MAX_TRIGGER_COUNT = 30
const MAX_TRIGGER_LENGTH = 80
const MAX_RESPONSE_LENGTH = 1200
const MAX_TEST_CASES = 100

export function normalizeSkillText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[！!？?。、,.「」『』（）()【】]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function compact(value) {
  return normalizeSkillText(value).replace(/\s+/g, '')
}

function resultError(code, message) {
  return { valid: false, errors: [{ code, message }] }
}

/**
 * 許可する定義形式:
 * {
 *   kind: "phrase_response",
 *   triggerPhrases: ["こんにちは", "やあ"],
 *   response: "こんにちは！"
 * }
 */
export function validateSkillDefinition(definition) {
  if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
    return resultError('invalid_definition', 'スキル定義はJSONオブジェクトである必要があります。')
  }

  const allowedKeys = new Set(['kind', 'triggerPhrases', 'response'])
  const errors = Object.keys(definition)
    .filter((key) => !allowedKeys.has(key))
    .map((key) => ({
      code: 'unsupported_key',
      message: '許可されていない項目: ' + key,
    }))

  if (definition.kind !== 'phrase_response') {
    errors.push({
      code: 'unsupported_kind',
      message: '現在対応しているスキル形式は phrase_response のみです。',
    })
  }

  if (!Array.isArray(definition.triggerPhrases) ||
      definition.triggerPhrases.length < 1 ||
      definition.triggerPhrases.length > MAX_TRIGGER_COUNT) {
    errors.push({
      code: 'invalid_triggers',
      message: 'triggerPhrases は1〜' + MAX_TRIGGER_COUNT + '件の配列にしてください。',
    })
  } else {
    definition.triggerPhrases.forEach((phrase, index) => {
      if (typeof phrase !== 'string' ||
          phrase.trim().length === 0 ||
          phrase.length > MAX_TRIGGER_LENGTH) {
        errors.push({
          code: 'invalid_trigger',
          message: 'トリガー' + (index + 1) + 'は1〜' + MAX_TRIGGER_LENGTH + '文字の文字列にしてください。',
        })
      }
    })
  }

  if (typeof definition.response !== 'string' ||
      definition.response.trim().length === 0 ||
      definition.response.length > MAX_RESPONSE_LENGTH) {
    errors.push({
      code: 'invalid_response',
      message: 'response は1〜' + MAX_RESPONSE_LENGTH + '文字の文字列にしてください。',
    })
  }

  return {
    valid: errors.length === 0,
    errors,
    safety: {
      executableCode: false,
      networkAccess: false,
      dynamicEvaluation: false,
      supportedKind: 'phrase_response',
    },
  }
}

/**
 * 安全なスキル定義を評価する。コード文字列や関数は実行しない。
 */
export function evaluateStructuredSkill(definition, input) {
  const validation = validateSkillDefinition(definition)
  if (!validation.valid) {
    return { matched: false, response: null, errors: validation.errors }
  }

  const normalizedInput = compact(input)
  if (!normalizedInput) {
    return { matched: false, response: null, errors: [] }
  }

  const matchedTrigger = definition.triggerPhrases.find((phrase) => {
    const trigger = compact(phrase)
    return trigger && normalizedInput.includes(trigger)
  })

  if (!matchedTrigger) {
    return { matched: false, response: null, errors: [] }
  }

  return {
    matched: true,
    matchedTrigger,
    response: definition.response,
    errors: [],
  }
}

/**
 * テストケース形式:
 * {
 *   name?: string,
 *   input: string,
 *   expectedMatch: boolean,
 *   expectedResponseContains?: string
 * }
 */
export function runStructuredSkillTests(definition, testCases = []) {
  const validation = validateSkillDefinition(definition)
  if (!validation.valid) {
    return {
      passed: false,
      status: 'failed',
      total: 0,
      passedCount: 0,
      failedCount: 1,
      definitionValid: false,
      safety: validation.safety ?? {
        executableCode: false,
        networkAccess: false,
        dynamicEvaluation: false,
      },
      errors: validation.errors,
      results: [],
    }
  }

  if (!Array.isArray(testCases) ||
      testCases.length < 1 ||
      testCases.length > MAX_TEST_CASES) {
    return {
      passed: false,
      status: 'failed',
      total: 0,
      passedCount: 0,
      failedCount: 1,
      definitionValid: true,
      safety: validation.safety,
      errors: [{
        code: 'invalid_test_cases',
        message: 'テストケースは1〜' + MAX_TEST_CASES + '件の配列にしてください。',
      }],
      results: [],
    }
  }

  const results = testCases.map((test, index) => {
    const errors = []
    if (!test || typeof test !== 'object' || Array.isArray(test)) {
      return {
        name: 'テスト ' + (index + 1),
        passed: false,
        errors: ['テストケースがオブジェクトではありません。'],
      }
    }

    if (typeof test.input !== 'string') {
      errors.push('input は文字列である必要があります。')
    }
    if (typeof test.expectedMatch !== 'boolean') {
      errors.push('expectedMatch は true または false にしてください。')
    }

    if (errors.length) {
      return {
        name: test.name || 'テスト ' + (index + 1),
        passed: false,
        errors,
      }
    }

    const actual = evaluateStructuredSkill(definition, test.input)
    if (actual.matched !== test.expectedMatch) {
      errors.push(
        '一致判定が不一致（期待: ' + test.expectedMatch +
        ' / 実際: ' + actual.matched + '）'
      )
    }

    if (typeof test.expectedResponseContains === 'string' &&
        test.expectedResponseContains.length > 0 &&
        (!actual.matched ||
         !actual.response.includes(test.expectedResponseContains))) {
      errors.push('期待する回答文が含まれていません。')
    }

    return {
      name: test.name || 'テスト ' + (index + 1),
      input: test.input,
      matched: actual.matched,
      matchedTrigger: actual.matchedTrigger ?? null,
      passed: errors.length === 0,
      errors,
    }
  })

  const passedCount = results.filter((item) => item.passed).length
  const failedCount = results.length - passedCount

  return {
    passed: failedCount === 0,
    status: failedCount === 0 ? 'passed' : 'failed',
    total: results.length,
    passedCount,
    failedCount,
    definitionValid: true,
    safety: validation.safety,
    errors: [],
    results,
    testedAt: new Date().toISOString(),
  }
}
