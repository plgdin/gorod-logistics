import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileCheck,
  Lock,
  Shield,
} from 'lucide-react';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';
import { REMOVAL_TYPES, type RemovalTypeData } from './sopData';

const REMOVAL_OPTIONS: Array<SelectOption<RemovalTypeData['id']>> = [
  {
    value: 'home_consumption',
    label: '1. Home Consumption (Ex-Bond Clearance)',
    badge: 'SEC 68',
    description: 'Domestic clearance with Ex-Bond BOE, OOC & duty challan',
  },
  {
    value: 're_export',
    label: '2. Re-Export of Warehoused Goods',
    badge: 'SEC 69',
    description: 'Shipping Bill, LEO, Sec 69 order & mandatory OTL seal',
  },
  {
    value: 'warehouse_transfer',
    label: '3. Transfer to Another Bonded Warehouse',
    badge: 'SEC 67',
    description: 'Form A, Customs transfer permission & mandatory OTL',
  },
];

export const SOPRemovalValidator: React.FC = () => {
  const [selectedType, setSelectedType] =
    useState<RemovalTypeData['id']>('home_consumption');

  const currentData = useMemo(
    () => REMOVAL_TYPES.find((item) => item.id === selectedType) || REMOVAL_TYPES[0],
    [selectedType]
  );

  return (
    <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-6 text-[#191919] sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#D8D8D8] pb-5 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#852929]" />
            <h2 className="text-lg font-bold tracking-tight text-[#191919]">
              Statutory Removal &amp; Document Validator (SOP 4.2)
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#5A5A5A]">
            Verify mandatory Customs orders, document checklists, and OTL seal rules per clearance
            classification.
          </p>
        </div>

        <div className="w-full lg:w-80">
          <SelectDropdown<RemovalTypeData['id']>
            size="sm"
            ariaLabel="Select removal classification"
            value={selectedType}
            options={REMOVAL_OPTIONS}
            onChange={setSelectedType}
          />
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]">
              Clearance Classification
            </div>
            <div className="mt-0.5 text-base font-bold text-[#191919]">
              {currentData.title}
            </div>
          </div>

          <div className="rounded-[2px] border border-[#852929] bg-[#F4E9E9] px-3 py-1.5 font-mono text-xs font-bold text-[#852929]">
            {currentData.legalBasis}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-5">
            <h3 className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#191919]">
              <FileCheck className="h-4 w-4 text-[#852929]" />
              <span>Mandatory Documentation Checklist</span>
            </h3>

            <ul className="space-y-2.5">
              {currentData.mandatoryDocuments.map((doc, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs text-[#191919]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#191919]" />
                  <span className="leading-relaxed">{doc}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-5">
              <h3 className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#191919]">
                <Shield className="h-4 w-4 text-[#191919]" />
                <span>Statutory Customs Verification Points</span>
              </h3>

              <ul className="space-y-2.5">
                {currentData.customsRequirements.map((req, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs text-[#5A5A5A]">
                    <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#852929]" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-start gap-3 rounded-[4px] border border-[#852929] bg-[#F4E9E9] p-4">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#852929]" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#852929]">
                  One-Time-Lock (OTL) &amp; Sealing Mandate
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6E2020]">
                  {currentData.sealOrOTLRequirement}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] p-4 text-xs text-[#191919]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#852929]" />
          <div>
            <strong>Strict Outpass Gate Lock (SOP 4.2.6 &middot; 4.2.8):</strong> Under no
            circumstances will Gorod Logistics issue an Outpass / Gate Pass until Accounts verifies
            settlement of all storage, handling, and overtime charges and issues the official{' '}
            <strong>No-Due Certificate (NDC)</strong> in ERP.
          </div>
        </div>
      </div>
    </div>
  );
};
