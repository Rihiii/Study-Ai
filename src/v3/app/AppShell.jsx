import React from "react";
import BottomNavigation from "./BottomNavigation.jsx";
import "./AppShell.css";
import "../features/questions/QuestionFeatures.css";

export default function AppShell({ activePage, onNavigate, children, hasIncompleteStudy = false, header = null }) {
  return (
    <div className="v3-app-viewport">
      <div className="v3-app-frame">
        {header ? <header className="v3-app-header">{header}</header> : null}
        <main className="v3-app-content" key={activePage}>
          {children}
        </main>
        <BottomNavigation active={activePage} onNavigate={onNavigate} hasIncompleteStudy={hasIncompleteStudy} />
      </div>
    </div>
  );
}
