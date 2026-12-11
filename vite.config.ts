import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        // ライブラリを別ファイルに分ける。ほどマップのコードを直して公開し直しても、
        // ライブラリのファイルは名前が変わらないので、前に読んだものがそのまま使える（読み直しが少ない）。
        // React Flow（xyflow）はマップ画面を開いたときだけ読む（最初の画面では読まない）
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'vendor-router', test: /node_modules[\\/]react-router/ },
            { name: 'vendor-supabase', test: /node_modules[\\/]@supabase[\\/]/ },
            { name: 'vendor-xyflow', test: /node_modules[\\/]@xyflow[\\/]/ },
          ],
        },
      },
    },
  },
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
          // Androidがアイコンを丸や角丸に切り抜いても、マークが欠けないように余白を広くとった版
          { src: '/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 画面の部品（JS・CSS・画像）だけを端末に置く。マップの中身（Supabaseとの通信）は置かない
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // SNS用の画像は画面で使わないので、端末に置かない
        globIgnores: ['**/og-image.png'],
        navigateFallback: '/index.html',
        // 検索エンジン向けのファイルは、アプリの画面に置き換えずにそのまま見せる
        navigateFallbackDenylist: [/^\/robots\.txt$/, /^\/sitemap\.xml$/],
      },
      devOptions: { enabled: false },
    }),
  ],
})
