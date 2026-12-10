const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const file = process.argv[2], outDir = process.argv[3];
const dir = path.dirname(file), base = path.basename(file);
const mock = fs.readFileSync(path.join(__dirname, 'mock_maps.js'), 'utf8');
(async () => {
  const server = http.createServer((req, res) => { fs.readFile(path.join(dir, decodeURIComponent(req.url.split('?')[0])), (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, {'content-type':'text/html; charset=utf-8'}); res.end(d); } }); }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}/${base}`;
  const browser = await chromium.launch();
  for (const [name, vp] of [['m', {width:390,height:844}], ['d', {width:1280,height:900}]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.addInitScript(() => { window.__MOCK_MODE = 'ok'; });
    await page.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://127.0.0.1')) return r.continue(); if (u.startsWith('https://maps.googleapis.com/maps/api/js')) return r.fulfill({status:200,contentType:'text/javascript',body:mock}); return r.abort(); });
    await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(500);
    // clip helper: screenshot a region of the page starting at element top, with fixed height
    async function clip(sel, idx, h, tag, offset) {
      const els = await page.$$(sel); const el = els[idx]; if (!el) return;
      const box = await el.boundingBox();
      const y = box.y + (await page.evaluate(() => window.scrollY)) + (offset || 0);
      await page.screenshot({ path: `${outDir}/${name}-${tag}.png`, fullPage: true, clip: { x: 0, y, width: vp.width, height: h } });
    }
    await clip('.day', 0, 1500, 'day1-top');
    await clip('.day', 0, 1500, 'day1-mid', 1500);
    await clip('.day', 4, 1500, 'day5-top');
    await clip('.day .mapbox', 4, 700, 'day5-map', -120);
    await clip('.day', 2, 1400, 'day3-top');
    await clip('#veg', 0, 1500, 'veg-top');
    await clip('#veg', 0, 1500, 'veg-mid', 1500);
    await clip('#cost', 0, 1500, 'cost-top');
    await clip('#weather', 0, 1500, 'weather-top');
    await ctx.close();
  }
  await browser.close(); server.close();
})();
