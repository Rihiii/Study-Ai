
import { supabase } from '../supabase'

// ==========================================
// StudyAI 自律学習エンジン STEP 1
// 個人知識・共有知識の保存と検索
// ==========================================

const KNOWLEDGE_TYPES = [
  'vocabulary',
  'expression',
  'question_pattern',
  'subject_knowledge',
]

const PERSONAL_SOURCE_TYPES = [
  'user_learning',
  'manual',
  'public_source',
]

const SHARED_SOURCE_TYPES = [
  'user_contribution',
  'public_source',
  'manual',
]

// ------------------------------------------
// 共通処理
// ------------------------------------------

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

function normalizeKeywords(keywords = []) {
  if (!Array.isArray(keywords)) return []

  return [
    ...new Set(
      keywords
        .map(normalizeText)
        .filter(Boolean)
        .map((word) => word.slice(0, 100))
    ),
  ].slice(0, 30)
}

function validateKnowledge({
  content,
  knowledgeType,
  sourceType,
  allowedSourceTypes,
}) {
  const cleanContent = normalizeText(content)

  if (!cleanContent) {
    throw new Error('知識の内容を入力してください。')
  }

  if (cleanContent.length > 2000) {
    throw new Error('知識は2000文字以内にしてください。')
  }

  if (!KNOWLEDGE_TYPES.includes(knowledgeType)) {
    throw new Error('知識の種類が正しくありません。')
  }

  if (!allowedSourceTypes.includes(sourceType)) {
    throw new Error('情報源の種類が正しくありません。')
  }

  return cleanContent
}

async function getCurrentUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error) {
    throw error
  }

  if (!user) {
    throw new Error('ログインしてください。')
  }

  return user
}

// 検索時に会話の定型句を除き、学習内容を表す語だけを使う。
const PERSONAL_SEARCH_STOP_WORDS = new Set([
  'について', '教えて', '説明', '説明して', '解説', '詳しく',
  'もう少し', 'もっと', 'ください', 'お願い', '知りたい',
  '特に', 'たとえば', '例えば', 'する', 'して', 'したい',
  'できる', 'できて', 'なる', 'ある', 'いる', 'こと',
  'もの', 'ため', 'とき', 'とても', '少し', '今回',
  'それ', 'これ', 'あれ', 'どれ', 'どの', '何', 'なに',
  '仕組み', '働き', '基本', '具体例', '最初', '順番',
  'その', 'この', 'また', 'そして', 'など', 'という',
])

const KNOWLEDGE_DOMAINS = {
  mathematics: ['数学', '算数', '関数', '方程式', '微分', '積分', '確率', '図形', '二次関数', '一次関数', '三角比', 'ベクトル'],
  biology: ['生物', '免疫', '抗体', '細胞', '遺伝', 'ホルモン', '神経', '生態系', '光合成', '呼吸', '血液', '内分泌'],
  chemistry: ['化学', '原子', '分子', 'イオン', '酸化', '還元', '中和', '化学反応', '電池'],
  physics: ['物理', '力学', '速度', '加速度', '電流', '電圧', '抵抗', '波', '光', '音', '圧力'],
  geography: ['地理', '東南アジア', '季節風', 'モンスーン', '気候', '地形', '人口', '貿易', '農業', '工業', '大陸', '地域', '稲作', 'プランテーション', 'メコン川', '緑の革命'],
  history: ['歴史', '日本史', '世界史', '幕府', '戦争', '条約', '改革', '文明', '文化'],
  english: ['英語', '英文法', '英単語', '現在完了', '不定詞', '動名詞', '関係代名詞', '受動態'],
}

function detectKnowledgeDomain(value) {
  const text = String(value ?? '').normalize('NFKC').toLowerCase().replace(/\s|　/g, '')
  const matches = Object.entries(KNOWLEDGE_DOMAINS)
    .map(([domain, words]) => ({
      domain,
      score: words.filter((word) =>
        text.includes(String(word).normalize('NFKC').toLowerCase())
      ).length,
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)

  if (!matches.length) return null
  if (matches.length > 1 && matches[0].score === matches[1].score) return null
  return matches[0].domain
}

function extractMeaningfulTerms(value) {
  const text = String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[、。！？!?,.「」『』（）()]/g, ' ')

  let terms = []
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('ja', { granularity: 'word' })
    terms = [...segmenter.segment(text)]
      .filter((part) => part.isWordLike)
      .map((part) => part.segment)
  } else {
    terms = text.match(/[a-z0-9]+|[一-龯々ぁ-ゖァ-ヺー]{2,}/g) || []
  }

  return [...new Set(terms
    .map((term) => term.trim())
    .filter((term) =>
      term.length >= 2 &&
      !PERSONAL_SEARCH_STOP_WORDS.has(term) &&
      !/^[0-9]+$/.test(term)
    ))]
}

