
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
      // 日本語は空白で単語が区切られないことが多いため、
      // 連続する2文字も検索語として扱う。
      const compactQuery = cleanQuery.replace(/[ 　]+/g, '')
      const queryTerms = compactQuery.match(/[a-z0-9]+|[一-龯々ぁ-ゖァ-ヺー]{2,}/g) || []
      const bigrams = []

      for (const term of queryTerms) {
        if (term.length >= 4 && !/[a-z0-9]/i.test(term)) {
          for (let index = 0; index < term.length - 1; index++) {
            bigrams.push(term.slice(index, index + 2))
          }
        }
      }

      const terms = [...new Set([...queryTerms, ...bigrams])]
        .filter((term) => term.length >= 2)

      results = results
        .map((item) => {
          const content = normalizeText(item.content).toLowerCase()
          const keywords = normalizeKeywords(item.keywords)
            .join(' ')
            .toLowerCase()

          const matchedTerms = terms.filter((term) =>
            content.includes(term) || keywords.includes(term)
          )
          const keywordMatches = terms.filter((term) =>
            keywords.includes(term)
          ).length
          const score =
            matchedTerms.length * 2 +
            keywordMatches * 3 +
            (content.includes(compactQuery) ? 8 : 0)

          return {
            ...item,
            relevanceScore: score,
            matchedTerms,
          }
        })
        .filter((item) => item.relevanceScore > 0)
        .sort((a, b) => {
          if (b.relevanceScore !== a.relevanceScore) {
            return b.relevanceScore - a.relevanceScore
          }
          return String(b.updated_at || '').localeCompare(
            String(a.updated_at || '')
          )
        })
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
