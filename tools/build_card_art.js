#!/usr/bin/env node
// 產生首頁的手繪圖片到 assets/img/（畫法在 tools/card_art.js）。
//
//   node tools/build_card_art.js              全部重畫
//   node tools/build_card_art.js bishan ...   只畫指定的幾張（頁名，或 hero-wide／hero-tall）
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { LAUNCH } = require('./pw-env');

const OUT = path.join(__dirname, '..', 'assets', 'img');
const HERO = { 'hero-wide': [2400, 800, 2000], 'hero-tall': [1000, 1080, 900] };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(LAUNCH);
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
  await page.addScriptTag({ path: path.join(__dirname, 'card_art.js') });
  const all = [...Object.keys(HERO), ...(await page.evaluate(() => window.SCENE_NAMES))];
  const names = process.argv.slice(2).length ? process.argv.slice(2) : all;
  for (const name of names) {
    const size = HERO[name] || [1600, 900, 1200];
    const url = await page.evaluate(([n, s]) => window.render(n, ...s), [name, size]);
    const file = path.join(OUT, name + '.webp');
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(path.relative(process.cwd(), file), Math.round(fs.statSync(file).size / 1024) + ' KB');
  }
  await browser.close();
})();
