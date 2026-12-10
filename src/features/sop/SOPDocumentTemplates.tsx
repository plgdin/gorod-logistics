import React, { useState } from 'react';
import { FileText, Pencil, RotateCcw, Save } from 'lucide-react';
import { CBW_DETAILS } from './sopData';
import { CustomsStampBadge } from '../../components/ui/OperationalPrimitives';
import {
  getDocumentTemplates,
  resetDocumentTemplates,
  saveDocumentTemplates,
  type DocumentTemplatesConfig,
} from './documentTemplateStore';

type TemplateTab = 'space_cert' | 'gra' | 'outpass' | 'registers';

interface SOPDocumentTemplatesProps {
  canEdit?: boolean;
}

export const SOPDocumentTemplates: React.FC<SOPDocumentTemplatesProps> = ({
  canEdit = false,
}) => {
  const [activeTab, setActiveTab] = useState<TemplateTab>('space_cert');
  const [tpl, setTpl] = useState<DocumentTemplatesConfig>(() => getDocumentTemplates());
  const [editing, setEditing] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = () => {
    saveDocumentTemplates(tpl);
    setEditing(false);
    setSavedMsg('Format saved — used in real-time certificates.');
    window.setTimeout(() => setSavedMsg(null), 3000);
  };

  const handleReset = () => {
    const def = resetDocumentTemplates();
    setTpl(def);
    setSavedMsg('Reset to default official format.');
    window.setTimeout(() => setSavedMsg(null), 3000);
  };

  const tabs: Array<{ id: TemplateTab; label: string }> = [
    { id: 'space_cert', label: 'Space Certificate' },
    { id: 'gra', label: 'Goods Received (GRA)' },
    { id: 'outpass', label: 'Outpass / Gate Pass' },
    { id: 'registers', label: 'Gate Registers' },
  ];

  return (
    <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-6 text-[#191919] sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#D8D8D8] pb-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#852929]" />
            <h2 className="text-lg font-bold tracking-tight text-[#191919]">
              Statutory Document Format Previews
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#5A5A5A]">
            Official operational manifests and gate registers generated under GL-BWH-SOP-01.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => setEditing((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#852929] bg-white px-3 py-1.5 text-xs font-semibold text-[#852929] hover:bg-[#FAF9F6]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{editing ? 'Close Editor' : 'Edit Format'}</span>
            </button>
          )}
          <div className="inline-flex flex-wrap gap-1 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] p-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer rounded-[4px] px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#191919] text-white'
                  : 'text-[#5A5A5A] hover:text-[#191919]'
              }`}
            >
              {tab.label}
            </button>
          ))}
          </div>
        </div>
      </div>

      {savedMsg && (
        <div className="mt-3 rounded-[4px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {savedMsg}
        </div>
      )}

      {canEdit && editing && (
        <div className="mt-4 rounded-[6px] border border-[#D8D8D8] bg-[#FAF9F6] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#852929]">
              Warehouse Keeper Template Editor ({tabs.find((t) => t.id === activeTab)?.label})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#D8D8D8] bg-white px-2.5 py-1 text-xs font-semibold text-[#5A5A5A] hover:text-[#191919]"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#852929] px-3 py-1 text-xs font-semibold text-white hover:bg-[#6E2020]"
              >
                <Save className="h-3 w-3" /> Save Format
              </button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <label className="block">
              <span className="font-semibold text-[#5A5A5A]">Warehouse Code</span>
              <input
                className="mt-1 w-full rounded border border-[#D8D8D8] bg-white px-2.5 py-1.5"
                value={tpl.warehouseCode}
                onChange={(e) => setTpl({ ...tpl, warehouseCode: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#5A5A5A]">Bond Number</span>
              <input
                className="mt-1 w-full rounded border border-[#D8D8D8] bg-white px-2.5 py-1.5"
                value={tpl.bondNumber}
                onChange={(e) => setTpl({ ...tpl, bondNumber: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#5A5A5A]">Signatory Name</span>
              <input
                className="mt-1 w-full rounded border border-[#D8D8D8] bg-white px-2.5 py-1.5"
                value={tpl.signatoryName}
                onChange={(e) => setTpl({ ...tpl, signatoryName: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#5A5A5A]">Signatory Title</span>
              <input
                className="mt-1 w-full rounded border border-[#D8D8D8] bg-white px-2.5 py-1.5"
                value={tpl.signatoryTitle}
                onChange={(e) => setTpl({ ...tpl, signatoryTitle: e.target.value })}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="font-semibold text-[#5A5A5A]">Document Title</span>
              <input
                className="mt-1 w-full rounded border border-[#D8D8D8] bg-white px-2.5 py-1.5"
                value={
                  activeTab === 'space_cert'
                    ? tpl.spaceCertTitle
                    : activeTab === 'gra'
                      ? tpl.graTitle
                      : activeTab === 'outpass'
                        ? tpl.outpassTitle
                        : tpl.registerTitle
                }
                onChange={(e) => {
                  const v = e.target.value;
                  if (activeTab === 'space_cert') setTpl({ ...tpl, spaceCertTitle: v });
                  else if (activeTab === 'gra') setTpl({ ...tpl, graTitle: v });
                  else if (activeTab === 'outpass') setTpl({ ...tpl, outpassTitle: v });
                  else setTpl({ ...tpl, registerTitle: v });
                }}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="font-semibold text-[#5A5A5A]">Opening Statement</span>
              <textarea
                rows={2}
                className="mt-1 w-full rounded border border-[#D8D8D8] bg-white px-2.5 py-1.5"
                value={
                  activeTab === 'space_cert'
                    ? tpl.spaceCertIntro
                    : activeTab === 'gra'
                      ? tpl.graIntro
                      : activeTab === 'outpass'
                        ? tpl.outpassIntro
                        : tpl.registerIntro
                }
                onChange={(e) => {
                  const v = e.target.value;
                  if (activeTab === 'space_cert') setTpl({ ...tpl, spaceCertIntro: v });
                  else if (activeTab === 'gra') setTpl({ ...tpl, graIntro: v });
                  else if (activeTab === 'outpass') setTpl({ ...tpl, outpassIntro: v });
                  else setTpl({ ...tpl, registerIntro: v });
                }}
              />
            </label>
          </div>
        </div>
      )}

      <div className="mt-6">
        {/* 1. SPACE CERTIFICATE */}
        {activeTab === 'space_cert' && (
          <div className="mx-auto max-w-3xl rounded-[6px] border border-[#D4D2CC] bg-white p-8 text-[13px] leading-relaxed text-[#191919]">
            <div className="flex items-start justify-between border-t-2 border-[#7f2929] pt-4 pb-6">
              <img src="/logo-cropped.png" alt="Gorod Logistics" className="h-14 w-auto" />
              <div className="max-w-[300px] text-left text-[11.5px] leading-snug text-[#222]">
                <div>BONDED WAREHOUSE CODE: <strong>{tpl.warehouseCode}</strong></div>
                <div>BOND NO: <strong>{tpl.bondNumber}</strong></div>
                <div>Address: <strong>{tpl.warehouseAddress}</strong></div>
                <div className="text-[#0284c7]">{tpl.contactLine}</div>
              </div>
            </div>

            <h3 className="my-4 text-center text-lg font-bold text-[#191919]">
              {tpl.spaceCertTitle}
            </h3>

            <div className="mb-3 flex items-start justify-between">
              <div>
                <div>To,</div>
                <div><strong>M/S [Importer / Customer Name],</strong></div>
                <div>Thiruvananthapuram.</div>
              </div>
              <div>
                <strong>Date:</strong> 30/09/2026
              </div>
            </div>

            <div className="mb-2">Dear Sir,</div>
            <div className="mb-3">
              <strong>Ref:</strong> PUB/WH1/26003
            </div>
            <div className="mb-4">{tpl.spaceCertIntro}</div>

            <table className="mb-4 w-full border-collapse text-[13px]">
              <tbody>
                {[
                  ['BOND NO', '2002661506'],
                  ['BOND DATE', '28-09-26'],
                  ['ITEM', 'Ball Valve Electric Actuator'],
                  ['QTY', '2 Pcs / 400 kgs'],
                  ['ASSESABLE VALUE', '1024529'],
                  ['BILL OF ENTRY', '3844854'],
                  ['BOE DATE', '17-09-26'],
                  ['MAWB NUMBER', '157 0004 1333'],
                  ['HAWB NUMBER', '0005375'],
                ].map(([label, val]) => (
                  <tr key={label}>
                    <td className="w-[34%] border border-[#333] px-2.5 py-1.5 font-medium">{label}</td>
                    <td className="border border-[#333] px-2.5 py-1.5 italic">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mb-5">{tpl.spaceCertClosing}</div>

            <div className="mb-6">
              <div>Best Regards,</div>
              <div className="mb-2">For Gorod International Agency Pvt Ltd</div>
              <div className="flex items-center gap-7">
                <div>
                  <svg width="140" height="52" viewBox="0 0 180 70" aria-label="Digital Signature">
                    <path
                      d="M14,52 C22,20 34,12 36,48 C38,34 52,22 60,40 C66,28 78,24 84,38 C92,16 106,10 102,46 C112,32 126,30 134,38 C144,36 156,34 166,32"
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="text-[13px] font-bold">{tpl.signatoryName}</div>
                  <div className="text-[12px] text-[#444]">{tpl.signatoryTitle}</div>
                </div>
                <svg width="90" height="90" viewBox="0 0 120 120" aria-label="Official Company Seal">
                  <defs>
                    <path id="tplSealCircle" d="M 60,60 m -44,0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0" />
                  </defs>
                  <circle cx="60" cy="60" r="55" fill="none" stroke="#1e293b" strokeWidth="2.2" />
                  <circle cx="60" cy="60" r="34" fill="none" stroke="#1e293b" strokeWidth="1.5" />
                  <text fontSize="8.5" fontWeight="700" fill="#1e293b" letterSpacing="1.1">
                    <textPath href="#tplSealCircle" startOffset="50%" textAnchor="middle">
                      GOROD INTERNATIONAL AGENCY PVT LTD · TRIVANDRUM ·
                    </textPath>
                  </text>
                  <text x="60" y="71" textAnchor="middle" fontSize="34" fontWeight="900" fill="#1e293b">
                    G
                  </text>
                </svg>
              </div>
            </div>

            <div className="border-t border-[#d4d2cc] pt-3 text-center text-[11px] leading-snug text-[#444]">
              <div><strong>{tpl.companyHeader}</strong></div>
              <div className="italic">{tpl.divisionLine}</div>
              <div>{tpl.footerAddress}</div>
              <div className="mt-1 font-bold italic text-[#191919]">{tpl.footerNote}</div>
            </div>
          </div>
        )}

        {/* 2. GOODS RECEIVED ACKNOWLEDGEMENT (GRA) */}
        {activeTab === 'gra' && (
          <div className="mx-auto max-w-4xl rounded-[6px] border border-[#191919] bg-white p-6 sm:p-8">
            <div className="flex flex-col items-center justify-between gap-4 border-b border-[#D8D8D8] pb-5 text-center sm:flex-row sm:text-left">
              <div className="flex items-center gap-3">
                <img src="/logo.png" alt="Gorod Logistics" className="h-10 w-auto" />
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#191919]">
                    GOROD LOGISTICS
                  </h3>
                  <p className="text-xs text-[#5A5A5A]">{CBW_DETAILS.parentCompany}</p>
                </div>
              </div>
              <div className="space-y-0.5 font-mono text-xs text-[#5A5A5A] sm:text-right">
                <div>
                  <strong className="text-[#191919]">Warehouse:</strong> {CBW_DETAILS.warehouseCode}
                </div>
                <div>
                  <strong className="text-[#191919]">Bond No:</strong> {CBW_DETAILS.bondNumber}
                </div>
              </div>
            </div>

            <div className="py-5 text-center">
              <h4 className="inline-block border-b-2 border-[#852929] pb-1.5 text-base font-bold uppercase tracking-wider text-[#191919]">
                GOODS RECEIVED ACKNOWLEDGEMENT (GRA)
              </h4>
              <div className="mt-2 font-mono text-xs text-[#5A5A5A]">
                GRA No: GL-GRA/2026/0142 &middot; SOP Section 4.1.10
              </div>
            </div>

            <div className="overflow-x-auto rounded-[4px] border border-[#D8D8D8]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#F2F2F2] text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]">
                  <tr>
                    <th className="border-r border-[#D8D8D8] p-2.5">Job Reference</th>
                    <th className="border-r border-[#D8D8D8] p-2.5">Into-Bond BOE #</th>
                    <th className="border-r border-[#D8D8D8] p-2.5">Package Count</th>
                    <th className="border-r border-[#D8D8D8] p-2.5">Actual Weight</th>
                    <th className="border-r border-[#D8D8D8] p-2.5">OTL Seal</th>
                    <th className="p-2.5">Assigned Bin</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs tabular-nums text-[#191919]">
                  <tr>
                    <td className="border-r border-[#D8D8D8] p-2.5 font-bold">JOB-2026-TRV-089</td>
                    <td className="border-r border-[#D8D8D8] p-2.5">BOE-9482104 / 22-04-2026</td>
                    <td className="border-r border-[#D8D8D8] p-2.5">42 Wooden Crates</td>
                    <td className="border-r border-[#D8D8D8] p-2.5">2,450.50 KG</td>
                    <td className="border-r border-[#D8D8D8] p-2.5 font-bold">INTACT (OTL-849102)</td>
                    <td className="p-2.5 font-bold text-[#852929]">BAY-B / RACK-04</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-4 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3 text-xs text-[#191919]">
              <strong>Verified Condition:</strong> Cargo inspected and tallies 100% with transport
              manifest. No package damage, moisture, or leakage observed. Emailed to Jurisdictional
              Customs Bond Officer.
            </div>

            <div className="mt-6 flex items-end justify-between border-t border-[#D8D8D8] pt-6 text-xs">
              <div>
                <div className="text-xs text-[#5A5A5A]">Operations Verification: Passed</div>
                <div className="font-mono text-[10px] text-[#5A5A5A]">Tally Supervisor</div>
              </div>
              <div className="text-right">
                <div className="flex h-10 w-36 items-center justify-center border-b border-[#C1C1C1] text-[10px] italic text-[#5A5A5A]">
                  [Gorod Official Seal]
                </div>
                <div className="mt-1 font-bold text-[#191919]">Authorized Signatory</div>
                <div className="font-mono text-[10px] text-[#5A5A5A]">
                  Admin Compliance &middot; TRV1U001
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. OUTPASS / GATE PASS */}
        {activeTab === 'outpass' && (
          <div className="mx-auto max-w-4xl rounded-[6px] border border-[#191919] bg-white p-6 sm:p-8">
            <div className="flex flex-col items-center justify-between gap-4 border-b border-[#D8D8D8] pb-5 text-center sm:flex-row sm:text-left">
              <div className="flex items-center gap-3">
                <img src="/logo.png" alt="Gorod Logistics" className="h-10 w-auto" />
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#191919]">
                    GOROD LOGISTICS
                  </h3>
                  <p className="text-xs text-[#5A5A5A]">{CBW_DETAILS.parentCompany}</p>
                </div>
              </div>
              <CustomsStampBadge variant="stamp" label="AUTHORIZED RELEASE OUTPASS" />
            </div>

            <div className="py-5 text-center">
              <h4 className="inline-block border-b-2 border-[#852929] pb-1.5 text-base font-bold uppercase tracking-wider text-[#191919]">
                CUSTOMS-BONDED CARGO OUTPASS / GATE PASS
              </h4>
              <div className="mt-2 font-mono text-xs text-[#5A5A5A]">
                Outpass ID: GL-OUT/2026/0284 &middot; SOP Section 4.2.8
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 font-mono text-xs sm:grid-cols-2">
              <div className="space-y-1.5 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4">
                <div className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]">
                  Consignment Particulars
                </div>
                <div>
                  <strong>Job Number:</strong> JOB-2026-TRV-089
                </div>
                <div>
                  <strong>Into-Bond BOE:</strong> 9482104
                </div>
                <div>
                  <strong>Clearance:</strong> Home Consumption (Sec 68)
                </div>
                <div>
                  <strong>Packages:</strong> 42 Wooden Crates (2,450.50 KG)
                </div>
              </div>

              <div className="space-y-1.5 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4">
                <div className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]">
                  Statutory &amp; Financial Clearances
                </div>
                <div>
                  <strong>Out of Charge (OOC):</strong> OOC-2026-094182
                </div>
                <div>
                  <strong>Duty &amp; Interest:</strong> Verified in ICES
                </div>
                <div className="font-bold text-[#852929]">
                  <strong>No-Due Certificate:</strong> NDC-8491 (Settled)
                </div>
                <div>
                  <strong>Vehicle:</strong> KL-01-CZ-4912
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-[4px] border border-[#852929] bg-[#F4E9E9] p-3 text-xs text-[#852929]">
              <strong>Security Gate Notice:</strong> Security Team verifies this Outpass against
              physical vehicle registration, driver ID, and package tally before stamping the
              outward register.
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[#D8D8D8] pt-6 text-center text-xs">
              <div>
                <div className="mb-1 font-mono text-[10px] text-[#5A5A5A]">[VERIFIED]</div>
                <strong className="block text-[#191919]">Accounts Clearance</strong>
                <span className="text-[10px] text-[#5A5A5A]">NDC Confirmed</span>
              </div>
              <div>
                <div className="mb-1 font-mono text-[10px] text-[#5A5A5A]">[INSPECTED]</div>
                <strong className="block text-[#191919]">Warehouse Operations</strong>
                <span className="text-[10px] text-[#5A5A5A]">Tally &amp; Scale Complete</span>
              </div>
              <div>
                <div className="mb-1 font-mono text-[10px] text-[#852929]">[APPROVED]</div>
                <strong className="block text-[#191919]">Admin Compliance</strong>
                <span className="text-[10px] text-[#5A5A5A]">Authorized Release</span>
              </div>
            </div>
          </div>
        )}

        {/* 4. GATE REGISTERS SCHEMA */}
        {activeTab === 'registers' && (
          <div className="mx-auto max-w-4xl rounded-[6px] border border-[#191919] bg-white p-6 sm:p-8">
            <h3 className="text-base font-bold uppercase tracking-wider text-[#191919]">
              Physical Gate Registers Schema (SOP 4.1.11 &amp; 4.2.9)
            </h3>
            <p className="mt-1 mb-6 text-xs text-[#5A5A5A]">
              Maintained permanently at Security Gate as statutory offline backup to ERP records.
            </p>

            <div className="space-y-6">
              <div>
                <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#191919]">
                  1. Inward Register Mandatory Data Fields
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
                  {[
                    'Date & Time of Arrival',
                    'Gorod Job Number',
                    'BOE / Transfer Ref',
                    'Vehicle Registration #',
                    'Driver Details & Phone',
                    'OTL # / Escort Ref',
                    'Package Count Received',
                    'Status / Discrepancy Note',
                    'Gorod Rep Signature',
                    'Transport Driver Sign',
                    'Customs Inspector Sign',
                    'Gate Entry Sequence #',
                  ].map((field, idx) => (
                    <div
                      key={idx}
                      className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-2 text-[#191919]"
                    >
                      &bull; {field}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#852929]">
                  2. Outward Register Mandatory Data Fields
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
                  {[
                    'Date & Time of Gate-Out',
                    'Gorod Job Number',
                    'Into-Bond BOE Reference',
                    'Customer / Importer Name',
                    'Removal Type (Sec 67/68/69)',
                    'Cargo Qty / Package Count',
                    'Outpass / Gate Pass #',
                    'Vehicle Reg & Driver ID',
                    'OTL Seal # (if applicable)',
                    'Customs Authorization Ref',
                    'Responsible Gorod Sign',
                    'Driver & Customs Sign',
                  ].map((field, idx) => (
                    <div
                      key={idx}
                      className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-2 text-[#191919]"
                    >
                      &bull; {field}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
