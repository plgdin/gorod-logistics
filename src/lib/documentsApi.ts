import { supabase } from './supabase';

export interface UploadedDocumentResult {
  path: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface ExtractedPdfFields {
  boeNumber?: string;
  boeDate?: string;
  iecCode?: string;
  customerName?: string;
  cargoDesc?: string;
  packages?: number;
  declaredWeightKg?: number;
  oocNumber?: string;
  leoNumber?: string;
  shippingBillNumber?: string;
  formANumber?: string;
  rawPreview: string;
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export async function uploadCbwDocument(
  file: File,
  folder: string,
  prefix: string = 'doc'
): Promise<UploadedDocumentResult> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds the 15 MB upload limit.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${folder}/${prefix}-${Date.now()}-${safeName}`;

  const { error } = await supabase.storage
    .from('cbw-documents')
    .upload(storagePath, file, { upsert: false });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  return {
    path: storagePath,
    fileName: file.name,
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  };
}

export async function getCbwDocumentSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('cbw-documents')
    .createSignedUrl(path, 300);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Could not generate download link.');
  }
  return data.signedUrl;
}

function normalizeIsoDate(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = /^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/.exec(trimmed);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return undefined;
}

export function parseExtractedCustomsText(text: string): ExtractedPdfFields {
  const normalized = text.replace(/\r/g, '\n');

  const boeMatch =
    /(?:BOE|Bill\s*of\s*Entry|B\/E)\s*(?:No\.?|Number|#|:)?\s*[:\-]?\s*([A-Z0-9\/\-]{5,24})/i.exec(
      normalized
    );
  const dateMatch =
    /(?:BOE\s*Date|Date\s*of\s*Filing|Filing\s*Date|Date)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})/i.exec(
      normalized
    );
  const iecMatch =
    /(?:IEC|Importer\s*Exporter\s*Code)\s*(?:No\.?|Code)?\s*[:\-]?\s*([A-Z0-9]{10})\b/i.exec(
      normalized
    );
  const pkgMatch =
    /(?:Packages|No\.?\s*of\s*Packages|Pkg(?:s)?|Cartons)\s*[:\-]?\s*(\d{1,6})/i.exec(
      normalized
    );
  const wtMatch =
    /(?:Gross\s*Weight|Declared\s*Weight|Total\s*Weight|Net\s*Weight)\s*(?:\(?\s*kg(?:s)?\s*\)?)?\s*[:\-]?\s*(\d+(?:,\d{3})*(?:\.\d+)?)/i.exec(
      normalized
    );
  const custMatch =
    /(?:Importer|Consignee|Customer|Company)\s*(?:Name)?\s*[:\-]\s*([^\n]{3,80})/i.exec(
      normalized
    );
  const descMatch =
    /(?:Cargo\s*Description|Description\s*of\s*Goods|Goods\s*Description|Item\s*Description)\s*[:\-]\s*([^\n]{3,120})/i.exec(
      normalized
    );
  const oocMatch =
    /(?:OOC|Out\s*of\s*Charge)\s*(?:No\.?|Number|Ref)?\s*[:\-]?\s*([A-Z0-9\/\-]{4,24})/i.exec(
      normalized
    );
  const leoMatch =
    /(?:LEO|Let\s*Export\s*Order)\s*(?:No\.?|Number|Ref)?\s*[:\-]?\s*([A-Z0-9\/\-]{4,24})/i.exec(
      normalized
    );
  const sbMatch =
    /(?:Shipping\s*Bill|S\/B)\s*(?:No\.?|Number)?\s*[:\-]?\s*([A-Z0-9\/\-]{5,24})/i.exec(
      normalized
    );
  const formAMatch =
    /(?:Form\s*A)\s*(?:No\.?|Number|Ref)?\s*[:\-]?\s*([A-Z0-9\/\-]{4,24})/i.exec(
      normalized
    );

  const parsedWeight = wtMatch
    ? Number(wtMatch[1].replace(/,/g, ''))
    : undefined;
  const parsedPackages = pkgMatch ? Number(pkgMatch[1]) : undefined;

  return {
    boeNumber: boeMatch?.[1]?.trim(),
    boeDate: dateMatch ? normalizeIsoDate(dateMatch[1]) : undefined,
    iecCode: iecMatch?.[1]?.trim().toUpperCase(),
    customerName: custMatch?.[1]?.trim(),
    cargoDesc: descMatch?.[1]?.trim(),
    packages:
      parsedPackages && Number.isFinite(parsedPackages) && parsedPackages > 0
        ? parsedPackages
        : undefined,
    declaredWeightKg:
      parsedWeight && Number.isFinite(parsedWeight) && parsedWeight > 0
        ? parsedWeight
        : undefined,
    oocNumber: oocMatch?.[1]?.trim(),
    leoNumber: leoMatch?.[1]?.trim(),
    shippingBillNumber: sbMatch?.[1]?.trim(),
    formANumber: formAMatch?.[1]?.trim(),
    rawPreview: normalized.trim().slice(0, 500),
  };
}

export async function extractPdfDocumentDetails(
  file: File
): Promise<ExtractedPdfFields> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buffer }).promise;
  const maxPages = Math.min(doc.numPages, 5);
  const chunks: string[] = [];

  for (let pageNo = 1; pageNo <= maxPages; pageNo++) {
    const page = await doc.getPage(pageNo);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    chunks.push(pageText);
  }

  return parseExtractedCustomsText(chunks.join('\n'));
}

