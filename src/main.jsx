import React, { Component, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class StartupErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[StudyAI起動診断] React描画エラー:', error, info)
    window.dispatchEvent(new CustomEvent('studyai-startup-error', {
      detail: (error && (error.stack || error.message)) || String(error)
    }))
  }

  render() {
    if (this.state.error) {
      return (
        <main style={{ padding: 24, color: '#222', background: '#fff', minHeight: '100vh', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          <h1>StudyAI 起動エラー</h1>
          <p>次のエラーが画面表示を止めています。</p>
          <pre>{this.state.error.stack || this.state.error.message || String(this.state.error)}</pre>
        </main>
      )
    }
    return this.props.children
  }
}

function MountSignal() {
  useEffect(() => {
    window.__STUDYAI_MOUNTED__ = true
  }, [])
  return null
}

const rootElement = document.getElementById('root')
if (!rootElement) {
  window.dispatchEvent(new CustomEvent('studyai-startup-error', { detail: '#root element not found' }))
} else {
  createRoot(rootElement).render(
    <StartupErrorBoundary>
      <>
        <App />
        <MountSignal />
      </>
    </StartupErrorBoundary>
  )
}
