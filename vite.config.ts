import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

/** Reference screenshots and large source pictures kept in public/ must never ship in the web build or the APK. */
const SCREENSHOT_FILE = /^(screenshot[_ -].*\.(jpe?g|png|webp)|app_bg\.png|ludo_sticker\.png|snake&dagger\.png)$/i;

/** The finished game may only run its own code and talk to nobody. Build only: the dev server needs inline scripts. */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "worker-src 'self' blob:", // confetti draws in a worker
  "connect-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const contentSecurityPolicy = (): Plugin => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY }, injectTo: 'head-prepend' },
  ],
});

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
    contentSecurityPolicy(),
  ],
});
