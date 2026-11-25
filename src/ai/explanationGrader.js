// StudyAI explanation-answer grading (pure JavaScript; no external AI).
// 問題ごとの keywordAliases に加え、共通の同義語・表記揺れも照合する。
const normalize = (value) => String(value ?? '')
  .normalize('NFKC')
  .toLowerCase()
  .replace(/[\s\u3000、。.,，．・:：;；!！?？「」『』（）()【】]/g, '');

// 意味がほぼ同じ語・一般的な表記揺れだけを登録する。
// 文脈によって意味が異なる語は、誤って正解にしないよう同義語にしない。
const COMMON_KEYWORD_ALIASES = {
  'すい臓': ['膵臓', 'すいぞう', 'pancreas'],
  '膵臓': ['すい臓', 'すいぞう', 'pancreas'],
  'グルコース': ['ブドウ糖', 'ぶどう糖', 'glucose'],
  'ブドウ糖': ['グルコース', 'ぶどう糖', 'glucose'],
  'グリコーゲン': ['糖原', 'glycogen'],
  '糖原': ['グリコーゲン', 'glycogen'],
  '血糖濃度': ['血糖値', '血中の糖濃度', '血液中の糖濃度'],
  '血糖値': ['血糖濃度', '血中の糖濃度', '血液中の糖濃度'],
  'ランゲルハンス島': ['ランゲルハンスとう', '膵島', 'すい島'],
  '膵島': ['ランゲルハンス島', 'ランゲルハンスとう', 'すい島'],
  'a細胞': ['α細胞', 'アルファ細胞', 'a-cell'],
  'α細胞': ['a細胞', 'アルファ細胞', 'a-cell'],
  'b細胞': ['β細胞', 'ベータ細胞', 'b-cell'],
  'β細胞': ['b細胞', 'ベータ細胞', 'b-cell'],
  '二酸化炭素': ['co2', '炭酸ガス'],
  '炭酸ガス': ['二酸化炭素', 'co2'],
  '酸素': ['o2'],
  '水': ['h2o'],
};

const getKeywordCandidates = (keyword, aliases, itemAliases = []) => {
  const candidates = [keyword];
  if (Array.isArray(aliases[keyword])) candidates.push(...aliases[keyword]);
  if (Array.isArray(itemAliases)) candidates.push(...itemAliases);

  const normalizedKeyword = normalize(keyword);
  Object.entries(COMMON_KEYWORD_ALIASES).forEach(([key, values]) => {
    const normalizedKey = normalize(key);
    const normalizedValues = values.map(normalize);
    if (normalizedKey === normalizedKeyword || normalizedValues.includes(normalizedKeyword)) {
      candidates.push(key, ...values);
    }
  });

  return [...new Set(candidates.map(normalize).filter(Boolean))];
};

export function gradeExplanationAnswer(question, userAnswer) {
  const answer = normalize(userAnswer);
  const required = Array.isArray(question?.requiredKeywords)
    ? question.requiredKeywords
    : [];
  const aliases = question?.keywordAliases && typeof question.keywordAliases === 'object'
    ? question.keywordAliases
    : {};

  const missingKeywords = required.filter((item) => {
    const keyword = typeof item === 'string' ? item : item?.keyword;
    if (!keyword) return false;
    const itemAliases = typeof item === 'object' && item !== null
      ? [
          ...(Array.isArray(item.aliases) ? item.aliases : []),
          ...(Array.isArray(item.variants) ? item.variants : []),
        ]
      : [];
    const candidates = getKeywordCandidates(keyword, aliases, itemAliases);
    return !candidates.some((candidate) => answer.includes(candidate));
  }).map((item) => typeof item === 'string' ? item : item.keyword);

  return {
    isCorrect: answer.length > 0 && required.length > 0 && missingKeywords.length === 0,
    missingKeywords,
    reason: missingKeywords.length
      ? missingKeywords.map((keyword) => keyword + 'について一切触れていなかったため。').join(' ')
      : '',
    checkedKeywords: required.length,
  };
};