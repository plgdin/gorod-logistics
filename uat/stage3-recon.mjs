import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.UAT_BASE ?? 'https://gorod-logistics-git-dev-plgdins-projects.vercel.app';
const OUT = path.resolve('_tmp_uat_evidence/stage3');
const RAW = path.join(OUT, 'raw');
fs.mkdirSync(RAW, { recursive: true });
fs.mkdirSync(path.join(OUT, 'screens'), { recursive: true });

const EMAIL = 'arhaan@logistics.com';
const PASS = 'gorod@2026';
const JOB = process.env.UAT_JOB ?? 'GL-2026-46530';

const log = [];
const say = (m) => {
  const line = `[${new Date().toISOString()}] ${m}`;
  console.log(line);
  log.push(line);
};

async function caption(page, text) {
  await page.evaluate((t) => {
    let el = document.getElementById('__uat_caption');
    if (!el) {
      el = document.createElement('div');
      el.id = '__uat_caption';
      el.style.cssText =
        'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:#111;color:#fff;' +
        'font:600 15px/1.4 system-ui,sans-serif;padding:10px 16px;letter-spacing:.02em;' +
        'border-top:3px solid #852929;pointer-events:none;';
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, text);
}

async function shot(page, name) {
  const p = path.join(OUT, 'screens', name + '.png');
  await page.screenshot({ path: p, fullPage: false });
  say(`screenshot -> ${path.relative(process.cwd(), p)}`);
}

const browser = await chromium.launch({ headless: false, args: ['--start-maximized'] });
const context = await browser.newContext({
  viewport: { width: 1600, height: 950 },
  recordVideo: { dir: RAW, size: { width: 1600, height: 900 } },
  acceptDownloads: true,
});
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') say(`console.error: ${msg.text()}`);
});
page.on('pageerror', (err) => say(`pageerror: ${err.message}`));

try {
  say(`open ${BASE}/login`);
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#assigned-email', { timeout: 30000 });
  await caption(page, 'Stage 3 recon — Ops login');
  await page.fill('#assigned-email', EMAIL);
  await page.fill('#assigned-password', PASS);
  await shot(page, 'r01-login');
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(/\/admin/, { timeout: 45000 });
  await page.waitForTimeout(2500);
  say('logged in: ' + page.url());
  await caption(page, 'Ops desk — consignments loaded');
  await shot(page, 'r02-admin');

  // Switch queue to All so the job is visible regardless of ownership.
  await page.getByRole('button', { name: /^All\s*\(/ }).click().catch(() => {});
  await page.waitForTimeout(800);

  const search = page.getByPlaceholder('Search job #, BOE, consignee…');
  await search.fill(JOB);
  await page.waitForTimeout(1200);
  await caption(page, `Searching ${JOB}`);
  await shot(page, 'r03-search');

  const card = page.getByRole('button', { name: new RegExp(JOB) }).first();
  if (!(await card.count())) {
    say(`job card for ${JOB} not found`);
    await shot(page, 'r03b-job-not-found');
  } else {
    await card.click();
    await page.waitForTimeout(1500);
    await caption(page, `Selected ${JOB} — Step 03 state`);
    await shot(page, 'r04-job-selected');
  }

  const body = await page.locator('main').innerText();
  fs.writeFileSync(path.join(OUT, 'recon-main.txt'), body, 'utf8');

  const step3 = body.split('\n').filter((l) => l.trim().length);
  const idx = step3.findIndex((l) => /Binning, GRA/i.test(l));
  say('--- Step 03 region ---');
  say(step3.slice(Math.max(0, idx - 6), idx + 24).join('\n'));

  const buttons = await page.locator('main button').allInnerTexts();
  say('--- buttons ---\n' + buttons.map((b) => b.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '));
} catch (err) {
  say('RECON ERROR: ' + (err && err.stack ? err.stack : String(err)));
  await page.screenshot({ path: path.join(OUT, 'screens', 'r99-error.png') }).catch(() => {});
} finally {
  await context.close();
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'recon.log'), log.join('\n'), 'utf8');
  const vids = fs.readdirSync(RAW).filter((f) => f.endsWith('.webm'));
  say('videos: ' + vids.join(', '));
  for (const v of vids) {
    const src = path.join(RAW, v);
    const dest = path.join(OUT, v.replace(/\.webm$/, '.mp4'));
    const { spawnSync } = await import('node:child_process');
    const r = spawnSync('ffmpeg', ['-y', '-i', src, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dest], { encoding: 'utf8' });
    say(`ffmpeg ${path.basename(dest)} exit=${r.status}`);
  }
}
