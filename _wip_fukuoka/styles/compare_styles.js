/* 逐元素比對「預覽頁切到某風格」與「正式頁套該風格」的計算後樣式，確認兩者一致。 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const mock = fs.readFileSync(path.join(__dirname, '..', 'build', 'mock_maps.js'), 'utf8');
const root = __dirname;
const PROPS = ['display','position','color','backgroundColor','backgroundImage','backgroundSize','backgroundPosition','backgroundRepeat','fontFamily','fontSize','fontWeight','lineHeight','letterSpacing',
  'marginTop','marginRight','marginBottom','marginLeft','paddingTop','paddingRight','paddingBottom','paddingLeft',
  'borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth','borderTopStyle','borderRightStyle','borderBottomStyle','borderLeftStyle',
  'borderTopColor','borderRightColor','borderBottomColor','borderLeftColor','borderTopLeftRadius','borderBottomRightRadius','boxShadow','textDecorationLine','textDecorationColor','textDecorationThickness',
  'opacity','width','height','gridTemplateColumns','gap','flexBasis','transform','writingMode','overflowX','content','whiteSpace','textAlign','verticalAlign','colorScheme','minHeight','top','left'];
function collect(PROPS) {
  const out = [];
  const els = document.querySelectorAll('header.hero, header.hero *, .container, .container *, footer, footer *');
  for (const el of els) {
    if (el.closest('.mapbox') && !el.classList.contains('mapbox')) continue;
    if (el.closest('.leglist') && !el.classList.contains('leglist')) continue;
    if (el.closest('.stybar')) continue;
    const rec = [el.tagName + '.' + (typeof el.className === 'string' ? el.className : '')];
    for (const pseudo of [null, '::before', '::after']) {
      const cs = getComputedStyle(el, pseudo);
      if (pseudo && (cs.content === 'none' || cs.content === 'normal')) { rec.push(pseudo + ':none'); continue; }
      const isBox = el.classList.contains('mapbox') || el.classList.contains('leglist') || !!el.querySelector('.leglist,.mapbox');  /* 內含地圖／車程清單的容器：高度會因預覽的示意文字而不同 */
      const isThead = el.tagName === 'THEAD';  /* 手機版以絕對定位隱藏，top/left 的計算值會隨它在頁面中的位置變動 */
      rec.push(PROPS.filter(p => !(isBox && (p === 'height' || p === 'width')) && !(isThead && (p === 'top' || p === 'left'))).map(p => p + '=' + cs[p]).join(';'));
    }
    out.push(rec);
  }
  return out;
}
(async () => {
  const server = http.createServer((req, res) => {
    fs.readFile(path.join(root, decodeURIComponent(req.url.split('?')[0])), (e, d) => {
      if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, {'content-type':'text/html; charset=utf-8'}); res.end(d); }
    });
  }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  let bad = 0;
  for (const w of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
    const pv = await ctx.newPage();
    await pv.goto(base + '/out/fukuoka-styles-preview.html', { waitUntil: 'load' });
    await pv.addStyleTag({ content: '.stybar{display:none!important} body{padding-bottom:0!important}' });
    for (const id of ['a','b','c','d','e']) {
      await pv.evaluate(i => { document.getElementById('sty-' + i).checked = true; }, id);
      await pv.waitForTimeout(150);
      const A = await pv.evaluate(collect, PROPS);
      const fp = await ctx.newPage();
      await fp.addInitScript(() => { window.__MOCK_MODE = 'ok'; });
      await fp.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://127.0.0.1')) return r.continue(); if (u.startsWith('https://maps.googleapis.com/maps/api/js')) return r.fulfill({status:200,contentType:'text/javascript',body:mock}); return r.abort(); });
      await fp.goto(base + `/final/fukuoka-${id}.html`, { waitUntil: 'load' });
      await fp.waitForTimeout(600);
      const B = await fp.evaluate(collect, PROPS);
      let diffs = 0; const samples = [];
      if (A.length !== B.length) { diffs++; samples.push(`element count ${A.length} vs ${B.length}`); }
      const n = Math.min(A.length, B.length);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 4; k++) {
          if (A[i][k] !== B[i][k]) {
            diffs++;
            if (samples.length < 4) {
              const pa = String(A[i][k]).split(';'), pb = String(B[i][k]).split(';');
              const d = pa.filter((x, j) => x !== pb[j]).slice(0, 3).map((x, j) => x + ' ≠ ' + (pb[pa.indexOf(x)] || ''));
              samples.push(A[i][0] + ' [' + ['tag','el','::before','::after'][k] + '] ' + d.join(' | '));
            }
          }
        }
      }
      console.log((diffs ? '  ✗ ' : '  ✓ ') + `[${id}] w=${w} elements=${n} diffs=${diffs}`);
      samples.forEach(s => console.log('      ', s.slice(0, 300)));
      if (diffs) bad++;
      await fp.close();
    }
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(bad ? `\n✗ ${bad} 組不一致` : '\n✓ 預覽與正式頁的計算後樣式完全一致');
})().catch(e => { console.error(e); process.exit(1); });
