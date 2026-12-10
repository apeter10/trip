/* 對預覽頁逐一切換風格並截圖。
   用法：node shots_styles.js <preview.html> <outDir> [styleIds=0,a,b,c,d,e] [set=review|sheet] */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const [,, file, outDir, idsArg, setArg] = process.argv;
const ids = (idsArg || '0,a,b,c,d,e').split(',');
const SET = setArg || 'review';
(async () => {
  const dir = path.dirname(file), base = path.basename(file);
  const server = http.createServer((req, res) => {
    fs.readFile(path.join(dir, decodeURIComponent(req.url.split('?')[0])), (e, d) => {
      if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, {'content-type':'text/html; charset=utf-8'}); res.end(d); }
    });
  }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}/${base}`;
  const browser = await chromium.launch();
  const views = SET === 'sheet'
    ? [['m', { width: 390, height: 844 }, 2], ['d', { width: 1280, height: 900 }, 1]]
    : [['m', { width: 390, height: 844 }, 1], ['d', { width: 1280, height: 900 }, 1]];
  for (const [vn, vp, dsf] of views) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dsf });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load' });
    await page.addStyleTag({ content: '.stybar{display:none!important} body{padding-bottom:0!important}' });
    for (const id of ids) {
      await page.evaluate(i => { document.getElementById('sty-' + i).checked = true; }, id);
      await page.waitForTimeout(150);
      async function clip(tag, sel, idx, h, offset) {
        let y = 0;
        if (sel) {
          const els = await page.$$(sel); const el = els[idx]; if (!el) { console.log('missing', sel, idx); return; }
          const box = await el.boundingBox();
          y = box.y + (await page.evaluate(() => window.scrollY)) + (offset || 0);
        }
        const total = await page.evaluate(() => document.documentElement.scrollHeight);
        const hh = Math.min(h, total - y);
        await page.screenshot({ path: `${outDir}/${id}-${vn}-${tag}.png`, fullPage: true, clip: { x: 0, y: Math.max(0, y), width: vp.width, height: hh } });
      }
      if (vn === 'm') {
        await clip('1top', null, 0, 1500);
        await clip('2info', '#info', 0, 1500, -10);
        await clip('3day', '.day', 1, 1700, -10);
        await clip('4map', '.day-body > h3', 1, 900, -14);
        await clip('5veg', '#veg', 0, 1300, -10);
        if (SET === 'review') {
          await clip('6cost', '#cost', 0, 1200, -10);
          await clip('7foot', 'footer', 0, 700, -300);
          await clip('8weather', '#weather', 0, 1300, -10);
          await clip('9status2', '.banner.note', 0, 1300, -10);
        }
      } else {
        await clip('1top', null, 0, 950);
        await clip('2info', '#info', 0, 900, -10);
        await clip('3day', '.day', 1, 1100, -10);
        await clip('4overview', '#overview', 0, 800, -10);
        if (SET === 'review') {
          await clip('5map', '.day .mapbox', 1, 800, -120);
          await clip('6veg', '#veg', 0, 900, -10);
          await clip('7foot', 'footer', 0, 500, -200);
        }
      }
    }
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log('done', ids.join(','), SET);
})().catch(e => { console.error(e); process.exit(1); });
