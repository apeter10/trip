/* 正式頁（已套主題）的截圖：與預覽比對用，並拍地圖失敗時的備援面板。 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const mock = fs.readFileSync(path.join(__dirname, '..', 'build', 'mock_maps.js'), 'utf8');
const dir = path.join(__dirname, 'final'), outDir = path.join(__dirname, 'shots');
(async () => {
  const server = http.createServer((req, res) => {
    fs.readFile(path.join(dir, decodeURIComponent(req.url.split('?')[0])), (e, d) => {
      if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, {'content-type':'text/html; charset=utf-8'}); res.end(d); }
    });
  }).listen(0);
  const browser = await chromium.launch();
  for (const id of ['a','b','c','d','e']) {
    for (const mode of ['ok','auth']) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.addInitScript(m => { window.__MOCK_MODE = m; }, mode);
      await page.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://127.0.0.1')) return r.continue(); if (u.startsWith('https://maps.googleapis.com/maps/api/js')) return r.fulfill({status:200,contentType:'text/javascript',body:mock}); return r.abort(); });
      await page.goto(`http://127.0.0.1:${server.address().port}/fukuoka-${id}.html`, { waitUntil: 'load' });
      await page.waitForTimeout(700);
      if (mode === 'ok') {
        await page.screenshot({ path: `${outDir}/F${id}-m-1top.png`, fullPage: true, clip: { x: 0, y: 0, width: 390, height: 1500 } });
        const el = (await page.$$('.day'))[1]; const box = await el.boundingBox();
        const y = box.y + (await page.evaluate(() => window.scrollY)) - 10;
        await page.screenshot({ path: `${outDir}/F${id}-m-3day.png`, fullPage: true, clip: { x: 0, y, width: 390, height: 1500 } });
      } else {
        const el = (await page.$$('.mapfallback'))[1];
        if (!el) { console.log('no fallback', id); }
        else {
          const box = await el.boundingBox();
          const y = box.y + (await page.evaluate(() => window.scrollY)) - 90;
          await page.screenshot({ path: `${outDir}/F${id}-m-fallback.png`, fullPage: true, clip: { x: 0, y, width: 390, height: 900 } });
        }
      }
      await ctx.close();
    }
  }
  await browser.close(); server.close(); console.log('done');
})().catch(e => { console.error(e); process.exit(1); });
