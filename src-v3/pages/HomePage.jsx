import Icon from '../components/Icon.jsx'

const ACTIONS = [
  { id: 'register', label: '問題を登録', detail: '1問ずつ作成', icon: 'plus' },
  { id: 'bulk', label: 'まとめて登録', detail: '複数問を一度に', icon: 'book' },
  { id: 'study', label: '暗記モード', detail: '今日の学習を始める', icon: 'brain' },
  { id: 'list', label: '問題一覧', detail: '登録した問題を管理', icon: 'book' },
  { id: 'weak', label: '苦手問題', detail: '復習したい問題を確認', icon: 'chart' },
  { id: 'templates', label: 'テンプレ問題', detail: '収録問題を追加', icon: 'sparkles' },
  { id: 'aiGenerate', label: 'AI問題生成', detail: '資料から問題を作成', icon: 'sparkles' },
  { id: 'ai', label: 'AIチャット', detail: '学習の質問・解説', icon: 'brain' },
  { id: 'pythonLab', label: 'Python Lab', detail: 'コードを実行して学ぶ', icon: 'book' },
  { id: 'mypage', label: 'マイページ', detail: '目標・テーマ・設定', icon: 'chart' },
]

export default function HomePage({ onNavigate }) {
  return (
    <div className="v3-home-page">
      <header className="v3-home-header">
        <div className="v3-brand-mark"><Icon name="sparkles" size={20} /></div>
        <div>
          <p className="v3-eyebrow">YOUR PERSONAL LEARNING SPACE</p>
          <h1>StudyAI</h1>
        </div>
      </header>

      <section className="v3-welcome-card">
        <div className="v3-welcome-copy">
          <span className="v3-section-kicker">STUDY SESSION</span>
          <h2>今日の学習を始めよう。</h2>
          <p>問題・学習履歴・AIサポートをひとつにつなぐ学習スペース。</p>
        </div>
        <button type="button" className="v3-primary-button" onClick={() => onNavigate('study')}>
          学習を始める <Icon name="arrow" size={18} />
        </button>
      </section>

      <div className="v3-section-heading">
        <div>
          <span className="v3-section-kicker">QUICK ACCESS</span>
          <h2>学習メニュー</h2>
        </div>
      </div>

      <section className="v3-action-grid" aria-label="学習メニュー">
        {ACTIONS.map((action) => (
          <button
            type="button"
            className="v3-action-card"
            key={action.id}
            onClick={() => onNavigate(action.id)}
          >
            <span className="v3-action-icon"><Icon name={action.icon} size={21} /></span>
            <span className="v3-action-copy">
              <strong>{action.label}</strong>
              <small>{action.detail}</small>
            </span>
            <span className="v3-action-arrow"><Icon name="arrow" size={16} /></span>
          </button>
        ))}
      </section>
    </div>
  )
}
