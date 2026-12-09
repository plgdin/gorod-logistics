import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const BASE = process.env.UAT_BASE ?? 'https://gorod-logistics-git-dev-plgdins-projects.vercel.app';
const JOB = process.env.UAT_JOB ?? 'GL-2026-46530';
const PASS = 'gorod@2026';
const OUT = path.resolve('_tmp_uat_evidence/stage3');
const RAW = path.join(OUT, 'raw');
const SHOTS = path.join(OUT, 'screens');
fs.mkdirSync(RAW, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const actors = {
  ops: { email: 'arhaan@logistics.com', tag: '12-ops', label: 'Ops · arhaan@logistics.com' },
  admin: { email: 'pooja@logistics.com', tag: '13-admin', label: 'Admin · pooja@logistics.com' },
  keeper: { email: 'ankit@logistics.com', tag: '14-keeper', label: 'Keeper · ankit@logistics.com' },
};

const ONLY = (process.env.UAT_ONLY ?? 'A,B,C,D').split(',').map((x) => x.trim().toUpperCase());
const want = (sec) => ONLY.includes(sec);

const results = [];
const netlog = [];
const consoleErrors = [];
const record = (section, step, ok, detail) => {
  results.push({ section, step, ok, detail, at: new Date().toISOString() });
  console.log(`${ok ? 'PASS' : 'FAIL'} [${section}] ${step} :: ${detail ?? ''}`);
};

async function caption(page, text) {
  await page.evaluate((t) => {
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
  }, text).catch(() => {});
}

async function shot(page, name) {
  const p = path.join(SHOTS, `${name}.png`);
  await page.screenshot({ path: p });
  return path.relative(process.cwd(), p);
}

function watchRpc(page, name) {
  return page
    .waitForResponse(
      (r) => r.url().includes(`/rest/v1/rpc/${name}`),
      { timeout: 45000 }
    )
    .then(async (r) => {
      let body = '';
      try {
        body = (await r.text()).slice(0, 800);
      } catch {}
      return { status: r.status(), body, url: r.url() };
    });
}

async function login(page, email, actor) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[${actor}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => consoleErrors.push(`[${actor}] pageerror: ${err.message}`));
  page.on('response', async (r) => {
    const u = r.url();
    if (!u.includes('/rest/v1/rpc/') && !u.includes('/storage/v1/object/')) return;
    const entry = { actor, url: u.split('?')[0], status: r.status(), at: Date.now() };
    if (u.includes('/rpc/')) {
      try {
        entry.request = JSON.parse(r.request().postData() || '{}');
      } catch {}
      if (r.status() >= 400) {
        try {
          entry.error = (await r.text()).slice(0, 400);
        } catch {}
      }
    }
    netlog.push(entry);
  });

  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#assigned-email', { timeout: 30000 });
  await caption(page, `Stage 3 — ${actor.label} — signing in`);
  await page.fill('#assigned-email', email);
  await page.fill('#assigned-password', PASS);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(/\/admin/, { timeout: 45000 });
  await page.waitForTimeout(2200);
  return page;
}

