import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const BASE = process.env.UAT_BASE ?? 'https://gorod-logistics-git-dev-plgdins-projects.vercel.app';
const JOB = process.env.UAT_JOB ?? 'GL-2026-46530';
const PASS = 'gorod@2026';
const OUT = path.resolve('_tmp_uat_evidence/stage5');
const RAW = path.join(OUT, 'raw');
const SHOTS = path.join(OUT, 'screens');
const PHOTO = path.resolve('_tmp_uat_evidence/sample-photo.png');
fs.mkdirSync(RAW, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const actors = {
  ops: { email: 'arhaan@logistics.com', tag: '18-ops-delivery', label: 'Ops · arhaan@logistics.com' },
  accounts: { email: 'jerin@logistics.com', tag: '19-accounts-ndc', label: 'Accounts · jerin@logistics.com' },
  admin: { email: 'pooja@logistics.com', tag: '20-admin-lock', label: 'Admin · pooja@logistics.com' },
};

const results = [];
const netlog = [];
const consoleErrors = [];
const record = (section, step, ok, detail) => {
  results.push({ section, step, ok, detail, at: new Date().toISOString() });
  console.log(`${ok ? 'PASS' : 'FAIL'} [${section}] ${step} :: ${detail ?? ''}`);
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
          'font:600 14px/1.35 system-ui,sans-serif;padding:8px 14px;letter-spacing:.02em;' +
          'border-top:3px solid #852929;pointer-events:none;';
        document.body.appendChild(el);
      }
      el.textContent = t;
    }, text)
    .catch(() => {});
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

function watch(page, fragment, timeout = 45000) {
  return page
    .waitForResponse((r) => r.url().includes(fragment), { timeout })
    .then(async (r) => {
      let body = '';
      try {
        body = (await r.text()).slice(0, 600);
      } catch {}
      return { status: r.status(), body };
    });
}

async function login(page, email, actor) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[${actor}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => consoleErrors.push(`[${actor}] pageerror: ${err.message}`));
  page.on('response', async (r) => {
    const u = r.url();
    const isRpc = u.includes('/rest/v1/rpc/');
    const isWrite = /\/(job_documents|order_expenses)(\?|$)/.test(u);
    if (!isRpc && !isWrite) return;
    const entry = { actor, kind: isRpc ? u.split('/rpc/')[1] : u.split('/rest/v1/')[1].split('?')[0], status: r.status() };
    if (r.status() >= 400) {
      try {
        entry.error = (await r.text()).slice(0, 300);
      } catch {}
    }
    netlog.push(entry);
  });

  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#assigned-email', { timeout: 30000 });
  await caption(page, `Stage 5 — ${actor.label} — signing in`);
  await page.fill('#assigned-email', email);
  await page.fill('#assigned-password', PASS);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(/\/admin/, { timeout: 45000 });
  await page.waitForTimeout(2200);
}

