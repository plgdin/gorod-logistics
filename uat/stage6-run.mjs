import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const BASE = process.env.UAT_BASE ?? 'https://gorod-logistics-git-dev-plgdins-projects.vercel.app';
const JOB = process.env.UAT_JOB ?? 'GL-2026-46530';
const OUT = path.resolve('_tmp_uat_evidence/stage6');
const RAW = path.join(OUT, 'raw');
const SHOTS = path.join(OUT, 'screens');
fs.mkdirSync(RAW, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const actors = {
  security: { email: 'security@gorodlogistics.com', pass: 'Gorod@2026', tag: '23-security-pre', label: 'Security · Suresh Kumar' },
  admin: { email: 'pooja@logistics.com', pass: 'gorod@2026', tag: '24-admin-outpass', label: 'Admin · pooja@logistics.com' },
  security2: { email: 'security@gorodlogistics.com', pass: 'Gorod@2026', tag: '25-security-gateout', label: 'Security · Suresh Kumar' },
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
  return page.waitForResponse((r) => r.url().includes(fragment), { timeout }).then(async (r) => {
    let body = '';
    try {
      body = (await r.text()).slice(0, 500);
    } catch {}
    return { status: r.status(), body };
  });
}

async function login(page, actor) {
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(`[${actor.tag}] ${m.text()}`));
  page.on('pageerror', (e) => consoleErrors.push(`[${actor.tag}] ${e.message}`));
  page.on('response', async (r) => {
    const u = r.url();
    if (!u.includes('/rest/v1/rpc/')) return;
    const entry = { actor: actor.tag, rpc: u.split('/rpc/')[1], status: r.status() };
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
  await caption(page, `Stage 6 — ${actor.label} — signing in`);
  await page.fill('#assigned-email', actor.email);
  await page.fill('#assigned-password', actor.pass);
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

function alertText(dialog) {
  return dialog
    .locator('[role="alert"]')
    .first()
    .innerText()
    .then((t) => t.replace(/\s+/g, ' '))
    .catch(() => '');
}

const browser = await chromium.launch({ headless: false });

async function withActor(key, fn) {
  const actor = actors[key];
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
    recordVideo: { dir: RAW, size: { width: 1600, height: 980 } },
  });
  const page = await context.newPage();
  const video = page.video();
  try {
    await login(page, actor);
    await openJob(page);
    await fn(page, actor);
  } catch (err) {
    record(actor.tag, 'section aborted', false, err?.message || String(err));
    await shot(page, `${actor.tag}-error`).catch(() => {});
  } finally {
    await context.close();
    const raw = await video.path().catch(() => null);
    if (raw && fs.existsSync(raw)) {
      const mp4 = path.join(OUT, `recording_${actor.tag}.mp4`);
      const r = spawnSync('ffmpeg', ['-y', '-i', raw, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4], { encoding: 'utf8' });
      console.log(`video -> ${mp4} (ffmpeg exit ${r.status})`);
    }
  }
}

// ------------------------------------------------------------------ 6A security before outpass
await withActor('security', async (page) => {
  await caption(page, 'Stage 6A — Security: gate-out must be locked without an Outpass');
  const main = await page.locator('main').innerText();
  record('6A', 'Step 07 locked before Outpass', /Locked until Gate Pass is issued/i.test(main), '');
  record('6A', 'No Record Gate Out action', !/Record Gate Out/i.test(main), '');
  record('6A', 'No Outpass number yet', !/GL-GP-2026-/.test(main), '');
  await page.locator('main').getByText(/Security Gate Exit/i).last().scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(300);
  await shot(page, 'a01-security-gate-locked');
});

// ------------------------------------------------------------------ 6B admin issues outpass
await withActor('admin', async (page) => {
  await caption(page, 'Stage 6B — Admin: issue Gate Pass from a cleared removal');
  const before = await page.locator('main').innerText();
  record('6B', 'Step 06 clearance summary present', /Everything cleared\. Issue Gate Pass/i.test(before), '');
  record('6B', 'Issue Outpass action available to Admin', /Issue Outpass/i.test(before), '');
  await shot(page, 'b01-admin-step06-ready');

  await page.locator('main').getByRole('button', { name: 'Issue Outpass', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: /Issue Gate Pass/i });
  await dialog.waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const text = (await dialog.innerText()).replace(/\s+/g, ' ');
  record('6B', 'Dialog shows removal reference', /GL-REM-2026-6BD1C4/.test(text), text.match(/GL-REM-[A-Z0-9-]+/)?.[0] ?? '');
  record('6B', 'Dialog shows NDC and invoice', /NDC-2026-22194A/.test(text) && /INV-UAT-2026-46530/.test(text), '');
  record('6B', 'Dialog shows requested weight', /74\.8 kg/i.test(text), '');
  await caption(page, 'Stage 6B — Gate Pass dialog: removal, NDC, invoice and weight verified');
  await shot(page, 'b02-outpass-dialog');

  const wait = watch(page, '/rpc/issue_outpass');
  await dialog.getByRole('button', { name: /Issue outpass/i }).click();
  const res = await wait;
  record('6B', 'issue_outpass status', res.status < 300, `HTTP ${res.status} ${res.body.slice(0, 120)}`);
  await page.waitForTimeout(2200);
  const notice = (await page.getByRole('status').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('6B', 'Outpass success notice', /Outpass issued\. Security can now record the gate-out/i.test(notice), notice);

  const after = await page.locator('main').innerText();
  const outpass = after.match(/GL-GP-2026-[A-Z0-9]+/)?.[0] ?? '';
  record('6B', 'Gate Pass number recorded', Boolean(outpass), outpass);
  record('6B', 'Step 06 marked done', new RegExp(`Gate Pass ${outpass}`).test(after) || /Gate Pass GL-GP-2026-/.test(after), '');
  record('6B', 'Step 07 unlocked for Security', /Check Gate Pass, vehicle, driver, seal, and signatures/i.test(after), '');
  record('6B', 'Admin cannot record gate-out', !/Record Gate Out/i.test(after), 'role gate canGateOut=false');
  await caption(page, 'Stage 6B — Gate Pass issued; gate exit now waits on Security');
  await shot(page, 'b03-outpass-issued');
});

// ------------------------------------------------------------------ 6C security gate out
await withActor('security2', async (page) => {
  await caption(page, 'Stage 6C — Security: verify Gate Pass and record gate exit');
  const main = await page.locator('main').innerText();
  const outpass = main.match(/GL-GP-2026-[A-Z0-9]+/)?.[0] ?? '';
  record('6C', 'Gate Pass visible to Security', Boolean(outpass), outpass);
  record('6C', 'Record Gate Out action available', /Record Gate Out/i.test(main), '');
  await shot(page, 'c01-security-gate-ready');

  await page.locator('main').getByRole('button', { name: 'Record Gate Out', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: /Record gate exit/i });
  await dialog.waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const dlgText = (await dialog.innerText()).replace(/\s+/g, ' ');
  record('6C', 'Dialog names the Gate Pass', dlgText.includes(outpass), outpass);
  await caption(page, 'Stage 6C — gate-exit dialog: truck, driver, OTL and signatures');
  await shot(page, 'c02-gateout-dialog');

  // Native required blocks an empty form.
  await dialog.getByRole('button', { name: /Record gate-out/i }).click();
  await page.waitForTimeout(600);
  const invalid = await dialog.locator('input:invalid').count();
  record('6C', 'Empty form blocked by required fields', invalid > 0, `${invalid} invalid field(s)`);
  await shot(page, 'c03-gateout-native-guard');

  // Handler-level signature guard with native required removed.
  await dialog.locator('#gate-vehicle').fill('KL-01-CD-4425');
  await dialog.locator('#gate-driver').fill('Ramesh Kumar');
  await dialog.locator('#gate-customs-auth').fill('AUTH-2026-46530');
  await dialog.locator('#gate-gorod-sign').fill('Pooja Nair');
  await dialog.evaluate((el) =>
    el.querySelectorAll('input[required]').forEach((i) => i.removeAttribute('required'))
  );
  await caption(page, 'Stage 6C — validation: missing driver signature');
  await dialog.getByRole('button', { name: /Record gate-out/i }).click();
  await page.waitForTimeout(700);
  const signErr = await alertText(dialog);
  record('6C', 'Missing driver signature rejected', /Both Gorod and driver signatures/i.test(signErr), signErr);
  await shot(page, 'c04-gateout-signature-guard');

  await dialog.locator('#gate-driver-sign').fill('Ramesh Kumar');
  await dialog.locator('#gate-otl').fill('OTL-OUT-46530');
  await dialog.locator('#gate-customs-sign').fill('Insp. S. Rao');
  await caption(page, 'Stage 6C — recording gate exit for KL-01-CD-4425 / Ramesh Kumar');
  await shot(page, 'c05-gateout-filled');

  const wait = watch(page, '/rpc/gate_out');
  await dialog.getByRole('button', { name: /Record gate-out/i }).click();
  const res = await wait;
  record('6C', 'gate_out status', res.status < 300, `HTTP ${res.status} ${res.body.slice(0, 120)}`);
  await page.waitForTimeout(2400);
  const notice = (await page.getByRole('status').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('6C', 'Gate-out success notice', /Gate-out recorded\. The removal is now closed/i.test(notice), notice);

  const after = await page.locator('main').innerText();
  record('6C', 'Step 07 marked done', /Truck exited gate and job is closed/i.test(after), '');
  record('6C', 'Gate Pass retained on record', after.includes(outpass), outpass);
  record('6C', 'Job closed chip', /GATE OUT CLOSED|GATE CLEARED|CLOSED/i.test(after), after.match(/GATE[^\n]*/)?.[0] ?? '');
  await caption(page, 'Stage 6C — gate exit recorded; removal closed');
  await shot(page, 'c06-gateout-recorded');
});

await browser.close();

fs.writeFileSync(
  path.join(OUT, 'run.json'),
  JSON.stringify({ runAt: new Date().toISOString(), base: BASE, job: JOB, results, consoleErrors, rpc: netlog }, null, 2)
);

console.log(`\nRESULTS ${results.filter((r) => r.ok).length}/${results.length} passed`);
console.log('console errors: ' + consoleErrors.length);
for (const r of results.filter((x) => !x.ok)) console.log(`FAILED: [${r.section}] ${r.step} — ${r.detail}`);
