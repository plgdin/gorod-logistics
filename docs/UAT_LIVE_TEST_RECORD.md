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
**Status:** IN PROGRESS (live)
**Actors:**

| Role | Login |
| --- | --- |
| Operations (bin/barcode, handling) | `arhaan@logistics.com` |
| Admin (GRA, discrepancy rule) | `pooja@logistics.com` |
| Warehouse Keeper (approve handling) | keeper account |

### Section A — Ops: Assign Bin & Barcode (/admin → Step 03)

1. Open job GL-2026-46530 (hold resolved in Stage 2B).
2. *Assign Bin & Barcode* → select an actual available bay (e.g. `BAY-A-01`),
   scan/confirm barcode (label is required), optional bin notes.
3. Click **Confirm Bin & Barcode**.
4. Expected: RPC `assign_inventory_bin` → 200; system checks inward weighment
   and unresolved hold first; inventory record created, bay marked occupied,
   `job_status` → `binned_and_barcoded`; `storage_location_status`, `binned_at`,
   `binned_by` populated.

**Observed:**
- [ ] Step 03 enabled after hold resolution
- [ ] Bin `BAY-A-01` + barcode confirmed
- [ ] Inventory row created / bay occupied
- [ ] `assign_inventory_bin` returned ____
- [ ] Errors: ____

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

**Observed:**
- [ ] Empty-discrepancy attempt blocked with SOP 4.1.10 message
- [ ] GRA issued with discrepancy text + official seal
- [ ] Receipt closed / job `receipt_closed` (IN BOND)
- [ ] `issue_gra` returned ____
- [ ] Errors: ____

### Section C — Customer / Ops / Admin / Keeper: Log Handling / VAS

1. Customer: `/portal` → *Request Handling*. Staff: `/admin` →
   *Log Handling / VAS* → **Log Activity**.
2. Select activity type: Section 64, Government Agency Sampling, Section 61
   extension, Bank Guarantee, or relinquishment.
3. Enter dates, purpose, quantity, agency, BG/relinquishment details; upload
   supporting documents.
4. Expected: activity stored against original Job/BOE; pending approval;
   approved activities feed monthly returns (Stage 8).

**Observed:**
- [ ] Activity type selected: ____
- [ ] Activity row created (pending)
- [ ] Documents linked
- [ ] `create_handling_activity` returned ____

### Section D — Warehouse Keeper: Approve Handling

1. Keeper reviews the pending handling activity → **Approve**.
2. Expected: `approve_handling_activity` → status approved, approver +
   timestamps recorded; Ops/customer view reflects approval.

**Observed:**
- [ ] Keeper approval succeeded
- [ ] Status approved + approver recorded
- [ ] `approve_handling_activity` returned ____

### Stage 3 exit checklist (from guide §14)

1. Correct bin/barcode recorded.
2. GRA issued (discrepancy noted if a hold occurred).
3. Inward receipt closed; cargo **IN BOND**.
4. Handling/VAS logged and approved by Keeper (approved activities feed returns).

**Recording:** `recording_<n>.mp4` (pending)
**Errors:** _pending_

### Known deviation to watch in Stage 3

Stage 2B `resolve_weight_escalation` already set `job_status =
binned_and_barcoded` (UI *IN BOND*) and unlocked Step 04 **before** bin
assignment and GRA. The guide expects `binned_and_barcoded` only after
`assign_inventory_bin`, and `receipt_closed` / IN BOND only after `issue_gra`
(§7 steps 1–2). Record the actual status after each call to confirm whether the
UI/status transition is premature.

---

## Test evidence index

| Item | Path |
| --- | --- |
| Sample photo | `_tmp_uat_evidence/sample-photo.png` |
| Sample doc | `_tmp_uat_evidence/sample-doc.pdf` |
| Stage 2 recording | `recording_9.mp4` |
| Stage 2B recording | `recording_11.mp4` |
| Stage 3 recording | pending |
| Reference guide (visual workflow) | `C:\Users\alanb\Downloads\Gorod_Logistics_CBW_TRV1U001_Visual_Easy_Workflow.pdf` |
