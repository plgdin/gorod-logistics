import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { BarcodeSvg } from '../../components/ui/BarcodeSvg';
import type { DashboardJob } from '../../lib/jobsApi';
import { formatCurrency } from '../../lib/format';
import { getDocumentTemplates } from '../sop/documentTemplateStore';
import { buildJobTariffNdcBreakdown } from './tariffNdc';
import { fetchRemovalV2Details, type RemovalV2Details } from '../../lib/v2Api';

interface NdcPrintModalProps {
  job: DashboardJob;
  onClose: () => void;
}

export const NdcPrintModal: React.FC<NdcPrintModalProps> = ({ job, onClose }) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const tpl = getDocumentTemplates();
  const [tariffMode, setTariffMode] = useState<'air' | 'sea'>(
    (job.spaceAllocatedSqm ?? 0) >= 20 ? 'sea' : 'air'
  );
  const [remV2, setRemV2] = useState<RemovalV2Details | null>(null);
  const logoUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/logo-cropped.png` : '/logo-cropped.png';

  useEffect(() => {
    if (!job.removalId) return;
    let active = true;
    fetchRemovalV2Details(job.removalId)
      .then((d) => {
        if (active && d) setRemV2(d);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [job.removalId]);

  const effectiveJob: DashboardJob = useMemo(
    () => ({
      ...job,
      opsPaymentCompleted: remV2?.opsPaymentCompleted ?? job.opsPaymentCompleted,
      opsPaymentRef: remV2?.opsPaymentRef ?? job.opsPaymentRef,
      opsPaymentAmount: remV2?.opsPaymentAmount ?? job.opsPaymentAmount,
    }),
    [job, remV2]
  );

  const breakdown = useMemo(
    () => buildJobTariffNdcBreakdown(effectiveJob, { overrideMode: tariffMode }),
    [effectiveJob, tariffMode]
  );

  const handlePrint = () => {
    const content = sheetRef.current?.innerHTML;
    if (!content) return;
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>No Due Certificate - ${job.ndcNumber || job.jobNumber}</title>
    <style>
      @page { size: A4; margin: 14mm; }
      body { font-family: Arial, Helvetica, sans-serif; color: #191919; margin: 0; }
      table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 12.5px; }
      td, th { border: 1px solid #333; padding: 6px 10px; text-align: left; }
    </style>
  </head>
  <body>${content}<script>window.onload=function(){setTimeout(function(){window.print();},150);}</script></body>
</html>`);
    win.document.close();
  };

  return (
    <Modal open onClose={onClose} title={`No Due Certificate · ${job.jobNumber}`}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E3DD] bg-[#FAF9F6] px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[#5A5A5A]">
              Tariff Engine:{' '}
              <strong className={job.paymentCleared ? 'text-emerald-700' : 'text-amber-700'}>
                {job.paymentCleared ? 'Payment Verified & Cleared' : 'Pending Verification'}
              </strong>
            </span>
            <div className="inline-flex rounded border border-[#D4D2CC] bg-white p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setTariffMode('air')}
                className={`cursor-pointer rounded px-2 py-0.5 ${
                  tariffMode === 'air' ? 'bg-[#191919] text-white' : 'text-[#5A5A5A]'
                }`}
              >
                Air Tariff
              </button>
              <button
                type="button"
                onClick={() => setTariffMode('sea')}
                className={`cursor-pointer rounded px-2 py-0.5 ${
                  tariffMode === 'sea' ? 'bg-[#191919] text-white' : 'text-[#5A5A5A]'
                }`}
              >
                Sea Tariff
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#852929] px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>

        <div className="max-h-[72vh] overflow-auto rounded-xl border border-[#D4D2CC] bg-white p-6">
          <div ref={sheetRef} className="mx-auto max-w-[720px] text-[13px] leading-relaxed text-[#191919]">
            <div style={{ borderTop: '2px solid #7f2929', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', marginBottom: '18px' }}>
              <img src={logoUrl} alt="Gorod Logistics" style={{ height: '58px', width: 'auto' }} />
              <div style={{ fontSize: '11.5px', lineHeight: 1.4 }}>
                <div>BONDED WAREHOUSE CODE: <strong>{tpl.warehouseCode}</strong></div>
                <div>BOND NO: <strong>{tpl.bondNumber}</strong></div>
                <div>Address: <strong>{tpl.warehouseAddress}</strong></div>
              </div>
            </div>

            <h2 style={{ textAlign: 'center', fontSize: '19px', fontWeight: 700, margin: '8px 0 16px' }}>
              No Due Certificate (NDC)
            </h2>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '12.5px' }}>
              <div>
                <div><strong>Master Ref:</strong> {job.jobNumber}</div>
                <div><strong>Customer:</strong> M/S {job.customerName}</div>
                <div><strong>BOE No:</strong> {job.boeNumber} ({job.boeDate})</div>
                <div><strong>Tariff Schedule:</strong> {breakdown.mode === 'sea' ? 'Sea Cargo' : 'Air Cargo'} · {breakdown.durationWeeks} wk(s)</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div><strong>NDC Ref:</strong> {job.ndcNumber || job.jobNumber}</div>
                <div><strong>Invoice No:</strong> {job.invoiceNumber || '—'}</div>
                {effectiveJob.opsPaymentRef && <div><strong>Payment Ref:</strong> {effectiveJob.opsPaymentRef}</div>}
                <div style={{ marginTop: '6px' }}>
                  <BarcodeSvg value={job.jobNumber} height={26} />
                </div>
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '14px', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ background: '#f5f5f4' }}>
                  <th style={{ border: '1px solid #333', padding: '6px 10px' }}>Applicable Tariff / Charge</th>
                  <th style={{ border: '1px solid #333', padding: '6px 10px' }}>Rate / Calculation Basis</th>
                  <th style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right' }}>Amount (INR)</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.lineItems.map((item) => (
                  <tr key={item.name}>
                    <td style={{ border: '1px solid #333', padding: '6px 10px' }}>
                      <div style={{ fontWeight: 600 }}>{item.name}</div>
                      <div style={{ fontSize: '11px', color: '#555' }}>{item.description}</div>
                    </td>
                    <td style={{ border: '1px solid #333', padding: '6px 10px', fontSize: '11.5px' }}>
                      {item.unitRateDisplay}
                      {item.isMinimumApplied ? ' (min applied)' : ''}
                    </td>
                    <td style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {formatCurrency(item.calculatedAmount)}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px' }}>
                    <div style={{ fontWeight: 600 }}>Consolidated Union Labour &amp; VAS</div>
                    <div style={{ fontSize: '11px', color: '#555' }}>Single unified operational expense total</div>
                  </td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontSize: '11.5px' }}>Recorded actuals</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {formatCurrency(breakdown.unionAndVasCharge)}
                  </td>
                </tr>
                <tr style={{ fontWeight: 700, background: '#faf9f6' }}>
                  <td colSpan={2} style={{ border: '1px solid #333', padding: '6px 10px' }}>TOTAL APPLICABLE CHARGES</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right' }}>{formatCurrency(breakdown.totalPayable)}</td>
                </tr>
                <tr>
                  <td colSpan={2} style={{ border: '1px solid #333', padding: '6px 10px' }}>AMOUNT PAID / RECORDED</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right', color: '#15803d', fontWeight: 600 }}>
                    {formatCurrency(breakdown.amountPaid)}
                  </td>
                </tr>
                <tr style={{ fontWeight: 700 }}>
                  <td colSpan={2} style={{ border: '1px solid #333', padding: '6px 10px' }}>OUTSTANDING BALANCE DUE</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right', color: breakdown.balanceDue === 0 ? '#15803d' : '#b91c1c' }}>
                    {formatCurrency(breakdown.balanceDue)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={{ marginTop: '12px', padding: '10px', border: `1px solid ${breakdown.balanceDue === 0 ? '#16a34a' : '#d97706'}`, background: breakdown.balanceDue === 0 ? '#f0fdf4' : '#fffbeb', borderRadius: '6px', fontSize: '12px' }}>
              {job.paymentCleared
                ? '✓ Payment verified and settled in full. Outpass / Gate Pass release is financially cleared.'
                : effectiveJob.opsPaymentCompleted
                  ? `Operations marked payment completed${effectiveJob.opsPaymentRef ? ` (Ref: ${effectiveJob.opsPaymentRef})` : ''}. Awaiting final verification / NDC issuance.`
                  : 'Pending Operations payment completion and final verification.'}
            </div>
            <div style={{ marginTop: '10px', fontSize: '10.5px', color: '#666' }}>
              Note: {breakdown.disclaimers[0]}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
