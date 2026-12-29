// Browser smoke test: open the dev server in real Chrome, wait for the model
// to compile, fail on console errors, and write a screenshot.
// Usage: node scripts/screenshot.mjs [--arm so100|so101] [--out path]
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const arm = arg('--arm', 'so100');
const out = arg('--out', `shot-${arm}.png`);
const url = arg('--url', `http://127.0.0.1:5173/?arm=${arm}`);

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 2 });
const problems = [];
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(`console: ${message.text()}`);
});
page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));

await page.goto(url, { waitUntil: 'load' });
try {
  await page.waitForFunction(
    () => /joints/.test(document.getElementById('status')?.textContent ?? ''),
    { timeout: 90000 }
  );
} catch {
  problems.push(`timeout waiting for model — status: ${await page.textContent('#status')}`);
}
await page.waitForTimeout(1200);

const switchTo = arg('--switch', null);
if (switchTo) {
  const label = { so100: 'SO-ARM100', so101: 'SO-ARM101' }[switchTo] ?? switchTo;
  await page.selectOption('#arm', switchTo);
  await page.waitForFunction(
    (text) => {
      const status = document.getElementById('status')?.textContent ?? '';
      return status.includes(text) && /joints/.test(status);
    },
    label,
    { timeout: 90000 }
  );
  await page.waitForTimeout(1200);
}

await mkdir(path.dirname(path.resolve(out)), { recursive: true });
await page.screenshot({ path: out, fullPage: false });

console.log('status :', (await page.textContent('#status'))?.trim());
console.log('joints :', await page.locator('.joint').count());
console.log('arm    :', await page.inputValue('#arm'));
console.log('webgl  :', await page.evaluate(() => !!document.querySelector('canvas')));
console.log('out    :', path.resolve(out));
if (problems.length) {
  console.error('PROBLEMS:');
  for (const p of problems) console.error(' ', p);
  process.exitCode = 1;
} else {
  console.log('no console errors');
}
await browser.close();
