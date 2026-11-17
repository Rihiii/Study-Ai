// ==========================================
// StudyAI 問題テンプレート統合版
// 生物146問・地理68問
// 画像対応・難易度指定対応
// ==========================================

// ------------------------------------------
// 問題データ共通生成関数
// ------------------------------------------

const makeQuestion = (
  id,
  category,
  question,
  answer,
  explanation,
  difficulty = 'normal',
  extra = {}
) => ({
  id,
  category,
  subject: category,

  type: 'written',

  question,
  options: [],

  answer,
  correctAnswer: answer,
  correctAnswers: [],

  explanation,

  difficulty,

  // 画像対応
  imageUrl: null,
  imageCaption: '',
  imageAlt: '',
  images: [],

  ...extra,
})

// ------------------------------------------
// 生物問題データ
// ------------------------------------------

const bioSeed = [
  ['内分泌腺', 'ホルモンを血液中に分泌する器官', '内分泌腺'],
  ['ホルモン', '血液によって運ばれ、特定の標的器官に作用する化学物質', 'ホルモン'],
  ['標的器官', '特定のホルモンを受け取り、その作用が現れる器官', '標的器官'],
  ['受容体', 'ホルモンなどの情報を受け取るタンパク質', '受容体'],
  ['視床下部', '自律神経系と内分泌系を調節する脳の部位', '視床下部'],
  ['脳下垂体', '多くの内分泌腺の働きを調節するホルモンを分泌する器官', '脳下垂体'],
  ['甲状腺', 'チロキシンを分泌し、代謝を調節する内分泌腺', '甲状腺'],
  ['チロキシン', '全身の細胞の代謝を活発にするホルモン', 'チロキシン'],
  ['副腎髄質', 'アドレナリンを分泌する副腎の内側の部分', '副腎髄質'],
  ['アドレナリン', '心拍数や血糖濃度を上げ、緊急時の反応を助けるホルモン', 'アドレナリン'],
  ['すい臓', '血糖濃度を調節するインスリンやグルカゴンを分泌する器官', 'すい臓'],
  ['インスリン', '血糖濃度を下げる働きをもつホルモン', 'インスリン'],
  ['グルカゴン', '血糖濃度を上げる働きをもつホルモン', 'グルカゴン'],
  ['血糖濃度', '血液中に含まれるグルコースの濃度', '血糖濃度'],
  ['負のフィードバック', '変化を打ち消す方向に働き、状態を一定に保つ調節', '負のフィードバック'],
  ['恒常性', '体内の状態を一定の範囲に保つ性質', '恒常性'],
  ['自律神経系', '意思とは無関係に内臓などの働きを調節する神経系', '自律神経系'],
  ['交感神経', '活動・緊張時に優位になりやすい自律神経', '交感神経'],
  ['副交感神経', '休息時に優位になりやすく、消化などを促す自律神経', '副交感神経'],
  ['心拍数', '一定時間あたりの心臓の拍動回数', '心拍数'],
  ['自然免疫', '病原体に対してすばやく働く、生まれつき備わった防御機構', '自然免疫'],
  ['獲得免疫', '特定の抗原に対して働き、免疫記憶を形成する仕組み', '獲得免疫'],
  ['食作用', '細胞が異物を取り込み、分解する働き', '食作用'],
  ['マクロファージ', '食作用を行い、抗原提示にも関わる細胞', 'マクロファージ'],
  ['好中球', '血液中に多く存在し、食作用を行う白血球', '好中球'],
  ['樹状細胞', '抗原を取り込み、T細胞に提示する働きをもつ細胞', '樹状細胞'],
  ['抗原提示', '取り込んだ抗原の情報をT細胞に示すこと', '抗原提示'],
  ['ヘルパーT細胞', '免疫反応を調節し、B細胞やキラーT細胞の働きを助ける細胞', 'ヘルパーT細胞'],
  ['キラーT細胞', '感染した細胞などを攻撃する細胞', 'キラーT細胞'],
  ['B細胞', '抗原を認識し、形質細胞などに分化するリンパ球', 'B細胞'],
  ['形質細胞', '抗体を大量につくり分泌する細胞', '形質細胞'],
  ['抗体', '特定の抗原に結合するタンパク質', '抗体'],
  ['免疫グロブリン', '抗体の別名', '免疫グロブリン'],
  ['抗原抗体反応', '抗体が対応する抗原に特異的に結合する反応', '抗原抗体反応'],
  ['体液性免疫', '抗体が体液中で働く免疫反応', '体液性免疫'],
  ['細胞性免疫', 'T細胞などが感染細胞を攻撃する免疫反応', '細胞性免疫'],
  ['記憶細胞', '一度出会った抗原の情報を保持する細胞', '記憶細胞'],
  ['二次応答', '同じ抗原に再び出会ったとき、速く強く起こる免疫反応', '二次応答'],
  ['予防接種', '免疫記憶を形成させ、感染症への備えをつくる方法', '予防接種'],
  ['NK細胞', 'ウイルス感染細胞やがん細胞などを攻撃する自然免疫の細胞', 'NK細胞'],
  ['炎症', '感染や損傷に対して起こる局所的な防御反応', '炎症'],
  ['免疫寛容', '自己の成分などに対して免疫反応を起こしにくくする仕組み', '免疫寛容'],
  ['抗原特異性', '抗体やリンパ球が特定の抗原を選択的に認識する性質', '抗原特異性'],
  ['血清療法', '抗体を含む血清を投与して、すぐに働く免疫を得る方法', '血清療法'],
  ['ABO式血液型', '赤血球表面のA抗原・B抗原の有無で分類する血液型', 'ABO式血液型'],
  ['Rh式血液型', '赤血球表面のRh抗原の有無などで分類する血液型', 'Rh式血液型'],
  ['凝集', '抗体が赤血球などを結びつけ、かたまりをつくる反応', '凝集'],
]

