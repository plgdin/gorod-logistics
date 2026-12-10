import React, { useRef } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import type { DashboardJob } from '../../lib/jobsApi';
import { getDocumentTemplates } from '../sop/documentTemplateStore';

interface SpaceCertificatePrintModalProps {
  job: DashboardJob;
  onClose: () => void;
}

const formatDdMmYyyy = (value?: string | null): string => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

export const SpaceCertificatePrintModal: React.FC<SpaceCertificatePrintModalProps> = ({
  job,
  onClose,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const tpl = getDocumentTemplates();
  const logoUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/logo-cropped.png` : '/logo-cropped.png';
  const isApproved =
    job.spaceCertificateStatus === 'approved' ||
    job.spaceCertificateStatus === 'issued';
  const certDate = formatDdMmYyyy(job.boeDate);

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
    <title>Space Availability Certificate - ${job.spaceCertificateNumber || job.jobNumber}</title>
    <style>
      @page { size: A4; margin: 14mm; }
      * { box-sizing: border-box; }
      body { font-family: Arial, Helvetica, sans-serif; color: #191919; margin: 0; padding: 0; background: #fff; }
      .cert-sheet { width: 100%; max-width: 780px; margin: 0 auto; }
      table { width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 13px; }
      td { border: 1px solid #333; padding: 7px 10px; }
      td:first-child { width: 34%; font-weight: 600; background: #faf9f6; }
    </style>
  </head>
  <body>
    <div class="cert-sheet">${content}</div>
    <script>
      window.onload = function () {
        setTimeout(function () { window.print(); }, 150);
      };
    </script>
  </body>
</html>`);
    win.document.close();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Space Availability Certificate · ${job.spaceCertificateNumber || job.jobNumber}`}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-[#E5E3DD] bg-[#FAF9F6] px-3 py-2 text-xs">
          <span className="text-[#5A5A5A]">
            Status:{' '}
            <strong className={isApproved ? 'text-emerald-700' : 'text-amber-700'}>
              {isApproved
                ? 'Approved by Warehouse Keeper (Digitally Signed)'
                : 'Draft / Pending Warehouse Keeper Approval'}
            </strong>
          </span>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#852929] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6E2020]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>

        <div className="max-h-[72vh] overflow-auto rounded-xl border border-[#D4D2CC] bg-white p-6 shadow-inner">
          <div ref={sheetRef} className="mx-auto max-w-[720px] text-[13px] leading-relaxed text-[#191919]">
            {/* Top Maroon Rule + Header */}
            <div style={{ borderTop: '2px solid #7f2929', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '26px' }}>
              <div>
                <img src={logoUrl} alt="Gorod Logistics" style={{ height: '62px', width: 'auto', display: 'block' }} />
              </div>
              <div style={{ textAlign: 'left', fontSize: '11.5px', lineHeight: 1.45, color: '#222', maxWidth: '300px' }}>
                <div>BONDED WAREHOUSE CODE: <strong>{tpl.warehouseCode}</strong></div>
                <div>BOND NO: <strong>{tpl.bondNumber}</strong></div>
                <div>Address: <strong>{tpl.warehouseAddress}</strong></div>
                <div style={{ color: '#0284c7' }}>{tpl.contactLine}</div>
              </div>
            </div>

            {/* Title */}
            <h2 style={{ textAlign: 'center', fontSize: '20px', fontWeight: 700, margin: '10px 0 22px' }}>
              {tpl.spaceCertTitle}
            </h2>

            {/* Recipient & Date */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
              <div>
                <div>To,</div>
                <div><strong>M/S {job.customerName}</strong></div>
                <div>Thiruvananthapuram.</div>
              </div>
              <div><strong>Date:</strong> {certDate}</div>
            </div>

            <div style={{ marginBottom: '10px' }}>Dear Sir,</div>
            <div style={{ marginBottom: '12px' }}>
              <strong>Ref:</strong> {job.spaceCertificateNumber || 'DRAFT'}
            </div>
            <div style={{ marginBottom: '14px' }}>
              {tpl.spaceCertIntro}
            </div>

            {/* Cargo Details Table */}
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px', fontSize: '13px' }}>
              <tbody>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', width: '34%', fontWeight: 600 }}>BOND NO</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px' }}>{job.bondNumber || '—'}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontWeight: 600 }}>BOND DATE</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px' }}>{formatDdMmYyyy(job.boeDate)}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontWeight: 600 }}>ITEM</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontStyle: 'italic' }}>{job.cargoDesc}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontWeight: 500 }}>QTY</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontStyle: 'italic' }}>
                    {job.packages} Pcs / {job.declaredWeightKg} kgs
                  </td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontWeight: 500 }}>ASSESABLE VALUE</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontStyle: 'italic' }}>—</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontWeight: 500 }}>BILL OF ENTRY</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontStyle: 'italic' }}>{job.boeNumber}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontWeight: 500 }}>BOE DATE</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontStyle: 'italic' }}>{formatDdMmYyyy(job.boeDate)}</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontWeight: 500 }}>MAWB NUMBER</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontStyle: 'italic' }}>—</td>
                </tr>
                <tr>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontWeight: 500 }}>HAWB NUMBER</td>
                  <td style={{ border: '1px solid #333', padding: '6px 10px', fontStyle: 'italic' }}>—</td>
                </tr>
              </tbody>
            </table>

            <div style={{ marginBottom: '18px' }}>
              {tpl.spaceCertClosing}
            </div>

            {/* Signature & Official Stamp */}
            <div style={{ marginBottom: '22px' }}>
              <div>Best Regards,</div>
              <div style={{ marginBottom: '10px' }}>For Gorod International Agency Pvt Ltd</div>

              {isApproved ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '28px', marginTop: '6px' }}>
                  <div>
                    <svg width="150" height="58" viewBox="0 0 180 70" aria-label="Digital Signature">
                      <path
                        d="M14,52 C22,20 34,12 36,48 C38,34 52,22 60,40 C66,28 78,24 84,38 C92,16 106,10 102,46 C112,32 126,30 134,38 C144,36 156,34 166,32"
                        fill="none"
                        stroke="#1e293b"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div style={{ fontWeight: 700, fontSize: '13px' }}>{tpl.signatoryName}</div>
                    <div style={{ fontSize: '12px', color: '#444' }}>{tpl.signatoryTitle}</div>
                  </div>
                  <svg width="96" height="96" viewBox="0 0 120 120" aria-label="Official Company Seal">
                    <defs>
                      <path id="scSealCircle" d="M 60,60 m -44,0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0" />
                    </defs>
                    <circle cx="60" cy="60" r="55" fill="none" stroke="#1e293b" strokeWidth="2.2" />
                    <circle cx="60" cy="60" r="34" fill="none" stroke="#1e293b" strokeWidth="1.5" />
                    <text fontSize="8.5" fontWeight="700" fill="#1e293b" letterSpacing="1.1">
                      <textPath href="#scSealCircle" startOffset="50%" textAnchor="middle">
                        GOROD INTERNATIONAL AGENCY PVT LTD · TRIVANDRUM ·
                      </textPath>
                    </text>
                    <text x="60" y="71" textAnchor="middle" fontSize="34" fontWeight="900" fill="#1e293b" fontFamily="Arial, sans-serif">
                      G
                    </text>
                  </svg>
                </div>
              ) : (
                <div style={{ marginTop: '12px', padding: '10px 12px', border: '1px dashed #b45309', background: '#fffbeb', color: '#92400e', fontSize: '12px', borderRadius: '6px', display: 'inline-block' }}>
                  Pending Warehouse Keeper Approval — Digital signature &amp; official seal will appear once approved.
                </div>
              )}
            </div>

            {/* Footer */}
            <div style={{ borderTop: '1px solid #d4d2cc', paddingTop: '10px', textAlign: 'center', fontSize: '10.5px', color: '#444', lineHeight: 1.45 }}>
              <div><strong>{tpl.companyHeader}</strong></div>
              <div style={{ fontStyle: 'italic' }}>{tpl.divisionLine}</div>
              <div>{tpl.footerAddress}</div>
              <div style={{ marginTop: '4px', fontStyle: 'italic', fontWeight: 700, color: '#191919' }}>
                {tpl.footerNote}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
