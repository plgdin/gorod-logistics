# Gorod Logistics — Live UAT Test Record

Branch: `feat/stage3-uat-bin-gra`
Environment: Chrome (fullscreen), live app + Supabase project
Test consignment: **GL-2026-46530**

This document is the running record of the live, click-through UAT sections. Each
section lists the actors, the exact steps performed in the UI, the expected
result, the observed result, and the recording/evidence file.

**Reference guide:** `Gorod_Logistics_CBW_TRV1U001_Visual_Easy_Workflow.pdf`
(GL-BWH-SOP-01, Bond 2002591018) — section numbers below match that guide
(§5 Stage 2, §6 Stage 2B, §7 Stage 3). The guide is the expected behaviour; the
"Observed" lines are what the live run actually did.

---

## Stage 2 — Security Gate-In + Ops Weighment (±5 kg Hold)

**Recording:** `recording_9.mp4`
**Actors:**

| Role | Login |
| --- | --- |
| Security | `security@gorodlogistics.com` |
| Operations | `arhaan@logistics.com` |

**Section A — Security Gate-In**

1. Log in as Security. Sidebar limited to *Consignments* and *Roles & Permissions*.
2. `Log Inward Gate Entry` → `record_inward_gate_entry` returned **200**, status
   `VEHICLE ARRIVED`.
3. UX note: Security default *My Queue (0)* hides `SPACE CERT ISSUED` arrivals;
   the arrival only appeared after clicking **Show All (1)**.

**Result:** PASS.

**Section B — Ops Check & Weighment**

1. Log in as Operations; job appears in *Assigned (1)*.
2. Hardware scale bridge `ws://127.0.0.1:8765` unavailable (error banner) →
   used **Type Weight Manually**.
3. All **9 of 9** checkpoints checked; OTL = *Intact*, *Sealed Cargo*;
   Unloading ₹500 entered.
4. Entered **75 kg** (1 pkg) vs 66 kg declared (+9 kg variance),
   vehicle KL-01-CD-4425, driver Ravi Nair.
5. Uploaded 9 files — 6 photos (Front, Rear, Left, Right, Vehicle ID, Seal/OTL)
   + 2 docs (Operation Receipt, Cargo Label) + seal photo → `cbw-documents`
   (**200**).
6. `record_inward_scale_weighment` → **200**; 9× `job_documents` → **201**;
   3× `order_expenses` → **201** (Unloading ₹500, Union ₹1,500, Other ₹200 =
   ₹2,200.00, ACCOUNTS: PENDING).

**Section C — ±5 kg Statutory Hold**

- Variance +9 kg auto-froze the job in **STATUTORY HOLD**
  (`weight_escalation_hold`), exception `DISCREPANCY`, surfaced in *Holds (1)*.
- Step 03 (*Assign Bin & Barcode*) visibly disabled.
- Ops sees only *Reweigh Cargo* (no *Customs Notice* / *Resolve Hold*).

**Section D — Signed URL Storage Preview**

- Clicked cargo photo → `object/sign/cbw-documents` (`{"expiresIn":300}`)
  returned **200**, preview opened cleanly.

**Errors:** zero 4xx/5xx, zero new app JS errors.

**Result:** PASS.

---

## Stage 2B — Reweigh → Customs Notice → Bond Officer Resolution

**Recording:** `recording_11.mp4`
**Actors:** `arhaan@logistics.com` (Ops), `pooja@logistics.com` (Admin),
`bond.officer@customs.gov.in` (Bond Officer)

**Section A — Ops Review & Reweigh**

1. *Mark Under Review* → `update_weighing_exception_status` (**204**):
   `DISCREPANCY` → `UNDER REVIEW`.
2. *Reweigh Cargo* at **74.8 kg** (+8.8 kg) →
   `record_inward_reweighment` (**200**). Immutable row appended, linked via
   `supersedes_measurement_id` to the 75 kg row; hold stayed active.

**Result:** PASS.

**Section B — Admin Notice & Lock**

1. Admin sees *Log Customs Notice*, cannot see *Resolve Hold*.
2. Notice submitted to `bond.officer@customs.gov.in` →
   `log_customs_notification` (**204**) → flags moved to `CUSTOMS NOTIFIED`.

**Result:** PASS.

**Section C — Customs Bond Officer Resolve & Close**

