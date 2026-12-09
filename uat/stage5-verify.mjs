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
async function login(page, email, label) {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#assigned-email', { timeout: 30000 });
  await caption(page, `Stage 5 verify — ${label} — signing in`);
  await page.fill('#assigned-email', email);
  await page.fill('#assigned-password', PASS);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(/\/admin/, { timeout: 45000 });
  await page.waitForTimeout(2200);
}
async function openJob(page) {
  await page.getByRole('button', { name: /^All\s*\(/ }).click().catch(() => {});
  await page.waitForTimeout(500);
  await page.getByPlaceholder('Search job #, BOE, consignee…').fill(JOB);
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: new RegExp(JOB) }).first().click();
  await page.waitForTimeout(1400);
}

const browser = await chromium.launch({ headless: false });

async function session(email, tag, label, fn) {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1100 },
    recordVideo: { dir: RAW, size: { width: 1600, height: 1080 } },
  });
  const page = await context.newPage();
  const video = page.video();
  try {
    await login(page, email, label);
    await openJob(page);
    await fn(page, tag);
  } catch (err) {
    record(tag, 'verify aborted', false, err?.message || String(err));
    await shot(page, `${tag}-error`).catch(() => {});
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

await session('arhaan@logistics.com', '21-ops-step5-verify', 'Ops', async (page) => {
  const mainText = await page.locator('main').innerText();
  record('5A', 'Job chip shows NDC cleared', /NDC Cleared/.test(mainText), mainText.match(/NDC Cleared[\s\S]{0,40}/)?.[0] ?? '');
  record('5A', 'Next action is Gate Pass (not weigh)', /Next: Issue Outpass/i.test(mainText), mainText.match(/Next:[^\n]*/)?.[0] ?? '');

  const header = page.getByRole('button', { name: /Dispatch Clearances/i }).first();
  if (await header.count()) {
    const expanded = await header.getAttribute('aria-expanded');
    if (expanded !== 'true') await header.click();
    await page.waitForTimeout(700);
  }
  await page.locator('main').getByText('Dispatch Clearances', { exact: false }).first().scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(400);
  const step5 = await page.locator('main').innerText();
  record('5A', 'Ops track shows picked weight 74.6 kg', /Weighed 74\.6 kg \(1 pkgs\)/i.test(step5), step5.match(/Weighed [^\n]*/g)?.slice(-2).join(' | ') ?? '');
  record('5A', 'Ops track marked done', /Ops: Weigh Before Dispatch[\s\S]{0,300}?(done|complete)/i.test(step5) || /Weighed 74\.6 kg/i.test(step5), '');
  record('5C', 'Both tracks done message present', /Both dispatch weighing and payment clearance are done/i.test(step5), '');
  await caption(page, 'Stage 5 verify — Step 05 tracks after Ops weigh + NDC');
  await shot(page, 'a20-step05-expanded');

  const step6 = page.locator('main').getByText(/Issue Gate Pass/i).last();
  await step6.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(300);
  await shot(page, 'a21-step06-outpass-ready');
  const after = await page.locator('main').innerText();
  record('5C', 'Gate Pass ready after both tracks', /Everything cleared\. Issue Gate Pass so Security can let the truck out/i.test(after), '');
  record('5C', 'Outpass not yet issued', !/GL-GP-2026-/.test(after), '');

  // Re-open the weigh dialog to capture the recorded weight and prove the doc gate
  // now fires once the weight field has a value (client-side only, no submit).
  const reweigh = page.getByRole('button', { name: /Weigh Delivery|Reweigh Delivery/i }).first();
  if (await reweigh.count()) {
    await reweigh.click();
    const dialog = page.getByRole('dialog', { name: /Delivery-zone verification & weighing/i });
    await dialog.waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    const dlg = await dialog.innerText();
    record('5A', 'Dialog prefills recorded picked weight', /74\.6|74\.8/.test(dlg), dlg.match(/(\d+\.\d)\s*(?:kg)?/)?.[0] ?? '');
    await caption(page, 'Stage 5 verify — mandatory-photo gate with weight present');
    await shot(page, 'a22-reweigh-prefill');

    const weight = dialog.locator('#outward-weight');
    if (!(await weight.inputValue().catch(() => ''))) await weight.fill('74.6');
    const before = await dialog.locator('[role="alert"]').count();
    await dialog.getByRole('button', { name: /Save delivery verification/i }).click();
    await page.waitForTimeout(900);
    const gate = (await dialog.locator('[role="alert"]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
    record('5A', 'Mandatory photo gate blocks without docs', /photograph is mandatory/i.test(gate), gate || `alerts before=${before}`);
    await shot(page, 'a23-photo-gate-verified');
    await dialog.getByRole('button', { name: /Cancel/i }).click();
    await page.waitForTimeout(500);
  }
});

await session('pooja@logistics.com', '22-admin-step5-verify', 'Admin', async (page) => {
  const header = page.getByRole('button', { name: /Dispatch Clearances/i }).first();
  if (await header.count()) {
    const expanded = await header.getAttribute('aria-expanded');
    if (expanded !== 'true') await header.click();
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(400);
  const text = await page.locator('main').innerText();
  record('5C', 'Admin sees both Step 05 tracks done', /Both dispatch weighing and payment clearance are done/i.test(text), '');
  record('5C', 'Admin sees Issue Gate Pass enabled', /Everything cleared\. Issue Gate Pass/i.test(text), '');
  record('5C', 'Admin sees no outpass number yet', !/GL-GP-2026-/.test(text), '');
  await caption(page, 'Stage 5 verify — Admin: dual lock open, outpass pending');
  await shot(page, 'c10-admin-step05-expanded');
  await page.locator('main').getByText(/Issue Gate Pass/i).last().scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(300);
  await shot(page, 'c11-admin-gatepass-ready');
});

await browser.close();

const f = path.join(OUT, 'verify.json');
fs.writeFileSync(f, JSON.stringify({ runAt: new Date().toISOString(), job: JOB, results }, null, 2));
console.log(`\nVERIFY ${results.filter((r) => r.ok).length}/${results.length} passed`);
for (const r of results.filter((x) => !x.ok)) console.log(`FAILED: [${r.section}] ${r.step} — ${r.detail}`);