// ------------------------------------------
// 1. 個人知識を保存
// ------------------------------------------

export async function savePersonalKnowledge({
  knowledgeType,
  content,
  keywords = [],
  sourceType = 'user_learning',
  sourceUrl = null,
}) {
  try {
    const user = await getCurrentUser()

    const cleanContent = validateKnowledge({
      content,
      knowledgeType,
      sourceType,
      allowedSourceTypes: PERSONAL_SOURCE_TYPES,
    })

    const cleanKeywords = normalizeKeywords(keywords)

    // 同じユーザーの同じ知識が存在するか確認
    const { data: existing, error: searchError } =
      await supabase
        .from('personal_knowledge')
        .select('id')
        .eq('user_id', user.id)
        .eq('knowledge_type', knowledgeType)
        .eq('content', cleanContent)
        .maybeSingle()

    if (searchError) {
      throw searchError
    }

    // 既にあれば更新
    if (existing) {
      const { data, error } = await supabase
        .from('personal_knowledge')
        .update({
          keywords: cleanKeywords,
          source_type: sourceType,
          source_url: sourceUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select()
        .single()

      if (error) throw error

      return {
        success: true,
        updated: true,
        data,
      }
    }

    // 新しい知識を登録
    const { data, error } = await supabase
      .from('personal_knowledge')
      .insert({
        user_id: user.id,
        knowledge_type: knowledgeType,
        content: cleanContent,
        keywords: cleanKeywords,
        source_type: sourceType,
        source_url: sourceUrl,
      })
      .select()
      .single()

    if (error) throw error

    return {
      success: true,
      updated: false,
      data,
    }
  } catch (error) {
    console.error('個人知識の保存に失敗:', error)

    return {
      success: false,
      error: error.message,
    }
  }
}

// ------------------------------------------
// 2. 個人知識を検索
// ------------------------------------------

export async function searchPersonalKnowledge({
  query = '',
  knowledgeType = null,
  limit = 20,
} = {}) {
  try {
    await getCurrentUser()

    let request = supabase
      .from('personal_knowledge')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(Math.min(Math.max(Number(limit) || 20, 1), 100))

    if (
      knowledgeType &&
      KNOWLEDGE_TYPES.includes(knowledgeType)
    ) {
      request = request.eq('knowledge_type', knowledgeType)
    }

    const { data, error } = await request

    if (error) throw error

    const cleanQuery = normalizeText(query).toLowerCase()
    let results = data || []

    if (cleanQuery) {
      const queryTerms = extractMeaningfulTerms(cleanQuery)
      const requestedDomain = detectKnowledgeDomain(cleanQuery)

      // 「詳しく」「説明して」などの会話表現だけでは、
      // 保存知識を関連情報として採用しない。
      if (queryTerms.length === 0) {
        results = []
      } else {
        results = results
          .map((item) => {
            const content = normalizeText(item.content).toLowerCase()
            const keywordText = normalizeKeywords(item.keywords)
              .join(' ')
              .toLowerCase()
            const searchableText = content + ' ' + keywordText
            const itemDomain = detectKnowledgeDomain(
              [item.knowledge_type, item.content, keywordText].join(' ')
            )

            // 質問の教科・分野が特定できる場合、別分野の記憶は除外。
            if (
              requestedDomain &&
              itemDomain &&
              requestedDomain !== itemDomain
            ) {
              return {
                ...item,
                relevanceScore: 0,
                matchedTerms: [],
              }
            }

            const matchedTerms = queryTerms.filter((term) =>
              searchableText.includes(term)
            )
            const keywordMatches = queryTerms.filter((term) =>
              keywordText.includes(term)
            ).length
            const coverage = matchedTerms.length / queryTerms.length
            const relevanceScore =
              matchedTerms.length * 3 +
              keywordMatches * 2 +
              (requestedDomain && itemDomain === requestedDomain ? 3 : 0)

            return {
              ...item,
              relevanceScore,
              relevanceCoverage: coverage,
              matchedTerms,
              matchedDomain: itemDomain,
            }
          })
          // 1語だけの偶然の一致や汎用表現による誤検索を抑える。
          .filter((item) =>
            item.relevanceScore >= 6 &&
            item.matchedTerms.length >= Math.min(2, queryTerms.length) &&
            item.relevanceCoverage >= 0.25
          )
          .sort((a, b) => {
            if (b.relevanceScore !== a.relevanceScore) {
              return b.relevanceScore - a.relevanceScore
            }
            if (b.relevanceCoverage !== a.relevanceCoverage) {
              return b.relevanceCoverage - a.relevanceCoverage
            }
            return String(b.updated_at || '').localeCompare(
              String(a.updated_at || '')
            )
          })
      }
    }

    return {
      success: true,
      data: results,
      count: results.length,
    }
  } catch (error) {
    console.error('個人知識の検索に失敗:', error)

    return {
      success: false,
      data: [],
      count: 0,
      error: error.message,
    }
  }
}

// ------------------------------------------
// 3. 共有知識を検索
// ------------------------------------------

export async function searchSharedKnowledge({
  query = '',
  knowledgeType = null,
  limit = 20,
} = {}) {
  try {
    await getCurrentUser()

    let request = supabase
      .from('shared_knowledge')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(Math.min(Math.max(Number(limit) || 20, 1), 100))

    if (
      knowledgeType &&
      KNOWLEDGE_TYPES.includes(knowledgeType)
    ) {
      request = request.eq('knowledge_type', knowledgeType)
    }

    const { data, error } = await request

    if (error) throw error

    const cleanQuery = normalizeText(query).toLowerCase()

    let results = data || []

    if (cleanQuery) {
      const terms = cleanQuery.split(/[ 　]+/).filter(Boolean)

      results = results
        .map((item) => {
          const content = item.content.toLowerCase()
          const keywords = (item.keywords || [])
            .join(' ')
            .toLowerCase()

          const score = terms.reduce((total, term) => {
            let points = 0

            if (content.includes(term)) points += 2
            if (keywords.includes(term)) points += 3

            return total + points
          }, 0)

          return {
            ...item,
            relevanceScore: score,
          }
        })
        .filter((item) => item.relevanceScore > 0)
        .sort(
          (a, b) => b.relevanceScore - a.relevanceScore
        )
    }

    return {
      success: true,
      data: results,
      count: results.length,
    }
  } catch (error) {
    console.error('共有知識の検索に失敗:', error)

    return {
      success: false,
      data: [],
      count: 0,
      error: error.message,
    }
  }
}

// ------------------------------------------
// 4. 共有知識を承認待ちで投稿
// ------------------------------------------

export async function submitSharedKnowledge({
  knowledgeType,
  content,
  keywords = [],
  sourceType = 'user_contribution',
  sourceUrl = null,
}) {
  try {
    const user = await getCurrentUser()

    const cleanContent = validateKnowledge({
      content,
      knowledgeType,
      sourceType,
      allowedSourceTypes: SHARED_SOURCE_TYPES,
    })

    const cleanKeywords = normalizeKeywords(keywords)

    const { data, error } = await supabase
      .from('shared_knowledge')
      .insert({
        submitted_by: user.id,
        knowledge_type: knowledgeType,
        content: cleanContent,
        keywords: cleanKeywords,
        source_type: sourceType,
        source_url: sourceUrl,
        status: 'pending',
      })
      .select()
      .single()

    if (error) throw error

    return {
      success: true,
      message: '知識を承認待ちとして投稿しました。',
      data,
    }
  } catch (error) {
    console.error('共有知識の投稿に失敗:', error)

    return {
      success: false,
      error: error.message,
    }
  }
}

// ------------------------------------------
// 5. 知識の種類一覧
// ------------------------------------------

export const KNOWLEDGE_TYPE_LABELS = {
  vocabulary: '単語・語彙',
  expression: '日本語表現',
  question_pattern: '質問パターン',
  subject_knowledge: '教科の知識',
}

// ------------------------------------------
// 6. 自律学習エンジン
// ------------------------------------------

const autonomousLearning = {
  savePersonalKnowledge,
  searchPersonalKnowledge,
  searchSharedKnowledge,
  submitSharedKnowledge,
  KNOWLEDGE_TYPE_LABELS,
}

export default autonomousLearning