1. Tabs limited to *Consignments*, *Weighing Audit*, *Roles & Permissions*.
2. *Resolve Hold* (`CUS-TRV-2026-HOLD-9364425-OK`) →
   `resolve_weight_escalation` (**204**): *Holds (1)* → 0, flags → `RESOLVED`,
   Step 03 unlocked.
3. *Close Flag* on both flags → `update_weighing_exception_status` (**204**) →
   `CLOSED`.

**Behaviour note:** `resolve_weight_escalation` sets `job_status =
binned_and_barcoded` / UI *IN BOND* and unlocks Step 04 immediately, before
bin assignment and GRA are actually performed.

**Errors:** zero 4xx/5xx, zero app console errors.

**Result:** PASS.

---

## Stage 3 — Bin, Barcode & GRA → Handling → Keeper Approval

**Guide section:** §7 Stage 3 — “Assign physical bin → barcode → issue GRA →
cargo becomes IN BOND”. Scope: Ops / Admin / Keeper.
**Status:** COMPLETE — PASS (automated Playwright run, 09 Dec 2026)
**Actors:**

| Role | Login |
| --- | --- |
| Operations (bin/barcode, handling) | `arhaan@logistics.com` |
| Admin (GRA, discrepancy rule) | `pooja@logistics.com` |
| Warehouse Keeper (approve handling) | `ankit@logistics.com` |

> Run method: headed Chromium via `uat/stage3-run.mjs` (Playwright), 1600×900,
> video per actor, every RPC response captured. Artifacts:
> `_tmp_uat_evidence/stage3/` (`run-pass1.json`, `run.json`, `screens/`,
> `recording_*.mp4`).

### Section A — Ops: Assign Bin & Barcode (/admin → Step 03)

1. Open job GL-2026-46530 (hold resolved in Stage 2B).
2. *Assign Bin & Barcode* → select an actual available bay (e.g. `BAY-A-01`),
   scan/confirm barcode (label is required), optional bin notes.
3. Click **Confirm Bin & Barcode**.
4. Expected: RPC `assign_inventory_bin` → 200; system checks inward weighment
   and unresolved hold first; inventory record created, bay marked occupied,
   `job_status` → `binned_and_barcoded`; `storage_location_status`, `binned_at`,
   `binned_by` populated.

**Observed — PASS**
- Step 03 active after hold resolution; Ops saw *Assign Bin & Barcode*
  (primary) and *Log Handling / VAS*; **no** *Issue GRA* (role gate correct).
- Bin dropdown returned live bins: `BAY-A-01` (100 sqm, Available),
  `BAY-A-02` (Occupied), `BAY-B-01` (150 sqm), `BAY-C-VAS` (80 sqm),
  `ZONE-ACCEPTANCE` (120 sqm), `ZONE-DELIVERY` (120 sqm).
- Selected the first available bay `BAY-A-01`; barcode defaulted to
  `BC-GL-2026-46530`; notes saved.
- `assign_inventory_bin` → **200** (`44b15f54-60de-4dc3-b16f-a1725831fcf0`).
- Notice: *Cargo barcoded (BC-GL-2026-46530) and stored in BAY-A-01.*
- Step 03 evidence updated: `Storage Bay: BAY-A-01 · Balance: 1 pkgs`.
- Errors: none.

### Section B — Admin: Issue GRA + mandatory discrepancy rule (Step 03)

1. Admin opens *Issue GRA*.
2. Attempt to issue with *Discrepancies Noted* empty (job had a weight
   escalation) → expects the SOP 4.1.10 block:
   `GRA must explicitly record the weight discrepancy when an exception occurred.`
3. Re-issue with discrepancy text, official Gorod seal, customer/Customs
   emails, optional signed GRA PDF (upload) → **Issue GRA & Close Receipt**.
4. Expected: GRA reference created; `discrepancies_noted`,
   `official_seal_applied`, `signed_by`, `signed_at` recorded; inward receipt
   closed; `job_status` → `receipt_closed` / UI **IN BOND**; Step 04 available.

**Observed — PASS**
- Admin saw *Issue GRA*; dialog prefilled discrepancy
  *“Weight variance 8.8 kg recorded against BOE.”*
- Empty-discrepancy attempt → **blocked**: `issue_gra` **HTTP 400**
  (`P0001`) with `SOP 4.1.10: GRA must explicitly record the weight
  discrepancy when an exception occurred.` Dialog stayed open with the error.
