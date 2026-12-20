import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { PWA_ICONS } from './build/pwaIcons.js';

// PWAアイコンPNGをdistへ書き出す（リポジトリにはbase64テキストで保持）
const pwaIcons = {
  name: 'pwa-icons',
  generateBundle() {
    for (const [fileName, b64] of Object.entries(PWA_ICONS)) {
      this.emitFile({ type: 'asset', fileName, source: Buffer.from(b64, 'base64') });
    }
  },
};

export default defineConfig({ plugins: [react(), pwaIcons], server: { host: true } });