// ------------------------------------------
// 地理問題データ
// ------------------------------------------

const geoSeed = [
  ['東南アジア', 'アジア大陸南東部とその周辺の島々からなる地域', '東南アジア'],
  ['ASEAN', '東南アジア諸国連合の略称', 'ASEAN'],
  ['モンスーン', '季節によって風向きが変わる季節風', 'モンスーン'],
  ['熱帯雨林気候', '一年を通して高温で、降水量が多い気候', '熱帯雨林気候'],
  ['サバナ気候', '雨季と乾季がはっきり分かれる熱帯の気候', 'サバナ気候'],
  ['プランテーション', '輸出向け作物を大規模に栽培する農園', 'プランテーション'],
  ['稲作', '高温多雨の地域で盛んな、米を栽培する農業', '稲作'],
  ['緑の革命', '品種改良や灌漑、肥料の利用で農業生産を増やした変化', '緑の革命'],
  ['天然ゴム', '熱帯地域で栽培され、工業原料にもなる作物', '天然ゴム'],
  ['マレーシア', '天然ゴムや油やしのプランテーションが発達した国', 'マレーシア'],
  ['インドネシア', '多くの島々からなる東南アジアの国', 'インドネシア'],
  ['ベトナム', 'メコン川や紅河のデルタで稲作が盛んな国', 'ベトナム'],
  ['メコン川', '中国南部から東南アジアを流れ、南シナ海へ注ぐ大河', 'メコン川'],
  ['タイ', 'チャオプラヤ川流域で稲作が盛んな国', 'タイ'],
  ['シンガポール', '海上交通の要地に位置する都市国家', 'シンガポール'],
  ['仏教', 'タイやミャンマーなどで広く信仰される宗教', '仏教'],
  ['イスラム教', 'インドネシアやマレーシアなどで広く信仰される宗教', 'イスラム教'],
  ['ヒンドゥー教', 'インド系住民などに信仰され、バリ島にも広がる宗教', 'ヒンドゥー教'],
  ['華人', '中国にルーツをもち、東南アジア各地で暮らす人々', '華人'],
  ['多民族社会', '複数の民族や文化をもつ人々が暮らす社会', '多民族社会'],
  ['オセアニア', 'オーストラリアやニュージーランド、太平洋の島々を含む地域', 'オセアニア'],
  ['オーストラリア', '南半球に位置し、鉱産資源や牧畜が盛んな国', 'オーストラリア'],
  ['鉄鉱石', '鉄を取り出す原料となる鉱石', '鉄鉱石'],
  ['石炭', '発電や製鉄などに利用される化石燃料', '石炭'],
  ['牧羊', '羊を飼育し、羊毛や肉を生産する牧畜', '牧羊'],
  ['牧牛', '牛を飼育し、牛肉や乳製品を生産する牧畜', '牧牛'],
  ['グレートアーテジアン盆地', 'オーストラリア内陸部に広がる大規模な地下水盆地', 'グレートアーテジアン盆地'],
  ['乾燥帯', '降水量が少なく、蒸発量が大きい気候帯', '乾燥帯'],
  ['ウルル', 'オーストラリア内陸部にある巨大な一枚岩', 'ウルル'],
  ['白豪主義', 'かつてオーストラリアで行われた白人優先の移民政策', '白豪主義'],
  ['多文化主義', '異なる文化や民族の共存を尊重する考え方', '多文化主義'],
  ['先住民', 'その土地に古くから暮らしてきた人々', '先住民'],
  ['アボリジナル', 'オーストラリアの先住民の一つとして知られる人々', 'アボリジナル'],
  ['盗まれた世代', '先住民の子どもたちが家族から引き離された歴史的出来事', '盗まれた世代'],
  ['ニュージーランド', '南西太平洋に位置し、先住民マオリの文化をもつ国', 'ニュージーランド'],
  ['マオリ', 'ニュージーランドの先住民', 'マオリ'],
  ['ハカ', 'マオリの伝統的な踊り・掛け声を伴う表現', 'ハカ'],
  ['フィヨルド', '氷河に削られた谷に海水が入り込んでできた地形', 'フィヨルド'],
  ['環太平洋造山帯', '太平洋を取り囲む火山・地震活動が活発な地域', '環太平洋造山帯'],
  ['サンゴ礁', 'サンゴの骨格などが積み重なってできる地形', 'サンゴ礁'],
  ['島しょ国', '多くの島々から構成される国', '島しょ国'],
]

