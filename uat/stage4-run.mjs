import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const BASE = process.env.UAT_BASE ?? 'https://gorod-logistics-git-dev-plgdins-projects.vercel.app';
const JOB = process.env.UAT_JOB ?? 'GL-2026-46530';
const PASS = 'gorod@2026';
const OUT = path.resolve('_tmp_uat_evidence/stage4');
const RAW = path.join(OUT, 'raw');
const SHOTS = path.join(OUT, 'screens');
fs.mkdirSync(RAW, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const actors = {
  admin: { email: 'pooja@logistics.com', tag: '15-admin', label: 'Admin · pooja@logistics.com' },
  ops: { email: 'arhaan@logistics.com', tag: '16-ops', label: 'Ops · arhaan@logistics.com' },
  accounts: { email: 'jerin@logistics.com', tag: '17-accounts', label: 'Accounts · jerin@logistics.com' },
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
  const p = path.join(SHOTS, `${name}.png`);
  await page.screenshot({ path: p });
  return path.relative(process.cwd(), p);
}

function watchRpc(page, name) {
  return page
    .waitForResponse((r) => r.url().includes(`/rest/v1/rpc/${name}`), { timeout: 45000 })
    .then(async (r) => {
      let body = '';
      try {
        body = (await r.text()).slice(0, 900);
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
    if (!u.includes('/rest/v1/rpc/')) return;
    const entry = { actor, rpc: u.split('/rpc/')[1], status: r.status(), at: Date.now() };
    try {
      entry.request = JSON.parse(r.request().postData() || '{}');
    } catch {}
    if (r.status() >= 400) {
      try {
        entry.error = (await r.text()).slice(0, 400);
      } catch {}
    }
    netlog.push(entry);
  });

  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#assigned-email', { timeout: 30000 });
  await caption(page, `Stage 4 — ${actor.label} — signing in`);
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

function alertText(dialog) {
  return dialog
    .locator('[role="alert"]')
    .first()
    .innerText()
    .then((t) => t.replace(/\s+/g, ' '))
    .catch(() => '');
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
    await shot(page, `${actor.tag}-error`).catch(() => {});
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

// ------------------------------------------------------------------ 4A
await withActor('admin', async (page, actor) => {
  await login(page, actor.email, actor);
  await caption(page, 'Stage 4A — Admin: requirement checks on removal form');
  await openJob(page);
  await shot(page, 'a01-step04-before');

  const body = await page.locator('main').innerText();
  record('4A', 'Step 03 done (GRA issued)', /GL-GRA-2026-E90E32/.test(body), body.match(/GRA:[^\n]*/)?.[0] ?? '');
  record('4A', 'Step 04 unlocked for Admin', /Request Removal/.test(body), 'canRequestRemoval=true');

  await page.getByRole('button', { name: 'Request Removal', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /Request cargo removal/i });
  await dialog.waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  await shot(page, 'a02-removal-dialog');

  // Fill the Sec 68 papers first so later validation layers are reachable.
  await dialog.locator('#removal-packages').fill('1');
  await dialog.locator('#removal-weight').fill('74.8');
  await dialog.locator('#removal-etd').fill('2026-12-15T10:00');
  await dialog.locator('#removal-exbond').fill('EXB-2026-46530');
  await dialog.locator('#removal-ooc').fill('OOC-2026-9364425');
  await dialog.locator('#removal-challan').fill('CHLN-2026-0001');

  const submit = () => dialog.getByRole('button', { name: /Submit removal request/i }).click();
  const stripRequired = () =>
    dialog.evaluate((el) =>
      el.querySelectorAll('input[required], select[required], textarea[required]').forEach((i) => i.removeAttribute('required'))
    );

  // 1) past ETD -> handler-level rejection
  await dialog.locator('#removal-etd').fill('2026-12-01T10:00');
  await caption(page, 'Stage 4A — validation: ETD in the past');
  await submit();
  await page.waitForTimeout(700);
  const pastMsg = await alertText(dialog);
  record('4A', 'Past ETD rejected (client)', /future/i.test(pastMsg), pastMsg);
  await shot(page, 'a03-past-etd');

  // 2) packages above balance -> server rejection
  await dialog.locator('#removal-etd').fill('2026-12-15T10:00');
  await dialog.locator('#removal-packages').fill('5');
  await caption(page, 'Stage 4A — validation: packages above available balance (server)');
  const overWait = watchRpc(page, 'request_removal');
  await submit();
  const overRes = await overWait;
  const overMsg = await alertText(dialog);
  record('4A', 'Over-balance packages rejected (server)', overRes.status >= 400, `HTTP ${overRes.status} ${overMsg}`);
  await shot(page, 'a04-over-balance');

  const combo = dialog.getByRole('combobox', { name: /Removal classification/i });

  // 3) re-export: native required guard, then handler guard
  await dialog.locator('#removal-packages').fill('1');
  await combo.click();
  await page.getByRole('option', { name: /Re-Export/i }).click();
  await page.waitForTimeout(400);
  await caption(page, 'Stage 4A — validation: Sec 69 re-export missing papers');
  const exportInvalid = await dialog.locator('input:invalid').count();
  const rpcBefore = netlog.length;
  await submit();
  await page.waitForTimeout(700);
  record('4A', 'Re-export native required guard', exportInvalid > 0 && netlog.length === rpcBefore, `${exportInvalid} invalid field(s), no POST`);
  await shot(page, 'a05-re-export-native-guard');

  await stripRequired();
  await submit();
  await page.waitForTimeout(700);
  const exportMsg = await alertText(dialog);
  record('4A', 'Re-export handler guard', /Shipping bill, LEO/i.test(exportMsg), exportMsg);
  await shot(page, 'a06-re-export-handler-guard');

  // 4) warehouse transfer: native guard, then handler guard
  await combo.click();
  await page.getByRole('option', { name: /Transfer to Another Bonded Warehouse/i }).click();
  await page.waitForTimeout(400);
  await caption(page, 'Stage 4A — validation: Sec 67 transfer missing papers');
  await submit();
  await page.waitForTimeout(600);
  const transferInvalid = await dialog.locator('input:invalid').count();
  record('4A', 'Transfer native required guard', transferInvalid > 0, `${transferInvalid} invalid field(s)`);
  await stripRequired();
  await submit();
  await page.waitForTimeout(700);
  const transferMsg = await alertText(dialog);
  record('4A', 'Transfer handler guard', /Form A, destination warehouse/i.test(transferMsg), transferMsg);
  await shot(page, 'a07-transfer-guard');

  // 5) valid home consumption
  await combo.click();
  await page.getByRole('option', { name: /Home Consumption/i }).click();
  await page.waitForTimeout(400);
  await dialog.locator('#removal-packages').fill('1');
  await dialog.locator('#removal-weight').fill('74.8');
  await dialog.locator('#removal-etd').fill('2026-12-15T10:00');
  await dialog.locator('#removal-exbond').fill('EXB-2026-46530');
  await dialog.locator('#removal-ooc').fill('OOC-2026-9364425');
  await dialog.locator('#removal-challan').fill('CHLN-2026-0001');
  await caption(page, 'Stage 4B — Admin: Sec 68 home consumption removal');
  await shot(page, 'a08-removal-filled');

  const okWait = watchRpc(page, 'request_removal');
  await submit();
  const okRes = await okWait;
  record('4B', 'request_removal status', okRes.status < 300, `HTTP ${okRes.status} ${okRes.body.slice(0, 200)}`);
  await page.waitForTimeout(2000);
  const notice = (await page.getByRole('status').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('4B', 'Removal success notice', /Removal request recorded/i.test(notice), notice);
  await caption(page, 'Stage 4B — removal filed; Stage 5 tracks unlocked');
  await shot(page, 'a09-removal-filed');

  const main = await page.locator('main').innerText();
  const ref = main.match(/GL-REM-\d{4}-[A-Z0-9]+/)?.[0] ?? '';
  record('4B', 'Removal reference recorded', /GL-REM-\d{4}-[A-Z0-9]+/.test(main), ref);
  record('4B', 'Requested packages/weight shown', /1 pkgs · 74\.8 kg/.test(main), main.match(/Removal Request[^\n]*/)?.[0] ?? '');
  record('4B', 'Step 05 unlocked (Weigh Delivery / Issue NDC)', /Weigh Delivery|Issue NDC/.test(main), '');
});

// ------------------------------------------------------------------ 4C
await withActor('ops', async (page, actor) => {
  await login(page, actor.email, actor);
  await caption(page, 'Stage 4C — Ops view after removal filed');
  await openJob(page);
  await page.waitForTimeout(800);
  const text = await page.locator('main').innerText();
  record('4C', 'Ops sees Weigh Delivery track', /Weigh Delivery/.test(text), '');
  record('4C', 'Ops cannot Issue NDC', !/Issue NDC/.test(text), 'role gate canIssueNdc=false');
  await shot(page, 'c01-ops-removal-view');
});

// ------------------------------------------------------------------ 4D
await withActor('accounts', async (page, actor) => {
  await login(page, actor.email, actor);
  await caption(page, 'Stage 4D — Accounts view after removal filed');
  await openJob(page);
  await page.waitForTimeout(800);
  const text = await page.locator('main').innerText();
  record('4D', 'Accounts sees Issue NDC', /Issue NDC/.test(text), '');
  await shot(page, 'd01-accounts-ndc');
});

await browser.close();

fs.writeFileSync(
  path.join(OUT, 'run.json'),
  JSON.stringify({ runAt: new Date().toISOString(), base: BASE, job: JOB, results, consoleErrors, rpc: netlog }, null, 2)
);

console.log(`\nRESULTS ${results.filter((r) => r.ok).length}/${results.length} passed`);
console.log('console errors: ' + consoleErrors.length);
for (const r of results.filter((x) => !x.ok)) console.log(`FAILED: [${r.section}] ${r.step} — ${r.detail}`);
