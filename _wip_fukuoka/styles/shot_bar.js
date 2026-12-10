const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch({});
  // 不啟用 JavaScript：確認切換完全靠 CSS
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('file://' + path.resolve('out/fukuoka-styles-preview.html'));
  await page.screenshot({ path: 'review/bar-0.png' });
  await page.click('label:has(#sty-d) span');
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'review/bar-d.png' });
  await page.mouse.wheel(0, 2600); await page.waitForTimeout(300);
  await page.click('label:has(#sty-c) span');
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'review/bar-c.png' });
  await browser.close(); console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