// ------------------------------------------
// 章・単元分類
// ------------------------------------------

const getChapterInfo = (category, term) => {
  if (category === '生物') {
    const chapter1 = new Set([
      '内分泌腺', 'ホルモン', '標的器官', '受容体',
      '視床下部', '脳下垂体', '甲状腺', 'チロキシン',
      '副腎髄質', 'アドレナリン',
      '自律神経系', '交感神経', '副交感神経', '心拍数',
    ])

    if (chapter1.has(term)) {
      return {
        chapter: '第1章：ホルモンと内分泌系・自律神経',
        unit: '内分泌系・ホルモン・自律神経',
      }
    }

    const chapter2 = new Set([
      'すい臓', 'インスリン', 'グルカゴン', '血糖濃度',
    ])

    if (chapter2.has(term)) {
      return {
        chapter: '第2章：血糖濃度の調節',
        unit: '血糖濃度・すい臓の働き',
      }
    }

    if (term === '恒常性' || term === '負のフィードバック') {
      return {
        chapter: '第3章：体内環境の維持',
        unit: '恒常性・フィードバック調節',
      }
    }

    const chapter5 = new Set([
      '記憶細胞', '二次応答', '予防接種',
      '免疫寛容', '血清療法',
      'ABO式血液型', 'Rh式血液型', '凝集',
    ])

    if (chapter5.has(term)) {
      return {
        chapter: '第5章：免疫の応用と病気',
        unit: '免疫記憶・免疫の応用・血液型',
      }
    }

    return {
      chapter: '第4章：生体防御・自然免疫・獲得免疫',
      unit: '自然免疫・獲得免疫',
    }
  }

  if (category === '地理') {
    const southeastAsia = new Set([
      '東南アジア', 'ASEAN', 'モンスーン',
      '熱帯雨林気候', 'サバナ気候',
      'プランテーション', '稲作', '緑の革命',
      '天然ゴム', 'マレーシア', 'インドネシア',
      'ベトナム', 'メコン川', 'タイ',
      'シンガポール', '仏教', 'イスラム教',
      'ヒンドゥー教', '華人', '多民族社会',
    ])

    if (southeastAsia.has(term)) {
      return {
        chapter: '東南アジア',
        unit: '自然環境・農業・産業・文化',
      }
    }

    return {
      chapter: 'オセアニア',
      unit: 'オーストラリア・ニュージーランド・島々',
    }
  }

  return {
    chapter: '未分類',
    unit: '未分類',
  }
}

// ------------------------------------------
// 指定された難易度
// ------------------------------------------

export const difficultyById = {
  // 地理：東南アジア・オセアニア 総仕上げ・追加演習
  'geo-039': 'easy',
  'geo-040': 'easy',
  'geo-041': 'normal',
  'geo-042': 'easy',
  'geo-043': 'easy',
  'geo-044': 'normal',
  'geo-045': 'normal',
  'geo-046': 'normal',
  'geo-047': 'normal',
  'geo-048': 'easy',
  'geo-049': 'normal',
  'geo-050': 'easy',
  'geo-051': 'hard',
  'geo-052': 'easy',
  'geo-053': 'normal',
  'geo-054': 'easy',
  'geo-055': 'easy',
  'geo-056': 'normal',
  'geo-057': 'easy',
  'geo-058': 'easy',
  'geo-059': 'normal',
  'geo-060': 'easy',
  'geo-061': 'normal',
  'geo-062': 'normal',
  'geo-063': 'easy',
  'geo-064': 'normal',
  'geo-065': 'easy',
  'geo-066': 'hard',
  'geo-067': 'easy',
  'geo-068': 'normal',

  // 生物追加：イラストから考える問題
  'bio-111': 'normal',
  'bio-112': 'normal',
  'bio-113': 'easy',
  'bio-114': 'easy',
  'bio-115': 'easy',
  'bio-116': 'easy',
  'bio-117': 'easy',
  'bio-118': 'easy',
  'bio-119': 'normal',
  'bio-120': 'easy',
  'bio-121': 'easy',
}

