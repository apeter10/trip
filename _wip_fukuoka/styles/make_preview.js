/* 產生「風格預覽頁」：把 fukuoka.html 渲染後的 DOM 存成靜態頁（不含任何 script），
   地圖以示意圖取代，並加上以 radio + :has() 切換的 5 種風格（不靠 JavaScript）。
   用法：node make_preview.js <fukuoka.html> <themesDir> <out.html> */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const [,, srcFile, themesDir, outFile] = process.argv;
const mock = fs.readFileSync(path.join(__dirname, '..', 'build', 'mock_maps.js'), 'utf8');

const THEMES = [
  { id: 'a', file: 'washi.css',   label: 'A 和紙' },
  { id: 'b', file: 'clean.css',   label: 'B 晴空' },
  { id: 'c', file: 'road.css',    label: 'C 公路' },
  { id: 'd', file: 'mag.css',     label: 'D 雜誌' },
  { id: 'e', file: 'picture.css', label: 'E 繪本' },
];
module.exports = { THEMES };

function scopeCss(css, id) {
  /* .T 是主題檔裡的根範圍記號。預覽頁換成零權重的 :where(:has(...))，正式頁換成 html，兩者權重相同。 */
  return css.replace(/\.T\b/g, `html:where(:has(#sty-${id}:checked))`);
}

const PV_CSS = `
/* ===== 預覽專用：風格切換列與地圖示意（不會進正式頁面） ===== */
body{padding-bottom:76px}
.stybar{position:fixed;left:0;right:0;bottom:0;z-index:9999;display:flex;gap:5px;align-items:stretch;justify-content:center;
  padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));background:rgba(17,20,24,.95);
  font:600 12.5px/1.2 system-ui,-apple-system,"PingFang TC","Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei",sans-serif;
  letter-spacing:0;box-shadow:0 -2px 10px rgba(0,0,0,.35)}
.stybar label{flex:1 1 0;max-width:120px;cursor:pointer;margin:0;min-width:0}
.stybar input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}
.stybar label span{display:block;padding:10px 2px;border-radius:999px;background:#2b3138;color:#e6edf3;
  border:1.5px solid #3b434c;white-space:nowrap;text-align:center;overflow:hidden}
.stybar input:checked + span{background:#fff;color:#111;border-color:#fff}
.stybar input:focus-visible + span{outline:2px solid #7db7ff;outline-offset:2px}
.pvmap{width:100%;height:100%;display:block;border-radius:inherit}
`;

const MAP_SVG = `<svg class="pvmap" viewBox="0 0 600 380" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="地圖示意">
<rect width="600" height="380" fill="#e8eaed"/>
<path d="M0 262 C90 240 170 300 290 292 S500 236 600 262 V380 H0Z" fill="#aad3df"/>
<path d="M392 0 h128 l36 84 l-112 44 l-84 -58z" fill="#cfe8c9"/>
<path d="M40 40 l90 -14 l34 70 l-96 30z" fill="#dde6d6"/>
<g fill="none" stroke="#ffffff" stroke-linecap="round" stroke-width="9">
<path d="M-10 120 C120 110 220 150 330 140 S520 90 610 110"/><path d="M150 -10 C160 90 130 170 170 250"/>
<path d="M300 -10 C310 80 350 150 340 250"/><path d="M450 130 C440 180 470 220 460 262"/><path d="M-10 200 C100 190 200 215 340 205"/>
</g>
<path d="M-10 60 C140 50 300 86 610 40" fill="none" stroke="#f6cf65" stroke-width="7" stroke-linecap="round"/>
<path d="M96 196 C120 150 150 128 214 138 S300 96 372 120 S470 150 498 196" fill="none" stroke="#1a73e8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
<g font-family="system-ui,sans-serif" font-size="13" font-weight="700" text-anchor="middle" fill="#fff">
<circle cx="96" cy="196" r="13" fill="#e53e3e" stroke="#fff" stroke-width="2"/><text x="96" y="200.5">0</text>
<circle cx="214" cy="138" r="13" fill="#2b6cb0" stroke="#fff" stroke-width="2"/><text x="214" y="142.5">1</text>
<circle cx="372" cy="120" r="13" fill="#2b6cb0" stroke="#fff" stroke-width="2"/><text x="372" y="124.5">2</text>
<circle cx="498" cy="196" r="13" fill="#2b6cb0" stroke="#fff" stroke-width="2"/><text x="498" y="200.5">3</text>
</g>
<rect x="150" y="330" width="300" height="30" rx="15" fill="#ffffff" fill-opacity=".9"/>
<text x="300" y="350" font-family="system-ui,sans-serif" font-size="13" text-anchor="middle" fill="#444">地圖示意（預覽頁不載入 Google 地圖）</text>
</svg>`;

async function build() {
  const dir = path.dirname(srcFile), base = path.basename(srcFile);
  const server = http.createServer((req, res) => {
    fs.readFile(path.join(dir, decodeURIComponent(req.url.split('?')[0])), (e, d) => {
      if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, {'content-type':'text/html; charset=utf-8'}); res.end(d); }
    });
  }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}/${base}`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.addInitScript(() => { window.__MOCK_MODE = 'ok'; });
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('http://127.0.0.1')) return r.continue();
    if (u.startsWith('https://maps.googleapis.com/maps/api/js')) return r.fulfill({ status: 200, contentType: 'text/javascript', body: mock });
    return r.abort();
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(800);

  let themeCss = '';
  for (const t of THEMES) {
    const f = path.join(themesDir, t.file);
    if (!fs.existsSync(f)) { console.log('  (skip, not written yet):', t.file); continue; }
    themeCss += `\n/* ===== 風格 ${t.label} ===== */\n` + scopeCss(fs.readFileSync(f, 'utf8'), t.id) + '\n';
  }

  const html = await page.evaluate(({ MAP_SVG, PV_CSS, themeCss, THEMES }) => {
    document.querySelectorAll('.mapbox').forEach(el => { el.removeAttribute('data-mock-map'); el.innerHTML = MAP_SVG; });
    document.querySelectorAll('.leglist').forEach(el => {
      const b = el.querySelector('b');
      if (b) b.textContent = '🛣️ 各段行車（預覽用的示意數字；正式頁面由 Google Routes 即時計算）';
    });
    document.querySelectorAll('script').forEach(s => s.remove());
    const st = document.createElement('style');
    st.textContent = themeCss + PV_CSS;
    document.head.appendChild(st);
    const bar = document.createElement('div');
    bar.className = 'stybar';
    bar.setAttribute('role', 'radiogroup');
    bar.setAttribute('aria-label', '切換風格');
    let h = '<label><input type="radio" name="sty" id="sty-0" checked><span>現行</span></label>';
    THEMES.forEach(t => { h += '<label><input type="radio" name="sty" id="sty-' + t.id + '"><span>' + t.label + '</span></label>'; });
    bar.innerHTML = h;
    document.body.appendChild(bar);
    const ti = document.querySelector('title');
    ti.textContent = '【風格預覽】' + ti.textContent;
    return '<!DOCTYPE html>\n' + document.documentElement.outerHTML + '\n';
  }, { MAP_SVG, PV_CSS, themeCss, THEMES });

  fs.writeFileSync(outFile, html);
  console.log('wrote', outFile, Buffer.byteLength(html), 'bytes');
  await browser.close(); server.close();
}
if (require.main === module) build().catch(e => { console.error(e); process.exit(1); });