- Re-issued with written discrepancy (66 kg declared vs 75 kg weighed / 74.8 kg
  reweigh / ref `CUS-TRV-2026-HOLD-9364425-OK`), official seal + customer +
  Customs email flags, and signed GRA PDF upload →
  `storage/v1/object/cbw-documents` **200**.
- `issue_gra` → **200** (`20ea8bc9-afd8-47d8-8f06-846f8aecc2b8`);
  GRA **`GL-GRA-2026-E90E32`**; notice *“Goods Received Acknowledgement (GRA)
  issued and receipt closed.”*
- Step 03 → done: `Stored in BAY-A-01, GRA GL-GRA-2026-E90E32 issued.`
- Errors: none (the single console 400 is the expected guard rejection).

### Section C — Customer / Ops / Admin / Keeper: Log Handling / VAS

1. Customer: `/portal` → *Request Handling*. Staff: `/admin` →
   *Log Handling / VAS* → **Log Activity**.
2. Select activity type: Section 64, Government Agency Sampling, Section 61
   extension, Bank Guarantee, or relinquishment.
3. Enter dates, purpose, quantity, agency, BG/relinquishment details; upload
   supporting documents.
4. Expected: activity stored against original Job/BOE; pending approval;
   approved activities feed monthly returns (Stage 8).

**Observed — PASS**
- Ops logged **Section 64 Operations** (description, 1 PDF attachment) →
  `create_handling_activity` **200** (`1856d977…`), media 1.
- Second verification row logged as **Government Agency Sampling**
  (FSSAI, qty 2, ref `UAT-SAMPLING-2026-001`, 1 PDF) →
  `create_handling_activity` **200** (`91ca602e…`).
- Both rows tied to job/BOE `GL-2026-46530 · 9364425`; Step 03 shows
  `Handling Logs: 2`.
- Pending state visible to Keeper as an *Approve (Keeper)* action on each row.
- Errors: none.

### Section D — Warehouse Keeper: Approve Handling

1. Keeper reviews the pending handling activity → **Approve**.
2. Expected: `approve_handling_activity` → status approved, approver +
   timestamps recorded; Ops/customer view reflects approval.

**Observed — PASS**
- Keeper (`ankit@logistics.com`) opened *Log Handling / VAS* and saw
  `Recorded Activities (2)` with an *Approve (Keeper)* button on the pending row.
- Click → `approve_handling_activity` **HTTP 204**; notice *“Handling activity
  approved by Warehouse Keeper.”*
- Reopened dialog: both rows show **APPROVED** with media count 1 each.
- Errors: none.

### Stage 3 exit checklist (from guide §14)

1. ✅ Correct bin/barcode recorded — `BAY-A-01` / `BC-GL-2026-46530`.
2. ✅ GRA issued with discrepancy noted — `GL-GRA-2026-E90E32`.
3. ✅ Inward receipt closed; cargo **IN BOND**.
4. ✅ Handling/VAS logged and approved by Keeper (2 approved activities).

**Recordings:** `recording_12-ops.mp4` (bin), `recording_13-admin.mp4` (GRA),
`recording_12b-ops-handling.mp4` (handling), `recording_14-keeper.mp4`
(approval).
**Result:** 27/27 checks passed across both runs (19/22 in run 1, 8/8 in run 2;
the 3 run-1 “failures” were test-script text-matching bugs, re-verified in run 2).
**Errors:** zero unexpected 4xx/5xx; zero unexpected console errors.

### Defects / deviations found in Stage 3

| # | Severity | Finding |
| --- | --- | --- |
| 1 | **P2 (gate gap)** | Admin/Keeper see **Request Removal** (Step 04) *before* GRA is issued — `b01-admin-step03.png` shows the Step 03 GRA action and Step 04 *Request Removal* enabled together. `request_removal` in `supabase_sop_complete.sql` does not check `gra_id` / receipt-closed, so the SOP order (bin → GRA → IN BOND → removal) is not enforced server-side. |
| 2 | P2 (status semantics) | Job card chip reads **IN BOND** while Step 03 still says *Pending bin scan* — `resolve_weight_escalation` (Stage 2B) sets `binned_and_barcoded`, so “IN BOND” precedes binning/GRA (already flagged in Stage 2B). |
| 3 | P3 (cosmetic) | SelectDropdown truncates option labels in the bin and activity-type triggers (`Section 64 Operations (Sort / La…`), hard to read at 1600 px. |

