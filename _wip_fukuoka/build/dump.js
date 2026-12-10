const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const file = process.argv[2];
const dir = path.dirname(file), base = path.basename(file);
const mock = fs.readFileSync(path.join(__dirname, 'mock_maps.js'), 'utf8');
(async () => {
  const server = http.createServer((req, res) => { fs.readFile(path.join(dir, decodeURIComponent(req.url.split('?')[0])), (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, {'content-type':'text/html; charset=utf-8'}); res.end(d); } }); }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}/${base}`;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: {width:390,height:844} })).newPage();
  await page.addInitScript(() => { window.__MOCK_MODE = 'ok'; });
  await page.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://127.0.0.1')) return r.continue(); if (u.startsWith('https://maps.googleapis.com/maps/api/js')) return r.fulfill({status:200,contentType:'text/javascript',body:mock}); return r.abort(); });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(400);
  const out = await page.evaluate(() => {
    const strip = h => String(h || '').replace(/<[^>]+>/g, '');
    const L = [];
    DAYS.forEach(d => {
      L.push(`\n=== Day ${d.n} ${d.date} ${d.dow} | ${d.region} | 住宿: ${d.hotelLabel || P[d.hotelId].zh}`);
      d.items.forEach(i => L.push(`  ${i.t} [${i.role}${i.brief ? ',brief' : ''}] ${P[i.id].zh} ← ${strip(i.pdrive)} ${strip(i.pdist)} | dwell ${P[i.id].dwell || ''}`));
      L.push('  map: ' + d.mapSeq.map(s => s.num + ':' + s.id + '(' + P[s.id].lat + ',' + P[s.id].lng + ')').join(' → '));
    });
    L.push('\nheight ' + document.documentElement.scrollHeight);
    L.push('tel links: ' + [...document.querySelectorAll('a[href^="tel:"]')].map(a => a.getAttribute('href')).join(' '));
    L.push('ext links sample: ' + [...document.querySelectorAll('a.btnlink')].slice(0, 2).map(a => decodeURIComponent(a.href)).join('\n   '));
    return L.join('\n');
  });
  console.log(out);
  const el = (await page.$$('.day'))[4];
  const box = await el.boundingBox();
  await page.screenshot({ path: process.argv[3] + '/m-day5-brief.png', fullPage: true, clip: { x: 0, y: box.y, width: 390, height: 900 } });
  const st = await page.$('#status'); const b2 = await st.boundingBox();
  await page.screenshot({ path: process.argv[3] + '/m-status-top.png', fullPage: true, clip: { x: 0, y: b2.y, width: 390, height: 1400 } });
  await browser.close(); server.close();
})();
