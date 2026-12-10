/* 檢查手機卡片模式下，儲存格內容被 flex 拆成多欄的情形（混有粗體與一般文字的儲存格）。 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const files = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  for (const file of files) {
    const dir = path.dirname(file), base = path.basename(file);
    const server = http.createServer((req, res) => {
      fs.readFile(path.join(dir, decodeURIComponent(req.url.split('?')[0])), (e, d) => {
        if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, {'content-type':'text/html; charset=utf-8'}); res.end(d); }
      });
    }).listen(0);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.route('**/*', r => r.request().url().startsWith('http://127.0.0.1') ? r.continue() : r.abort());
    await page.goto(`http://127.0.0.1:${server.address().port}/${base}`, { waitUntil: 'load' });
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const tds = [...document.querySelectorAll('table td')];
      let flex = 0, split = 0; const samples = [];
      for (const td of tds) {
        if (getComputedStyle(td).display !== 'flex') continue;
        flex++;
        const items = [...td.childNodes].filter(n => (n.nodeType === 3 && n.nodeValue.trim()) || n.nodeType === 1);
        if (items.length > 1) { split++; if (samples.length < 3) samples.push((td.getAttribute('data-label') || '') + '：' + td.textContent.trim().slice(0, 30)); }
      }
      return { tables: document.querySelectorAll('table').length, tds: tds.length, flex, split, samples };
    });
    console.log(base, JSON.stringify(r));
    await ctx.close(); server.close();
  }
  await browser.close();
})();