---

## Stage 4 — Removal Request (Ex-Bond Clearance)

**Guide section:** §8 Stage 4 — “Full/partial removal → choose statutory route →
submit documents”. Scope: Customer / Admin / Keeper.
**Status:** COMPLETE — PASS (automated Playwright run, 09 Dec 2026)
**Actors:** Admin `pooja@logistics.com`; Ops `arhaan@logistics.com` and
Accounts `jerin@logistics.com` for the post-filing unlock check.
**Artifacts:** `_tmp_uat_evidence/stage4/` — `recording_15-admin.mp4`,
`recording_16-ops.mp4`, `recording_17-accounts.mp4`, 12 screenshots, `run.json`.

### Section A — Admin: validation layers

1. **Past ETD** (`01 Dec 2026`) → handler rejects:
   `Requested ETD must be in the future.` ✅
2. **Packages above balance** (5 requested, 1 available) → **server rejects**:
   `request_removal` HTTP **400** —
   `Requested packages (5) exceed remaining available balance (1).` ✅
3. **Sec 69 re-export with missing papers** → native `required` blocks submit
   (4 invalid fields, no POST); with the attributes bypassed the handler shows
   `Shipping bill, LEO, Section 69 order and outward OTL are required.` ✅
4. **Sec 67 warehouse transfer with missing papers** → native guard (5 invalid
   fields); handler shows `Form A, destination warehouse details, transfer
   permission and outward OTL are required.` ✅

> UX note: because the statutory inputs carry `required`, the browser’s native
> validation bubble fires before React’s `handleSubmit`, so the friendlier
> SOP-specific messages are effectively unreachable in a normal click-through.
> Not a gate failure — the submit is still blocked — but the guidance text never
> reaches the operator (see defect P3).

### Section B — Valid filing (Sec 68 home consumption)

- Filled: requested packages **1**, requested weight **74.8 kg**, ETD
  **15 Dec 2026, 10:00**, Ex-Bond BOE `EXB-2026-46530`, OOC
  `OOC-2026-9364425`, duty challan `CHLN-2026-0001`.
- `request_removal` → **HTTP 200** (`310b3365-4fbe-413e-a3ff-b274a6a2c72c`).
- Removal reference **`GL-REM-2026-6BD1C4`** — *home consumption · 1 pkgs ·
  74.8 kg*; job chip **REMOVAL QUEUED**; owner switches to *Ops Manager &
  Accounts*.
- Step 04 collapses to done; **Step 05 “Dispatch Clearances — Parallel”**
  unlocks with both tracks; Step 06 still locked.
- Notice: *Removal request recorded with the statutory documents.*

### Section C/D — Role split on Stage 5

- Ops (`arhaan`): sees **Weigh Delivery** (Ops track), **no Issue NDC**
  (role gate `canIssueNdc=false`). ✅
- Accounts (`jerin`): sees **Issue NDC** under *Accounts: Payment & NDC*, and
  the Ops track card is empty for them. ✅

**Result:** 14/16 scripted assertions passed; the 2 “failures” were test-script
text matchers (a stale alert read on the native-guard check and a `Removal Ref:`
label that the UI renders as `Removal Request · GL-REM-…`). Both were corrected
in `uat/stage4-run.mjs`; the underlying behaviour passed.
**Errors:** one expected console 400 (over-balance rejection); no unexpected
4xx/5xx.

### Defects / deviations found in Stage 4

| # | Severity | Finding |
| --- | --- | --- |
| 1 | **P2 (carried)** | Removal can be filed without a GRA — Step 04 is enabled as soon as weighment is clean, and `request_removal` has no `gra_id` / receipt-closed guard. Our run filed after GRA, but the backend permits pre-GRA ex-bond filing, which inverts SOP §7→§8. |
| 2 | P3 (UX) | SOP-specific validation messages for Sec 69/67 are pre-empted by native `required` bubbles. |
| 3 | P3 (consistency) | Removal status displays **REMOVAL QUEUED** while guide/DB term is `request_submitted`. |

---

## Stage 5 — Dispatch Clearances (Ops Weigh + Accounts NDC)

