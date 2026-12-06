import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // PWA：ホーム画面に置けるようにする（詳細設計書 1章）。
    // 開発中（npm run dev）は動かさない。古い画面が残って確認がややこしくならないように
    VitePWA({
      registerType: 'autoUpdate', // 新しい版を公開したら、次に開いたときに自動で入れ替わる
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'ほどマップ',
        short_name: 'ほどマップ',
        description: '頭のモヤモヤを、どの端末からでも迷わず整理できるマインドマップ',
        lang: 'ja',
        start_url: '/maps',
        scope: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#111111',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // 画面の部品（JS・CSS・画像）だけを端末に置く。マップの中身（Supabaseとの通信）は置かない
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
      },
      devOptions: { enabled: false },
    }),
  ],
})
