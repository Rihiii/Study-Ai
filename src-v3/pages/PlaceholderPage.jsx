import Icon from '../components/Icon.jsx'

export default function PlaceholderPage({ title, description, onBack, isDark = false }) {
  return (
    <section className={'v3-placeholder-page' + (isDark ? ' is-dark' : '')}>
      <header className="v3-subpage-header">
        <button type="button" className="v3-back-button" onClick={onBack} aria-label="ホームへ戻る">
          <Icon name="arrow" size={19} />
        </button>
        <div>
          <span className="v3-section-kicker">STUDYAI V3</span>
          <h1>{title}</h1>
        </div>
      </header>
      <div className="v3-placeholder-card">
        <span className="v3-placeholder-mark"><Icon name="sparkles" size={24} /></span>
        <h2>新しい構成で準備しています。</h2>
        <p>{description}</p>
        <p className="v3-placeholder-note">
          このプレビューは画面基盤の確認用です。V1の仕様と既存データの接続を確認しながら、機能を順番に新規実装します。
        </p>
      </div>
    </section>
  )
}