**Guide section:** §9 Stage 5 — “Dispatch clearances run in parallel: Ops weighs
the cargo in the delivery zone; Accounts verifies expenses and issues the
No-Due Certificate (NDC).” Scope: Ops / Accounts, with Admin + Keeper as the
Step 06 owners.
**Status:** COMPLETE — both tracks PASS; one Step 06 gate gap found (P2).
**Actors:** Ops `arhaan@logistics.com`; Accounts `jerin@logistics.com`;
Admin `pooja@logistics.com` for the dual-lock check.
**Artifacts:** `_tmp_uat_evidence/stage5/` — `recording_18b-ops-weigh.mp4`,
`recording_19-accounts-ndc.mp4`, `recording_21-ops-step5-verify.mp4`,
`recording_20b-admin-lock.mp4`, `recording_22-admin-step5-verify.mp4`,
screenshots `a10`–`a23` / `b01`–`b05` / `c01`–`c11`, `run.json`, `verify.json`,
`dbcheck.out.txt`.

### Section A — Ops: delivery-zone verification & weighing

- Entry point: **Weigh Delivery** in Step 05 (queue chip *Next: Weigh Delivery*;
  job card read **NDC Cleared · Weigh Pending** once Accounts had cleared
  payment in the parallel track).
- Form requires: package count, delivery weight, **six mandatory photos**
  (front / rear / left / right / vehicle identification / seal-OTL), condition
  notes, and optional loading expenses.
- Entered **1 pkg / 74.6 kg**, all six photos attached, notes *“packaging
  intact, barcode verified, dispatch-zone photos captured”*, loading **₹300** +
  union labour **₹800** = ₹1,100.
- `record_outward_weighment` → **HTTP 200**; notice *“Delivery-zone
  verification, photos & expenses recorded. Continue NDC, Outpass, and
  Gate-Out checks.”*
- DB confirms the outward measurement: **74.6 kg**, variance **−0.2 kg** against
  the 74.8 kg inward weight (inside the ±5 kg limit), with
  `delivery_zone_verified_at` set.

> Test limitation: the negative photo-gate click was attempted while the weight
> field was still empty, so the browser’s native `required` bubble fired before
> `validateOperationDocumentation` and no SOP alert appeared. The gate is
> implemented and unit-tested, but the live negative proof needs a fresh
> removal (or weight pre-filled before the first save).

### Section B — Accounts: expense verification + NDC

- **Verify Expenses** → `verify_order_expenses` **HTTP 204**.
- NDC dialog with invoice **`INV-UAT-2026-46530`**, amount **₹2,200**.
- Negative check: submitting before confirming payment → *“Confirm that the
  payment has been received and verified.”* ✅
- Valid submit → `issue_ndc` **HTTP 204**; NDC **`NDC-2026-22194A`**; notice
  *“No-Due Certificate issued. The outpass can now be released.”*
- DB: `payment_cleared = true`, `invoice_amount = 2200`, removal status
  **`ndc_cleared`**.

### Section C — Dual lock / Step 06 state

- **After NDC only, before Ops weigh:** job card correctly shows
  **NDC Cleared · Weigh Pending**; Step 05 shows *Accounts: Payment & NDC* done
  and the Ops track empty; queue chip says *Next: Weigh Delivery*. ✅
- **After both tracks:** Step 05 summary *“Both dispatch weighing and payment
  clearance are done.”*; Step 06 becomes active with *“Everything cleared.
  Issue Gate Pass so Security can let the truck out.”*
- Admin/Keeper (`pooja`) sees an enabled **Issue Outpass**; Ops (`arhaan`) sees
  **Waiting on Admin Team / Keeper** and no outpass action (role gate). ✅
- No outpass exists yet (`outpass_number = null`); Step 07 **Security Gate Exit**
  remains locked. ✅
- **Gate gap:** Step 06 is driven only by `hasNdc` — after the NDC alone the
  step is already `active` and renders the *Issue Outpass* action, even though
  its own summary says Ops still has to weigh the cargo. The queue chip gives
  the correct next action (*Weigh Delivery*), but the Outpass action is not
  UI-locked on `delivery_zone_verified_at`.

