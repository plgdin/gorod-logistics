import React, { useState } from 'react';
import { FileText } from 'lucide-react';
import { CBW_DETAILS } from './sopData';
import { CustomsStampBadge } from '../../components/ui/OperationalPrimitives';

type TemplateTab = 'space_cert' | 'gra' | 'outpass' | 'registers';

export const SOPDocumentTemplates: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TemplateTab>('space_cert');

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

      <div className="mt-6">
        {/* 1. SPACE CERTIFICATE */}
        {activeTab === 'space_cert' && (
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
                <div className="text-[10px]">{CBW_DETAILS.location}</div>
              </div>
            </div>

            <div className="py-6 text-center">
              <h4 className="inline-block border-b-2 border-[#852929] pb-1.5 text-base font-bold uppercase tracking-wider text-[#191919]">
                SPACE AVAILABILITY CERTIFICATE
              </h4>
              <div className="mt-2 font-mono text-xs text-[#5A5A5A]">
                Ref: GL-SC/2026/0492 &middot; Date: {new Date().toLocaleDateString('en-GB')}
              </div>
            </div>

            <div className="space-y-4 text-xs leading-relaxed text-[#191919]">
              <p>
                This is to certify that M/s. <strong>[Importer / Customer Name]</strong> has
                requested bonded storage space for the under-mentioned consignment at our Public
                Customs-Bonded Warehouse located at Directorate of Port, Valiyathura,
                Thiruvananthapuram.
              </p>

              <div className="grid grid-cols-2 gap-3 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4 font-mono text-xs sm:grid-cols-4">
                <div>
                  <span className="block text-[10px] uppercase text-[#5A5A5A]">BOE / Job Ref</span>
                  <span className="font-bold text-[#191919]">JOB-2026-TRV-089</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-[#5A5A5A]">Volume</span>
                  <span className="font-bold text-[#191919]">40 Sq. Meters (FEU)</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-[#5A5A5A]">Commodity</span>
                  <span className="font-bold text-[#191919]">Industrial Machinery</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-[#5A5A5A]">Validity</span>
                  <span className="font-bold text-[#852929]">30 Days from Issue</span>
                </div>
              </div>

              <p className="text-xs italic text-[#5A5A5A]">
                *Statutory Caveat (SOP 4.1.3): Confirms physical warehouse capacity only. Does not
                substitute or waive any statutory Customs clearance, transit bond, or permission
                under the Customs Act 1962.
              </p>
            </div>

            <div className="mt-6 flex items-end justify-between border-t border-[#D8D8D8] pt-6 text-xs">
              <div>
                <div className="text-xs text-[#5A5A5A]">Prepared By: Admin Team</div>
                <div className="font-mono text-[10px] text-[#5A5A5A]">Gorod Logistics ERP</div>
              </div>
              <div className="text-right">
                <div className="flex h-11 w-36 items-center justify-center border-b border-[#C1C1C1] text-xs italic text-[#5A5A5A]">
                  [Official Seal &amp; Sign]
                </div>
                <div className="mt-1 font-bold text-[#191919]">Warehouse Keeper</div>
                <div className="font-mono text-[10px] text-[#5A5A5A]">TRV1U001</div>
              </div>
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
