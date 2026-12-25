import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, existsSync } from 'node:fs';
import { PWA_ICONS } from './build/pwaIcons.js';

// PWAアイコンPNGをdistへ書き出す（リポジトリにはbase64テキストで保持）
const pwaIcons = {
  name: 'pwa-icons',
  generateBundle() {
    for (const [fileName, b64] of Object.entries(PWA_ICONS)) {
      this.emitFile({ type: 'asset', fileName, source: Buffer.from(b64, 'base64') });
    }
    // スタートシグナルの音（リポジトリにはbase64テキストで保持）
    const soundPath = 'public/sounds/start-signal.part-0.b64.txt';
    if (existsSync(soundPath)) {
      const b64 = readFileSync(soundPath, 'utf8').trim();
      this.emitFile({ type: 'asset', fileName: 'sounds/start-signal.mp3', source: Buffer.from(b64, 'base64') });
    }
  },
};

export default defineConfig({ plugins: [react(), pwaIcons], server: { host: true } });