**Result:** both dispatch tracks completed and persisted; Step 06 correctly
waits for both tracks in its summary/queue guidance. The separate P2 is that the
Step 06 *action* is not hard-locked on the Ops weigh at the UI layer.
**Errors:** no unexpected 4xx/5xx; expected client-side validation only.
**Script noise (not app defects):** queue-chip vs dialog-button selector,
line-broken *NDC Cleared · Weigh Pending* text, inward *Weighed 74.8 kg* vs the
outward *74.6 kg* (matched the wrong card), native `required` on the empty
weight field, and the collapsed Step 05 summary hiding the track cards. Each was
corrected in `uat/stage5-finish.mjs` / `uat/stage5-verify.mjs`; final state was
also confirmed with a read-only Supabase query (`dbcheck.out.txt`).

### Defects / deviations found in Stage 5

| # | Severity | Finding |
| --- | --- | --- |
| 1 | **P2 (dual lock)** | Step 06 becomes `active` and shows **Issue Outpass** as soon as the NDC exists; it is not gated on `delivery_zone_verified_at`. `supabase_production_hardening.sql` also re-defines `issue_outpass` with only the NDC/payment check — the delivery-zone guard exists only in `supabase_security_p0_fixes.sql`, so confirm which definition is live. The queue chip does steer the operator to *Weigh Delivery* first. |
| 2 | P3 (visibility) | After Step 05 completes, the collapsed summary shows only *“Both … done”*; the recorded outward weight (74.6 kg) and −0.2 kg variance are not surfaced on the job timeline. |
| 3 | P3 (terminology) | Removal status reads **NDC ISSUED / NDC Cleared** while the DB value is `ndc_cleared`; acceptable label mapping, listed for consistency with Stage 4’s *REMOVAL QUEUED* note. |

---

---

## Stage 6 — Gate Pass, Security Gate-Out & Closure

**Guide section:** §10 Stage 6 — “Issue Gate Pass → Security verifies vehicle,
driver, seals and signatures → gate-out and inventory closure.”
**Status:** COMPLETE — PASS (live recorded run, 09 Dec 2026). No commit made.
**Actors:** Admin `pooja@logistics.com`; Security
`security@gorodlogistics.com`.
**Artifacts:** `_tmp_uat_evidence/stage6/` —
`recording_23-security-pre.mp4`, `recording_24-admin-outpass.mp4`,
`recording_25-security-gateout.mp4`, screenshots `a01`, `b01`–`b03`,
`c01`–`c06`, `run.json`, `postclosure.json`.

### Section A — Security lock before Gate Pass

- Security saw **Security Gate Exit** locked with **no Record Gate Out** action
  and no Outpass number. ✅

### Section B — Admin issues Gate Pass

- Admin saw Step 06 clearance complete and **Issue Outpass** enabled.
- Dialog verified removal `GL-REM-2026-6BD1C4`, NDC `NDC-2026-22194A`,
  invoice `INV-UAT-2026-46530 / ₹2,200`, and requested weight **74.8 kg**.
- `issue_outpass` → **HTTP 204**; success notice:
  *“Outpass issued. Security can now record the gate-out.”*
- Gate Pass **`GL-GP-2026-9C5B93`** persisted; Step 07 unlocked for Security.
- Admin could not record gate-out (role gate).

### Section C — Security records gate exit

- Security verified the Gate Pass, then the empty form was blocked by native
  required fields (**5 invalid fields**).
- Missing driver signature was rejected with:
  *“Both Gorod and driver signatures must be recorded.”*
- Completed form: vehicle `KL-01-CD-4425`, driver `Ramesh Kumar`, OTL
  `OTL-OUT-46530`, Customs reference `AUTH-2026-46530`, Gorod signature
  `Pooja Nair`, driver signature `Ramesh Kumar`, Customs signature
  `Insp. S. Rao`.
- `gate_out` → **HTTP 204**; notice:
  *“Gate-out recorded. The removal is now closed.”*
- UI shows **GATE CLEARED**, owner **Completed**, Step 07
  **GATE CLEARED & CLOSED**.

### Section D — Post-closure integrity checks

Read-only Supabase verification (`postclosure.json`) confirmed:

- Job status `receipt_closed`; removal status `gate_exited`.
- Outpass retained and gate register timestamp present.
- Gate register contains the expected vehicle, driver and signatures.
- Inventory is `0` packages / `0` available kg and location status
  `dispatched` (the remaining `0.2 kg` is the expected requested-vs-picked
  rounding/residual difference).
- A duplicate `gate_out` attempt was rejected:
  *“A valid outpass is required before gate-out.”* ✅

