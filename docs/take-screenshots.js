// Takes the phone-size screenshots used in README.md from the live site.
// Usage: node docs/take-screenshots.js [baseUrl]   (needs `playwright`; the deployed demo fan login is used)
const { chromium } = require('playwright');
const path = require('path');
const BASE = process.argv[2] || 'https://krik-buzz-three.vercel.app';
const OUT = path.join(__dirname, 'screenshots');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const shot = async (name) => { await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 86 }); console.log('saved', name); };
  // Opens a tab, then scrolls so its tab bar sits just under the header.
  const tab = async (name) => {
    await page.getByRole('tab', { name }).click();
    await page.waitForTimeout(600);
    await page.evaluate(() => { const t = document.querySelector('[role=tablist]'); if (t) window.scrollBy(0, t.getBoundingClientRect().top - 96); });
  };

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await shot('01-dashboard');

  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await shot('02-login');
  await page.getByRole('button', { name: /demo fan login/i }).click();
  await page.locator('form button[type=submit], form .btn.primary').first().click();
  await page.waitForURL((u) => !/login/.test(u.pathname), { timeout: 15000 }).catch(() => {});

  // The video host is not reachable from every machine; hide the player so the shot never shows an empty black box.
  await page.goto(`${BASE}/match/demo`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '.stream iframe, .stream video { display: none !important } body { padding-bottom: 600px }' });
  await page.waitForTimeout(3500);
  // 03-match-live.jpg is added by hand (it needs the real sample video), so it is not overwritten here.
  await tab('Scorecard'); await shot('04-scorecard');
  await tab('Predict');
  // The demo loops, so wait (up to ~2 min) for a moment when an over is open for predictions.
  await page.getByRole('button', { name: 'Lock prediction' }).waitFor({ timeout: 120000 }).catch(() => console.log('no open over, shooting anyway'));
  await shot('05-predict');
  await tab('Fan chat'); await shot('06-chat');
  await tab('Ask');
  await page.locator('#ask-in').fill('Who is the top scorer?');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await page.waitForTimeout(5000);
  await shot('07-ask');
  await tab('Leaderboard'); await shot('08-leaderboard');
  await browser.close();
})();
