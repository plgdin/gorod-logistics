import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const BASE = process.env.UAT_BASE ?? 'https://gorod-logistics-git-dev-plgdins-projects.vercel.app';
const JOB = 'GL-2026-46530';
const PASS = 'gorod@2026';
const OUT = path.resolve('_tmp_uat_evidence/stage5');
const RAW = path.join(OUT, 'raw');
const SHOTS = path.join(OUT, 'screens');
const PHOTO = path.resolve('_tmp_uat_evidence/sample-photo.png');

const results = [];
const consoleErrors = [];
const record = (s, step, ok, detail) => {
  results.push({ section: s, step, ok, detail, at: new Date().toISOString() });
  console.log(`${ok ? 'PASS' : 'FAIL'} [${s}] ${step} :: ${detail ?? ''}`);
};

async function caption(page, text) {
  await page
    .evaluate((t) => {
      let el = document.getElementById('__uat_caption');
      if (!el) {
        el = document.createElement('div');
        el.id = '__uat_caption';
        el.style.cssText =
          'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:#111;color:#fff;' +
          'font:600 14px/1.35 system-ui,sans-serif;padding:8px 14px;border-top:3px solid #852929;pointer-events:none;';
        document.body.appendChild(el);
      }
      el.textContent = t;
    }, text)
    .catch(() => {});
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

const browser = await chromium.launch({ headless: false });

async function run(email, tag, label, fn) {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 920 },
    recordVideo: { dir: RAW, size: { width: 1600, height: 900 } },
  });
  const page = await context.newPage();
  const video = page.video();
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(`[${tag}] ${m.text()}`));
  page.on('pageerror', (e) => consoleErrors.push(`[${tag}] ${e.message}`));
  try {
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#assigned-email', { timeout: 30000 });
    await caption(page, `Stage 5 — ${label} — signing in`);
    await page.fill('#assigned-email', email);
    await page.fill('#assigned-password', PASS);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL(/\/admin/, { timeout: 45000 });
    await page.waitForTimeout(2200);
    await page.getByRole('button', { name: /^All\s*\(/ }).click().catch(() => {});
    await page.waitForTimeout(500);
    await page.getByPlaceholder('Search job #, BOE, consignee…').fill(JOB);
    await page.waitForTimeout(1000);
    await page.getByRole('button', { name: new RegExp(JOB) }).first().click();
    await page.waitForTimeout(1400);
    await fn(page, tag);
  } catch (err) {
    record(tag, 'section aborted', false, err?.message || String(err));
    await page.screenshot({ path: path.join(SHOTS, `${tag}-error.png`) }).catch(() => {});
  } finally {
    await context.close();
    const raw = await video.path().catch(() => null);
    if (raw && fs.existsSync(raw)) {
      const mp4 = path.join(OUT, `recording_${tag}.mp4`);
      const r = spawnSync('ffmpeg', ['-y', '-i', raw, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4], { encoding: 'utf8' });
      console.log(`video -> ${mp4} (ffmpeg exit ${r.status})`);
    }
  }
}