async function openJob(page) {
  await page.getByRole('button', { name: /^All\s*\(/ }).click().catch(() => {});
  await page.waitForTimeout(600);
  await page.getByPlaceholder('Search job #, BOE, consignee…').fill(JOB);
  await page.waitForTimeout(1000);
  const card = page.getByRole('button', { name: new RegExp(JOB) }).first();
  if (!(await card.count())) throw new Error(`Job ${JOB} not visible`);
  await card.click();
  await page.waitForTimeout(1200);
}

async function upload(page, dialog, labelText) {
  const slot = dialog.locator('label').filter({ hasText: labelText }).first();
  await slot.locator('input[type="file"]').setInputFiles(PHOTO);
  await page.waitForTimeout(1100);
}

const browser = await chromium.launch({ headless: false });
const contextOpts = {
  viewport: { width: 1600, height: 920 },
  recordVideo: { dir: RAW, size: { width: 1600, height: 900 } },
};

async function withActor(key, fn) {
  const actor = actors[key];
  const context = await browser.newContext(contextOpts);
  const page = await context.newPage();
  const video = page.video();
  try {
    await fn(page, actor);
  } catch (err) {
    record(actor.tag, 'section aborted', false, err?.message || String(err));
    await page.screenshot({ path: path.join(SHOTS, `${actor.tag}-error.png`) }).catch(() => {});
  } finally {
    await context.close();
    const raw = await video.path().catch(() => null);
    if (raw && fs.existsSync(raw)) {
      const mp4 = path.join(OUT, `recording_${actor.tag}.mp4`);
      const r = spawnSync(
        'ffmpeg',
        ['-y', '-i', raw, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4],
        { encoding: 'utf8' }
      );
      console.log(`video -> ${mp4} (ffmpeg exit ${r.status})`);
    }
  }
}

// ------------------------------------------------------------------ 5A Ops
await withActor('ops', async (page, actor) => {
  await login(page, actor.email, actor);
  await caption(page, 'Stage 5A — Ops delivery-zone verification');
  await openJob(page);
  const before = await page.locator('main').innerText();
  record('5A', 'Step 06 locked before clearances', /Locked until Accounts clears payment/i.test(before), '');
  await shot(page, 'a01-step05-before');

  await page.getByRole('button', { name: /Weigh Delivery|Reweigh Delivery/ }).first().click();
  const dialog = page.getByRole('dialog', { name: /Delivery-zone verification & weighing/i });
  await dialog.waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  await caption(page, 'Stage 5A — Ops: delivery weigh form (docs required)');
  await shot(page, 'a02-delivery-dialog');

  // Negative: mandatory photo gate.
  await dialog.getByRole('button', { name: /Save delivery verification/i }).click();
  await page.waitForTimeout(600);
  const docErr = (await dialog.locator('[role="alert"]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('5A', 'Missing cargo photo blocked', /Front-view cargo photograph is mandatory/i.test(docErr), docErr);
  await shot(page, 'a03-photo-gate');

  for (const label of [
    'Front View',
    'Rear View',
    'Left-Side View',
    'Right-Side View',
    'Vehicle Identification Photo',
    'Seal / OTL Photograph',
  ]) {
    await caption(page, `Stage 5A — uploading ${label}`);
    await upload(page, dialog, label);
  }
  const uploaded = await dialog.innerText();
  record('5A', 'Six mandatory photos attached', (uploaded.match(/sample-photo\.png/gi) || []).length >= 6, `${(uploaded.match(/sample-photo\.png/gi) || []).length} slots`);

  await dialog.locator('#outward-packages').fill('1');
  await dialog.locator('#outward-weight').fill('74.6');
  await dialog.locator('#outward-notes').fill('UAT Stage 5: packaging intact, barcode verified, dispatch-zone photos captured.');
  const expenseInputs = dialog.locator('input[type="number"][min="0"]');
  await expenseInputs.nth(0).fill('300');
  await expenseInputs.nth(1).fill('800');
  await caption(page, 'Stage 5A — Ops: 74.6 kg, loading ₹300, union ₹800');
  await shot(page, 'a04-delivery-filled');

  const wait = watch(page, '/rpc/record_outward_weighment');
  await dialog.getByRole('button', { name: /Save delivery verification/i }).click();
  const res = await wait;
  record('5A', 'record_outward_weighment status', res.status < 300, `HTTP ${res.status} ${res.body.slice(0, 160)}`);
  await page.waitForTimeout(2500);
  const notice = (await page.getByRole('status').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('5A', 'Capability notice', /Delivery-zone verification, photos & expenses recorded/i.test(notice), notice);
  await caption(page, 'Stage 5A — Ops weigh saved; Outpass still locked (no NDC)');
  await shot(page, 'a05-delivery-saved');

  const after = await page.locator('main').innerText();
  record('5A', 'Ops track completed', /Weighed 74\.6 kg \(1 pkgs\)/i.test(after), after.match(/Weighed [^\n]*/)?.[0] ?? '');
  record('5A', 'Dual lock: Outpass still locked after Ops only', /Locked until Accounts clears payment/i.test(after), '');
});

// ------------------------------------------------------------------ 5B Accounts
await withActor('accounts', async (page, actor) => {
  await login(page, actor.email, actor);
  await caption(page, 'Stage 5B — Accounts: expenses verify + NDC');
  await openJob(page);
  await page.waitForTimeout(800);

  const main = await page.locator('main').innerText();
  record('5B', 'NDC still pending after Ops weigh', /Confirm invoice payment and issue No-Due Certificate/i.test(main), '');
  record('5B', 'Step 06 still locked (NDC outstanding)', /Locked until Accounts clears payment/i.test(main), '');

  const verify = page.getByRole('button', { name: /Verify Expenses/i }).first();
  if (await verify.count()) {
    const w = watch(page, '/rpc/verify_order_expenses');
    await verify.click();
    const r = await w.catch(() => null);
    record('5B', 'verify_order_expenses', r ? r.status < 300 : false, r ? `HTTP ${r.status}` : 'no RPC observed');
    await page.waitForTimeout(1200);
  } else {
    record('5B', 'Verify Expenses available to Accounts', false, 'button not found');
  }
  await caption(page, 'Stage 5B — Accounts: expenses verified');
  await shot(page, 'b01-expenses-verified');

  await page.getByRole('button', { name: 'Issue NDC', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /Issue No-Due Certificate/i });
  await dialog.waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
  await shot(page, 'b02-ndc-dialog');

  await dialog.locator('#ndc-invoice').fill('INV-UAT-2026-46530');
  await dialog.locator('#ndc-amount').fill('2200');
  // Negative: payment not confirmed.
  await dialog.getByRole('button', { name: /^Issue NDC$/ }).click();
  await page.waitForTimeout(600);
  const payErr = (await dialog.locator('[role="alert"]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('5B', 'Payment confirmation required', /Confirm that the payment has been received/i.test(payErr), payErr);
  await shot(page, 'b03-payment-required');

  await dialog.locator('input[type="checkbox"]').check();
  await caption(page, 'Stage 5B — Accounts: invoice ₹2,200 paid, issuing NDC');
  await shot(page, 'b04-ndc-filled');
  const w = watch(page, '/rpc/issue_ndc');
  await dialog.getByRole('button', { name: /^Issue NDC$/ }).click();
  const r = await w;
  record('5B', 'issue_ndc status', r.status < 300, `HTTP ${r.status} ${r.body.slice(0, 160)}`);
  await page.waitForTimeout(2200);
  const notice = (await page.getByRole('status').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('5B', 'NDC success notice', /No-Due Certificate issued/i.test(notice), notice);
  await caption(page, 'Stage 5B — NDC issued; payment cleared');
  await shot(page, 'b05-ndc-issued');

  const after = await page.locator('main').innerText();
  record('5B', 'Step 05 shows payment cleared', /Payment cleared \(NDC-/i.test(after), after.match(/Payment cleared[^\n]*/)?.[0] ?? '');
});

// ------------------------------------------------------------------ 5C Admin lock state
await withActor('admin', async (page, actor) => {
  await login(page, actor.email, actor);
  await caption(page, 'Stage 5C — Admin: dual lock fully open');
  await openJob(page);
  await page.waitForTimeout(800);
  const main = await page.locator('main').innerText();
  record('5C', 'Step 05 done (both tracks)', /Both dispatch weighing and payment clearance are done/i.test(main), '');
  record('5C', 'Gate Pass unlocked after both tracks', /Issue Outpass/i.test(main), main.match(/Everything cleared[^\n]*/)?.[0] ?? '');
  record('5C', 'Outpass not yet issued', !/GL-GP-2026-/.test(main), '');
  await shot(page, 'c01-admin-dual-lock-open');
});

await browser.close();

fs.writeFileSync(
  path.join(OUT, 'run.json'),
  JSON.stringify({ runAt: new Date().toISOString(), base: BASE, job: JOB, results, consoleErrors, netlog }, null, 2)
);

console.log(`\nRESULTS ${results.filter((r) => r.ok).length}/${results.length} passed`);
console.log('console errors: ' + consoleErrors.length);
for (const r of results.filter((x) => !x.ok)) console.log(`FAILED: [${r.section}] ${r.step} — ${r.detail}`);
