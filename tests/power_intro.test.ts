import assert from 'node:assert';
import fs from 'node:fs';
import { isPowerIntroSeen, markPowerIntroSeen, placeCard, POWER_INTRO_STORAGE_KEY } from '../src/utils/powerIntro';

const store = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
console.log('--- TEST SUITE: first-time intro of the three powers ---');
const check = (ok: boolean, msg: string) => { assert.ok(ok, msg); console.log(`✅ PASS: ${msg}`); };

check(!isPowerIntroSeen(), 'a new player gets the intro');
markPowerIntroSeen();
check(isPowerIntroSeen() && store.get(POWER_INTRO_STORAGE_KEY) === 'true', 'it is remembered on the phone');
store.clear();
check(isPowerIntroSeen(), 'it does not repeat in one run even if the phone could not save it');

const card = { width: 220, height: 135 };
for (const screen of [{ width: 320, height: 640 }, { width: 412, height: 915 }, { width: 740, height: 340 }]) {
  for (const spot of [{ x: screen.width / 2, y: 110, r: 30 }, { x: 40, y: screen.height * 0.5, r: 30 }, { x: screen.width - 40, y: screen.height * 0.5, r: 30 }]) {
    for (const prefer of ['above', 'below'] as const) {
      const p = placeCard(spot, card, screen, prefer);
      const inside = p.left >= 0 && p.top >= 0 && p.left + card.width <= screen.width && p.top + card.height <= screen.height;
      const covers = p.left < spot.x + spot.r && p.left + card.width > spot.x - spot.r && p.top < spot.y + spot.r && p.top + card.height > spot.y - spot.r;
      check(inside && !covers, `${screen.width}x${screen.height}, power at ${spot.x},${spot.y}: card ${p.side} is on screen and leaves the power visible`);
    }
  }
}

const css = fs.readFileSync('src/index.css', 'utf8');
const hex = (name: string) => css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))![1];
const lum = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
for (const [bg, text] of [['--ui-home-red-2', '--text-light'], ['--ui-home-ice-3', '--text-light'], ['--ui-home-sun-2', '--text-dark']]) {
  check(contrast(hex(bg), hex(text)) >= 4.5, `${text} is readable on ${bg}`);
}
