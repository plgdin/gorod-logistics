import React, { useRef } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import type { DashboardJob } from '../../lib/jobsApi';
import { formatCurrency } from '../../lib/format';
import { getDocumentTemplates } from '../sop/documentTemplateStore';

interface NdcPrintModalProps {
  job: DashboardJob;
  onClose: () => void;
}

export const NdcPrintModal: React.FC<NdcPrintModalProps> = ({ job, onClose }) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const tpl = getDocumentTemplates();
  const logoUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/logo-cropped.png` : '/logo-cropped.png';

  const weightKg = job.actualWeightKg ?? job.declaredWeightKg ?? 0;
  const storageFee = Math.max(1500, Math.round(weightKg * 12));
  const handlingFee = Math.max(800, (job.packages || 1) * 450);
  const unionCharge = job.totalOrderExpense ?? 0;
  const totalTariff = job.invoiceAmount ?? storageFee + handlingFee + unionCharge;
  const balanceDue = job.paymentCleared ? 0 : totalTariff;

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
      table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
      td, th { border: 1px solid #333; padding: 6px 10px; text-align: left; }
    </style>
  </head>
  <body>${content}<script>window.onload=function(){setTimeout(function(){window.print();},150);}</script></body>
</html>`);
    win.document.close();
  };

  return (
    <Modal open onClose={onClose} title={`No Due Certificate · ${job.ndcNumber || job.jobNumber}`}>
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-[#E5E3DD] bg-[#FAF9F6] px-3 py-2 text-xs">
          <span className="text-[#5A5A5A]">
            Tariff-Driven NDC ·{' '}
            <strong className={job.paymentCleared ? 'text-emerald-700' : 'text-amber-700'}>
              {job.paymentCleared ? 'Payment Verified & Cleared' : 'Pending Verification'}
            </strong>
          </span>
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
            <div style={{ borderTop: '2px solid #7f2929', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
              <img src={logoUrl} alt="Gorod Logistics" style={{ height: '58px', width: 'auto' }} />
              <div style={{ fontSize: '11.5px', lineHeight: 1.4 }}>
                <div>BONDED WAREHOUSE CODE: <strong>{tpl.warehouseCode}</strong></div>
                <div>BOND NO: <strong>{tpl.bondNumber}</strong></div>
                <div>Address: <strong>{tpl.warehouseAddress}</strong></div>
              </div>
            </div>

            <h2 style={{ textAlign: 'center', fontSize: '19px', fontWeight: 700, margin: '10px 0 18px' }}>
              No Due Certificate (NDC)
            </h2>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div>
                <div><strong>Master Ref:</strong> {job.jobNumber}</div>
                <div><strong>Customer:</strong> M/S {job.customerName}</div>
                <div><strong>BOE No:</strong> {job.boeNumber}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div><strong>NDC No:</strong> {job.ndcNumber || 'PENDING'}</div>
                <div><strong>Invoice No:</strong> {job.invoiceNumber || '—'}</div>
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f5f5f4' }}>
                  <th style={{ border: '1px solid #333', padding: '6px 10px' }}>Tariff / Charge Component</th>
                  <th style={{ border: '1px solid #333', padding: '6px 10px' }}>Calculation Basis</th>
                  <th style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right' }}>Amount (INR)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px' }}>Bonded Storage Tariff</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px' }}>{weightKg} kg basis</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right' }}>{formatCurrency(storageFee)}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px' }}>Warehouse Handling Charges</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px' }}>{job.packages} pkg(s)</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right' }}>{formatCurrency(handlingFee)}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px' }}>Consolidated Union Labour &amp; VAS</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px' }}>Recorded operational expenses</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right' }}>{formatCurrency(unionCharge)}</td>
                </tr>
                <tr style={{ fontWeight: 700, background: '#faf9f6' }}>
                  <td colSpan={2} style={{ border: '1px solid #333', padding: '6px 10px' }}>TOTAL TARIFF &amp; CHARGES</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right' }}>{formatCurrency(totalTariff)}</td>
                </tr>
                <tr style={{ fontWeight: 700 }}>
                  <td colSpan={2} style={{ border: '1px solid #333', padding: '6px 10px' }}>OUTSTANDING BALANCE DUE</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', textAlign: 'right', color: balanceDue === 0 ? '#15803d' : '#b91c1c' }}>
                    {formatCurrency(balanceDue)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={{ marginTop: '14px', padding: '10px', border: '1px solid #16a34a', background: '#f0fdf4', borderRadius: '6px', fontSize: '12px' }}>
              {job.paymentCleared
                ? '✓ Payment verified and settled in full. Outpass / Gate Pass release is financially cleared.'
                : 'Pending Operations payment completion and Accounts/Warehouse Keeper verification.'}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