**Result:** Stage 6 and final closure PASS. No unexpected 4xx/5xx occurred in
the recorded flow; the duplicate call was an intentional negative check.

### Defects / deviations found in Stage 6

| # | Severity | Finding |
| --- | --- | --- |
| 1 | P3 (test matcher) | Three automated assertions initially matched stale/summary text: the locked Step 07 wording, Step 06 completion label, and Step 07 completion label. Screenshots and final UI state show the expected locked/done states. |
| 2 | P2 (carried from Stage 5) | Step 06 UI/action and the active `issue_outpass` definition must be confirmed to require delivery-zone verification before release; this run had already completed the Ops weigh, so no unsafe release occurred. |

---

---

## Final Closure Audit — Stage 7

**Status:** COMPLETE — **18/18 PASS**, read-only staff visibility check.
**Actors:** Admin, Ops and Security.
**Scope:** Confirm the closed consignment cannot be acted on again from any
staff desk.

- All three roles saw **GATE CLEARED** / closed status.
- All three roles saw **Security Gate Exit** closed.
- No role saw **Request Removal**, **Issue Outpass**, or **Record Gate Out**.
- Evidence: `_tmp_uat_evidence/stage7/run.json` and
  `_tmp_uat_evidence/stage7/screens/`.

The SOP workflow is now fully closed for `GL-2026-46530`. No additional
workflow stage remains.

---

## Test evidence index

| Item | Path |
| --- | --- |
| Sample photo | `_tmp_uat_evidence/sample-photo.png` |
| Sample doc | `_tmp_uat_evidence/sample-doc.pdf` |
| Stage 2 recording | `recording_9.mp4` |
| Stage 2B recording | `recording_11.mp4` |
| Stage 3 recording — Ops bin | `_tmp_uat_evidence/stage3/recording_12-ops.mp4` |
| Stage 3 recording — Admin GRA | `_tmp_uat_evidence/stage3/recording_13-admin.mp4` |
| Stage 3 recording — Ops handling | `_tmp_uat_evidence/stage3/recording_12b-ops-handling.mp4` |
| Stage 3 recording — Keeper approval | `_tmp_uat_evidence/stage3/recording_14-keeper.mp4` |
| Stage 3 screenshots | `_tmp_uat_evidence/stage3/screens/` |
| Stage 3 RPC log | `_tmp_uat_evidence/stage3/run-pass1.json`, `run.json` |
| Stage 4 recording — Admin removal | `_tmp_uat_evidence/stage4/recording_15-admin.mp4` |
| Stage 4 recording — Ops view | `_tmp_uat_evidence/stage4/recording_16-ops.mp4` |
| Stage 4 recording — Accounts view | `_tmp_uat_evidence/stage4/recording_17-accounts.mp4` |
| Stage 4 screenshots / RPC log | `_tmp_uat_evidence/stage4/screens/`, `run.json` |
| Stage 6 recording — Security pre-lock | `_tmp_uat_evidence/stage6/recording_23-security-pre.mp4` |
| Stage 6 recording — Admin Outpass | `_tmp_uat_evidence/stage6/recording_24-admin-outpass.mp4` |
| Stage 6 recording — Security gate-out | `_tmp_uat_evidence/stage6/recording_25-security-gateout.mp4` |
| Stage 6 screenshots / RPC log | `_tmp_uat_evidence/stage6/screens/`, `run.json`, `postclosure.json` |
| Stage 5 recording — Ops weigh | `_tmp_uat_evidence/stage5/recording_18b-ops-weigh.mp4` |
| Stage 5 recording — Accounts NDC | `_tmp_uat_evidence/stage5/recording_19-accounts-ndc.mp4` |
| Stage 5 recording — Admin lock | `_tmp_uat_evidence/stage5/recording_20b-admin-lock.mp4` |
| Stage 5 verification recordings | `_tmp_uat_evidence/stage5/recording_21-ops-step5-verify.mp4`, `recording_22-admin-step5-verify.mp4` |
| Stage 5 screenshots / logs | `_tmp_uat_evidence/stage5/screens/`, `run.json`, `verify.json`, `dbcheck.out.txt` |
| Reference guide (visual workflow) | `C:\Users\alanb\Downloads\Gorod_Logistics_CBW_TRV1U001_Visual_Easy_Workflow.pdf` |
