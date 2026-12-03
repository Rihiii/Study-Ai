import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles/tokens.css'
import './styles/global.css'
import './styles/shell.css'
import './styles/navigation.css'
import './styles/home.css'
import './styles/question-library.css'
import './styles/study.css'
import './styles/placeholder.css'
import './styles/mypage.css'
import './styles/template-library.css'
import './styles/ai-generator.css'
import './styles/ai-chat.css'
import './styles/auth.css'

const root = document.getElementById('studyai-v3-root')

if (!root) {
  throw new Error('StudyAI V3 root element was not found.')
}

createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
