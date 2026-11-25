import React from "react";

const ITEMS = [
  { id: "home", label: "ホーム", icon: "⌂" },
  { id: "list", label: "問題", icon: "▤" },
  { id: "study", label: "学習", icon: "◎" },
  { id: "weak", label: "弱点", icon: "◇" },
  { id: "mypage", label: "マイページ", icon: "○" }
];

export default function BottomNavigation({ active, onNavigate, hasIncompleteStudy = false }) {
  return (
    <nav className="v3-bottom-nav" aria-label="メインナビゲーション">
      {ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`v3-nav-item ${active === item.id ? "is-active" : ""}`}
          aria-current={active === item.id ? "page" : undefined}
          onClick={() => onNavigate(item.id)}
        >
          <span className="v3-nav-icon" aria-hidden="true">{item.icon}</span>
          <span>{item.label}</span>
          {item.id === "study" && hasIncompleteStudy ? <i className="v3-nav-dot" aria-label="未完了の学習があります" /> : null}
        </button>
      ))}
    </nav>
  );
}