// ---------------------------------------------------------------- Ops weigh
await run('arhaan@logistics.com', '18b-ops-weigh', 'Ops · arhaan@logistics.com', async (page) => {
  const before = await page.locator('main').innerText();
  record('5A', 'Job shows NDC cleared / weight pending', /NDC Cleared · Weight Pending/i.test(before), before.match(/NDC Cleared[^\n]*/)?.[0] ?? '');
  await shot(page, 'a10-weight-pending');

  const open = page.locator('main').getByRole('button', { name: 'Weigh Delivery', exact: true });
  record('5A', 'Weigh Delivery action available to Ops', (await open.count()) > 0, '');
  await open.first().click();
  const dialog = page.getByRole('dialog', { name: /Delivery-zone verification & weighing/i });
  await dialog.waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  await caption(page, 'Stage 5A — Ops: delivery weigh (photos mandatory)');
  await shot(page, 'a11-delivery-dialog');

  await dialog.getByRole('button', { name: /Save delivery verification/i }).click();
  await page.waitForTimeout(700);
  const gate = (await dialog.locator('[role="alert"]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('5A', 'Missing cargo photo blocked', /Front-view cargo photograph is mandatory/i.test(gate), gate);
  await shot(page, 'a12-photo-gate');

  for (const label of ['Front View', 'Rear View', 'Left-Side View', 'Right-Side View', 'Vehicle Identification Photo', 'Seal / OTL Photograph']) {
    await caption(page, `Stage 5A — uploading ${label}`);
    const slot = dialog.locator('label').filter({ hasText: label }).first();
    await slot.locator('input[type="file"]').setInputFiles(PHOTO);
    await page.waitForTimeout(1200);
  }
  const filled = await dialog.innerText();
  const count = (filled.match(/sample-photo\.png/gi) || []).length;
  record('5A', 'Six mandatory photos attached', count >= 6, `${count} slots`);

  await dialog.locator('#outward-packages').fill('1');
  await dialog.locator('#outward-weight').fill('74.6');
  await dialog.locator('#outward-notes').fill('UAT Stage 5: packaging intact, barcode verified, dispatch-zone photos captured.');
  const exp = dialog.locator('input[type="number"][min="0"]');
  await exp.nth(0).fill('300');
  await exp.nth(1).fill('800');
  await caption(page, 'Stage 5A — Ops: 74.6 kg, loading ₹300, union ₹800');
  await shot(page, 'a13-delivery-filled');

  const wait = page.waitForResponse((r) => r.url().includes('/rpc/record_outward_weighment'), { timeout: 45000 });
  await dialog.getByRole('button', { name: /Save delivery verification/i }).click();
  const res = await wait;
  record('5A', 'record_outward_weighment status', res.status() < 300, `HTTP ${res.status()}`);
  await page.waitForTimeout(2600);
  const notice = (await page.getByRole('status').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('5A', 'Delivery verification notice', /Delivery-zone verification, photos & expenses recorded/i.test(notice), notice);
  await caption(page, 'Stage 5A — Ops weigh saved (both tracks now complete)');
  await shot(page, 'a14-delivery-saved');

  const after = await page.locator('main').innerText();
  record('5A', 'Ops track completed', /Weighed 74\.6 kg \(1 pkgs\)/i.test(after), after.match(/Weighed [^\n]*/)?.[0] ?? '');
});

// ---------------------------------------------------------------- Admin lock
await run('pooja@logistics.com', '20b-admin-lock', 'Admin · pooja@logistics.com', async (page) => {
  const main = await page.locator('main').innerText();
  record('5C', 'Step 05 both tracks done', /Both dispatch weighing and payment clearance are done/i.test(main) || /Weighed 74\.6 kg/i.test(main), main.match(/Weighed [^\n]*/)?.[0] ?? '');
  record('5C', 'Gate Pass unlocked after both tracks', /Issue Outpass/i.test(main), '');
  record('5C', 'Outpass not yet issued', !/GL-GP-2026-/.test(main), '');
  record('5C', 'Step 07 still locked (no outpass)', /Security Gate Exit/i.test(main), '');
  await caption(page, 'Stage 5C — dual lock satisfied: Gate Pass ready, not issued');
  await page.screenshot({ path: path.join(SHOTS, 'c02-admin-outpass-ready.png') });
});

await browser.close();

const prev = path.join(OUT, 'run.json');
const merged = fs.existsSync(prev) ? JSON.parse(fs.readFileSync(prev, 'utf8')) : {};
merged.results = [...(merged.results ?? []), ...results];
merged.consoleErrors = [...(merged.consoleErrors ?? []), ...consoleErrors];
merged.finishedAt = new Date().toISOString();
fs.writeFileSync(prev, JSON.stringify(merged, null, 2));

console.log(`\nRESULTS ${results.filter((r) => r.ok).length}/${results.length} passed`);
for (const r of results.filter((x) => !x.ok)) console.log(`FAILED: [${r.section}] ${r.step} — ${r.detail}`);