async function openJob(page, actor) {
  await page.getByRole('button', { name: /^All\s*\(/ }).click().catch(() => {});
  await page.waitForTimeout(600);
  const search = page.getByPlaceholder('Search job #, BOE, consignee…');
  await search.fill(JOB);
  await page.waitForTimeout(1000);
  const card = page.getByRole('button', { name: new RegExp(JOB) }).first();
  if (!(await card.count())) throw new Error(`Job ${JOB} not visible in ${actor} queue`);
  await card.click();
  await page.waitForTimeout(1200);
}

async function chooseBin(page, dialog) {
  const combo = dialog.getByRole('combobox', { name: /Assigned Warehouse Bin/i });
  await combo.click();
  await page.waitForTimeout(400);
  const list = page.getByRole('listbox');
  await list.waitFor({ timeout: 10000 });
  const labels = await list.locator('[role="option"]').allInnerTexts();
  const opts = labels.map((t) => t.replace(/\s+/g, ' ').trim());
  const available = opts.find((t) => !/Occupied/i.test(t));
  await page.screenshot({ path: path.join(SHOTS, 'a05-bin-options.png') });
  if (!available) throw new Error('No available bin in dropdown: ' + opts.join(' | '));
  const code = available.split(/\s+/)[0];
  await list.getByRole('option', { name: new RegExp(code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click();
  await page.waitForTimeout(300);
  return { code, options: opts };
}

const browser = await chromium.launch({ headless: false });
const contextOpts = {
  viewport: { width: 1600, height: 920 },
  recordVideo: { dir: RAW, size: { width: 1600, height: 900 } },
  acceptDownloads: true,
};

async function withActor(key, fn, tagOverride) {
  const actor = { ...actors[key], tag: tagOverride ?? actors[key].tag };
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
      fs.copyFileSync(raw, path.join(OUT, `raw_${actor.tag}.webm`));
    }
  }
}

// ---------------------------------------------------------------- SECTION A
if (want('A')) await withActor('ops', async (page, actor) => {
  await login(page, actor.email, actor);
  await caption(page, 'Stage 3A — Ops: open job → Step 03');
  await openJob(page, actor.tag);
  await shot(page, 'a01-step03-before');

  const assignBtn = page.getByRole('button', { name: 'Assign Bin & Barcode' });
  const graBtn = page.getByRole('button', { name: 'Issue GRA', exact: true });
  record('3A', 'Step 03 visible for Ops', (await assignBtn.count()) === 1, 'Assign Bin & Barcode button');
  record('3A', 'Ops cannot see Issue GRA', (await graBtn.count()) === 0, 'role gate canRegister=false');

  await assignBtn.click();
  const dialog = page.getByRole('dialog', { name: /Bin Allocation & Barcode Scan/i });
  await dialog.waitFor({ timeout: 15000 });
  await caption(page, 'Stage 3A — Ops: Assign Bin & Barcode dialog');
  await page.waitForTimeout(700);
  await shot(page, 'a02-bin-dialog');

  const { code, options } = await chooseBin(page, dialog);
  const barcode = await dialog.locator('input[required]').inputValue();
  await dialog.locator('input').last().fill('UAT Stage 3 automated bin allocation');
  await caption(page, `Stage 3A — Ops: bin ${code} / barcode ${barcode}`);
  await shot(page, 'a03-bin-filled');
  record('3A', 'Bin dropdown options', options.length > 0, options.join(' | '));

  const wait = watchRpc(page, 'assign_inventory_bin');
  await dialog.getByRole('button', { name: /Confirm Bin & Barcode/i }).click();
  const res = await wait;
  record('3A', 'assign_inventory_bin status', res.status < 300, `HTTP ${res.status} ${res.body.slice(0, 200)}`);

  const notice = page.getByRole('status').first();
  await notice.waitFor({ timeout: 15000 }).catch(() => {});
  const noticeText = (await notice.innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('3A', 'Ops success notice', /barcoded/i.test(noticeText), noticeText);
  await page.waitForTimeout(1500);
  await caption(page, 'Stage 3A — Ops: bin & barcode recorded');
  await shot(page, 'a04-step03-after');

  const step3 = await page.locator('main').innerText();
  record('3A', 'Storage bay shown in Step 03', new RegExp(code).test(step3), step3.match(/Storage Bay:[^\n]*/)?.[0] ?? '');
});

// ---------------------------------------------------------------- SECTION B
if (want('B')) await withActor('admin', async (page, actor) => {
  await login(page, actor.email, actor);
  await caption(page, 'Stage 3B — Admin: Issue GRA');
  await openJob(page, actor.tag);
  await shot(page, 'b01-admin-step03');

  const graBtn = page.getByRole('button', { name: 'Issue GRA', exact: true });
  record('3B', 'Admin sees Issue GRA', (await graBtn.count()) === 1, 'canRegister=true');
  await graBtn.click();

  const dialog = page.getByRole('dialog', { name: /Issue Goods Received Acknowledgement/i });
  await dialog.waitFor({ timeout: 15000 });
  const notes = dialog.getByPlaceholder(/Leave blank only if received without any discrepancy/i);
  const prefill = await notes.inputValue();
  record('3B', 'Discrepancy prefilled from escalation', /[0-9]/.test(prefill), prefill);
  await caption(page, 'Stage 3B — Admin: GRA dialog (prefilled discrepancy)');
  await page.waitForTimeout(600);
  await shot(page, 'b02-gra-dialog');

  // Mandatory rule attempt: clear discrepancies on an escalated receipt.
  await notes.fill('');
  await caption(page, 'Stage 3B — Admin: attempt GRA with empty Discrepancies Noted');
  const failWait = watchRpc(page, 'issue_gra');
  await dialog.getByRole('button', { name: /Issue GRA & Close Receipt/i }).click();
  const failRes = await failWait;
  await page.waitForTimeout(700);
  const dialogText = (await dialog.innerText()).replace(/\s+/g, ' ');
  record('3B', 'issue_gra blocked with empty discrepancies', failRes.status >= 400, `HTTP ${failRes.status} ${failRes.body.slice(0, 220)}`);
  record('3B', 'SOP 4.1.10 message shown', /SOP 4\.1\.10/i.test(dialogText), dialogText.match(/SOP 4\.1\.10[^.]*\./)?.[0] ?? dialogText.slice(-160));
  await page.waitForTimeout(600);
  await shot(page, 'b03-gra-empty-blocked');

  // Valid issue.
  const text = `UAT: inward variance +9 kg (66 kg declared vs 75 kg weighed, reweigh 74.8 kg) resolved under Customs ref CUS-TRV-2026-HOLD-9364425-OK.`;
  await notes.fill(text);
  await dialog.locator('input[type="file"]').setInputFiles(path.resolve('_tmp_uat_evidence/sample-doc.pdf'));
  await page.waitForFunction(
    () => document.body.innerText.includes('Uploaded:'),
    undefined,
    { timeout: 45000 }
  ).catch(() => {});
  record('3B', 'Signed GRA PDF uploaded', (await dialog.innerText()).includes('Uploaded:'), 'storage upload');
  await caption(page, 'Stage 3B — Admin: discrepancy recorded + GRA PDF attached');
  await shot(page, 'b04-gra-filled');

  const okWait = watchRpc(page, 'issue_gra');
  await dialog.getByRole('button', { name: /Issue GRA & Close Receipt/i }).click();
  const okRes = await okWait;
  record('3B', 'issue_gra status', okRes.status < 300, `HTTP ${okRes.status} ${okRes.body.slice(0, 200)}`);
  await page.waitForTimeout(1800);
  const notice = (await page.getByRole('status').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('3B', 'GRA success notice', /GRA/i.test(notice), notice);
  await caption(page, 'Stage 3B — Admin: GRA issued, receipt closed');
  await shot(page, 'b05-gra-issued');

  const main = await page.locator('main').innerText();
  const graLine = main.match(/GRA:\s*[^\n]+/)?.[0] ?? '';
  record('3B', 'GRA number in Step 03', /GRA:/.test(main), graLine);
  record('3B', 'Job status IN BOND / receipt closed', /IN BOND|receipt_closed|Receipt Closed/i.test(main), main.match(/GL-2026-46530[^\n]*/)?.[0] ?? '');
});

// ---------------------------------------------------------------- SECTION C
if (want('C')) await withActor('ops', async (page, actor) => {
  await login(page, actor.email, actor);
  await caption(page, 'Stage 3C — Ops: Log Handling / VAS');
  await openJob(page, actor.tag);
  await page.getByRole('button', { name: 'Log Handling / VAS' }).click();
  const dialog = page.getByRole('dialog', { name: /Handling & Storage Activities/i });
  await dialog.waitFor({ timeout: 15000 });
  await page.waitForTimeout(700);
  await caption(page, 'Stage 3C — Ops: Log Handling / VAS (Section 64)');
  await shot(page, 'c01-handling-dialog');

  await dialog.getByRole('combobox', { name: /Activity Type/i }).click();
  await page.waitForTimeout(300);
  const sampling = process.env.UAT_HANDLING === 'sampling';
  await page
    .getByRole('option', { name: sampling ? /Government Agency Sampling/i : /Section 64 Operations/i })
    .click();

  if (sampling) {
    await dialog.getByPlaceholder(/FSSAI \/ Customs \/ PQ/i).fill('FSSAI');
    await dialog.getByPlaceholder(/^Qty$/).fill('2');
    await dialog.locator('input.font-mono').first().fill('UAT-SAMPLING-2026-001');
    await dialog.getByPlaceholder(/Details of Section 64/i).fill('UAT Stage 3: government agency sampling of 2 units for FSSAI.');
  } else {
    await dialog.getByPlaceholder(/Details of Section 64/i).fill('UAT Stage 3: re-label and repack one carton for inspection.');
  }
  await dialog.locator('input[type="file"]').setInputFiles(path.resolve('_tmp_uat_evidence/sample-doc.pdf'));
  await page.waitForFunction(() => /1 attached/i.test(document.body.innerText), undefined, { timeout: 45000 }).catch(() => {});
  record('3C', 'Handling document attached', /1 attached/i.test(await dialog.innerText()), '');
  await shot(page, 'c02-handling-filled');

  const wait = watchRpc(page, 'create_handling_activity');
  await dialog.getByRole('button', { name: /^Log Activity$/ }).click();
  const res = await wait;
  record('3C', 'create_handling_activity status', res.status < 300, `HTTP ${res.status} ${res.body.slice(0, 200)}`);
  await page.waitForTimeout(1800);
  await caption(page, 'Stage 3C — Ops: handling activity logged (pending Keeper)');
  await shot(page, 'c03-handling-logged');

  const main = await page.locator('main').innerText();
  record('3C', 'Step 03 shows handling count', /Handling Logs:\s*[1-9]/.test(main), main.match(/Handling Logs:[^\n]*/)?.[0] ?? '');
}, '12b-ops-handling');

// ---------------------------------------------------------------- SECTION D
if (want('D')) await withActor('keeper', async (page, actor) => {
  await login(page, actor.email, actor);
  await caption(page, 'Stage 3D — Keeper: approve handling activity');
  await openJob(page, actor.tag);
  await page.getByRole('button', { name: 'Log Handling / VAS' }).click();
  const dialog = page.getByRole('dialog', { name: /Handling & Storage Activities/i });
  await dialog.waitFor({ timeout: 15000 });
  await page.waitForTimeout(900);
  await shot(page, 'd01-keeper-pending');

  const pending = await dialog.innerText();
  const approve = dialog.getByRole('button', { name: /Approve \(Keeper\)/i });
  record('3D', 'Keeper sees pending activity', (await approve.count()) > 0 && /Recorded Activities/i.test(pending), pending.match(/Recorded Activities \(\d+\)/)?.[0] ?? '');
  record('3D', 'Approve (Keeper) available', (await approve.count()) > 0, `${await approve.count()} pending row(s)`);

  const wait = watchRpc(page, 'approve_handling_activity');
  await approve.first().click();
  const res = await wait;
  record('3D', 'approve_handling_activity status', res.status < 300, `HTTP ${res.status} ${res.body.slice(0, 200)}`);
  await page.waitForTimeout(1600);
  await caption(page, 'Stage 3D — Keeper: handling activity approved');
  await shot(page, 'd02-keeper-approved');
  const noticeText = (await page.getByRole('status').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  record('3D', 'Keeper approval notice', /approved by Warehouse Keeper/i.test(noticeText), noticeText);

  await page.getByRole('button', { name: 'Log Handling / VAS' }).click();
  const reopened = page.getByRole('dialog', { name: /Handling & Storage Activities/i });
  await reopened.waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  const after = await reopened.innerText();
  record('3D', 'Activity shows APPROVED', /APPROVED/i.test(after), 'reopened handling dialog');
  await shot(page, 'd03-keeper-reopened');
});

await browser.close();

const summary = {
  runAt: new Date().toISOString(),
  base: BASE,
  job: JOB,
  results,
  consoleErrors,
  rpc: netlog.filter((n) => n.url.includes('/rpc/')),
  uploads: netlog.filter((n) => n.url.includes('/storage/v1/object/')),
};
fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify(summary, null, 2));
console.log(`\nRESULTS ${results.filter((r) => r.ok).length}/${results.length} passed`);
console.log('console errors: ' + consoleErrors.length);
for (const r of results.filter((x) => !x.ok)) console.log(`FAILED: [${r.section}] ${r.step} — ${r.detail}`);
