const templateQuestions = [
  // ==========================================
  // 第1章：ホルモンと内分泌系・自律神経
  // ==========================================

  {
    id: 'bio-001',
    category: '生物',
    type: 'single',
    question: '内分泌腺から分泌され、血液によって運ばれて特定の器官に作用する物質は何か。',
    options: ['組織液', 'ホルモン', '酵素', 'ヌクレオチド'],
    answer: 'ホルモン',
    correctAnswers: [1],
    explanation: 'ホルモンは内分泌腺などでつくられ、血液によって全身に運ばれる。特定の受容体を持つ標的細胞に作用し、体の働きを調節する。'
  },
  {
    id: 'bio-002',
    category: '生物',
    type: 'single',
    question: 'ホルモンの受容体について、正しい記述はどれか。',
    options: [
      'すべてのホルモンの受容体は細胞膜上にある。',
      '水溶性ホルモンの受容体は主に細胞膜上にあり、ステロイドホルモンなどの脂溶性ホルモンの受容体は主に細胞内にある。',
      '脂溶性ホルモンは受容体と結合しない。',
      '受容体は神経伝達物質だけと結合する。'
    ],
    answer: '水溶性ホルモンの受容体は主に細胞膜上にあり、ステロイドホルモンなどの脂溶性ホルモンの受容体は主に細胞内にある。',
    correctAnswers: [1],
    explanation: '水溶性ホルモンは細胞膜を通過しにくいため、細胞膜上の受容体に結合する。一方、ステロイドホルモンなどの脂溶性ホルモンは細胞膜を通過し、細胞内の受容体に結合する。なお、甲状腺ホルモンも脂溶性ホルモンと同様に細胞内受容体に作用する。'
  },
  {
    id: 'bio-003',
    category: '生物',
    type: 'single',
    question: '下垂体前葉から分泌されるホルモンではないものはどれか。',
    options: [
      '成長ホルモン',
      '甲状腺刺激ホルモン',
      'バソプレシン（抗利尿ホルモン）',
      '副腎皮質刺激ホルモン'
    ],
    answer: 'バソプレシン（抗利尿ホルモン）',
    correctAnswers: [2],
    explanation: 'バソプレシンは視床下部でつくられ、下垂体後葉から血液中に放出される。成長ホルモン、甲状腺刺激ホルモン、副腎皮質刺激ホルモンは下垂体前葉から分泌される。'
  },
  {
    id: 'bio-004',
    category: '生物',
    type: 'multiple',
    question: '血糖濃度を上昇させる働きを持つホルモンをすべて選べ。',
    options: [
      'インスリン',
      'グルカゴン',
      'アドレナリン',
      '糖質コルチコイド',
      'バソプレシン'
    ],
    answer: 'グルカゴン、アドレナリン、糖質コルチコイド',
    correctAnswers: [1, 2, 3],
    explanation: 'グルカゴン、アドレナリン、糖質コルチコイドなどは血糖濃度を上昇させる。インスリンは血糖濃度を低下させる働きを持つ。'
  },
  {
    id: 'bio-005',
    category: '生物',
    type: 'multiple',
    question: '脂溶性ホルモンに分類されるものをすべて選べ。',
    options: [
      'チロキシン',
      '糖質コルチコイド',
      '鉱質コルチコイド',
      'インスリン',
      'アドレナリン'
    ],
    answer: 'チロキシン、糖質コルチコイド、鉱質コルチコイド',
    correctAnswers: [0, 1, 2],
    explanation: 'チロキシンはアミノ酸由来だが、脂溶性ホルモンと同様に細胞内受容体に作用する。糖質コルチコイドと鉱質コルチコイドはステロイドホルモンである。インスリンとアドレナリンは水溶性ホルモンに分類される。'
  },
  {
    id: 'bio-006',
    category: '生物',
    type: 'written',
    question: 'ホルモンの分泌量を一定の範囲に保つため、最終産物やその効果が前の段階に戻って影響を与える仕組みを何というか。',
    options: [],
    answer: 'フィードバック',
    correctAnswers: [],
    explanation: 'フィードバックとは、最終的な結果が前の段階に影響を与える仕組みである。ホルモンの分泌量を調節し、体内環境を一定に保つ働きに関係している。'
  },
  {
    id: 'bio-007',
    category: '生物',
    type: 'written',
    question: '自律神経系と内分泌系の中枢として働き、下垂体の上方に位置する脳の部位は何か。',
    options: [],
    answer: '視床下部',
    correctAnswers: [],
    explanation: '視床下部は自律神経系と内分泌系を統合して調節する。体温や水分量など、体内環境の維持にも重要な役割を果たす。'
  },
  {
    id: 'bio-008',
    category: '生物',
    type: 'written',
    question: '副腎の中心部分にあり、アドレナリンを分泌する部分を何というか。',
    options: [],
    answer: '副腎髄質',
    correctAnswers: [],
    explanation: '副腎髄質は副腎の内側にある部分で、交感神経の働きと関係してアドレナリンなどを分泌する。'
  },
  {
    id: 'bio-009',
    category: '生物',
    type: 'single',
    question: '水溶性ホルモンに分類されるものはどれか。',
    options: [
      'チロキシン',
      '糖質コルチコイド',
      'アドレナリン',
      '鉱質コルチコイド'
    ],
    answer: 'アドレナリン',
    correctAnswers: [2],
    explanation: 'アドレナリンは水溶性ホルモンである。チロキシンやコルチコイド類は脂溶性ホルモンとして扱われる。'
  },
  {
    id: 'bio-010',
    category: '生物',
    type: 'multiple',
    question: '下垂体後葉から血液中に放出されるホルモンをすべて選べ。',
    options: [
      '成長ホルモン',
      '甲状腺刺激ホルモン',
      'バソプレシン',
      'オキシトシン',
      '副腎皮質刺激ホルモン'
    ],
    answer: 'バソプレシン、オキシトシン',
    correctAnswers: [2, 3],
    explanation: 'バソプレシンとオキシトシンは視床下部でつくられ、下垂体後葉から血液中に放出される。'
  },
  {
    id: 'bio-011',
    category: '生物',
    type: 'written',
    question: 'ホルモンが作用するために、標的細胞の細胞膜上や細胞内に存在し、ホルモンと特異的に結合するタンパク質を何というか。',
    options: [],
    answer: '受容体',
    correctAnswers: [],
    explanation: '受容体は特定のホルモンと結合するタンパク質である。受容体を持つ細胞が、そのホルモンの標的細胞となる。'
  },
  {
    id: 'bio-012',
    category: '生物',
    type: 'written',
    question: '視床下部とつながり、成長ホルモンや他の内分泌腺を調節するホルモンなどを分泌する器官は何か。',
    options: [],
    answer: '下垂体',
    correctAnswers: [],
    explanation: '下垂体は脳の下方にある内分泌器官で、前葉と後葉に分かれる。視床下部からの調節を受けて、さまざまなホルモンを分泌・放出する。'
  },
  {
    id: 'bio-013',
    category: '生物',
    type: 'single',
    question: 'ホルモンの分泌について正しいものはどれか。',
    options: [
      'ホルモンは神経系よりも必ず速く作用する。',
      '1つのホルモンが作用する標的器官は必ず1つだけである。',
      'ホルモンは内分泌腺などから血液中に分泌され、全身をめぐる。',
      'ホルモンは必ず導管を通って標的器官に届く。'
    ],
    answer: 'ホルモンは内分泌腺などから血液中に分泌され、全身をめぐる。',
    correctAnswers: [2],
    explanation: '内分泌腺は分泌物を導管に通さず、血液中に放出する。ホルモンは血液によって運ばれ、対応する受容体を持つ標的細胞に作用する。'
  },
  {
    id: 'bio-014',
    category: '生物',
    type: 'written',
    question: '神経分泌細胞でつくられ、下垂体後葉から放出されるホルモンを1つ答えよ。',
    options: [],
    answer: 'バソプレシン',
    correctAnswers: [],
    explanation: 'バソプレシンとオキシトシンは視床下部の神経分泌細胞でつくられ、下垂体後葉から放出される。'
  },
  {
    id: 'bio-015',
    category: '生物',
    type: 'multiple',
    question: '内分泌腺と、その内分泌腺に関係する構造・ホルモンの正しい組み合わせをすべて選べ。',
    options: [
      '下垂体 ─ 前葉・後葉',
      '甲状腺 ─ チロキシン',
      '副腎 ─ 髄質・皮質',
      'すい臓 ─ ランゲルハンス島',
      '副甲状腺 ─ パラトルモン'
    ],
    answer: 'すべて正しい',
    correctAnswers: [0, 1, 2, 3, 4],
    explanation: '下垂体は前葉と後葉、甲状腺はチロキシン、副腎は髄質と皮質、すい臓はランゲルハンス島、副甲状腺はパラトルモンと関係している。'
  },
  {
    id: 'bio-016',
    category: '生物',
    type: 'written',
    question: '分泌物を導管に通さず、直接血液中に放出する腺を何というか。',
    options: [],
    answer: '内分泌腺',
    correctAnswers: [],
    explanation: '内分泌腺はホルモンを血液中に分泌する。これに対して、導管を通して分泌物を運ぶ腺を外分泌腺という。'
  },
  {
    id: 'bio-017',
    category: '生物',
    type: 'single',
    question: 'パラトルモンの働きとして正しいものはどれか。',
    options: [
      '血液中のカルシウムイオン濃度を低下させる。',
      '血液中のカルシウムイオン濃度を上昇させる。',
      '血糖濃度を低下させる。',
      '尿量を増加させる。'
    ],
    answer: '血液中のカルシウムイオン濃度を上昇させる。',
    correctAnswers: [1],
    explanation: 'パラトルモンは副甲状腺から分泌され、血液中のカルシウムイオン濃度を上昇させる働きを持つ。'
  },

  // ==========================================
  // 第2章：血糖濃度・肝臓・腎臓
  // ==========================================

  {
    id: 'bio-018',
    category: '生物',
    type: 'single',
    question: 'インスリンを分泌するランゲルハンス島の細胞はどれか。',
    options: ['A細胞', 'B細胞', 'C細胞', 'D細胞'],
    answer: 'B細胞',
    correctAnswers: [1],
    explanation: 'ランゲルハンス島のB細胞はインスリンを分泌し、血糖濃度を低下させる。A細胞はグルカゴンを分泌する。'
  },
  {
    id: 'bio-019',
    category: '生物',
    type: 'single',
    question: '腎単位（ネフロン）を構成する基本的な組み合わせはどれか。',
    options: [
      '腎小体と集合管',
      '糸球体とボーマンのう',
      '腎小体と細尿管',
      'ボーマンのうと集合管'
    ],
    answer: '腎小体と細尿管',
    correctAnswers: [2],
    explanation: '腎単位（ネフロン）は腎小体と細尿管から構成される。腎小体は糸球体とボーマンのうからなる。集合管は複数のネフロンから尿を受け取る構造である。'
  },
  {
    id: 'bio-020',
    category: '生物',
    type: 'single',
    question: '肝臓で有害なアンモニアからつくられ、尿として排出される物質は何か。',
    options: ['尿酸', '尿素', 'クレアチニン', 'ビリルビン'],
    answer: '尿素',
    correctAnswers: [1],
    explanation: '肝臓では、タンパク質やアミノ酸の分解などで生じた有害なアンモニアが、比較的無害な尿素に変えられる。尿素は血液で腎臓に運ばれ、尿として排出される。'
  },
  {
    id: 'bio-021',
    category: '生物',
    type: 'multiple',
    question: 'question: question: 原尿中に含まれ、腎臓で再吸収される物質をすべて選べ。',
    options: [
      '水',
      'グルコース',
      'ナトリウムイオン',
      'クレアチニン',
      'タンパク質'
    ],
    answer: 'グルコース、ナトリウムイオン',
    correctAnswers: [1, 2],
    explanation: 'グルコースは通常、細尿管でほぼすべて再吸収される。ナトリウムイオンも必要量が再吸収される。水は尿にも含まれ、クレアチニンは尿中に排出される。タンパク質は通常、糸球体でほとんどろ過されない。'
  },
  {
    id: 'bio-022',
    category: '生物',
    type: 'written',
    question: '肝臓を構成する基本単位で、中心静脈や多数の肝細胞からなる構造を何というか。',
    options: [],
    answer: '肝小葉',
    correctAnswers: [],
    explanation: '肝小葉は肝臓の基本的な構造単位である。肝細胞が集まっており、中心部には中心静脈がある。'
  },
  {
    id: 'bio-023',
    category: '生物',
    type: 'written',
    question: '腎小体で糸球体を包み込んでいる袋状の構造を何というか。',
    options: [],
    answer: 'ボーマンのう',
    correctAnswers: [],
    explanation: 'ボーマンのうは糸球体を包む袋状の構造で、糸球体でろ過された液体を受け取る。'
  },
  {
    id: 'bio-024',
    category: '生物',
    type: 'written',
    question: '血液が糸球体からボーマンのうへこし出される現象を何というか。',
    options: [],
    answer: 'ろ過',
    correctAnswers: [],
    explanation: 'ろ過によって、血液中の水やグルコース、イオンなどの小さな物質がボーマンのうへ移動する。血球や多くのタンパク質は通常ろ過されない。'
  },
  {
    id: 'bio-025',
    category: '生物',
    type: 'single',
    question: '腎臓の糸球体からボーマンのうへ血液がろ過されるとき、通常ほとんど通過しないものはどれか。',
    options: ['水', 'グルコース', 'タンパク質', 'ナトリウムイオン'],
    answer: 'タンパク質',
    correctAnswers: [2],
    explanation: '血球や多くのタンパク質は大きいため、通常は糸球体を通過しにくい。一方、水やグルコース、ナトリウムイオンなどはろ過される。'
  },
  {
    id: 'bio-026',
    category: '生物',
    type: 'multiple',
    question: '肝臓の働きとして正しいものをすべて選べ。',
    options: [
      'グリコーゲンの合成と貯蔵',
      'アンモニアから尿素を合成する。',
      '古くなった赤血球の分解に関係する。',
      'アルコールなどの有害物質を分解する。',
      '尿を生成する。'
    ],
    answer: 'グリコーゲンの合成と貯蔵、尿素の合成、古い赤血球の分解への関与、有害物質の分解',
    correctAnswers: [0, 1, 2, 3],
    explanation: '肝臓には栄養分の貯蔵・合成、アンモニアからの尿素合成、有害物質の分解、胆汁の生成などの働きがある。尿を生成するのは腎臓である。'
  },
  {
    id: 'bio-027',
    category: '生物',
    type: 'written',
    question: 'ランゲルハンス島のA細胞から分泌され、血糖濃度を上昇させるホルモンは何か。',
    options: [],
    answer: 'グルカゴン',
    correctAnswers: [],
    explanation: 'グルカゴンはランゲルハンス島のA細胞から分泌され、主に肝臓でグリコーゲンの分解などを促進して血糖濃度を上昇させる。'
  },
  {
    id: 'bio-028',
    category: '生物',
    type: 'written',
    question: '肝臓でグルコースが多数結合してつくられ、貯蔵される物質は何か。',
    options: [],
    answer: 'グリコーゲン',
    correctAnswers: [],
    explanation: 'グリコーゲンは多数のグルコースが結合した多糖で、肝臓や筋肉に貯蔵される。必要に応じて分解され、エネルギー源などとして利用される。'
  },
  {
    id: 'bio-029',
    category: '生物',
    type: 'written',
    question: '細尿管などで原尿中の必要な物質が再び血液中に取り込まれる過程を何というか。',
    options: [],
    answer: '再吸収',
    correctAnswers: [],
    explanation: '再吸収によって、水やグルコース、必要なイオンなどが原尿から血液中に戻される。'
  },
  {
    id: 'bio-030',
    category: '生物',
    type: 'written',
    question: '肝臓で古くなった赤血球のヘモグロビンが分解される過程で生じ、胆汁に含まれる黄色の色素は何か。',
    options: [],
    answer: 'ビリルビン',
    correctAnswers: [],
    explanation: 'ビリルビンはヘモグロビンの分解によって生じる黄色の色素で、胆汁の成分となる。'
  },
  {
    id: 'bio-031',
    category: '生物',
    type: 'written',
    question: '糸球体で血液がろ過され、ボーマンのうに集められた液体を何というか。',
    options: [],
    answer: '原尿',
    correctAnswers: [],
    explanation: '原尿は糸球体でろ過されてできる液体で、水やグルコース、イオン、尿素などを含む。血球や多くのタンパク質は通常ほとんど含まれない。'
  },
  {
    id: 'bio-032',
    category: '生物',
    type: 'single',
    question: '肝小葉の周辺部にあり、肝動脈・肝門脈・胆管が集まっている部分を何というか。',
    options: [
      '中心静脈',
      '肝三つ組（門脈域）',
      'ボーマンのう',
      'ランゲルハンス島'
    ],
    answer: '肝三つ組（門脈域）',
    correctAnswers: [1],
    explanation: '肝小葉の周辺部には、肝動脈の枝、肝門脈の枝、胆管が集まる門脈域がある。これらをまとめて肝三つ組と呼ぶことがある。'
  },
  {
    id: 'bio-033',
    category: '生物',
    type: 'multiple',
    question: '肝臓で行われる働きをすべて選べ。',
    options: [
      'アミノ酸からタンパク質を合成する。',
      'グルコースからグリコーゲンを合成する。',
      'グリコーゲンを分解してグルコースを供給する。',
      'アミノ酸などの分解で生じたアンモニアを尿素に変える。',
      'アルコールなどの有害物質を分解する。'
    ],
    answer: 'すべて正しい',
    correctAnswers: [0, 1, 2, 3, 4],
    explanation: '肝臓はタンパク質やグリコーゲンの合成・分解、尿素の合成、有害物質の分解など、さまざまな代謝に関わる。'
  },
  {
    id: 'bio-034',
    category: '生物',
    type: 'single',
    question: '糖尿病の人の尿にグルコースが含まれることがある理由として正しいものはどれか。',
    options: [
      '糸球体でグルコースが全くろ過されないため。',
      '血糖濃度が高くなり、原尿中のグルコースが再吸収能力の限界を超えるため。',
      '腎臓がグルコースを新しくつくるため。',
      'グルコースがタンパク質に変化するため。'
    ],
    answer: '血糖濃度が高くなり、原尿中のグルコースが再吸収能力の限界を超えるため。',
    correctAnswers: [1],
    explanation: '血糖濃度が非常に高くなると、原尿中のグルコース量も増加する。細尿管での再吸収能力を超えると、再吸収されなかったグルコースが尿中に排出される。'
  },

  // ==========================================
  // 第3章：体温と水分量の調節
  // ==========================================

  {
    id: 'bio-035',
    category: '生物',
    type: 'single',
    question: '体温が低下したとき、体温調節に関係して分泌が促進されるホルモンの組み合わせはどれか。',
    options: [
      'インスリンとバソプレシン',
      'バソプレシンとグルカゴン',
      'チロキシンと糖質コルチコイド',
      'インスリンとグルカゴン'
    ],
    answer: 'チロキシンと糖質コルチコイド',
    correctAnswers: [2],
    explanation: '寒冷時には代謝を高めるため、チロキシンや糖質コルチコイドなどの分泌が促進される。これらは体内での熱産生に関係する。'
  },
  {
    id: 'bio-036',
    category: '生物',
    type: 'single',
    question: '体内の水分量が減少したとき、下垂体後葉から放出され、腎臓の集合管で水の再吸収を促進するホルモンはどれか。',
    options: [
      'バソプレシン',
      'アドレナリン',
      'パラトルモン',
      'カルシトニン'
    ],
    answer: 'バソプレシン',
    correctAnswers: [0],
    explanation: 'バソプレシンは抗利尿ホルモンとも呼ばれ、腎臓の集合管で水の再吸収を促進する。その結果、尿量が減少する。'
  },
  {
    id: 'bio-037',
    category: '生物',
    type: 'multiple',
    question: '寒冷時に体温を上昇させたり、体温の低下を防いだりする働きをすべて選べ。',
    options: [
      '交感神経の働きによる皮膚の血管の収縮',
      '立毛筋の収縮',
      '骨格筋の小刻みな収縮（ふるえ）',
      '発汗の促進',
      '代謝の促進'
    ],
    answer: '皮膚の血管の収縮、立毛筋の収縮、骨格筋の小刻みな収縮、代謝の促進',
    correctAnswers: [0, 1, 2, 4],
    explanation: '寒冷時には皮膚の血管が収縮して熱の放散を抑える。また、ふるえによる筋肉の活動や代謝の促進によって熱を生み出す。発汗は体温を下げる働きである。'
  },
  {
    id: 'bio-038',
    category: '生物',
    type: 'written',
    question: '体内の水分量が減少したとき、腎臓の糸球体付近から分泌され、血圧調節に関わる酵素を何というか。',
    options: [],
    answer: 'レニン',
    correctAnswers: [],
    explanation: 'レニンは腎臓の傍糸球体細胞から分泌される。レニンはレニン・アンジオテンシン・アルドステロン系を通じて血圧や体液量の調節に関係する。'
  },
  {
    id: 'bio-039',
    category: '生物',
    type: 'single',
    question: '水分量の調節において、体液の浸透圧の変化を感知し、バソプレシンの分泌調節に関わる脳の部位はどこか。',
    options: ['大脳', '小脳', '脳幹', '視床下部'],
    answer: '視床下部',
    correctAnswers: [3],
    explanation: '視床下部には浸透圧の変化を感知する仕組みがあり、バソプレシンの分泌調節や飲水行動に関係する。'
  },
  {
    id: 'bio-040',
    category: '生物',
    type: 'multiple',
    question: '体温が高いとき、体温を低下させるために起こる反応をすべて選べ。',
    options: [
      '皮膚の血管の拡張',
      '立毛筋の収縮',
      '汗腺からの発汗の促進',
      '代謝の抑制',
      '骨格筋のふるえ'
    ],
    answer: '皮膚の血管の拡張、発汗の促進、代謝の抑制',
    correctAnswers: [0, 2, 3],
    explanation: '暑いときには皮膚の血管が拡張して熱を放散しやすくなり、発汗による蒸発で体温を下げる。代謝を抑えることも熱産生を減らす方向に働く。'
  },
  {
    id: 'bio-041',
    category: '生物',
    type: 'written',
    question: '水分が失われて体液の浸透圧が上昇したとき、脳の渇中枢が刺激されて生じる欲求を何というか。',
    options: [],
    answer: '渇き',
    correctAnswers: [],
    explanation: '体液の浸透圧が上昇すると、視床下部の仕組みが働いて飲水行動が促される。これが「渇き」である。'
  },
  {
    id: 'bio-042',
    category: '生物',
    type: 'multiple',
    question: '体内の水分量が減少し、体液の浸透圧が上昇したときに起こる反応をすべて選べ。',
    options: [
      '視床下部が水分の減少を感知する。',
      '下垂体後葉からバソプレシンの放出が促進される。',
      '腎臓の集合管で水の再吸収が増加する。',
      '尿量が減少する。',
      '飲水行動が促される。'
    ],
    answer: 'すべて正しい',
    correctAnswers: [0, 1, 2, 3, 4],
    explanation: '水分が不足すると視床下部が浸透圧の上昇を感知し、バソプレシンの放出や飲水行動を促す。腎臓で水の再吸収が増加するため、尿量は減少する。'
  },

  // ==========================================
  // 第4章：生体防御・自然免疫・獲得免疫
  // ==========================================

  {
    id: 'bio-043',
    category: '生物',
    type: 'single',
    question: '皮膚や粘膜による防御、食細胞による食作用など、過去の感染経験に関係なく働く免疫を何というか。',
    options: [
      '獲得免疫',
      '自然免疫',
      '免疫記憶',
      '体液性免疫'
    ],
    answer: '自然免疫',
    correctAnswers: [1],
    explanation: '自然免疫は生まれつき備わっている防御の仕組みである。皮膚や粘膜、好中球やマクロファージなどの食作用が含まれる。'
  },
  {
    id: 'bio-044',
    category: '生物',
    type: 'single',
    question: 'T細胞が分化・成熟する場所はどこか。',
    options: ['骨髄', '脾臓', '胸腺', 'リンパ節'],
    answer: '胸腺',
    correctAnswers: [2],
    explanation: 'T細胞は骨髄でつくられた後、胸腺に移動して分化・成熟する。B細胞は骨髄で成熟する。'
  },
  {
    id: 'bio-045',
    category: '生物',
    type: 'single',
    question: '樹状細胞やマクロファージなどが取り込んだ異物の断片を細胞表面に提示し、リンパ球に伝える働きを何というか。',
    options: ['抗原提示', '食作用', 'クラススイッチ', '免疫寛容'],
    answer: '抗原提示',
    correctAnswers: [0],
    explanation: '抗原提示は、取り込んだ異物を分解し、その一部を細胞表面に示す働きである。ヘルパーT細胞などの活性化につながる。'
  },
  {
    id: 'bio-046',
    category: '生物',
    type: 'multiple',
    question: '食作用を行う代表的な細胞をすべて選べ。',
    options: [
      '好中球',
      'マクロファージ',
      '樹状細胞',
      'キラーT細胞',
      'B細胞'
    ],
    answer: '好中球、マクロファージ、樹状細胞',
    correctAnswers: [0, 1, 2],
    explanation: '好中球、マクロファージ、樹状細胞は異物を取り込む食作用を行う。キラーT細胞は感染細胞などを攻撃し、B細胞は抗体産生に関係する。'
  },
  {
    id: 'bio-047',
    category: '生物',
    type: 'written',
    question: '組織が傷ついたときなどにマスト細胞から放出され、毛細血管を拡張させる物質は何か。',
    options: [],
    answer: 'ヒスタミン',
    correctAnswers: [],
    explanation: 'ヒスタミンは炎症反応に関わる物質で、毛細血管の拡張や血管の透過性の上昇を引き起こす。'
  },
  {
    id: 'bio-048',
    category: '生物',
    type: 'written',
    question: 'ウイルスに感染した細胞やがん細胞などを直接攻撃するリンパ球を何というか。',
    options: [],
    answer: 'キラーT細胞',
    correctAnswers: [],
    explanation: 'キラーT細胞は感染細胞やがん細胞などを認識し、直接攻撃する働きを持つ。細胞性免疫の中心的な細胞である。'
  },
  {
    id: 'bio-049',
    category: '生物',
    type: 'written',
    question: 'B細胞が分化した形質細胞が抗体をつくり、体液中に放出する免疫を何というか。',
    options: [],
    answer: '体液性免疫',
    correctAnswers: [],
    explanation: '体液性免疫では、B細胞が形質細胞に分化し、抗体を産生する。抗体は特定の抗原と結合して働く。'
  },
  {
    id: 'bio-050',
    category: '生物',
    type: 'single',
    question: '白血球のうち、リンパ球に分類されないものはどれか。',
    options: [
      '好中球',
      'T細胞',
      'B細胞',
      'NK細胞'
    ],
    answer: '好中球',
    correctAnswers: [0],
    explanation: '好中球は食作用を行う顆粒球であり、リンパ球ではない。T細胞、B細胞、NK細胞はリンパ球に分類される。'
  },
  {
    id: 'bio-051',
    category: '生物',
    type: 'single',
    question: '免疫における「自己」と「非自己」の識別について正しいものはどれか。',
    options: [
      '免疫系は自分の体の細胞を常に攻撃する。',
      '免疫系は自己の物質に対して免疫反応が起こりにくい状態を保っている。',
      'T細胞やB細胞は自己の物質だけを攻撃する。',
      '非自己を認識する仕組みは自然免疫だけに存在する。'
    ],
    answer: '免疫系は自己の物質に対して免疫反応が起こりにくい状態を保っている。',
    correctAnswers: [1],
    explanation: '免疫系には自己の成分を攻撃しないようにする仕組みがあり、これを免疫寛容という。この仕組みが破綻すると自己免疫疾患につながることがある。'
  },
  {
    id: 'bio-052',
    category: '生物',
    type: 'multiple',
    question: 'リンパ球に分類される細胞をすべて選べ。',
    options: [
      '好中球',
      'NK細胞',
      'T細胞',
      'B細胞',
      'マクロファージ'
    ],
    answer: 'NK細胞、T細胞、B細胞',
    correctAnswers: [1, 2, 3],
    explanation: 'リンパ球にはT細胞、B細胞、NK細胞が含まれる。好中球やマクロファージは食作用に関わる細胞である。'
  },
  {
    id: 'bio-053',
    category: '生物',
    type: 'written',
    question: '活性化したB細胞が分化し、大量の抗体を産生する細胞を何というか。',
    options: [],
    answer: '形質細胞',
    correctAnswers: [],
    explanation: '形質細胞はB細胞から分化した細胞で、大量の抗体を産生して体液中に放出する。'
  },
  {
    id: 'bio-054',
    category: '生物',
    type: 'written',
    question: 'T細胞の表面にあり、抗原を認識するための受容体をアルファベット3文字で何というか。',
    options: [],
    answer: 'TCR',
    correctAnswers: [],
    explanation: 'TCRはT細胞受容体のことで、抗原提示細胞などが提示する抗原の断片を認識する。'
  },
  {
    id: 'bio-055',
    category: '生物',
    type: 'multiple',
    question: '抗原提示を行う代表的な細胞をすべて選べ。',
    options: [
      '樹状細胞',
      'マクロファージ',
      '好中球',
      'B細胞',
      'キラーT細胞'
    ],
    answer: '樹状細胞、マクロファージ、B細胞',
    correctAnswers: [0, 1, 3],
    explanation: '樹状細胞、マクロファージ、B細胞は抗原提示を行うことができる。特に樹状細胞は、ナイーブT細胞の活性化に重要である。'
  },
  {
    id: 'bio-056',
    category: '生物',
    type: 'single',
    question: '獲得免疫について誤っているものはどれか。',
    options: [
      '特定の抗原に対して特異的に働く。',
      '過去に侵入した抗原を記憶する仕組みがある。',
      '初めての感染では、反応が現れるまでに時間がかかることがある。',
      '食細胞だけが抗体をつくり、T細胞やB細胞は関与しない。'
    ],
    answer: '食細胞だけが抗体をつくり、T細胞やB細胞は関与しない。',
    correctAnswers: [3],
    explanation: '獲得免疫にはT細胞やB細胞が関与する。抗体を産生するのは、B細胞から分化した形質細胞である。'
  },
  {
    id: 'bio-057',
    category: '生物',
    type: 'multiple',
    question: '獲得免疫に分類されるもの、または密接に関係するものをすべて選べ。',
    options: [
      'キラーT細胞による感染細胞の破壊',
      'B細胞が分化して抗体を産生すること',
      '食細胞による非特異的な食作用',
      '一度侵入した抗原に素早く対応する二次応答',
      '皮膚による物理的防御'
    ],
    answer: 'キラーT細胞による感染細胞の破壊、B細胞による抗体産生、二次応答',
    correctAnswers: [0, 1, 3],
    explanation: 'キラーT細胞による攻撃、B細胞による抗体産生、免疫記憶を利用した二次応答は獲得免疫に関係する。食作用や皮膚の防御は自然免疫に分類される。'
  },
  {
    id: 'bio-058',
    category: '生物',
    type: 'written',
    question: 'T細胞が成熟する器官を何というか。',
    options: [],
    answer: '胸腺',
    correctAnswers: [],
    explanation: 'T細胞は骨髄でつくられた後、胸腺で分化・成熟する。胸腺は胸骨の後方に位置する器官である。'
  },

  // ==========================================
  // 第5章：免疫の応用と病気
  // ==========================================

  {
    id: 'bio-059',
    category: '生物',
    type: 'single',
    question: '抗原に対する抗体をあらかじめ動物につくらせ、その抗体を含む血清を投与する治療法を何というか。',
    options: [
      '予防接種',
      '血清療法',
      '免疫チェックポイント阻害',
      'ツベルクリン反応'
    ],
    answer: '血清療法',
    correctAnswers: [1],
    explanation: '血清療法は、すでにつくられた抗体を含む血清などを投与する方法である。効果が比較的速く現れるが、免疫記憶は基本的につくられない。'
  },
  {
    id: 'bio-060',
    category: '生物',
    type: 'single',
    question: 'HIVが主に感染し、免疫の働きを低下させる細胞はどれか。',
    options: [
      'キラーT細胞',
      'ヘルパーT細胞',
      '赤血球',
      '血小板'
    ],
    answer: 'ヘルパーT細胞',
    correctAnswers: [1],
    explanation: 'HIVは主にヘルパーT細胞に感染する。ヘルパーT細胞は免疫反応の調節に重要なため、減少すると免疫機能が大きく低下する。'
  },
  {
    id: 'bio-061',
    category: '生物',
    type: 'single',
    question: '花粉やダニなど、アレルギー反応を引き起こす原因となる物質を何というか。',
    options: ['抗原', 'アレルゲン', 'インターフェロン', 'フェロモン'],
    answer: 'アレルゲン',
    correctAnswers: [1],
    explanation: 'アレルゲンはアレルギー反応を引き起こす原因となる物質である。花粉やダニ、食物などが代表例である。'
  },
  {
    id: 'bio-062',
    category: '生物',
    type: 'multiple',
    question: '自己の組織や細胞に対して免疫反応が起こる自己免疫疾患の例をすべて選べ。',
    options: [
      '1型糖尿病',
      '重症筋無力症',
      '関節リウマチ',
      '花粉症',
      'エイズ'
    ],
    answer: '1型糖尿病、重症筋無力症、関節リウマチ',
    correctAnswers: [0, 1, 2],
    explanation: '1型糖尿病、重症筋無力症、関節リウマチは自己免疫疾患の例である。花粉症はアレルギー、エイズはHIV感染による免疫不全に関係する。'
  },
  {
    id: 'bio-063',
    category: '生物',
    type: 'written',
    question: 'ワクチン接種などによって体内に残り、同じ抗原が再び侵入したときに素早い免疫反応を可能にする細胞を何というか。',
    options: [],
    answer: '記憶細胞',
    correctAnswers: [],
    explanation: '記憶細胞は一度出会った抗原の情報を保持する。再び同じ抗原が侵入すると、速く強い二次応答が起こる。'
  },
  {
    id: 'bio-064',
    category: '生物',
    type: 'written',
    question: '初めて体内に侵入した抗原に対して起こる、最初の免疫応答を何というか。',
    options: [],
    answer: '一次応答',
    correctAnswers: [],
    explanation: '一次応答は、初めて侵入した抗原に対して起こる免疫反応である。二度目以降は記憶細胞の働きによって、より速く強い二次応答が起こる。'
  },
  {
    id: 'bio-065',
    category: '生物',
    type: 'single',
    question: 'がん細胞が免疫の攻撃を逃れる仕組みに関係する、PD-1とPD-L1の結合について正しいものはどれか。',
    options: [
      'キラーT細胞の働きを強める。',
      'キラーT細胞の活性化を抑制する。',
      '赤血球を増加させる。',
      '抗体を直接分解する。'
    ],
    answer: 'キラーT細胞の活性化を抑制する。',
    correctAnswers: [1],
    explanation: 'がん細胞などが持つPD-L1が、T細胞上のPD-1と結合すると、T細胞の攻撃を抑える信号が伝わることがある。免疫チェックポイント阻害薬は、この抑制の仕組みを妨げる薬である。'
  },
  {
    id: 'bio-066',
    category: '生物',
    type: 'single',
    question: 'ワクチンについて正しい記述はどれか。',
    options: [
      '病原体の毒性を強めたものを接種する。',
      '抗原を利用して記憶細胞をつくらせ、二次応答を利用する。',
      '一度接種すれば、すべての病原体に一生感染しなくなる。',
      '他人の抗体を常に体内でつくり続ける。'
    ],
    answer: '抗原を利用して記憶細胞をつくらせ、二次応答を利用する。',
    correctAnswers: [1],
    explanation: 'ワクチンは病原体の抗原などを利用して免疫記憶を形成させる。将来、同じ病原体が侵入した際に、素早い二次応答が起こることを利用している。'
  },
  {
    id: 'bio-067',
    category: '生物',
    type: 'single',
    question: '臓器移植などで、移植された組織が非自己と認識され、免疫系から攻撃を受ける現象を何というか。',
    options: [
      'アナフィラキシーショック',
      '自己免疫疾患',
      '拒絶反応',
      '日和見感染'
    ],
    answer: '拒絶反応',
    correctAnswers: [2],
    explanation: '拒絶反応は、移植された臓器や組織が非自己と認識され、免疫系によって攻撃される現象である。'
  },
  {
    id: 'bio-068',
    category: '生物',
    type: 'multiple',
    question: 'HIV感染やエイズについて正しい記述をすべて選べ。',
    options: [
      'HIVは主にヘルパーT細胞に感染する。',
      '免疫の働きが極度に低下することがある。',
      '健康な人では発症しにくい感染症にかかりやすくなることがある。',
      'HIVはRNAを遺伝情報として持つ。',
      'HIVはアレルギー反応の一種である。'
    ],
    answer: 'A、B、C、D',
    correctAnswers: [0, 1, 2, 3],
    explanation: 'HIVはRNAウイルスで、主にヘルパーT細胞に感染する。免疫機能が低下すると、通常は発症しにくい病原体による日和見感染が起こりやすくなる。'
  },
  {
    id: 'bio-069',
    category: '生物',
    type: 'written',
    question: '自己の組織や細胞を免疫系が攻撃することで起こる疾患の総称を何というか。',
    options: [],
    answer: '自己免疫疾患',
    correctAnswers: [],
    explanation: '自己免疫疾患は、免疫系が自分自身の組織や細胞を誤って攻撃することで起こる疾患である。'
  },
  {
    id: 'bio-070',
    category: '生物',
    type: 'written',
    question: '食物やハチ毒などを原因として、急激に起こる重篤な全身性のアレルギー反応を何というか。',
    options: [],
    answer: 'アナフィラキシーショック',
    correctAnswers: [],
    explanation: 'アナフィラキシーショックは、急激で重い全身性のアレルギー反応である。血圧低下や呼吸困難などを伴うことがあり、緊急の対応が必要になる。'
  },
  {
    id: 'bio-071',
    category: '生物',
    type: 'written',
    question: '抗原と、それに対応する抗体が特異的に結合する反応を何というか。',
    options: [],
    answer: '抗原抗体反応',
    correctAnswers: [],
    explanation: '抗体は特定の抗原と特異的に結合する。この結合によって、異物を無力化したり、排除しやすくしたりする。'
  },
  {
    id: 'bio-072',
    category: '生物',
    type: 'single',
    question: 'mRNAワクチンについて正しい記述はどれか。',
    options: [
      '病原体そのものを必ず体内で増殖させる。',
      '抗原となるタンパク質の情報を持つmRNAを利用し、体内で抗原をつくらせる。',
      '抗体そのものを体内で増やす薬である。',
      '免疫反応を一切起こさない。'
    ],
    answer: '抗原となるタンパク質の情報を持つmRNAを利用し、体内で抗原をつくらせる。',
    correctAnswers: [1],
    explanation: 'mRNAワクチンは、抗原となるタンパク質の設計情報を持つmRNAを利用する。細胞がその情報をもとに抗原をつくり、免疫反応を誘導する。'
  },
  {
    id: 'bio-073',
    category: '生物',
    type: 'single',
    question: 'HIVの遺伝情報を担う物質は何か。',
    options: [
      '二本鎖DNA',
      'RNA',
      'タンパク質',
      'セルロース'
    ],
    answer: 'RNA',
    correctAnswers: [1],
    explanation: 'HIVはRNAを遺伝情報として持つレトロウイルスである。逆転写酵素によってRNAからDNAをつくり、宿主細胞の染色体に組み込む。'
  },
  {
    id: 'bio-074',
    category: '生物',
    type: 'multiple',
    question: 'ABO式血液型に関係する正しい記述をすべて選べ。',
    options: [
      '赤血球の表面にはA抗原やB抗原が存在する。',
      '血しょう中には抗A抗体や抗B抗体が存在する場合がある。',
      'A抗原やB抗原は赤血球表面の糖鎖に関係する。',
      '異なる血液型の血液を混ぜると、抗原抗体反応によって赤血球が凝集することがある。',
      'すべての人が同じ抗体を持っている。'
    ],
    answer: 'A、B、C、D',
    correctAnswers: [0, 1, 2, 3],
    explanation: 'ABO式血液型は赤血球表面のA抗原・B抗原と、血しょう中の抗A抗体・抗B抗体の組み合わせで決まる。適合しない血液を混ぜると凝集反応が起こることがある。'
  },
  {
    id: 'bio-075',
    category: '生物',
    type: 'written',
    question: '結核菌に感染したことがあるかを調べるため、皮膚の反応を利用して行う検査を何というか。',
    options: [],
    answer: 'ツベルクリン反応',
    correctAnswers: [],
    explanation: 'ツベルクリン反応は、結核菌に対する免疫反応を利用した検査である。過去の感染などによって感作されている場合、注射部位に発赤や硬結が生じることがある。'
  },
  {
    id: 'bio-076',
    category: '生物',
    type: 'written',
    question: '臓器移植などの際に、免疫系による拒絶反応を抑えるために使われる薬を何というか。',
    options: [],
    answer: '免疫抑制剤',
    correctAnswers: [],
    explanation: '免疫抑制剤は免疫反応を抑える薬であり、臓器移植後の拒絶反応を抑える目的などで使用される。'
  },
  {
    id: 'bio-077',
    category: '生物',
    type: 'written',
    question: '体内に入った抗原に対して、抗体をつくる働きを担う細胞は何か。',
    options: [],
    answer: 'B細胞',
    correctAnswers: [],
    explanation: 'B細胞は抗原を認識して活性化し、形質細胞に分化する。形質細胞が抗体を産生する。'
  },
  {
    id: 'bio-078',
    category: '生物',
    type: 'single',
    question: '血清療法と予防接種の違いについて正しいものはどれか。',
    options: [
      '血清療法は記憶細胞をつくらせることを主な目的とする。',
      '予防接種は完成した抗体を直接投与する方法である。',
      '血清療法は抗体を含む血清などを投与し、予防接種は免疫記憶をつくることを目的とする。',
      'どちらも免疫とは関係がない。'
    ],
    answer: '血清療法は抗体を含む血清などを投与し、予防接種は免疫記憶をつくることを目的とする。',
    correctAnswers: [2],
    explanation: '血清療法は完成した抗体を外から補う方法で、比較的速く効果が得られる。一方、予防接種は抗原を利用して自分の免疫系に記憶細胞をつくらせる方法である。'
  },
  {
    id: 'bio-079',
    category: '生物',
    type: 'multiple',
    question: '自然免疫に関係するものをすべて選べ。',
    options: [
      '皮膚による物理的防御',
      '粘膜による防御',
      '好中球による食作用',
      'マクロファージによる食作用',
      '記憶細胞による二次応答'
    ],
    answer: '皮膚による防御、粘膜による防御、好中球の食作用、マクロファージの食作用',
    correctAnswers: [0, 1, 2, 3],
    explanation: '皮膚や粘膜、好中球やマクロファージによる食作用は自然免疫に含まれる。記憶細胞による二次応答は獲得免疫に関係する。'
  },
  {
    id: 'bio-080',
    category: '生物',
    type: 'written',
    question: '初回よりも2回目以降の同じ抗原の侵入に対して、速く強く起こる免疫反応を何というか。',
    options: [],
    answer: '二次応答',
    correctAnswers: [],
    explanation: '二次応答は、記憶細胞が残っているため、同じ抗原が再び侵入した際に一次応答よりも速く強く起こる免疫反応である。'
  },
    {
    id: 'bio-081',
    category: '生物',
    type: 'single',
    question: '内分泌腺から分泌され、血液によって運ばれて特定の器官に作用する物質を何というか。',
    options: ['酵素', 'ホルモン', '栄養素', '胆汁'],
    answer: 'ホルモン',
    correctAnswers: [1],
    explanation: 'ホルモンは内分泌腺などから分泌され、血液によって運ばれて特定の器官や細胞に作用する物質である。'
  },
  {
    id: 'bio-082',
    category: '生物',
    type: 'single',
    question: '脳の視床下部と直接つながっており、ほかの内分泌腺を調節するホルモンなどを分泌する器官はどれか。',
    options: ['肝臓', 'すい臓', '下垂体', '腎臓'],
    answer: '下垂体',
    correctAnswers: [2],
    explanation: '下垂体は視床下部とつながっており、ほかの内分泌腺の働きを調節するホルモンなどを分泌する。'
  },
  {
    id: 'bio-083',
    category: '生物',
    type: 'single',
    question: 'すい臓のランゲルハンス島のB細胞から分泌され、血糖濃度を下げる働きを持つホルモンはどれか。',
    options: ['グルカゴン', 'インスリン', 'アドレナリン', 'チロキシン'],
    answer: 'インスリン',
    correctAnswers: [1],
    explanation: 'インスリンは血糖濃度を下げる働きを持つホルモンで、すい臓のB細胞から分泌される。'
  },
  {
    id: 'bio-084',
    category: '生物',
    type: 'single',
    question: 'すい臓のランゲルハンス島のA細胞から分泌され、血糖濃度を上げる働きを持つホルモンはどれか。',
    options: ['インスリン', 'グルカゴン', 'バソプレシン', 'パラトルモン'],
    answer: 'グルカゴン',
    correctAnswers: [1],
    explanation: 'グルカゴンは肝臓でのグリコーゲンの分解などを促し、血糖濃度を上げる働きを持つ。'
  },
  {
    id: 'bio-085',
    category: '生物',
    type: 'written',
    question: 'ホルモンの分泌量が一定の範囲に保たれるために、最終産物や効果が前の段階に戻って影響を与える仕組みを何というか。',
    options: [],
    answer: 'フィードバック',
    correctAnswers: [],
    explanation: 'フィードバックは、ある段階の結果が前の段階に影響を与え、全体の働きを調節する仕組みである。'
  },
  {
    id: 'bio-086',
    category: '生物',
    type: 'single',
    question: '血糖濃度の調節において、おもに血液中の糖（グルコース）を貯蔵する標的器官となるのはどこか。',
    options: ['肺', '肝臓', '心臓', '胃'],
    answer: '肝臓',
    correctAnswers: [1],
    explanation: '肝臓はグルコースをグリコーゲンに変えて貯蔵し、必要に応じてグルコースに戻す働きを持つ。'
  },
  {
    id: 'bio-087',
    category: '生物',
    type: 'single',
    question: '肝臓において、グルコースが多数結合して貯蔵される物質の名前はどれか。',
    options: ['デンプン', 'グリコーゲン', 'セルロース', 'アミノ酸'],
    answer: 'グリコーゲン',
    correctAnswers: [1],
    explanation: 'グリコーゲンは多数のグルコースが結合した物質で、主に肝臓や筋肉に貯蔵される。'
  },
  {
    id: 'bio-088',
    category: '生物',
    type: 'single',
    question: '肝臓でタンパク質などを分解したときに出る有害なアンモニアを、比較的無害な物質に変えるものはどれか。',
    options: ['尿素', '乳酸', 'ブドウ糖', '脂肪酸'],
    answer: '尿素',
    correctAnswers: [0],
    explanation: '肝臓では有害なアンモニアが比較的無害な尿素に変えられ、尿として体外に排出される。'
  },
  {
    id: 'bio-089',
    category: '生物',
    type: 'single',
    question: '腎臓のネフロン（腎単位）を構成する、糸球体とそれを包むボーマンのうを合わせた部分を何というか。',
    options: ['細尿管', '集合管', '腎小体', '腎盂'],
    answer: '腎小体',
    correctAnswers: [2],
    explanation: '腎小体は糸球体とボーマンのうからなり、血液のろ過が行われる部分である。'
  },
  {
    id: 'bio-090',
    category: '生物',
    type: 'single',
    question: '血液が糸球体からボーマンのうへこし出される現象を何というか。',
    options: ['再吸収', 'ろ過', '分泌', '凝集'],
    answer: 'ろ過',
    correctAnswers: [1],
    explanation: 'ろ過は糸球体で血液中の液体成分などがこし出され、ボーマンのうに入る過程である。'
  },
  {
    id: 'bio-091',
    category: '生物',
    type: 'written',
    question: '腎臓の細尿管や集合管で、原尿中の必要な成分が再び血液中に取り出される過程を何というか。',
    options: [],
    answer: '再吸収',
    correctAnswers: [],
    explanation: '再吸収は原尿に含まれる水やグルコースなどの必要な成分を、再び血液中に取り戻す過程である。'
  },
  {
    id: 'bio-092',
    category: '生物',
    type: 'written',
    question: '糸球体からボーマンのうにこし出されたばかりの液体成分を何というか。',
    options: [],
    answer: '原尿',
    correctAnswers: [],
    explanation: '原尿は血液が糸球体でろ過されてできた液体で、細尿管などを通る間に必要な成分が再吸収される。'
  },
  {
    id: 'bio-093',
    category: '生物',
    type: 'single',
    question: '体温や水分量の調節などにおいて、全身の自律神経系や内分泌系を統合している脳の中枢はどこか。',
    options: ['小脳', '大脳', '視床下部', '延髄'],
    answer: '視床下部',
    correctAnswers: [2],
    explanation: '視床下部は自律神経系や内分泌系を調節し、体温や水分量などの調節に関わる。'
  },
  {
    id: 'bio-094',
    category: '生物',
    type: 'single',
    question: '体内の水分量が減少したとき、脳下垂体後葉から分泌されて腎臓での水の再吸収を促進するホルモンはどれか。',
    options: ['アドレナリン', 'バソプレシン（抗利尿ホルモン）', 'インスリン', 'チロキシン'],
    answer: 'バソプレシン（抗利尿ホルモン）',
    correctAnswers: [1],
    explanation: 'バソプレシンは腎臓での水の再吸収を促進し、尿量を減らして体内の水分量を保つ。'
  },
  {
    id: 'bio-095',
    category: '生物',
    type: 'written',
    question: '寒冷な環境のときなどに、骨格筋を小刻みに収縮させて発熱量を増やす現象を何というか。',
    options: [],
    answer: '震え',
    correctAnswers: [],
    explanation: '震えは骨格筋が小刻みに収縮することで熱を生み出し、体温を保とうとする反応である。'
  },
  {
    id: 'bio-096',
    category: '生物',
    type: 'single',
    question: '細菌などの異物が体内に侵入したとき、食作用を行う白血球の組み合わせとして正しいものはどれか。',
    options: ['好中球・マクロファージ', 'T細胞・B細胞', 'キラーT細胞・NK細胞', '形質細胞・記憶細胞'],
    answer: '好中球・マクロファージ',
    correctAnswers: [0],
    explanation: '好中球やマクロファージは食作用によって細菌などの異物を取り込んで分解する。'
  },
  {
    id: 'bio-097',
    category: '生物',
    type: 'single',
    question: '異物の侵入に対して、過去の感染経験に関わらず最初から備わっている仕組みを何というか。',
    options: ['獲得免疫（適応免疫）', '自然免疫', '免疫記憶', '二次応答'],
    answer: '自然免疫',
    correctAnswers: [1],
    explanation: '自然免疫は生まれつき備わっている防御の仕組みで、異物の侵入に対してすばやく働く。'
  },
  {
    id: 'bio-098',
    category: '生物',
    type: 'single',
    question: '獲得免疫のうち、T細胞が感染細胞などを直接攻撃して破壊する仕組みを何というか。',
    options: ['体液性免疫', '細胞性免疫', '自然免疫', '抗原抗体反応'],
    answer: '細胞性免疫',
    correctAnswers: [1],
    explanation: '細胞性免疫では、キラーT細胞などが感染した細胞を直接攻撃する。'
  },
  {
    id: 'bio-099',
    category: '生物',
    type: 'single',
    question: '獲得免疫のうち、B細胞が分化してできた細胞が抗体を産生して行う免疫を何というか。',
    options: ['細胞性免疫', '体液性免疫', '自然免疫', '炎症'],
    answer: '体液性免疫',
    correctAnswers: [1],
    explanation: '体液性免疫では、B細胞から分化した形質細胞が抗体をつくり、異物に対抗する。'
  },
  {
    id: 'bio-100',
    category: '生物',
    type: 'single',
    question: '骨髄でつくられたT細胞が成熟するために移動する、胸骨の前方にある器官はどれか。',
    options: ['脾臓', '肝臓', '胸腺', '腎臓'],
    answer: '胸腺',
    correctAnswers: [2],
    explanation: 'T細胞は骨髄でつくられた後、胸腺に移動して成熟する。'
  },
  {
    id: 'bio-101',
    category: '生物',
    type: 'written',
    question: '樹状細胞などが取り込んだ異物の断片を細胞の表面に提示し、リンパ球に伝える働きを何というか。',
    options: [],
    answer: '抗原提示',
    correctAnswers: [],
    explanation: '抗原提示は、異物の情報をリンパ球に伝え、獲得免疫を始動させる重要な働きである。'
  },
  {
    id: 'bio-102',
    category: '生物',
    type: 'written',
    question: '抗原と特異的に結合するタンパク質の総称を何というか。',
    options: [],
    answer: '抗体',
    correctAnswers: [],
    explanation: '抗体は抗原と特異的に結合するタンパク質で、免疫グロブリンとも呼ばれる。'
  },
  {
    id: 'bio-103',
    category: '生物',
    type: 'written',
    question: '活性化したB細胞が分化して大きくなり、大量の抗体を産生する細胞を何というか。',
    options: [],
    answer: '形質細胞',
    correctAnswers: [],
    explanation: '形質細胞は活性化したB細胞から分化し、大量の抗体を産生する細胞である。'
  },
  {
    id: 'bio-104',
    category: '生物',
    type: 'single',
    question: 'あらかじめ無毒化した病原体（抗原）などを接種し、体内に記憶細胞をつくらせる処置を何というか。',
    options: ['血清療法', '予防接種（ワクチン）', '免疫抑制', '免疫寛容'],
    answer: '予防接種（ワクチン）',
    correctAnswers: [1],
    explanation: '予防接種ではワクチンを接種し、免疫記憶を形成することで、将来の感染に備える。'
  },
  {
    id: 'bio-105',
    category: '生物',
    type: 'single',
    question: '一度免疫ができたあと、同じ抗原が再び体内に侵入したときに起こる、素早く強い免疫応答を何というか。',
    options: ['一次応答', '二次応答', '自然免疫', '炎症'],
    answer: '二次応答',
    correctAnswers: [1],
    explanation: '二次応答は記憶細胞が働くため、同じ抗原が再び侵入したときに速く強く起こる。'
  },
  {
    id: 'bio-106',
    category: '生物',
    type: 'single',
    question: 'エイズ（AIDS）の原因となるヒト免疫不全ウイルス（HIV）が主に感染し、破壊してしまう細胞はどれか。',
    options: ['赤血球', 'ヘルパーT細胞', 'キラーT細胞', '好中球'],
    answer: 'ヘルパーT細胞',
    correctAnswers: [1],
    explanation: 'HIVは主にヘルパーT細胞に感染するため、免疫の働きが低下する。'
  },
  {
    id: 'bio-107',
    category: '生物',
    type: 'single',
    question: '臓器移植などの際に、移植された組織が「非自己」と認識されて攻撃を受ける現象を何というか。',
    options: ['アレルギー', '自己免疫疾患', '拒絶反応', '日和見感染'],
    answer: '拒絶反応',
    correctAnswers: [2],
    explanation: '拒絶反応は、移植された組織を異物として認識し、免疫系が攻撃する反応である。'
  },
  {
    id: 'bio-108',
    category: '生物',
    type: 'single',
    question: '花粉やダニなど、アレルギーを引き起こす原因となる抗原のことを何というか。',
    options: ['アレルゲン', 'インターフェロン', 'トキソイド', 'マーカー'],
    answer: 'アレルゲン',
    correctAnswers: [0],
    explanation: 'アレルゲンは、花粉やダニなどアレルギー反応の原因となる抗原である。'
  },
  {
    id: 'bio-109',
    category: '生物',
    type: 'written',
    question: '自己の組織や細胞に対して免疫反応が起きてしまい、からだを攻撃してしまう疾患の総称を何というか。',
    options: [],
    answer: '自己免疫疾患',
    correctAnswers: [],
    explanation: '自己免疫疾患は、本来は自分を守る免疫が、自分自身の組織や細胞を攻撃してしまう疾患である。'
  },
  {
    id: 'bio-110',
    category: '生物',
    type: 'written',
    question: '食物やハチ毒などが原因で急激に起こる、生命に危険を及ぼす重篤なアレルギー症状を何というか。',
    options: [],
    answer: 'アナフィラキシーショック',
    correctAnswers: [],
    explanation: 'アナフィラキシーショックは、全身に急激なアレルギー反応が起こり、血圧低下などを伴うことがある重篤な状態である。'
  },
]