// ------------------------------------------
// 問題生成
// ------------------------------------------

const buildQuestions = (seed, prefix, count, category) => {
  const questions = []

  for (let i = 0; i < count; i += 1) {
    const [term, description, answer] = seed[i % seed.length]

    const variation = Math.floor(i / seed.length)

    const prompts = [
      `${description}。この用語を答えなさい。`,
      `「${term}」とは何か。説明しなさい。`,
      `${description}に当てはまる用語を答えなさい。`,
    ]

    const question = prompts[variation % prompts.length]

    const id = `${prefix}-${String(i + 1).padStart(3, '0')}`

    const defaultDifficulty =
      i % 7 === 0
        ? 'hard'
        : i % 3 === 0
          ? 'easy'
          : 'normal'

    const difficulty =
      difficultyById[id] || defaultDifficulty

    questions.push(
      makeQuestion(
        id,
        category,
        question,
        answer,
        `${answer}。${description}。`,
        difficulty,
        {
          term,
          ...getChapterInfo(category, term),
        }
      )
    )
  }

  return questions
}

// ------------------------------------------
// 全問題統合
// ------------------------------------------

export const templateQuestions = [
  ...buildQuestions(bioSeed, 'bio', 146, '生物'),
  ...buildQuestions(geoSeed, 'geo', 68, '地理'),
]

// ------------------------------------------
// 画像データの正規化
// ------------------------------------------

export const normalizeQuestionImages = (question) => {
  if (!question) return question

  const images = Array.isArray(question.images)
    ? question.images
    : []

  const normalizedImages = [
    ...(question.imageUrl
      ? [{
          url: question.imageUrl,
          caption: question.imageCaption || '',
          alt: question.imageAlt || question.question || '',
        }]
      : []),
    ...images,
  ]

  return {
    ...question,

    imageUrl: question.imageUrl || null,
    imageCaption: question.imageCaption || '',
    imageAlt: question.imageAlt || '',

    images: normalizedImages,
  }
}

// ------------------------------------------
// 難易度反映済み問題
// ------------------------------------------

export const questionsWithDifficulty = templateQuestions.map(
  (question) => ({
    ...normalizeQuestionImages(question),

    difficulty:
      difficultyById[question.id] ||
      question.difficulty ||
      'normal',
  })
)

// ------------------------------------------
// ID検索
// ------------------------------------------

export const getQuestionById = (id) => {
  return questionsWithDifficulty.find(
    (question) => question.id === id
  ) || null
}

// ------------------------------------------
// カテゴリー検索
// ------------------------------------------

export const getQuestionsByCategory = (category) => {
  return questionsWithDifficulty.filter(
    (question) => question.category === category
  )
}

// ------------------------------------------
// 画像付き問題検索
// ------------------------------------------

export const getQuestionsWithImages = () => {
  return questionsWithDifficulty.filter(
    (question) =>
      question.imageUrl ||
      (question.images && question.images.length > 0)
  )
}

// ------------------------------------------
// 章検索
// ------------------------------------------

export const getQuestionsByChapter = (chapter) => {
  return questionsWithDifficulty.filter(
    (question) => question.chapter === chapter
  )
}

// ------------------------------------------
// 難易度検索
// ------------------------------------------

export const getQuestionsByDifficulty = (difficulty) => {
  return questionsWithDifficulty.filter(
    (question) => question.difficulty === difficulty
  )
}

// ------------------------------------------
// 問題数確認
// ------------------------------------------

export const questionStatistics = {
  total: questionsWithDifficulty.length,

  biology: questionsWithDifficulty.filter(
    (question) => question.category === '生物'
  ).length,

  geography: questionsWithDifficulty.filter(
    (question) => question.category === '地理'
  ).length,

  withImages: getQuestionsWithImages().length,
}

// ------------------------------------------
// 難易度別統計
// ------------------------------------------

export const difficultyStatistics = {
  easy: questionsWithDifficulty.filter(
    (question) => question.difficulty === 'easy'
  ).length,

  normal: questionsWithDifficulty.filter(
    (question) => question.difficulty === 'normal'
  ).length,

  hard: questionsWithDifficulty.filter(
    (question) => question.difficulty === 'hard'
  ).length,
}

// ------------------------------------------
// デフォルトエクスポート
// ------------------------------------------

export default questionsWithDifficulty