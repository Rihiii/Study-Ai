/**
 * StudyAI 学習用外部知識検索
 *
 * 日本語WikipediaのMediaWiki APIを使い、独自AIの知識だけでは
 * 補いにくい学校学習用語の参考情報を取得する。
 * APIキー不要。検索に失敗してもStudyAI本体の回答は継続する。
 * Wikipediaは補助資料として扱い、教科書・学校配布資料を優先する。
 */

const API_ENDPOINT = 'https://ja.wikipedia.org/w/api.php'
const CACHE_TTL = 6 * 60 * 60 * 1000
const searchCache = new Map()

const STOP_PHRASES = [
  'について教えてください', 'について説明してください', 'について解説してください',
  'について教えて', 'について説明して', 'について解説して',
  'わかりやすく説明して', 'わかりやすく教えて', '詳しく説明して', '詳しく教えて',
  '簡単に説明して', '意味を教えて', 'とは何ですか', 'とは何', 'って何', 'とは',
  '教えてください', '説明してください', '解説してください', '教えて', '説明して',
  '解説して', '知りたい', 'お願いします', 'ください', 'について',
]

function normalizeQuery(value) {
  let text = String(value ?? '')
    .normalize('NFKC')
    .replace(/[\r\n\t]/g, ' ')
    .replace(/[「」『』【】［］]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  STOP_PHRASES.forEach((phrase) => { text = text.replaceAll(phrase, ' ') })
  return text.replace(/\s+/g, ' ').trim()
}

function readCache(key) {
  const cached = searchCache.get(key)
  if (!cached) return null
  if (Date.now() - cached.savedAt > CACHE_TTL) { searchCache.delete(key); return null }
  return cached.value
}

function writeCache(key, value) {
  searchCache.set(key, { savedAt: Date.now(), value })
  if (searchCache.size > 100) {
    const oldestKey = searchCache.keys().next().value
    if (oldestKey) searchCache.delete(oldestKey)
  }
}

/** @param {string} query @param {{ limit?: number }} options */
export async function searchEducationalKnowledge(query, { limit = 3 } = {}) {
  const searchTerm = normalizeQuery(query)
  if (!searchTerm || searchTerm.length > 120) return []
  const safeLimit = Math.min(5, Math.max(1, Number(limit) || 3))
  const cacheKey = `${searchTerm.toLowerCase()}::${safeLimit}`
  const cached = readCache(cacheKey)
  if (cached) return cached

  const params = new URLSearchParams({
    action: 'query', generator: 'search', gsrsearch: searchTerm,
    gsrnamespace: '0', gsrlimit: String(safeLimit), prop: 'extracts',
    exintro: '1', explaintext: '1', exsentences: '5', redirects: '1',
    format: 'json', origin: '*',
  })
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 7000)

  try {
    const response = await fetch(`${API_ENDPOINT}?${params.toString()}`, {
      method: 'GET', signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`学習用語検索に失敗しました (${response.status})`)
    const data = await response.json()
    const pages = Object.values(data?.query?.pages || {})
      .sort((a, b) => (a.index || 0) - (b.index || 0))
      .map((page) => ({
        title: String(page.title || '').trim(),
        extract: String(page.extract || '').replace(/\s+/g, ' ').trim().slice(0, 900),
        url: page.pageid ? `https://ja.wikipedia.org/?curid=${page.pageid}` : '',
      }))
      .filter((page) => page.title && page.extract && page.url)
      .slice(0, safeLimit)
    writeCache(cacheKey, pages)
    return pages
  } catch (error) {
    console.warn('StudyAI 学習用語検索をスキップ:', error)
    return []
  } finally {
    clearTimeout(timeoutId)
  }
}

export const educationKnowledge = { search: searchEducationalKnowledge, normalizeQuery }
