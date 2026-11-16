
import {
  extractLearningCandidates,
  validateLearningCandidate,
} from './learningExtractor'

import {
  savePersonalKnowledge,
} from './autonomousLearning'

// =====================================
// StudyAI 学習サービス
// STEP 3：候補抽出と個人知識の保存
// =====================================

export const processLearningMessage = async (message) => {
  try {
    // 1. メッセージから学習候補を抽出
    const candidates = extractLearningCandidates(message)

    if (!candidates.length) {
      return {
        success: true,
        savedCount: 0,
        candidates: [],
      }
    }

    let savedCount = 0
    const results = []

    // 2. 候補を一つずつ検証・保存
    for (const candidate of candidates) {
      if (!validateLearningCandidate(candidate)) {
        continue
      }

      const knowledge = {
        knowledgeType: candidate.type,
        content: candidate.content,
        keywords: candidate.keywords || [],
        sourceType: 'user_learning',
        sourceUrl: null,
      }

      // 3. Supabaseの個人知識テーブルに保存
      const result = await savePersonalKnowledge(knowledge)

      // 保存成功した場合だけカウントする
      if (result?.success) {
        savedCount += 1

        results.push({
          type: candidate.type,
          content: candidate.content,
          saved: true,
        })
      } else {
        console.warn(
          '知識の保存に失敗:',
          result?.error || '原因不明'
        )
      }
    }

    return {
      success: true,
      savedCount,
      candidates: results,
    }

  } catch (error) {
    console.error('自律学習エラー:', error)

    return {
      success: false,
      savedCount: 0,
      candidates: [],
      error: error.message,
    }
  }
}

export default {
  processLearningMessage,
}
