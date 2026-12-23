import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { icons } from './icons-plugin'

// Tauri attend un port fixe et affiche lui-même les erreurs de compilation Rust.
export default defineConfig({
  plugins: [svelte(), icons()],
  clearScreen: false,
  build: { rolldownOptions: { input: ['index.html', 'splash.html'] } },
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
})