// ==========================================
// 問題ごとの自動難易度設定
// ==========================================

const difficultyById = {
  // 簡単
  'bio-001': 'easy',
  'bio-008': 'easy',
  'bio-009': 'easy',
  'bio-011': 'easy',
  'bio-016': 'easy',
  'bio-017': 'easy',
  'bio-018': 'easy',
  'bio-020': 'easy',
  'bio-023': 'easy',
  'bio-024': 'easy',
  'bio-027': 'easy',
  'bio-028': 'easy',
  'bio-029': 'easy',
  'bio-031': 'easy',
  'bio-036': 'easy',
  'bio-041': 'easy',
  'bio-043': 'easy',
  'bio-044': 'easy',
  'bio-047': 'easy',
  'bio-048': 'easy',
  'bio-053': 'easy',
  'bio-058': 'easy',
  'bio-061': 'easy',
  'bio-064': 'easy',
  'bio-069': 'easy',
  'bio-076': 'easy',
  'bio-077': 'easy',
    'bio-081': 'easy',
  'bio-082': 'easy',
  'bio-083': 'easy',
  'bio-084': 'easy',
  'bio-085': 'easy',
  'bio-086': 'easy',
  'bio-087': 'easy',
  'bio-088': 'easy',
  'bio-089': 'easy',
  'bio-090': 'easy',
  'bio-091': 'easy',
  'bio-092': 'easy',
  'bio-093': 'easy',
  'bio-094': 'easy',
  'bio-095': 'easy',
  'bio-096': 'easy',
  'bio-097': 'easy',
  'bio-098': 'easy',
  'bio-099': 'easy',
  'bio-100': 'easy',
  'bio-101': 'easy',
  'bio-102': 'easy',
  'bio-103': 'easy',
  'bio-104': 'easy',
  'bio-105': 'easy',
  'bio-106': 'easy',
  'bio-107': 'easy',
  'bio-108': 'easy',
  'bio-109': 'easy',
  'bio-110': 'easy',
  

  // 普通
  'bio-003': 'normal',
  'bio-004': 'normal',
  'bio-006': 'normal',
  'bio-007': 'normal',
  'bio-010': 'normal',
  'bio-012': 'normal',
  'bio-013': 'normal',
  'bio-014': 'normal',
  'bio-015': 'normal',
  'bio-019': 'normal',
  'bio-021': 'normal',
  'bio-022': 'normal',
  'bio-025': 'normal',
  'bio-026': 'normal',
  'bio-030': 'normal',
  'bio-035': 'normal',
  'bio-039': 'normal',
  'bio-046': 'normal',
  'bio-049': 'normal',
  'bio-050': 'normal',
  'bio-052': 'normal',
  'bio-054': 'normal',
  'bio-056': 'normal',
  'bio-057': 'normal',
  'bio-059': 'normal',
  'bio-060': 'normal',
  'bio-063': 'normal',
  'bio-067': 'normal',
  'bio-070': 'normal',
  'bio-071': 'normal',
  'bio-073': 'normal',
  'bio-075': 'normal',
  'bio-079': 'normal',
  'bio-080': 'normal',

  // 難しい
  'bio-002': 'hard',
  'bio-005': 'hard',
  'bio-032': 'hard',
  'bio-033': 'hard',
  'bio-034': 'hard',
  'bio-037': 'hard',
  'bio-038': 'hard',
  'bio-040': 'hard',
  'bio-042': 'hard',
  'bio-045': 'hard',
  'bio-051': 'hard',
  'bio-055': 'hard',
  'bio-062': 'hard',
  'bio-065': 'hard',
  'bio-066': 'hard',
  'bio-068': 'hard',
  'bio-072': 'hard',
  'bio-074': 'hard',
  'bio-078': 'hard',
}

// 各問題に難易度を追加
const questionsWithDifficulty = templateQuestions.map((question) => ({
  ...question,
  difficulty: difficultyById[question.id] || 'normal',
}))

export default questionsWithDifficulty
