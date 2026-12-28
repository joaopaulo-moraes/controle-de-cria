import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const ehBuildTauri = Boolean(process.env.TAURI_ENV_PLATFORM)

// https://vite.dev/config/
export default defineConfig({
  clearScreen: false,
  // No GitHub Pages o site fica em usuario.github.io/controle-de-cria/, não
  // na raiz — só nesse build (feito pela Action de publicação) o caminho
  // muda. Localmente e no Tauri continua "/".
  base: process.env.GITHUB_PAGES ? '/controle-de-cria/' : '/',
  plugins: [
    react(),
    tailwindcss(),
    // Desativa o service worker dentro do app Windows (Tauri) para que o
    // botão "Atualizar agora" reflita imediatamente a nova versão instalada.
    ...(!ehBuildTauri
      ? [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['logo.png'],
            manifest: {
              name: 'Controle de Cria — Fazenda São Lourenço',
              short_name: 'Controle de Cria',
              description: 'Controle do rebanho de cria, para uso sem internet.',
              start_url: '.',
              display: 'standalone',
              background_color: '#F7F1E4',
              theme_color: '#4A2E1A',
              lang: 'pt-BR',
              icons: [
                {
                  src: 'icones/icon-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                  purpose: 'any',
                },
                {
                  src: 'icones/icon-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'any',
                },
                {
                  src: 'icones/icon-maskable.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'maskable',
                },
              ],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,png,woff2}'],
              clientsClaim: true,
              skipWaiting: true,
            },
          }),
        ]
      : []),
  ],
})
