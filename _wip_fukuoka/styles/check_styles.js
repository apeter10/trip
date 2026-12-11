/* 自動檢查每一種風格：水平溢出、表格卡片模式、文字對比（WCAG AA）。
   用法：node check_styles.js <preview.html> [ids] */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const [,, file, idsArg] = process.argv;
const ids = (idsArg || '0,a,b,c,d,e').split(',');
(async () => {
  const dir = path.dirname(file), base = path.basename(file);
  const server = http.createServer((req, res) => {
    fs.readFile(path.join(dir, decodeURIComponent(req.url.split('?')[0])), (e, d) => {
      if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, {'content-type':'text/html; charset=utf-8'}); res.end(d); }
    });
  }).listen(0);
  const url = `http://127.0.0.1:${server.address().port}/${base}`;
  const browser = await chromium.launch();
  let bad = 0;
  for (const w of [360, 390, 768, 1280]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    await page.goto(url, { waitUntil: 'load' });
    await page.addStyleTag({ content: '.stybar{display:none!important} body{padding-bottom:0!important}' });
    for (const id of ids) {
      await page.evaluate(i => { document.getElementById('sty-' + i).checked = true; }, id);
      await page.waitForTimeout(120);
      const r = await page.evaluate((w) => {
        const out = { overflow: [], lowContrast: [], tableMode: null, height: document.documentElement.scrollHeight };
        const vw = document.documentElement.clientWidth;
        out.scrollW = document.documentElement.scrollWidth; out.vw = vw;
        // 1) 元素右緣超出視窗（排除可橫向捲動容器內的內容）
        const all = document.querySelectorAll('body *');
        for (const el of all) {
          if (el.closest('.stybar')) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const rc = el.getBoundingClientRect();
          if (rc.width === 0 || rc.height === 0) continue;
          let scroller = false;
          for (let p = el.parentElement; p; p = p.parentElement) {
            const ox = getComputedStyle(p).overflowX;
            if ((ox === 'auto' || ox === 'scroll' || ox === 'hidden') && p !== document.body && p !== document.documentElement) { scroller = true; break; }
          }
          if (!scroller && (rc.right > vw + 1 || rc.left < -1)) {
            out.overflow.push((el.className || el.tagName) + ' L' + Math.round(rc.left) + ' R' + Math.round(rc.right));
            if (out.overflow.length > 8) break;
          }
        }
        // 2) 表格卡片模式
        const td = document.querySelector('#vegTable td');
        const th = document.querySelector('#vegTable thead');
        out.tableMode = td ? getComputedStyle(td).display : '?';
        out.theadPos = th ? getComputedStyle(th).position : '?';
        // 3) 對比
        function parse(c) {
          const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null;
          const p = m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);
          return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
        }
        function lum(c) {
          const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
          return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
        }
        function over(top, bot) { const a = top.a; return { r: top.r * a + bot.r * (1 - a), g: top.g * a + bot.g * (1 - a), b: top.b * a + bot.b * (1 - a), a: 1 }; }
        function bgOf(el) {
          const layers = [];
          for (let p = el; p; p = p.parentElement) {
            const cs = getComputedStyle(p);
            const bi = cs.backgroundImage;
            if (bi && bi !== 'none' && /gradient/.test(bi) && /^auto/.test(cs.backgroundSize)) {
              const cols = bi.match(/rgba?\([^)]+\)/g);
              if (cols && cols.length) { layers.push({ grad: cols.map(parse) }); }
            }
            const c = parse(cs.backgroundColor);
            if (c && c.a > 0) { layers.push({ col: c }); if (c.a >= 0.99) break; }
          }
          return layers;
        }
        const seen = new Set();
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) {
          const t = n.nodeValue.trim(); if (!t) continue;
          const el = n.parentElement; if (!el || el.closest('.stybar') || el.closest('svg')) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
          const rc = el.getBoundingClientRect(); if (rc.width === 0 || rc.height === 0) continue;
          const fg0 = parse(cs.color); if (!fg0) continue;
          const layers = bgOf(el);
          // 候選背景：純色層合成；若最上層是漸層，逐一檢查漸層中不透明的顏色
          let cands = [];
          const solid = layers.filter(l => l.col);
          let baseCol = { r: 255, g: 255, b: 255, a: 1 };
          for (let i = solid.length - 1; i >= 0; i--) baseCol = over(solid[i].col, baseCol);
          const firstGrad = layers.findIndex(l => l.grad), firstCol = layers.findIndex(l => l.col);
          if (firstGrad !== -1 && (firstCol === -1 || firstGrad < firstCol)) {
            const DECOR = ['255,233,163', '255,246,201'];  /* 繪本頁首的月亮、星星（另以幾何檢查確認文字未重疊） */
            cands = layers[firstGrad].grad.filter(c => c && c.a > 0.5 && !(c.r === fg0.r && c.g === fg0.g && c.b === fg0.b) && !DECOR.includes([c.r, c.g, c.b].join(','))).map(c => over(c, baseCol));
            if (!cands.length) cands = [baseCol];
          } else cands = [baseCol];
          const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 700;
          const need = (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
          let worst = 99, wbg = null;
          for (const bg of cands) {
            const fg = over(fg0, bg);
            const L1 = lum(fg), L2 = lum(bg);
            const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
            if (ratio < worst) { worst = ratio; wbg = bg; }
          }
          if (worst < need) {
            const key = (el.className || el.tagName) + '|' + cs.color + '|' + JSON.stringify(wbg);
            if (seen.has(key)) continue; seen.add(key);
            out.lowContrast.push({ el: el.tagName + (el.className ? '.' + String(el.className).replace(/\s+/g, '.') : ''), parent: el.parentElement ? (el.parentElement.className || el.parentElement.tagName) : '',
              color: cs.color, bg: 'rgb(' + [wbg.r, wbg.g, wbg.b].map(Math.round).join(',') + ')', ratio: +worst.toFixed(2), need, text: t.slice(0, 24) });
          }
        }
        // 4) 頁首若有月亮（--sr/--sx/--sy），標題與說明文字不可與它重疊
        const hero = document.querySelector('header.hero');
        const hcs = getComputedStyle(hero);
        const sr = parseFloat(hcs.getPropertyValue('--sr')), sx = parseFloat(hcs.getPropertyValue('--sx')), sy = parseFloat(hcs.getPropertyValue('--sy'));
        out.moonOverlap = [];
        if (sr && sx && sy) {
          const hr = hero.getBoundingClientRect();
          const moon = { l: hr.right - sx - sr, r: hr.right - sx + sr, t: hr.top + sy - sr, b: hr.top + sy + sr };
          hero.querySelectorAll('h1, p').forEach(el => {
            const range = document.createRange(); range.selectNodeContents(el);
            for (const rc of range.getClientRects()) {
              if (rc.right > moon.l && rc.left < moon.r && rc.bottom > moon.t && rc.top < moon.b) { out.moonOverlap.push(el.tagName + ' ' + Math.round(rc.left) + '-' + Math.round(rc.right) + ' y' + Math.round(rc.top)); break; }
            }
          });
        }
        return out;
      }, w);
      const tableOK = w <= 560 ? (r.tableMode === 'block' || (id === '0' && r.tableMode === 'flex')) : r.tableMode === 'table-cell';
      const ovOK = r.scrollW <= r.vw + 1 && r.overflow.length === 0;
      const moonOK = !r.moonOverlap || r.moonOverlap.length === 0;
      const line = `[${id}] w=${w} h=${r.height} scrollW=${r.scrollW}/${r.vw} td=${r.tableMode} overflow=${r.overflow.length} lowContrast=${r.lowContrast.length}` + (moonOK ? '' : ' moonOverlap=' + r.moonOverlap.join(','));
      console.log((tableOK && ovOK && moonOK && r.lowContrast.length === 0 ? '  ✓ ' : '  ✗ ') + line);
      if (!tableOK || !ovOK || !moonOK || r.lowContrast.length) bad++;
      r.overflow.slice(0, 6).forEach(o => console.log('      overflow:', o));
      if (w === 390 || w === 1280) r.lowContrast.slice(0, 14).forEach(o => console.log('      contrast:', JSON.stringify(o)));
    }
    if (errs.length) { console.log('  JS errors:', errs); bad++; }
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(bad ? `\n✗ 有 ${bad} 項需要處理` : '\n✓ 全部通過');
})().catch(e => { console.error(e); process.exit(1); });
