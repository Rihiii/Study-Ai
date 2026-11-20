
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'studyai-logo.svg'],
      manifest: {
        name: 'Study AI',
        short_name: 'Study AI',
        description: '毎日の勉強をサポートするAI学習アプリ',
        theme_color: '#08764d',
        background_color: '#f4faf4',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: '/studyai-logo.svg?v=20261120',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
})
