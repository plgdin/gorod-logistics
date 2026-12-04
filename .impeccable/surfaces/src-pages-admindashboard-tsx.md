# Surface Brief: Operations Dashboard & Customs Ledger (`/admin` & `/sop`)

- **Scope**: `src/pages/AdminDashboard.tsx`, `src/pages/SOPPage.tsx`, `src/features/cbw/CBWDialogs.tsx`, `src/features/weighing/*`, `src/features/sop/*`
- **Visitor Mode**: `operate`
- **Audience**: Warehouse Keeper, Admin Compliance, Warehouse Manager, Accounts Team, Security Team, Customs Bond Officer.
- **Task**: Execute statutory bonded warehouse workflows under SOP GL-BWH-SOP-01 and Indian Customs Act 1962 — role-specific action queues, 1:1 BOE registration, live weighbridge delta checks (±5 kg), discrepancy holds, Accounts NDC, Outpass issuance, and Security Gate-Out.
- **Tone**: "The Stamped Manifest" (`DESIGN.md`) — Dock Black (`#191919`) station shell paired with Snow White (`#FFFFFF`) paper desk on Grey Wash (`#F2F2F2`), Hairline (`#D8D8D8`) borders, and Customs Red (`#852929`) reserved strictly for actions, active navigation, stamps, and statutory holds.

## Direction contract

### THESIS
A statutory customs-bonded warehouse operations desk built like a stamped manifest and official register — refusing generic SaaS stat-card grids, multi-color status rainbows, and confusing unguided tables in favor of a role-first action queue, an explicit 6-stage SOP workflow stepper, and a flat hairline paper ledger.

### OWN-WORLD
Dock Black (`#191919`) 56px sticky station shell with white Gorod oval mark (`/logo-tint.png`) and 2px Customs Red (`#852929`) active nav underline; Grey Wash (`#F2F2F2`) desk floor; Snow White (`#FFFFFF`) ledger, drawers, dialogs, and SOP sheets with 1px Hairline (`#D8D8D8`) / Les Grey (`#C1C1C1`) borders; Red Wash (`#F4E9E9`) + Customs Red (`#852929`) strictly for holds and official stamps; tabular monospace for every BOE, job, bond, gatepass, and weight figure.

### STORY
Each authenticated officer lands directly on their role's SOP Action Queue (showing only consignments awaiting their statutory step, paired with plain-English SOP clause guidance), sees any active >±5 kg statutory hold banner immediately, follows the 6-stage SOP lifecycle stepper from Inward BOE to Gate-Out, filters via modern floating dropdowns, and inspects or acts in a right-side drawer without losing ledger context.

### FIRST VIEWPORT
Sticky 56px Dock Black station header (facility license `TRV1U001`, bond `2002591018`, Operations / SOP nav, DB health, officer badge); compact role-authority station bar with primary CTA; full-width Red Wash statutory hold strip when holds exist; 1px-divided horizontal metrics ribbon; interactive 6-stage SOP lifecycle flow bar; and the unified Action Queue / Consignment Ledger with modern dropdown filters.

### FORM
The Stamped Manifest (pinned by `DESIGN.md`); `seed: none (pinned)` — "using the desgn.d md. redesign the untire ui strcuture of admin page and all the stuff in those pages."

### FINISH
unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
