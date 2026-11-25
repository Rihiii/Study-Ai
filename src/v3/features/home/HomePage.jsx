import React from "react";

const ACTIONS = [
  { id: "register", title: "問題を登録", description: "1問ずつ問題を作成する", symbol: "＋" },
  { id: "bulk", title: "一括登録", description: "複数の問題をまとめて登録", symbol: "▤" },
  { id: "templates", title: "テンプレ問題", description: "収録問題を自分の問題集へ追加", symbol: "▦" },
  { id: "aiGenerate", title: "AI問題生成", description: "資料から問題を作成", symbol: "✳" },
  { id: "ai", title: "AI学習アシスタント", description: "問題や学習内容を質問する", symbol: "✧" }
];

export default function HomePage({ stats = { total: 0, correct: 0 }, dailyGoal = 20, onNavigate }) {
  const accuracy = stats.total ? Math.round((stats.correct / stats.total) * 100) : 0;
  return (
    <section className="v3-home-page">
      <div className="v3-home-greeting">
        <p className="v3-eyebrow">YOUR STUDY SPACE</p>
        <h1>今日も一歩ずつ。</h1>
        <p>学習の記録を積み重ねていきましょう。</p>
      </div>
      <section className="v3-home-stats" aria-label="今日の学習状況">
        <div><span>今日の学習</span><strong>{stats.total}<small>問</small></strong></div>
        <div><span>正答率</span><strong>{accuracy}<small>%</small></strong></div>
        <div><span>今日の目標</span><strong>{dailyGoal}<small>問</small></strong></div>
      </section>
      <h2>学習メニュー</h2>
      <div className="v3-home-actions">
        {ACTIONS.map((action) => (
          <button key={action.id} type="button" onClick={() => onNavigate(action.id)}>
            <span aria-hidden="true">{action.symbol}</span>
            <span><strong>{action.title}</strong><small>{action.description}</small></span>
            <span aria-hidden="true">›</span>
          </button>
        ))}
      </div>
    </section>
  );
}
