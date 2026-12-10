/* Playwright 模擬驗證：node test_page.js /abs/path/page.html
   以攔截方式把 maps.googleapis.com 換成 mock_maps.js，逐一測試各種情境。 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');

const file = process.argv[2];
if (!file) { console.error('usage: node test_page.js page.html'); process.exit(2); }
const dir = path.dirname(file), base = path.basename(file);
const mock = fs.readFileSync(path.join(__dirname, 'mock_maps.js'), 'utf8');
const FORBID = (process.env.FORBID || '雨天,雨備,雨具備案,替代方案,替代,停車,駐車,パーキング,parking,Parking,車位').split(',');

let fails = 0;
function ok(cond, msg) { if (cond) console.log('  ✓ ' + msg); else { fails++; console.log('  ✗ FAIL: ' + msg); } }

(async () => {
  const server = http.createServer((req, res) => {
    const p = path.join(dir, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end('nf'); } else { res.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain' }); res.end(d); } });
  }).listen(0);
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}/${base}`;
  const browser = await chromium.launch();

  async function open(mode, viewport) {
    const ctx = await browser.newContext({ viewport: viewport || { width: 1280, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [], external = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.addInitScript(m => { window.__MOCK_MODE = m; }, mode);
    await page.route('**/*', route => {
      const u = route.request().url();
      if (u.startsWith(`http://127.0.0.1:${port}/`)) return route.continue();
      external.push(u);
      if (u.startsWith('https://maps.googleapis.com/maps/api/js')) {
        if (mode === 'timeout') return route.abort();
        return route.fulfill({ status: 200, contentType: 'text/javascript', body: mock });
      }
      return route.abort();
    });
    await page.goto(url, { waitUntil: 'load' });
    return { ctx, page, errors, external };
  }

  /* ---------- 1. 正常情境（桌機） ---------- */
  console.log('\n[1] mode=ok 桌機 1280');
  {
    const { ctx, page, errors, external } = await open('ok');
    await page.waitForTimeout(600);
    const info = await page.evaluate(() => {
      const refs = new Set(); const missing = [];
      DAYS.forEach(d => { d.items.forEach(i => { refs.add(i.id); if (!P[i.id]) missing.push('items:' + i.id); });
        d.mapSeq.forEach(s => { refs.add(s.id); if (!P[s.id]) missing.push('mapSeq:' + s.id); });
        refs.add(d.hotelId); if (!P[d.hotelId]) missing.push('hotel:' + d.hotelId); });
      const orphans = Object.keys(P).filter(k => !refs.has(k));
      const inSeq = new Set(); DAYS.forEach(d => d.mapSeq.forEach(s => inSeq.add(s.id)));
      const hasC = k => typeof P[k].lat === 'number' && typeof P[k].lng === 'number';
      const noCoord = Object.keys(P).filter(k => !hasC(k));
      const badCoord = Object.keys(P).filter(k => (inSeq.has(k) && !hasC(k)) || (('lat' in P[k] || 'lng' in P[k]) && !hasC(k)) ||
        (hasC(k) && (P[k].lat < 30 || P[k].lat > 36 || P[k].lng < 128 || P[k].lng > 133)));
      const seqEnds = DAYS.map(d => d.mapSeq[0].id + '>' + d.mapSeq[d.mapSeq.length - 1].id);
      const noFields = Object.keys(P).filter(k => !P[k].addr || !P[k].hours || !P[k].tel || !P[k].q || !P[k].zh);
      const seqLens = DAYS.map(d => d.mapSeq.length);
      const dayTimes = DAYS.map(d => d.items.map(i => i.t));
      const anchors = [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href').slice(1));
      const deadAnchors = anchors.filter(id => id && !document.getElementById(id));
      const txt = document.body.innerText;
      return { days: DAYS.length, nP: Object.keys(P).length, missing, orphans, badCoord, noCoord, seqEnds, noFields, seqLens, dayTimes,
        deadAnchors, hasUndefined: /undefined|NaN|\[object Object\]/.test(txt), txt,
        mock: window.__mock, mapsOK: window.__mapsOK, fallback: !!window.__mapsFallback,
        legs: DAYS.map(d => document.getElementById('leg-day' + d.n).innerText),
        mapClasses: DAYS.map(d => document.getElementById('map-day' + d.n).className),
        robots: (document.querySelector('meta[name=robots]') || {}).content || '',
        gbot: (document.querySelector('meta[name=googlebot]') || {}).content || '',
        lang: document.documentElement.lang, title: document.title,
        scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth,
        dirUrls: [...document.querySelectorAll('a.btnlink')].map(a => a.href),
        scriptSrc: [...document.scripts].map(s => s.src).filter(Boolean) };
    });
    ok(errors.length === 0, 'no JS errors' + (errors.length ? ' → ' + errors.join(' | ') : ''));
    ok(info.missing.length === 0, 'DAYS 內所有 id 都存在於 P' + (info.missing.length ? ' → ' + info.missing : ''));
    ok(info.orphans.length === 0, 'P 沒有未被引用的地點' + (info.orphans.length ? ' → ' + info.orphans : ''));
    ok(info.badCoord.length === 0, '地圖用到的地點都有落在九州範圍的數值座標' + (info.badCoord.length ? ' → ' + info.badCoord : ''));
    console.log('    無座標（不在地圖上）的地點：' + (info.noCoord.join(',') || '無') + '｜各日起訖：' + info.seqEnds.join(' / '));
    ok(info.noFields.length === 0, '每個地點都有 名稱/地址/電話/營業時間/查詢字串 欄位' + (info.noFields.length ? ' → ' + info.noFields : ''));
    ok(info.deadAnchors.length === 0, '無失效錨點' + (info.deadAnchors.length ? ' → ' + info.deadAnchors : ''));
    ok(!info.hasUndefined, '頁面文字沒有 undefined/NaN/[object Object]');
    ok(/noindex/.test(info.robots) && /noindex/.test(info.gbot), 'noindex meta：' + info.robots + ' / ' + info.gbot);
    ok(info.lang === 'zh-Hant', 'lang=' + info.lang);
    ok(info.mock.maps === info.days, `地圖數 ${info.mock.maps} = 天數 ${info.days}（每天只建一張）`);
    ok(new Set(info.mock.mapEls).size === info.days, '每張地圖對應不同的 day 容器');
    ok(info.mock.computeRoutes === info.days, `Route.computeRoutes 呼叫 ${info.mock.computeRoutes} 次 = 天數（每天只算一次）`);
    ok(info.mock.importLibrary === info.days && info.mock.otherCalls.length === 0, `僅 importLibrary("routes") ×${info.mock.importLibrary}，無 DirectionsService/Geocoder/Places 等其他呼叫` + (info.mock.otherCalls.length ? ' → ' + info.mock.otherCalls : ''));
    ok(info.mock.markers === info.seqLens.reduce((a, b) => a + b, 0), `標記數 ${info.mock.markers} = 各日 mapSeq 總和`);
    ok(info.mock.routePolylines === info.days, 'createPolylines 每天一次');
    const reqOK = info.mock.requests.every((r, i) => r.travelMode === 'DRIVING' && JSON.stringify(r.fields) === '["path","legs"]' &&
      typeof r.origin.lat === 'number' && typeof r.destination.lng === 'number' &&
      (r.intermediates || []).length === info.seqLens[i] - 2 && (r.intermediates || []).length <= 25);
    ok(reqOK, 'computeRoutes 請求：DRIVING、fields=[path,legs]、起訖與中間站皆為座標、中間站數 = mapSeq−2（≤25）');
    ok(info.legs.every(t => /各段行車/.test(t) && /當日行車合計/.test(t)), '各日車程清單已渲染');
    ok(info.mapsOK === true && info.fallback === false, '未觸發後備面板');
    ok(info.scrollW <= info.clientW, `桌機無橫向溢出（${info.scrollW} ≤ ${info.clientW}）`);
    const ext = [...new Set(external.map(u => u.split('?')[0]))];
    ok(ext.length === 1 && ext[0] === 'https://maps.googleapis.com/maps/api/js', '對外請求只有 Maps JS API 一支：' + ext.join(', '));
    ok(info.scriptSrc.length === 1 && /key=AIzaSyBKuVAYBTIEkUxY1QhTq5RRogYUT1vPIlg/.test(info.scriptSrc[0]) && /callback=initMaps/.test(info.scriptSrc[0]) && !/libraries=/.test(info.scriptSrc[0]), 'script 使用同一把金鑰、callback=initMaps、未加 libraries 參數');
    const hit = FORBID.filter(w => info.txt.includes(w));
    ok(hit.length === 0, '頁面沒有禁用字詞（' + FORBID.join('/') + '）' + (hit.length ? ' → 出現：' + hit.join(',') : ''));
    ok(info.dirUrls.length >= info.days && info.dirUrls.every(u => /google\.com\/maps\/dir\/\?api=1/.test(u) || !/maps\/dir/.test(u)), '每日「開啟整日路線」連結存在');
    // 每日時間遞增檢查
    const tm = s => { const m = /^(\d{1,2}):(\d{2})/.exec(s); return m ? (+m[1]) * 60 + (+m[2]) : null; };
    let mono = true, bad = [];
    info.dayTimes.forEach((ts, di) => { let prev = -1; ts.forEach(t => { const v = tm(t); if (v === null) return; if (v < prev) { mono = false; bad.push('Day' + (di + 1) + ':' + t); } prev = v; }); });
    ok(mono, '每日各站時間遞增' + (bad.length ? ' → ' + bad : ''));
    console.log('    info: days=' + info.days + ' places=' + info.nP + ' mapSeq=' + JSON.stringify(info.seqLens) + ' title=' + info.title);
    if (process.env.SHOT) { await page.screenshot({ path: process.env.SHOT + '-desktop.png', fullPage: true }); }
    await ctx.close();
  }

  /* ---------- 2. 手機 390 ---------- */
  console.log('\n[2] mode=ok 手機 390×844');
  {
    const { ctx, page, errors } = await open('ok', { width: 390, height: 844 });
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => {
      const over = [];
      document.querySelectorAll('body *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width > 0 && r.right > document.documentElement.clientWidth + 1) over.push(el.tagName + '.' + el.className + ':' + Math.round(r.right)); });
      const td = document.querySelector('#overviewTable td');
      return { scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth, over: over.slice(0, 8),
        tdDisplay: td ? getComputedStyle(td).display : '', theadPos: getComputedStyle(document.querySelector('#overviewTable thead')).position,
        labels: [...document.querySelectorAll('table td')].filter(t => !t.getAttribute('data-label')).length,
        bg: getComputedStyle(document.body).backgroundColor, scheme: getComputedStyle(document.documentElement).colorScheme,
        mapH: document.querySelector('.mapbox') ? document.querySelector('.mapbox').getBoundingClientRect().height : 0 };
    });
    ok(errors.length === 0, 'no JS errors' + (errors.length ? ' → ' + errors.join(' | ') : ''));
    ok(m.scrollW <= m.clientW, `手機無橫向溢出（${m.scrollW} ≤ ${m.clientW}）` + (m.over.length ? ' 溢出元素：' + m.over.join(', ') : ''));
    if (process.env.THEMED) ok(m.tdDisplay === 'block' && m.theadPos === 'absolute', '表格在手機轉為卡片式（td block、thead 隱藏）');
    else ok(m.tdDisplay === 'flex' && m.theadPos === 'absolute', '表格在手機轉為卡片式（td flex、thead 隱藏）');
    ok(m.labels === 0, '所有 td 都有 data-label（手機卡片標題）');
    if (process.env.THEMED) ok(new RegExp(process.env.THEMED).test(m.scheme), '主題 color-scheme：' + m.scheme + '（body ' + m.bg + '）');
    else ok(m.bg === 'rgb(15, 22, 32)' && /dark/.test(m.scheme), '深色主題：body ' + m.bg + ' / color-scheme ' + m.scheme);
    ok(m.mapH === 260, '手機地圖高度 260px（' + m.mapH + '）');
    if (process.env.SHOT) { await page.screenshot({ path: process.env.SHOT + '-mobile.png', fullPage: true }); }
    await ctx.close();
  }

  /* ---------- 3. Routes 被拒 ---------- */
  for (const mode of ['routes_denied', 'no_route', 'no_import', 'zero']) {
    console.log('\n[3] mode=' + mode);
    const { ctx, page, errors } = await open(mode);
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => ({ legs: DAYS.map(d => document.getElementById('leg-day' + d.n).innerText), mock: window.__mock,
      fallback: !!window.__mapsFallback, cls: DAYS.map(d => document.getElementById('map-day' + d.n).className) }));
    ok(errors.length === 0, 'no JS errors' + (errors.length ? ' → ' + errors.join(' | ') : ''));
    ok(r.mock.maps === r.legs.length && r.mock.markers > 0, '地圖與標記仍然畫出（' + r.mock.maps + ' 張）');
    ok(r.legs.every(t => /實際行車路線沒有畫出來/.test(t)), '各日顯示路線失敗原因並保留虛線');
    const expect = { routes_denied: /Routes API 拒絕了這個金鑰/, no_route: /沒有提供 Routes Library/, no_import: /沒有提供 Routes Library/, zero: /找不到可行駛的路線/ }[mode];
    ok(r.legs.every(t => expect.test(t)), '錯誤原因分類正確：' + expect);
    ok(!r.fallback && r.cls.every(c => c === 'mapbox'), '未誤觸整頁後備面板');
    ok(mode === 'no_import' ? r.mock.computeRoutes === 0 : true, mode === 'no_import' ? '無 importLibrary 時不呼叫 computeRoutes' : '—');
    await ctx.close();
  }

  /* ---------- 4. 指令碼載入失敗（逾時後備） ---------- */
  console.log('\n[4] mode=timeout（Maps JS 被擋）');
  {
    const { ctx, page, errors } = await open('timeout');
    await page.waitForTimeout(5200);
    const r = await page.evaluate(() => ({ fallback: !!window.__mapsFallback, cls: DAYS.map(d => document.getElementById('map-day' + d.n).className),
      stops: DAYS.map(d => document.querySelectorAll('#map-day' + d.n + ' a.mapstop').length), seq: DAYS.map(d => d.mapSeq.length),
      legs: DAYS.map(d => document.getElementById('leg-day' + d.n).innerText) }));
    const real = errors.filter(e => !/Failed to load resource|net::ERR_FAILED/.test(e));
    ok(real.length === 0, 'no JS errors（載入失敗訊息除外）' + (real.length ? ' → ' + real.join(' | ') : ''));
    ok(r.fallback && r.cls.every(c => c === 'mapfallback'), '4.5 秒後切換為免金鑰站點面板');
    ok(JSON.stringify(r.stops) === JSON.stringify(r.seq), '後備面板站點數 = mapSeq');
    ok(r.legs.every(t => /4\.5 秒內沒有載入完成/.test(t)), '顯示逾時原因');
    await ctx.close();
  }

  /* ---------- 5. 金鑰驗證失敗 ---------- */
  console.log('\n[5] mode=auth（gm_authFailure）');
  {
    const { ctx, page, errors } = await open('auth');
    await page.waitForTimeout(700);
    const r = await page.evaluate(() => ({ fallback: !!window.__mapsFallback, legs: DAYS.map(d => document.getElementById('leg-day' + d.n).innerText) }));
    ok(errors.length === 0, 'no JS errors' + (errors.length ? ' → ' + errors.join(' | ') : ''));
    ok(r.fallback && r.legs.every(t => /金鑰驗證失敗/.test(t)), '顯示金鑰驗證失敗訊息與站點面板');
    await ctx.close();
  }

  await browser.close(); server.close();
  console.log('\n' + (fails ? '✗ ' + fails + ' 項失敗' : '✓ 全部通過'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(3); });
