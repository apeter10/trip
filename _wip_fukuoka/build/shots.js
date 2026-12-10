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
    const H = await page.evaluate(() => document.documentElement.scrollHeight);
    console.log(name, 'page height', H);
    const sels = { hero:'header.hero', status:'#status', info:'#info', overview:'#overview', veg:'#veg', weather:'#weather', cost:'#cost', footer:'footer' };
    for (const [k, sel] of Object.entries(sels)) { const el = await page.$(sel); if (el) await el.screenshot({ path: `${outDir}/${name}-${k}.png` }); }
    const days = await page.$$('.day');
    for (let i = 0; i < days.length; i++) await days[i].screenshot({ path: `${outDir}/${name}-day${i+1}.png` });
    await ctx.close();
  }
  await browser.close(); server.close();
})();
