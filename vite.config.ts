import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

/** Phone screenshots kept in public/ for reference must never ship in the web build or the APK. */
const SCREENSHOT_FILE = /^screenshot[_ -].*\.(jpe?g|png|webp)$/i;

const dropScreenshots = (): Plugin => {
  let outDir = 'dist';
  return {
    name: 'drop-reference-screenshots',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (!fs.existsSync(outDir)) return;
      for (const name of fs.readdirSync(outDir)) {
        if (SCREENSHOT_FILE.test(name)) fs.rmSync(path.join(outDir, name));
      }
    },
  };
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    dropScreenshots(),
  ],
});
